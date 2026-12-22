/**
 * Shared by player one's learning stops (sound gems, word bridge, royal
 * add-up, crown pattern, rainbow): sheets that come and go between rounds,
 * questions that get quicker help when nobody is there, choosing the one you
 * like, and the unicorn trying on what was made.
 */
import './one.css';
import { audio } from '../audio';
import { CHAR, pictureSvg } from '../art';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, U } from '../core/dom';
import type { CreationPatch, Outfit, PictureRef } from '../core/types';
import { state } from '../state';
import { characterSvg } from '../ui/character';
import { popIn } from '../ui/fx';
import type { Rect } from '../world/layout';
import { box, choice, chooseOne, pickAny, progressed, stepAside, type ActivityCtx, type Point } from './kit';

/** One round's pictures and buttons, gathered so they can leave together. */
export interface Sheet {
  el: HTMLElement;
  /** Everything on it fades; it is gone when this resolves. */
  leave(duration?: number): Promise<void>;
}
export function sheet(ctx: ActivityCtx, enter = true): Sheet {
  const node = el('div', { class: 'one-sheet' });
  ctx.root.append(node);
  if (enter) void animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 360 }, ctx.scope);
  return {
    el: node,
    async leave(duration = 320) {
      node.classList.add('is-leaving');
      await animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration }, ctx.scope);
      node.remove();
    },
  };
}

/** With nobody there, the next question gives its help this soon (idle ms). */
const AWAY = 3000;
export interface Ask {
  (choices: Array<{ el: HTMLButtonElement; correct: boolean }>, opts?: { help?: ActivityCtx; idleMs?: number }): Promise<boolean>;
  /** The last question went by with no touch at all, and nobody has touched since. */
  away(): boolean;
}

/**
 * `chooseOne`, several times in one stop. When a whole question went by with
 * no touch at all, the next one helps sooner, so a stop left alone still ends
 * calmly; the first touch brings the patience back. Resolves with whether the
 * game had to show the answer.
 */
export function makeAsk(ctx: ActivityCtx): Ask {
  let away = false;
  let touched = false;
  ctx.scope.listen(ctx.root, 'pointerdown', () => {
    touched = true;
    away = false;
  }, true);
  const ask = async (choices: Parameters<Ask>[0], { help = ctx, idleMs }: { help?: ActivityCtx; idleMs?: number } = {}): Promise<boolean> => {
    touched = false;
    let shown = false;
    const watched: ActivityCtx = {
      ...help,
      caption(id, o) {
        if (id === 'together') shown = true;
        help.caption(id, o);
      },
    };
    await chooseOne(watched, choices, away ? { idleMs: AWAY } : idleMs ? { idleMs } : {});
    progressed(ctx);
    away = shown && !touched;
    return shown;
  };
  return Object.assign(ask, { away: () => away });
}

/** A picture (emoji or drawn) `size` units big, centred in its box. */
export function pictureBox(parent: HTMLElement, r: Rect, pic: PictureRef, size: number, cls = ''): HTMLElement {
  const holder = box(parent, r, `one-picture ${cls}`);
  holder.dataset.word = pic.word;
  if (pic.emoji) {
    const e = el('span', { class: 'act-picture-emoji' }, [pic.emoji]);
    e.style.fontSize = U(size);
    holder.append(e);
  } else {
    const d = el('div');
    d.style.cssText = `width:${U(size)};height:${U(size)};`;
    d.innerHTML = (pic.art && pictureSvg(pic.art)) || '';
    holder.append(d);
  }
  return holder;
}

/** Fly an element from another place (and size) into the place where it already stands. */
export function flyIn(ctx: ActivityCtx, node: HTMLElement, from: Point, scale = 1, duration = 560, lift = 40): Promise<void> {
  if (motion.reduced) return animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, ctx.scope);
  const to = { x: parseFloat(node.style.left) * 10 + (parseFloat(node.style.width) * 10) / 2, y: parseFloat(node.style.top) * 10 + (parseFloat(node.style.height) * 10) / 2 };
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  return animate(
    node,
    [
      { transform: `translate(${U(dx)}, ${U(dy)}) scale(${scale})` },
      { transform: `translate(${U(dx / 2)}, ${U(dy / 2 - lift)}) scale(${(scale + 1) / 2})`, offset: 0.5 },
      { transform: 'translate(0, 0) scale(1)' },
    ],
    { duration, easing: EASE },
    ctx.scope,
  );
}

