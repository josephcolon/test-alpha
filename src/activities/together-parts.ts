/**
 * What the games done together share beside the contract (together.ts):
 *
 *   paintSide(side, ...)    colours or cloths on pictures, inside one half
 *   pickOneOf(side, ...)    a few things to choose from; one goes to its place
 *   makeCrank(side, ...)    a big wheel with a handle, for `workAll`
 *   bothEnds(ctx, ...)      the show afterwards: one big thing to tap at each end
 *
 * The rules of hands.ts hold for all of them: a tap always works, so does any
 * other honest effort, and what nobody does gets done by the usual help.
 */
import './together.css';
import { audio } from '../audio';
import { animate, motion } from '../core/anim';
import { el, U } from '../core/dom';
import { PLAYERS, type PlayerId } from '../core/types';
import { sideOf } from '../state';
import { characterSvg } from '../ui/character';
import { bounce, popIn } from '../ui/fx';
import type { Rect } from '../world/layout';
import { crankBaseSvg, crankWheelSvg, endPlateSvg } from './draw-together';
import { FINGER_SETTLE, fitParts, helpLadder, makePart, makeRegion, makeSwatch, paintRegions, smooth, TAP_SETTLE, tapButton, WAY_ROUND, workAll, type Handy } from './hands';
import { box, progressed, type ActivityCtx } from './kit';
import { glide, tapTool } from './two';

/* ---------- Painting inside one half ---------- */

export interface PaintSideOpts<V> {
  swatches: ReadonlyArray<{ value: V; markup: string }>;
  /** Where the swatches lie (at least 80 units, 18 apart). */
  at: readonly Rect[];
  regions: ReadonlyArray<{ rect: Rect; paint(value: V): void }>;
  onPaint?(region: number, value: V): void;
  sound?: 'brush' | 'rustle';
}

/** Once everything has a colour, this long after the last touch the job counts as done ... */
const SETTLED = 1500;
/** ... or this long after it was full, whatever the hands are doing. */
const AT_MOST = 7000;

/**
 * Pick a colour, tap the picture. There is no done button in a half: it settles
 * by itself. The paints stay where they are, so whoever is finished may go on
 * changing the colours while the other one is still at work. So read what was
 * chosen after `sideBySide`, not after this.
 */
export function paintSide<V>(side: ActivityCtx, o: PaintSideOpts<V>): Promise<{ swatches: HTMLButtonElement[]; close(): void }> {
  const s = side.scope.child();
  const swatches = o.swatches.map((w, i) => makeSwatch(side.root, o.at[i], w.markup));
  const regions = o.regions.map((r) => makeRegion(side.root, r.rect, 'tg-region'));
  swatches.forEach((b) => void popIn(b, s));
  return new Promise((resolve) => {
    let settled = false;
    let cancel: () => void = () => {};
    const end = (): void => {
      if (settled) return;
      settled = true;
      cancel();
      ladderScope.dispose();
      resolve({
        swatches,
        close() {
          s.dispose();
          for (const r of regions) r.remove();
          for (const b of swatches) void animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, side.scope).then(() => b.remove());
        },
      });
    };
    let full = false;
    const look = (): void => {
      if (settled || !painter.full()) return;
      cancel();
      cancel = s.after(SETTLED, end, 'anim');
      if (!full) s.after(AT_MOST, end, 'anim');
      full = true;
    };
    const ladderScope = s.child();
    const painter = paintRegions(side, s, () => {
      if (settled) return;
      ladder.touch();
      s.after(1, look, 'anim');
    }, {
      swatches: swatches.map((b, i) => ({ el: b, value: o.swatches[i].value })),
      regions: regions.map((b, i) => ({ el: b, paint: o.regions[i].paint })),
      start: 0,
      sound: o.sound ?? 'brush',
      onPaint(r, v) {
        o.onPaint?.(r, v);
        look();
      },
    });
    const ladder = helpLadder(side, ladderScope, { open: true, next: () => painter.next() });
  });
}

