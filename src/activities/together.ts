/**
 * Games done together (track 'both', a stop of their own near the end of the
 * trip). CONTRACT.
 *
 *   sideBySide(ctx, { p1, p2 })
 *
 * Two jobs side by side, one at each child's end, and one thing they make.
 * Both can be worked at the same moment, neither waits for the other, and
 * either gets done by itself when nobody comes: the usual help sees to that.
 * It is never a race. Nothing marks who was done first; whoever is done has a
 * character to tap that sends sparkles over to the other side.
 *
 * When one child plays alone, both jobs are theirs: first the one at their own
 * end, then the other, each under its own caption.
 *
 *   await sideBySide(ctx, {
 *     p1: { lineId: 'garland_flags', set: (side, area) => { draw(side.root); return () => fitParts(side, flags); } },
 *     p2: { lineId: 'garland_pegs', set: (side, area) => { draw(side.root); return () => workAll(side, pegs); } },
 *   });
 *
 * A job of several steps answers with `stages` instead of one function: each
 * has a small picture (shown at that child's own end, so the work can be read
 * without a word), and with `draft` the two halves go on where they were after
 * the app was closed in the middle.
 *   // then, for both: put the two halves together in ctx.root and show it off
 */
import { audio } from '../audio';
import { el } from '../core/dom';
import { animate, EASE_OUT, motion } from '../core/anim';
import { starSvg } from '../art';
import { onTap } from '../core/input';
import { ms } from '../core/time';
import { other, PLAYERS, type PlayerId } from '../core/types';
import { sideOf } from '../state';
import { bounce } from '../ui/fx';
import { createDemoHand } from '../ui/hand';
import { FIELD, type Rect } from '../world/layout';
import { BOTTOM_CLEAR, CONTENT_TOP, cornerRect, createCtx, GAP, type ActivityCtx, type Point } from './kit';

/** The small portrait at each end, so that there is room for the work. */
export const SIDE_PORTRAIT = 84;

/** The room for one job (root units), 18 clear of the other half. */
export interface SideArea {
  /** The whole half: x 10..338 or 356..684, y 120..366. The portrait stands in its outer bottom corner. */
  all: Rect;
  /** The full width, above the portrait: 328 x 144. */
  above: Rect;
  /** The full height, beside the portrait: 212 x 246. */
  beside: Rect;
  side: 'left' | 'right';
}

/** One step of a half. */
export interface SideStage {
  /** A small picture of it (SVG markup). */
  icon: string;
  run(): Promise<unknown>;
  /** The scene as `run` leaves it, for a half that goes on after a break. */
  restore?(): void;
}
/** A half made of steps, one after the other. */
export interface SideStages {
  stages: readonly SideStage[];
  /** What has been chosen so far, as plain data, and back again (it may be damaged: check it, and answer false to begin again). Called before any `restore`. */
  draft?: { save(): unknown; load(data: unknown, done: number): boolean };
}

export interface SideJob {
  /** The caption while a child who plays alone does this job. With two players the game's own caption stays. */
  lineId: string;
  /**
   * Draw the job into `side.root` at once and return the work. `side` is a
   * complete ctx of its own (its actor, portrait, hand and help), so every
   * hands-on helper takes it as it is; positions are root units as always,
   * inside `area`. Call `side.draw` and `side.rng` here, not in the work, so
   * that a seed always gives the same game.
   */
  set(side: ActivityCtx, area: SideArea): (() => Promise<unknown>) | SideStages;
}

export function sideArea(side: 'left' | 'right'): SideArea {
  const half = (FIELD.w - 2 * 10 - GAP) / 2;
  const x = side === 'left' ? 10 : FIELD.w - 10 - half;
  const h = FIELD.h - BOTTOM_CLEAR - CONTENT_TOP;
  const p = cornerRect(side, SIDE_PORTRAIT);
  const inner = side === 'left' ? p.x + p.w + GAP : x;
  return {
    side,
    all: { x, y: CONTENT_TOP, w: half, h },
    above: { x, y: CONTENT_TOP, w: half, h: p.y - GAP - CONTENT_TOP },
    beside: { x: inner, y: CONTENT_TOP, w: side === 'left' ? x + half - inner : p.x - GAP - inner, h },
  };
}

/** A tap on a finished side's character is answered about once a second. */
const CHEER_EVERY = 1000;