/**
 * "Pick the one you like": round tiles, any of them right, and she may change
 * her mind until it settles. Resolves with the last pick.
 */
export async function pickOne(ctx: ActivityCtx, parent: HTMLElement, rects: readonly Rect[], pictures: readonly string[], onPick: (i: number) => void, settleMs = 2200): Promise<number> {
  const tiles = rects.map((r, i) => {
    const b = choice(parent, r, true, 'one-tile rh-tile', pictures[i]);
    b.dataset.pick = String(i);
    void popIn(b, ctx.scope);
    return b;
  });
  const i = await pickAny(ctx, tiles, {
    settleMs,
    maxMs: 14000,
    onPick(k) {
      audio.sfx('pick');
      progressed(ctx);
      onPick(k);
    },
  });
  for (const t of tiles) t.dataset.used = 'true';
  return Math.max(0, i);
}

/* ---------- The unicorn, trying things on ---------- */

export interface Model {
  el: HTMLElement;
  /** Draw it wearing these over the saved outfit. */
  wear(outfit: Partial<Outfit>): void;
}

/** A big unicorn, `w` units wide, its hooves at `ground`. */
export function unicorn(ctx: ActivityCtx, parent: HTMLElement, cx: number, ground: number, w: number, outfit: Partial<Outfit> = {}): Model {
  const h = (w * CHAR.h) / CHAR.w;
  const holder = box(parent, { x: cx - w / 2, y: ground - (h * CHAR.groundY) / CHAR.h, w, h }, 'one-uni');
  const wear = (o: Partial<Outfit>): void => {
    holder.innerHTML = characterSvg('p1', { decor: ctx.req.decor, outfit: { ...state.progress.creations.wardrobe.outfit, ...o } });
  };
  wear(outfit);
  return { el: holder, wear };
}

/** Two happy hops, a slow turn of the head and sparkles: "look what you made". */
export async function prance(ctx: ActivityCtx, m: Model): Promise<void> {
  const c = ctx.centreOf(m.el);
  audio.sfx('sparkle');
  ctx.sparkles({ x: c.x + 16, y: c.y - 10 }, 6);
  if (motion.reduced) {
    await ctx.scope.wait(1500);
    return;
  }
  const t = (x: number, y: number, r = 0): string => `translate(${U(x)}, ${U(y)}) rotate(${r}deg)`;
  await animate(m.el, [{ transform: t(0, 0) }, { transform: t(14, -16, -3), offset: 0.22 }, { transform: t(24, 0), offset: 0.42 }, { transform: t(8, -14, 2), offset: 0.68 }, { transform: t(0, 0) }], { duration: 1700, easing: EASE }, ctx.scope);
  ctx.sparkles({ x: c.x - 40, y: c.y + 6 }, 4);
  await ctx.scope.wait(400);
}

/** The corner portrait puts it on as well, so what was made is worn from now on. */
export function wearInCorner(ctx: ActivityCtx, outfit: Partial<Outfit>): void {
  if (!ctx.actorChar) return;
  ctx.actorChar.innerHTML = characterSvg('p1', { decor: ctx.req.decor, outfit: { ...state.progress.creations.wardrobe.outfit, ...outfit } });
}

/** The end of a wearable project: the stage clears and the unicorn shows it off. */
export async function showOff(ctx: ActivityCtx, outfit: Partial<Outfit>): Promise<CreationPatch> {
  ctx.caption('sound_gems_wear');
  // The big one is her unicorn: the small one in the corner has gone on stage.
  void stepAside(ctx);
  const s = sheet(ctx, false);
  const m = unicorn(ctx, s.el, 347, 338, 230, outfit);
  audio.sfx('go');
  await animate(m.el, [{ opacity: 0, transform: motion.reduced ? 'none' : `translateX(${U(-60)})` }, { opacity: 1, transform: 'translate(0, 0)' }], { duration: 560, easing: EASE_OUT }, ctx.scope);
  wearInCorner(ctx, outfit);
  await prance(ctx, m);
  return { outfit };
}
