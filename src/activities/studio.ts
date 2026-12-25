/**
 * The dress studio's shared pieces for outfit-studio, paint-mix and
 * print-shop: the room, the dressing table (swatches on one side, a big
 * figure in the middle, "more" and done buttons) and the little show at the end.
 *
 * Everything is laid out for a player on the left and mirrored for one on the
 * right. Geometry (design units, player on the left):
 *   figure   x 134..363, y 116..366      swatches x 381..657, y 120..298
 *   done     above the player's portrait (x 14..118, y 132..236)
 *   steps    in the free strip beside the helper (x 361..567, y 314..366)
 */
import './hands.css';
import './studio.css';
import { audio, type SfxName } from '../audio';
import { characterSvg } from '../ui/character';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, sprite, U } from '../core/dom';
import { onFingers, onKey, onTap } from '../core/input';
import { ms } from '../core/time';
import type { DyeColor, Outfit } from '../core/types';
import { sideOf } from '../state';
import { press } from '../ui/fx';
import { FIELD, type Rect } from '../world/layout';
import { atelierSvg, moreSvg, spoolSvg, studioRugSvg } from './draw-studio';
import { carrySwatch, makeRegion, makeSwatch, meant } from './hands';
import { stickerSvg } from './draw';
import { mirrorSvg } from './helping';
import { box, progressed, stepAside, type ActivityCtx, type HelpFn, type Point } from './kit';
import { openMaking } from './project';
import { pageCount, pageOf, VISIBLE } from './studio-plan';
import { dropSvg } from './draw-studio';

/* ---------- The room and the layout ---------- */

/** True when player one sits on the right: everything is mirrored. */
const mirrored = (ctx: ActivityCtx): boolean => ctx.actor !== null && sideOf(ctx.actor) === 'right';
export const mx = (ctx: ActivityCtx, r: Rect): Rect => (mirrored(ctx) ? { ...r, x: FIELD.w - r.x - r.w } : r);

export const FIGURE: Rect = { x: 134, y: 116, w: 229, h: 250 };
export const STRIP: Rect = { x: 361, y: 314, w: 206, h: 52 };
const CELL = 80;
const CELLS: readonly Rect[] = [
  { x: 381, y: 120, w: CELL, h: CELL },
  { x: 479, y: 120, w: CELL, h: CELL },
  { x: 577, y: 120, w: CELL, h: CELL },
  { x: 381, y: 218, w: CELL, h: CELL },
];
const MORE: Rect = { x: 479, y: 218, w: CELL, h: CELL };
const DONE_AT: Point = { x: 66, y: 184 };

/** Put the atelier behind the activity, and give the waiting player a spool to hand over. */
export function openStudio(ctx: ActivityCtx): void {
  const room = el('div', { class: 'stage-fill act-backdrop studio-room' });
  room.innerHTML = atelierSvg();
  ctx.root.before(room);
  const threads: DyeColor[] = ['pink', 'yellow', 'aqua', 'purple', 'red', 'green'];
  ctx.onHelp((m) => {
    audio.sfx('pop');
    void m.send(spoolSvg(threads[m.n % threads.length]), { size: 40 }).then(() => ctx.sparkles(m.to, 3));
  });
}

/* ---------- What the waiting player does, step by step ---------- */

/** Hand over one of these: a pot, a bit of cloth, a ribbon. */
export const handOver = (ctx: ActivityCtx, pictures: readonly string[]): HelpFn => (m) => {
  audio.sfx('pop');
  void m.send(pictures[m.n % pictures.length], { size: 46 }).then(() => ctx.sparkles(m.to, 3));
};

/** Hold up a mirror beside the figure, so it can see itself; a glint runs over the glass. */
export const holdMirror = (ctx: ActivityCtx): HelpFn => (m) => {
  audio.sfx('sparkle', { gain: 0.6 });
  const f = mx(ctx, FIGURE);
  const at = { x: mirrored(ctx) ? f.x + 22 : f.x + f.w - 22, y: f.y + 72 };
  void m.send(mirrorSvg(), { size: 60, to: at, stay: true }).then(async (node) => {
    ctx.sparkles({ x: at.x, y: at.y - 14 }, 3);
    await ctx.scope.wait(1300);
    await animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, ctx.scope);
    node.remove();
  });
};

