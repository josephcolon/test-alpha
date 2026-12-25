/**
 * What the three big machines share (player two track): the stage, the card
 * that shows the inside, a figure that rolls about, and `makeWork`, one thing
 * to do that is drawn as it goes (pull, pour, turn, lever, seam). It works
 * with `workAll` like the kit's own tools, so every forgiving gesture applies.
 */
import './big-fix.css';
import { audio, type SfxName } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, U } from '../core/dom';
import { sideOf } from '../state';
import { bounce } from '../ui/fx';
import type { Rect } from '../world/layout';
import { puffSvg } from './draw-big-fix';
import { FINGER_SETTLE, smooth, TAP_SETTLE, tapButton, type Handy } from './hands';
import { box, CORNERS, progressed, type ActivityCtx, type Point } from './kit';
import { tuneSvg } from './helping';

/** The owner sits on the left (the grown-up swapped the sides). */
export const ownerLeft = (ctx: ActivityCtx): boolean => ctx.actor !== null && sideOf(ctx.actor) === 'left';

/** The scenery behind everything. It is drawn for an owner on the right and turned round for one on the left. */
export function setStage(ctx: ActivityCtx, markup: string): void {
  const back = ctx.root.parentElement?.querySelector<HTMLElement>('.act-backdrop');
  if (!back) return;
  back.innerHTML = markup;
  if (ownerLeft(ctx)) back.style.transform = 'scaleX(-1)';
}

/** A picture in root units inside `parent`. */
export function pic(parent: HTMLElement, r: Rect, markup: string, cls = ''): HTMLDivElement {
  return box(parent, r, `bf-in ${cls}`.trim(), markup);
}
/** A picture inside a button, relative to the button. */
export function art(node: HTMLElement, r: Rect, markup: string, cls = ''): HTMLDivElement {
  const d = el('div', { class: `bf-art ${cls}`.trim() });
  d.style.cssText = `left:${U(r.x)};top:${U(r.y)};width:${U(r.w)};height:${U(r.h)}`;
  d.innerHTML = markup;
  node.append(d);
  return d;
}
/** A window in a button (or a picture) that cuts off what moves behind it. */
export function windowIn(node: HTMLElement, r: Rect, radius: number): HTMLDivElement {
  const d = el('div', { class: 'bf-window' });
  d.style.cssText = `left:${U(r.x)};top:${U(r.y)};width:${U(r.w)};height:${U(r.h)};border-radius:${U(radius)}`;
  node.append(d);
  return d;
}

/* ---------- One thing to do, drawn as it goes ---------- */

export interface WorkSpec {
  rect: Rect;
  total: number;
  cls?: string;
  /** Put the pictures in; the answer draws the state at `p` (0..total, with fractions). */
  build(node: HTMLButtonElement): (p: number) => void;
  sound?: SfxName | ((n: number) => void);
  onStep?(n: number): void;
  onDone?(node: HTMLButtonElement): void;
  /** What a tap does besides, when no finger draws it (a swing, a tilt). */
  onTap?(n: number): void;
  hold?(on: boolean): void;
  drag?(at: Point): void;
  stride?: number;
  tail?: number;
  way?: readonly Point[];
  at?: (count: number) => Point;
}

export function makeWork(ctx: ActivityCtx, o: WorkSpec, parent: HTMLElement = ctx.root): Handy {
  const node = tapButton(parent, o.rect, 'tool', `bf-work ${o.cls ?? ''}`);
  let count = 0;
  const picture = smooth(ctx.scope, 0, o.build(node));
  return {
    el: node,
    total: o.total,
    get count() {
      return count;
    },
    step(_at, dragged = false) {
      if (count >= o.total) return false;
      count += 1;
      node.dataset.count = String(count);
      progressed(ctx);
      picture.to(count, dragged ? FINGER_SETTLE : TAP_SETTLE);
      if (typeof o.sound === 'function') o.sound(count);
      else if (o.sound) audio.sfx(o.sound, { step: count });
      if (!dragged) o.onTap?.(count);
      o.onStep?.(count);
      if (count === o.total) {
        node.dataset.done = 'true';
        ctx.scope.after(360, () => {
          node.classList.remove('is-held');
          o.onDone?.(node);
        }, 'anim');
      }
      return true;
    },
    hold(on) {
      node.classList.toggle('is-held', on);
      o.hold?.(on);
    },
    drag: o.drag,
    show: (p) => picture.to(p, FINGER_SETTLE),
    stride: o.stride,
    tail: o.tail,
    way: o.way,
    ...(o.at ? { at: () => (o.at as (c: number) => Point)(count) } : {}),
  };
}

