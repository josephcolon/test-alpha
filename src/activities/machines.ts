/**
 * What the building and machine games share (digger-site, snow-plough,
 * track-builder): a scene of its own behind the work, one tool that works on
 * many spots in any order, a choice of big picture cards, and a way to send a
 * picture along a path. It goes by the rules of hands.ts: the touch counts at
 * once, the picture catches up.
 */
import './machines.css';
import { audio } from '../audio';
import { animate, EASE, motion } from '../core/anim';
import { el, U } from '../core/dom';
import type { Scope } from '../core/time';
import { popIn } from '../ui/fx';
import type { Rect } from '../world/layout';
import { moveTo, tapButton, type Handy } from './hands';
import { box, choice, pickAny, PLAY, progressed, row, type ActivityCtx, type Point } from './kit';
import { along, easeInOut } from './reach';

/** The viewBox of a scene that covers the backdrop, bleed included. */
export const SCENE_BOX = '-90 0 874 400';

/** A still picture over the backdrop, behind everything else. */
export function scenery(ctx: ActivityCtx, markup: string): HTMLElement {
  const d = el('div', { class: 'act-box mach-scene' });
  d.innerHTML = markup;
  ctx.root.prepend(d);
  return d;
}

/** Fade something away and take it off the stage. */
export const vanish = (node: HTMLElement, scope: Scope, duration = 360): Promise<void> =>
  animate(node, [{ opacity: Number(node.style.opacity || 1) }, { opacity: 0 }], { duration }, scope).then(() => node.remove());

/* ---------- One tool, many spots ---------- */

export interface Spot {
  x: number;
  y: number;
}
export interface SpotsOpts {
  /** The button that covers all of the work (root units). */
  rect: Rect;
  /** Where there is something to do (root units). */
  spots: readonly Spot[];
  /** The picture in the hand, `size` big; `hold` is the point of it that does the work (0..1). */
  tool: { markup: string; w: number; h: number; hold: readonly [number, number] };
  /** Where the tool waits at first. */
  rest: Point;
  /** One spot is done; `k` counts them (1, 2, 3 ...). */
  onSpot(i: number, k: number, dragged: boolean): void;
  /** What the hand shows after the tap (offsets). */
  way?: readonly Point[];
  stride?: number;
  tail?: number;
  /** The tool does not rock when it works (a machine that rolls). */
  steady?: boolean;
}
export interface SpotsTool extends Handy {
  /** The moving tool; its drawing is the first child. */
  readonly tool: HTMLElement;
}

/** Every tap, and every bit of a slide, does the nearest spot that is left. */
export function makeSpots(ctx: ActivityCtx, parent: HTMLElement, o: SpotsOpts): SpotsTool {
  const node = tapButton(parent, o.rect, 'tool', 'mach-spots');
  const { w, h, hold } = o.tool;
  const holder = box(parent, { x: -w * hold[0], y: -h * hold[1], w, h }, 'mach-tool', o.tool.markup);
  const at = (p: Point): string => `translate(${U(p.x)}, ${U(p.y)})`;
  holder.style.transform = at(o.rest);
  const left = new Set(o.spots.map((_, i) => i));
  let count = 0;
  const nearest = (p: Point): number => [...left].reduce((a, b) => (Math.hypot(o.spots[b].x - p.x, o.spots[b].y - p.y) < Math.hypot(o.spots[a].x - p.x, o.spots[a].y - p.y) ? b : a));
  return {
    el: node,
    tool: holder,
    total: o.spots.length,
    get count() {
      return count;
    },
    step(p, dragged = false) {
      if (!left.size) return false;
      const i = nearest(p ?? o.spots[[...left][0]]);
      left.delete(i);
      count += 1;
      progressed(ctx);
      node.dataset.count = String(count);
      if (!left.size) node.dataset.done = 'true';
      if (!dragged) void moveTo(holder, at(o.spots[i]), 260, ctx.scope);
      const art = holder.firstElementChild;
      if (art && !o.steady && !motion.reduced) void animate(art, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-9deg)', offset: 0.3 }, { transform: 'rotate(7deg)', offset: 0.7 }, { transform: 'rotate(0deg)' }], { duration: 360, hold: false }, ctx.scope);
      o.onSpot(i, count, dragged);
      return true;
    },
    hold() {},
    at: () => o.spots[[...left][0] ?? 0],
    drag(p) {
      const inside = { x: Math.min(o.rect.x + o.rect.w, Math.max(o.rect.x, p.x)), y: Math.min(o.rect.y + o.rect.h, Math.max(o.rect.y, p.y)) };
      void moveTo(holder, at(inside), 90, ctx.scope);
    },
    stride: o.stride ?? 44,
    tail: o.tail ?? (o.spots.length > 3 ? 1 : 0),
    way: o.way,
  };
}

/* ---------- Big picture cards ---------- */

/** Two or three big pictures; any of them is right. The one chosen stays a moment, then all are gone. */
export async function chooseCard(ctx: ActivityCtx, pictures: readonly string[], o: { w?: number; h?: number; y?: number } = {}): Promise<number> {
  const { w = 126, h = 126, y = PLAY.y + 34 } = o;
  const cards = row(PLAY, pictures.length, w, 18, y, h).map((r, i) => {
    const b = choice(ctx.root, r, true, 'rh-tile mach-card', pictures[i]);
    void popIn(b.querySelector('svg') as Element, ctx.scope, 380 + i * 60);
    return b;
  });
  const i = Math.max(0, await pickAny(ctx, cards, { settleMs: 1300, maxPicks: 8, onPick: () => audio.sfx('pick') }));
  for (const c of cards) c.dataset.used = 'true';
  await Promise.all(cards.map((c) => vanish(c, ctx.scope)));
  return i;
}

/* ---------- Riding along a path ---------- */

/** Move a sprite along a line of points (root units, or its parent's), slowly at first and at the end. */
export function ride(node: HTMLElement, line: readonly Point[], duration: number, scope: Scope, tail = ''): Promise<void> {
  const steps = motion.reduced ? 1 : Math.max(2, Math.min(24, line.length * 5));
  const put = (p: Point): string => `translate(${U(p.x)}, ${U(p.y)})${tail}`;
  const frames = Array.from({ length: steps + 1 }, (_, i) => ({ transform: put(along(line, easeInOut(i / steps))) }));
  return animate(node, frames, { duration: motion.reduced ? 200 : duration, easing: 'linear' }, scope);
}

/** A small thing in an arc from a to b (its middle), growing or shrinking on the way, then it stays. */
export function arc(node: HTMLElement, a: Point, b: Point, o: { duration?: number; lift?: number; from?: number; to?: number }, scope: Scope): Promise<void> {
  const [k0, k1] = [o.from ?? 1, o.to ?? 1];
  const t = (p: Point, k: number): string => `translate(${U(p.x)}, ${U(p.y)}) scale(${k})`;
  if (motion.reduced) return animate(node, [{ transform: t(b, k1), opacity: 0 }, { transform: t(b, k1), opacity: 1 }], { duration: 240 }, scope);
  const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - (o.lift ?? 36) };
  return animate(node, [{ transform: t(a, k0) }, { transform: t(mid, (k0 + k1) / 2), offset: 0.5 }, { transform: t(b, k1) }], { duration: o.duration ?? 620, easing: EASE }, scope);
}