/* ---------- Things that come and go together ---------- */

/** One set of things on a half: it comes and goes as a whole. */
export function setting(side: ActivityCtx): { root: HTMLElement; leave(): Promise<void> } {
  const root = el('div', { class: 'tg-set' });
  side.root.append(root);
  void animate(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, side.scope);
  return { root, leave: () => animate(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, side.scope).then(() => root.remove()) };
}

/* ---------- One of these ---------- */

/** A few parts to choose from: one goes to its place, the others fade. Any of them is right. Answers which. */
export async function pickOneOf(side: ActivityCtx, options: ReadonlyArray<{ rect: Rect; markup: string; to: Rect }>, o: { keep?: boolean; cls?: string; onFit?(i: number): void } = {}): Promise<{ index: number; el: HTMLElement }> {
  const parts = options.map((p) => makePart(side.root, { rect: p.rect, to: p.to, markup: p.markup, cls: o.cls ?? 'act-part--bare' }));
  parts.forEach((p) => void popIn(p.el.firstElementChild as HTMLElement, side.scope));
  let index = 0;
  await fitParts(side, parts, {
    need: 1,
    onFit(part) {
      index = parts.indexOf(part);
      o.onFit?.(index);
      for (const p of parts) {
        if (p === part) continue;
        p.el.dataset.used = 'true';
        void animate(p.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, side.scope).then(() => p.el.remove());
      }
    },
  });
  const el_ = parts[index].el;
  if (!o.keep) el_.remove();
  return { index, el: el_ };
}

/* ---------- A wheel with a handle ---------- */

export interface CrankOpts {
  /** The button: a square of at least 100 units. */
  rect: Rect;
  /** Part-turns until it is done (default 4). */
  turns?: number;
  /** Follows the hand, 0..1, smoothly: raise a curtain, stir a bowl. */
  onTurn(progress: number): void;
}
/** Turn it any way you like: the picture always goes the right way round, and what it drives comes along. */
export function makeCrank(ctx: ActivityCtx, parent: HTMLElement, o: CrankOpts): Handy {
  const total = Math.max(1, o.turns ?? 4);
  const node = tapButton(parent, o.rect, 'tool', 'tg-crank');
  const { w, h } = o.rect;
  const layer = (markup: string): HTMLElement => {
    const d = el('div', { class: 'act-layer' });
    Object.assign(d.style, { left: '0', top: '0', width: U(w), height: U(h) });
    d.innerHTML = markup;
    node.append(d);
    return d;
  };
  layer(crankBaseSvg());
  const wheel = layer(crankWheelSvg());
  let count = 0;
  const picture = smooth(ctx.scope, 0, (p) => {
    wheel.style.transform = `rotate(${(150 * p).toFixed(2)}deg)`;
    o.onTurn(p / total);
  });
  return {
    el: node,
    total,
    get count() {
      return count;
    },
    step(_at, dragged = false) {
      if (count >= total) return false;
      count += 1;
      progressed(ctx);
      node.dataset.count = String(count);
      if (count === total) node.dataset.done = 'true';
      audio.sfx('ratchet', { step: count });
      picture.to(count, dragged ? FINGER_SETTLE : TAP_SETTLE * 1.5);
      if (count === total) ctx.scope.after(300, () => audio.sfx('seat'), 'anim');
      return true;
    },
    hold() {},
    show: (p) => picture.to(p, FINGER_SETTLE),
    stride: 64,
    way: WAY_ROUND.map((p) => ({ x: p.x * 1.3, y: p.y * 1.3 })),
  };
}

/* ---------- The show: one big thing at each end ---------- */

export interface EndTool {
  markup: string;
  taps: number;
  onTap(n: number): void;
}
export interface Ends {
  /** The two characters looking on, one at each end. */
  chars: Record<PlayerId, HTMLElement>;
  /** One big button above each of them. Settles when both have been tapped enough, by anybody. */
  play(tools: Record<PlayerId, EndTool>): Promise<void>;
}