export const WAY_UP: readonly Point[] = [{ x: 0, y: -14 }, { x: 0, y: -34 }, { x: 0, y: -52 }];
export const WAY_DOWN: readonly Point[] = [{ x: 0, y: 4 }, { x: 0, y: 26 }, { x: 0, y: 46 }];

/** Something old that is pulled out: it comes up bit by bit, then hops into the box for old things. */
export function makePull(ctx: ActivityCtx, o: { rect: Rect; markup: string; bin: Point; steps?: number; lean?: number; onOut?(): void }): Handy {
  const total = o.steps ?? 2;
  const lean = o.lean ?? 7;
  let holder: HTMLElement | null = null;
  return makeWork(ctx, {
    rect: o.rect,
    total,
    stride: 34,
    way: WAY_UP,
    build(node) {
      const h = art(node, { x: 0, y: 0, w: o.rect.w, h: o.rect.h }, o.markup);
      holder = h;
      return (p) => {
        const r = motion.reduced ? 0 : lean * Math.sin((p * Math.PI) / 1.1);
        h.style.transform = `translateY(${U((-16 * p) / total)}) rotate(${r.toFixed(2)}deg)`;
      };
    },
    sound: 'screw',
    onDone(node) {
      o.onOut?.();
      audio.sfx('pop');
      const [dx, dy] = [o.bin.x - o.rect.x - o.rect.w / 2, o.bin.y - o.rect.y - o.rect.h / 2];
      if (!holder) return;
      void animate(
        holder,
        motion.reduced
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { transform: `translate(0, ${U(-16)})`, opacity: 1 },
              { transform: `translate(${U(dx * 0.6)}, ${U(Math.min(0, dy) - 44)}) scale(0.8) rotate(24deg)`, opacity: 1, offset: 0.55 },
              { transform: `translate(${U(dx)}, ${U(dy)}) scale(0.42) rotate(60deg)`, opacity: 0 },
            ],
        { duration: 600, easing: EASE },
        ctx.scope,
      ).then(() => {
        audio.sfx('crate', { gain: 0.6 });
        node.remove();
      });
    },
  });
}

/* ---------- The machine itself, and the card with its inside ---------- */

/** Somebody or something that moves about on the stage. `x`, `y`, `k` are where its box is now. */
export interface Figure {
  readonly node: HTMLElement;
  readonly inner: HTMLElement;
  to(v: Partial<{ x: number; y: number; k: number; r: number }>, duration?: number, easing?: string): Promise<void>;
  hop(lift?: number): Promise<void>;
}
export function figure(ctx: ActivityCtx, parent: HTMLElement, r: Rect, markup: string, start: Partial<{ x: number; y: number; k: number; r: number }> = {}, origin = '50% 100%'): Figure {
  const node = pic(parent, r, '', 'bf-figure');
  const inner = el('div', { class: 'bf-layer' });
  inner.innerHTML = markup;
  const s = inner.firstElementChild as SVGElement | null;
  if (s) s.style.cssText = 'display:block;width:100%;height:100%;overflow:visible';
  node.append(inner);
  node.style.transformOrigin = origin;
  let now = { x: 0, y: 0, k: 1, r: 0, ...start };
  const t = (v: typeof now): string => `translate(${U(v.x)}, ${U(v.y)}) rotate(${v.r}deg) scale(${v.k})`;
  node.style.transform = t(now);
  return {
    node,
    inner,
    to(v, duration = 520, easing = EASE) {
      const from = t(now);
      now = { ...now, ...v };
      if (motion.reduced && duration > 500) return animate(node, [{ transform: t(now), opacity: 0.2 }, { transform: t(now), opacity: 1 }], { duration: 420 }, ctx.scope);
      return animate(node, [{ transform: from }, { transform: t(now) }], { duration, easing }, ctx.scope);
    },
    hop: (lift = 1) => bounce(inner, ctx.scope, lift),
  };
}