/** Applause for the show: flowers for the one on the rug. */
const applaud = (ctx: ActivityCtx): HelpFn => (m) => {
  audio.sfx('pop');
  const to = { x: 262 + ((m.n * 67) % 170), y: 344 };
  void m.send(stickerSvg('flower'), { size: 30, to, stay: true });
};

/* ---------- The dressing table ---------- */

export interface TablePart<V> {
  id: string;
  /** The button (at least 80 x 80, 18 apart), for a player on the left. */
  region: Rect;
  /** Where the part is drawn: the drop, the glow and the hand go here. */
  spot: Point;
  /** The areas of the drawing that belong to this part; a tap anywhere on the figure goes to the nearest. */
  hits: readonly Rect[];
  apply(value: V): void;
}
export interface TableOpts<V> {
  shelf: readonly V[];
  art(value: V): string;
  parts: readonly TablePart<V>[];
  /** Parts without a button of their own: a nice surprise, never asked for (the mane). */
  extras?: ReadonlyArray<Pick<TablePart<V>, 'hits' | 'apply'>>;
  /** Every part has to be touched before the done button comes (default: any one). */
  all?: boolean;
  /** Mirror the parts too (default false: a figure that faces the front, or always the same way, only moves over). */
  sound?: SfxName;
  /** Show a paint drop on every part that has nothing yet. */
  drops?: boolean;
}

/** A finger this close beside the figure (units) means the figure. */
const BESIDE = 30;

const distance = (p: Point, r: Rect): number => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));

/**
 * Pick a swatch, tap the figure. Any order, any number of times, nothing is
 * judged. Four swatches lie on the table, "more" brings the next ones; the
 * one in the hand keeps its gold ring. Carrying a swatch over with a finger
 * works too. Resolves when the done button is pressed.
 */