/** Both jobs, side by side. Settles when both are done; the two halves are then still on stage (`clear` fades them out). */
export async function sideBySide(ctx: ActivityCtx, jobs: Record<PlayerId, SideJob>): Promise<{ clear(): Promise<void> }> {
  const solo = ctx.req.solo;
  const works = {} as Record<PlayerId, () => Promise<unknown>>;
  /** How far each half is, and what was chosen in it. */
  const kept: Partial<Record<PlayerId, { done: number; data: unknown }>> = {};
  const before = (ctx.req.resume?.data ?? null) as typeof kept | null;
  const save = (p: PlayerId, done: number, data: unknown): void => {
    kept[p] = { done, data };
    ctx.req.saveDraft?.({ step: PLAYERS.reduce((n, q) => n + (kept[q]?.done ?? 0), 0), data: kept });
  };
  const sides = {} as Record<PlayerId, { ctx: ActivityCtx; root: HTMLElement; at(): Point; done: boolean }>;

  for (const p of PLAYERS) {
    const area = sideArea(sideOf(p));
    const root = el('div', { class: 'act-root act-side', 'data-player': p });
    // Taps on the ground of this half belong to it: a finger just beside a thing still means that thing.
    const ground = el('div', { class: 'act-side-ground' });
    ground.style.left = `${area.side === 'left' ? 0 : FIELD.w / 20}rem`;
    const fx = el('div', { class: 'act-fx' });
    root.append(ground);
    ctx.root.append(root, fx);
    const { ctx: own } = createCtx({
      req: { ...ctx.req, owner: p, resume: undefined, saveDraft: undefined },
      def: { id: ctx.req.activityId, track: p, kind: 'both', run: () => Promise.resolve() },
      scope: ctx.scope,
      root,
      fx,
      captionEl: el('div'),
      rng: ctx.rng.fork(p),
      curriculum: ctx.curriculum,
      hand: createDemoHand(fx, ctx.scope),
      side: { portrait: SIDE_PORTRAIT },
    });
    let at: Element | Point = { x: area.all.x + area.all.w / 2, y: 220 };
    const side: ActivityCtx = {
      ...own,
      // One caption for the two of them; one job at a time has its own.
      caption: (lineId, opts) => {
        if (solo) ctx.caption(lineId, opts);
      },
      markAssisted: ctx.markAssisted,
      draw: ctx.draw,
      keep: ctx.keep,
      hintAt(target) {
        at = target;
        own.hintAt(target);
      },
      focus(target) {
        at = target;
        own.focus(target);
      },
    };
    sides[p] = { ctx: side, root, done: false, at: () => (at instanceof Element ? (at.isConnected ? own.centreOf(at) : { x: area.all.x + area.all.w / 2, y: 220 }) : at) };
    const job = jobs[p].set(side, area);
    works[p] = typeof job === 'function' ? job : inStages(ctx, side, root, area, job, before?.[p] ?? null, (done, data) => save(p, done, data));
  }

  /** Done: the character in the corner can be tapped, and cheers for the other side. */
  const finish = (p: PlayerId): void => {
    const me = sides[p];
    me.done = true;
    me.root.dataset.sideDone = 'true';
    if (solo || sides[other(p)].done) return;
    const char = me.ctx.actorChar;
    const button = el('button', { class: 'act-side-cheer', type: 'button', 'data-tap': 'helper', 'data-player': p });
    const r = cornerRect(sideOf(p), SIDE_PORTRAIT);
    Object.assign(button.style, { left: `${r.x / 10}rem`, top: `${r.y / 10}rem`, width: `${r.w / 10}rem`, height: `${r.h / 10}rem` });
    me.root.append(button);
    let last = -Infinity;
    onTap(button, () => {
      const now = performance.now();
      if (now - last < ms(CHEER_EVERY)) return;
      last = now;
      audio.sfx(p === 'p2' ? 'chime2' : 'sparkle', { gain: 0.6 });
      if (char) void bounce(char, ctx.scope, 0.8);
      const friend = sides[other(p)];
      friend.ctx.sparkles(friend.at(), 5);
    }, ctx.scope);
  };
  const work = async (p: PlayerId): Promise<void> => {
    try {
      await works[p]();
    } catch (err) {
      if (import.meta.env.DEV) console.error(`[activities] the ${p} side failed`, err);
    }
    finish(p);
  };

  if (solo) {
    const later = other(solo);
    sides[later].root.dataset.wait = 'true';
    ctx.caption(jobs[solo].lineId);
    await work(solo);
    await ctx.scope.wait(400);
    delete sides[later].root.dataset.wait;
    ctx.caption(jobs[later].lineId);
    await work(later);
  } else {
    await Promise.all(PLAYERS.map(work));
  }
  for (const p of PLAYERS) sides[p].root.querySelector('.act-side-cheer')?.remove();

  return {
    async clear() {
      await Promise.all(PLAYERS.map((p) => animate(sides[p].root, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, ctx.scope)));
      for (const p of PLAYERS) sides[p].root.remove();
    },
  };
}

/** The steps of one half in order, with their small pictures above the work. */
function inStages(ctx: ActivityCtx, side: ActivityCtx, root: HTMLElement, area: SideArea, job: SideStages, before: { done: number; data: unknown } | null, save: (done: number, data: unknown) => void): () => Promise<void> {
  const { stages, draft } = job;
  const strip = el('div', { class: 'act-sidesteps', 'data-side': area.side, 'aria-hidden': 'true' });
  const marks = stages.map((st) => {
    const mark = el('div', { class: 'act-stepmark', 'data-state': 'todo' });
    mark.innerHTML = `<div class="act-stepicon">${st.icon}</div><div class="act-stepstar">${starSvg('both', true)}</div>`;
    strip.append(mark);
    return mark;
  });
  root.append(strip);
  const star = (i: number): HTMLElement | null => marks[i].querySelector<HTMLElement>('.act-stepstar');
  const show = (i: number): void => {
    root.dataset.sideStep = String(i + 1);
    if (marks[i]) marks[i].dataset.state = 'now';
  };

  let first = 0;
  if (draft && before && Number.isInteger(before.done) && before.done > 0 && before.done <= stages.length) {
    try {
      if (draft.load(before.data, before.done)) {
        first = before.done;
        for (let i = 0; i < first; i += 1) {
          stages[i].restore?.();
          marks[i].dataset.state = 'done';
          const s = star(i);
          if (s) s.style.opacity = '1';
        }
        save(first, draft.save());
      }
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[activities] the draft of a half could not be used', err);
    }
  }
  show(first);
  return async () => {
    for (let i = first; i < stages.length; i += 1) {
      show(i);
      try {
        await stages[i].run();
      } catch (err) {
        if (import.meta.env.DEV) console.error(`[activities] step ${i + 1} of the ${side.actor} side failed`, err);
      }
      marks[i].dataset.state = 'done';
      if (draft) save(i + 1, draft.save());
      const s = star(i);
      if (s) void animate(s, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.3)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, easing: EASE_OUT }, ctx.scope);
    }
    root.dataset.sideStep = String(stages.length + 1);
  };
}