/** The card shows the inside of the machine. It grows out of the point `from`. */
export interface Card {
  readonly el: HTMLElement;
  grow(on: boolean): Promise<void>;
}
export function makeCard(ctx: ActivityCtx, r: Rect, from: Point, cls = ''): Card {
  const card = box(ctx.root, r, `bf-card ${cls}`.trim());
  card.style.opacity = '0';
  card.style.transformOrigin = `${U(from.x - r.x)} ${U(from.y - r.y)}`;
  return {
    el: card,
    grow(on) {
      const small = { transform: motion.reduced ? 'scale(1)' : 'scale(0.16)', opacity: 0 };
      const mid = { transform: motion.reduced ? 'scale(1)' : 'scale(0.42)', opacity: 1, offset: on ? 0.35 : 0.65 };
      const full = { transform: 'scale(1)', opacity: 1 };
      return animate(card, on ? [small, mid, full] : [full, mid, small], { duration: 560, easing: EASE }, ctx.scope);
    },
  };
}

/** The machine's face looks on from above the teammate; it opens its eyes as things get better. */
export function lookOn(ctx: ActivityCtx, markup: string): { node: HTMLElement; wake(glad?: boolean): void; away(): void } {
  const c = CORNERS[ownerLeft(ctx) ? 'right' : 'left'];
  const node = box(ctx.root, { x: c.x + c.w / 2 - 41, y: 148, w: 82, h: 82 }, 'bf-face is-asleep', markup);
  void animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, ctx.scope);
  return {
    node,
    wake(glad = false) {
      node.classList.remove('is-asleep');
      node.classList.toggle('is-glad', glad);
    },
    away: () => void animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, ctx.scope).then(() => node.remove()),
  };
}

/** What the waiting player hands over. `glad` hears about every visit; `sing` is for the ride at the end. */
export function helping(ctx: ActivityCtx, first: string, glad: () => HTMLElement | null): { gift(markup: string): void; sing(at: Point): void } {
  let gift = first;
  ctx.onHelp((m) => {
    audio.sfx('pop');
    void m.send(gift, { size: 42 }).then(() => ctx.sparkles(m.to, 4));
    const g = glad();
    if (g && !motion.reduced) void bounce(g, ctx.scope, 0.5);
  });
  return {
    gift(markup) {
      gift = markup;
    },
    sing(at) {
      ctx.onHelp((m) => {
        audio.sfx('chime2', { gain: 0.6 });
        void m.send(tuneSvg(m.n % 2 ? 'pink' : 'blue'), { size: 34, to: { x: at.x - 50 + ((m.n * 53) % 110), y: at.y } });
      });
    },
  };
}

/** One soft puff going up. */
export function puff(ctx: ActivityCtx, parent: HTMLElement, at: Point, size = 34, fill?: string): void {
  const p = pic(parent, { x: at.x - size / 2, y: at.y - size / 2, w: size, h: size * 0.8 }, puffSvg(fill));
  p.style.zIndex = '4';
  void animate(p, [{ transform: 'translateY(0) scale(0.4)', opacity: 0 }, { transform: motion.reduced ? 'scale(1)' : `translate(${U(-5)}, ${U(-16)}) scale(0.9)`, opacity: 0.95, offset: 0.35 }, { transform: motion.reduced ? 'scale(1)' : `translate(${U(-12)}, ${U(-46)}) scale(1.2)`, opacity: 0 }], { duration: 1100, easing: EASE_OUT }, ctx.scope).then(() => p.remove());
}
/** Puffs that keep coming while the machine runs. */
export function puffing(parent: HTMLElement, at: Point, size = 30): HTMLElement {
  const holder = el('div', { class: 'bf-layer' });
  holder.innerHTML = [0, 1, 2].map((i) => `<div class="bf-puff" style="left:${U(at.x - size / 2)};top:${U(at.y - size / 2)};width:${U(size)};height:${U(size * 0.8)};animation-delay:${-i * 730}ms">${puffSvg()}</div>`).join('');
  parent.append(holder);
  return holder;
}
/** Let an element go softly. */
export const fadeOut = (ctx: ActivityCtx, node: HTMLElement, duration = 300): Promise<void> =>
  animate(node, [{ opacity: Number(getComputedStyle(node).opacity) }, { opacity: 0 }], { duration }, ctx.scope).then(() => node.remove());
export const fadeIn = (ctx: ActivityCtx, node: HTMLElement, duration = 400): Promise<void> => animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration }, ctx.scope);
/** Make finished buttons part of a picture that moves (its own box in root units: `r`). */
export function adopt(els: readonly HTMLElement[], into: HTMLElement, r: Rect): void {
  for (const e of els) {
    e.style.left = U(parseFloat(e.style.left) * 10 - r.x);
    e.style.top = U(parseFloat(e.style.top) * 10 - r.y);
    into.append(e);
  }
}