export async function dressTable<V>(ctx: ActivityCtx, o: TableOpts<V>): Promise<void> {
  // The figure keeps its own left and right; only its place on the table is mirrored.
  const shift = mx(ctx, FIGURE).x - FIGURE.x;
  const moved = (r: Rect): Rect => ({ ...r, x: r.x + shift });
  const parts = o.parts.map((p) => ({ ...p, region: moved(p.region), spot: { x: p.spot.x + shift, y: p.spot.y }, hits: p.hits.map(moved) }));
  const extras = (o.extras ?? []).map((p) => ({ ...p, hits: p.hits.map(moved) }));
  const filled = new Set<number>();
  const paintedAt = new Map<number, number>();
  const done = mx(ctx, { x: DONE_AT.x, y: DONE_AT.y, w: 0, h: 0 });

  const making = openMaking(ctx, {
    ready: () => (o.all ? filled.size >= parts.length : filled.size > 0),
    next() {
      const i = parts.findIndex((_, k) => !filled.has(k));
      return i < 0 ? null : { el: regions[i], at: parts[i].spot, run: () => fill(i, parts[i].spot) };
    },
    doneAt: { x: done.x, y: done.y },
  });
  const s = making.scope;

  /* The figure takes a tap anywhere: under the buttons lies one soft layer that finds the nearest part. */
  const area = mx(ctx, FIGURE);
  const reach = el('div', { class: 'studio-reach' });
  reach.style.left = U(area.x);
  reach.style.top = U(area.y);
  reach.style.width = U(area.w);
  reach.style.height = U(area.h);
  ctx.root.append(reach);
  const regions = parts.map((p) => {
    const mark = `<div class="studio-spot" style="left:${U(p.spot.x - p.region.x)};top:${U(p.spot.y - p.region.y)}">${o.drops ? dropSvg('purple') : ''}</div>`;
    const b = makeRegion(ctx.root, p.region, 'studio-part', mark);
    b.dataset.part = p.id;
    return b;
  });

  let page = 0;
  let hand = 0;
  const slots: HTMLButtonElement[] = [];
  const shown = (): V[] => pageOf(o.shelf, page);
  const pointOf = (ev: PointerEvent, fallback: Point): Point => {
    if (!ev.clientX && !ev.clientY) return fallback;
    const r = ctx.root.getBoundingClientRect();
    const u = r.width / FIELD.w || 1;
    return { x: (ev.clientX - r.left) / u, y: (ev.clientY - r.top) / u };
  };

  /** 0..n-1 are the parts, then the extras. */
  const nearest = (p: Point): number => {
    const all = [...parts.map((x) => x.hits), ...extras.map((x) => x.hits)].map((hits) => Math.min(...hits.map((h) => distance(p, h))));
    // A surprise only when it is really under the finger.
    let best = 0;
    all.forEach((d, i) => {
      if (d < all[best] && (i < parts.length || d === 0)) best = i;
    });
    return best;
  };
  function fill(i: number, at: Point): void {
    const now = performance.now();
    if (now - (paintedAt.get(i) ?? -Infinity) < ms(160)) return;
    paintedAt.set(i, now);
    const value = shown()[hand];
    audio.sfx(o.sound ?? 'brush', { step: ((page * VISIBLE + hand) % 7) + 1 });
    if (i < parts.length) {
      parts[i].apply(value);
      filled.add(i);
      regions[i].dataset.filled = 'true';
      ctx.focus(parts[i].spot);
    } else extras[i - parts.length].apply(value);
    progressed(ctx);
    ctx.sparkles(at, 3);
  }

  const pick = (i: number): void => {
    hand = i;
    slots.forEach((b, k) => {
      b.dataset.picked = k === i ? 'true' : 'false';
    });
  };
  const lay = (): void => {
    shown().forEach((v, i) => {
      (slots[i].firstElementChild as HTMLElement).innerHTML = o.art(v);
      slots[i].dataset.item = String((page * VISIBLE + i) % o.shelf.length);
    });
  };
  shown().forEach((_, i) => slots.push(makeSwatch(ctx.root, mx(ctx, CELLS[i]), '', 'studio-swatch')));
  lay();
  pick(0);

  slots.forEach((b, i) =>
    carrySwatch(ctx, s, b, {
      art: () => o.art(shown()[i]),
      take() {
        making.touch();
        if (hand !== i) audio.sfx('tap');
        void press(b, s);
        pick(i);
      },
      target: () => area,
      drop(at) {
        making.touch();
        // Short of the picture, something still pale comes first.
        let to = nearest(at);
        const off = (i: number): number => Math.min(...parts[i].hits.map((h) => distance(at, h)));
        if (to < parts.length && off(to) > 8)
          parts.forEach((_, i) => {
            if (regions[i].dataset.filled !== 'true' && (regions[to].dataset.filled === 'true' || off(i) < off(to))) to = i;
          });
        fill(to, at);
      },
    }),
  );
  let more: HTMLButtonElement | null = null;
  if (pageCount(o.shelf.length) > 1) {
    const m = (more = makeSwatch(ctx.root, mx(ctx, MORE), moreSvg(), 'studio-swatch studio-more'));
    let turnedAt = -Infinity;
    onTap(m, () => {
      making.touch();
      const now = performance.now();
      if (now - turnedAt < ms(260)) return;
      turnedAt = now;
      audio.sfx('rustle');
      void press(m, s);
      page = (page + 1) % pageCount(o.shelf.length);
      lay();
      slots.forEach((b, i) => {
        const art = b.firstElementChild;
        if (art) void animate(art, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: i * 40 }, s);
      });
    }, s);
  }

  const tapAt = (p: Point, own: number): void => {
    making.touch();
    // A button answers for its own part, unless a drawn part of another lies right under the finger.
    const near = nearest(p);
    const direct = near < parts.length ? parts[near].hits : extras[near - parts.length].hits;
    const mine = own < 0 || (own !== near && direct.some((h) => distance(p, h) === 0) && !parts[own].hits.some((h) => distance(p, h) === 0)) ? near : own;
    fill(mine, p);
  };
  regions.forEach((b, i) => onKey(b, () => tapAt(parts[i].spot, i), s));
  /* A touch on the figure or just beside it dresses the nearest part; a finger that slides on dresses what has nothing yet. */
  const brushes = new Map<number, number>();
  onFingers(ctx.root, {
    down(ev) {
      const control = ev.target instanceof Element ? ev.target.closest<HTMLButtonElement>('[data-tap]') : null;
      const own = control ? regions.indexOf(control) : -1;
      const p = pointOf(ev, own >= 0 ? parts[own].spot : { x: area.x + area.w / 2, y: area.y + area.h / 2 });
      if (control ? own < 0 : ev.target !== reach && meant(ctx, ev, [...regions, reach], BESIDE) < 0) return false;
      ev.preventDefault();
      tapAt(p, own);
      brushes.set(ev.pointerId, nearest(p));
      return true;
    },
    move(ev) {
      const p = pointOf(ev, area);
      const i = nearest(p);
      if (i >= parts.length || i === brushes.get(ev.pointerId) || !parts[i].hits.some((h) => distance(p, h) === 0)) return;
      brushes.set(ev.pointerId, i);
      if (filled.has(i)) return;
      making.touch();
      fill(i, p);
    },
    up: (id) => void brushes.delete(id),
  }, s);

  await making.finished;
  for (const node of [reach, ...regions, ...slots, more]) node?.remove();
}