/** The ends of the stage: x 10..150 and 544..684. The show itself stands between them. */
export const SHOW = { x: 158, w: 378 } as const;

/** The riders sit at their ends and watch; then each has something big to tap for the show. */
export function bothEnds(ctx: ActivityCtx, o: { chars?: boolean } = {}): Ends {
  const chars = {} as Record<PlayerId, HTMLElement>;
  const left = (p: PlayerId): boolean => sideOf(p) === 'left';
  for (const p of PLAYERS) {
    const holder = box(ctx.root, { x: left(p) ? 14 : 554, y: 252, w: 126, h: 105 }, `tg-char${left(p) ? '' : ' tg-char--right'}`);
    const inner = el('div', { class: 'tg-char-in' });
    inner.innerHTML = characterSvg(p, { decor: ctx.req.decor });
    holder.append(inner);
    if (o.chars === false) holder.style.display = 'none';
    chars[p] = inner;
    void animate(holder, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, ctx.scope);
  }
  return {
    chars,
    async play(tools) {
      const things = PLAYERS.map((p) => {
        const r = { x: left(p) ? 24 : 566, y: 128, w: 104, h: 104 };
        const t = tapTool(ctx, ctx.root, {
          rect: r,
          taps: tools[p].taps,
          cls: 'tg-end',
          markup: endPlateSvg(p) + `<div class="tg-end-art">${tools[p].markup}</div>`,
          onTap(n) {
            void bounce(t.el.lastElementChild as HTMLElement, ctx.scope, 0.6);
            if (n % 2 === 1) void bounce(chars[p], ctx.scope, 0.6);
            tools[p].onTap(n);
          },
        });
        void popIn(t.el, ctx.scope);
        return t;
      });
      await workAll(ctx, things);
      for (const t of things) void animate(t.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, ctx.scope).then(() => t.el.remove());
    },
  };
}

/** Petals and stars drift down over a stretch of the stage. */
export function drift(ctx: ActivityCtx, marks: readonly string[], o: { x: number; w: number; y?: number; fall?: number; count?: number }): void {
  const count = motion.reduced ? 4 : (o.count ?? 8);
  for (let i = 0; i < count; i += 1) {
    const x = o.x + (o.w * (i + 0.5)) / count + ((i * 37) % 23) - 11;
    const y = o.y ?? 120;
    const size = 16 + ((i * 5) % 9);
    const node = box(ctx.root, { x: x - size / 2, y, w: size, h: size }, 'tg-petal', marks[i % marks.length]);
    const fall = (o.fall ?? 150) + ((i * 29) % 40);
    const sway = i % 2 ? 14 : -14;
    const t = (dx: number, dy: number, r: number): string => `translate(${U(dx)}, ${U(dy)}) rotate(${r}deg)`;
    void animate(
      node,
      motion.reduced
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }]
        : [{ transform: t(0, 0, 0), opacity: 0 }, { transform: t(sway, fall * 0.4, 60), opacity: 1, offset: 0.35 }, { transform: t(-sway * 0.4, fall * 0.8, 130), opacity: 1, offset: 0.8 }, { transform: t(0, fall, 170), opacity: 0 }],
      { duration: 1900, delay: i * 70, easing: 'linear' },
      ctx.scope,
    ).then(() => node.remove());
  }
}

/** Bring something in from below or above with a soft fade. */
export const arrive = (ctx: ActivityCtx, node: HTMLElement, fromY = 40, duration = 600): Promise<void> => {
  node.style.transform = `translate(0, ${U(motion.reduced ? 0 : fromY)})`;
  return Promise.all([animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration }, ctx.scope), glide(node, 0, 0, 1, duration, ctx.scope)]).then(() => undefined);
};