/* ---------- The show ---------- */

const RUG = { x: 197, y: 316, w: 300, h: 60 } as const;

/** The rug rolls out in the middle for the show. */
export function showRug(ctx: ActivityCtx): HTMLElement {
  ctx.onHelp(applaud(ctx));
  // The strip of steps has done its work and makes room.
  const steps = ctx.root.querySelector('.act-steps');
  if (steps) void animate(steps, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, ctx.scope);
  const rug = box(ctx.root, RUG, 'studio-rug', studioRugSvg());
  void animate(rug, [{ opacity: 0, transform: motion.reduced ? 'scaleX(1)' : 'scaleX(0.4)' }, { opacity: 1, transform: 'scaleX(1)' }], { duration: 420, easing: EASE_OUT }, ctx.scope);
  return rug;
}

/** A paper-doll twirl: twice round, slowly, on the spot. */
export async function twirl(ctx: ActivityCtx, node: HTMLElement): Promise<void> {
  if (motion.reduced) {
    await animate(node, [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], { duration: 600 }, ctx.scope);
    return;
  }
  for (let i = 0; i < 2; i += 1) {
    audio.sfx('rustle', { gain: 0.7 });
    await animate(node, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)', offset: 0.5 }, { transform: 'scaleX(1)' }], { duration: 1100, easing: EASE }, ctx.scope);
  }
}

/** The unicorn walks in wearing it, stops on the rug, and does a proud little hop. */
export async function parade(ctx: ActivityCtx, outfit: Partial<Outfit> | null, decor = ctx.req.decor): Promise<void> {
  const { scope, root } = ctx;
  showRug(ctx);
  // The big one is her unicorn: the small one in the corner has gone on stage.
  void stepAside(ctx);
  const w = 262;
  const h = (w * 100) / 120;
  const holder = box(root, { x: 347 - w / 2, y: 350 - h * 0.92, w, h }, 'studio-star');
  const inner = el('div', { class: 'studio-star-inner' });
  inner.innerHTML = characterSvg('p1', { decor, outfit });
  holder.append(inner);
  if (ctx.actorChar) ctx.actorChar.innerHTML = characterSvg('p1', { decor, outfit });
  audio.sfx('go');
  if (motion.reduced) await animate(holder, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, scope);
  else {
    // Four soft steps.
    for (let i = 0; i < 4; i += 1) {
      scope.after(i * 420, () => {
        audio.sfx('step', { step: i + 1 });
        void animate(inner, [{ transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${U(-9)}) rotate(${i % 2 ? 1.6 : -1.6}deg)`, offset: 0.5 }, { transform: 'translateY(0) rotate(0deg)' }], { duration: 400, easing: EASE }, scope);
      }, 'anim');
    }
    await animate(holder, [{ transform: `translateX(${U(-190)})`, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 1720, easing: EASE_OUT }, scope);
  }
  ctx.sparkles({ x: 347, y: 210 }, 7);
  audio.sfx('sparkle');
  if (!motion.reduced) await animate(inner, [{ transform: 'translateY(0)' }, { transform: `translateY(${U(-16)})`, offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 560, easing: EASE }, scope);
  await scope.wait(700);
}
