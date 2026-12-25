/**
 * What tailor, jewel-maker and winter-wardrobe share:
 *
 *   makeAlong    a tool that travels along a line, a step per tap (for workAll)
 *   fillFrom     a tray of things that never runs empty: every tap uses one
 *   makeSpools   colours that may be changed at any moment while working
 *   openRoom     a room of one's own behind the stop
 *   cards, onto  picture cards to choose from; one drawing fading into the next
 *
 * Built on the shared hands (hands.ts), so the same promises hold: a tap does
 * it, so does any honest effort, and left alone it finishes by itself.
 */
import './hands.css';
import './studio.css';
import './wear.css';
import { audio, type SfxName } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, U } from '../core/dom';
import { onFingers, onKey, onTap } from '../core/input';
import { ms, type Scope } from '../core/time';
import { popIn, press } from '../ui/fx';
import { FIELD, type Rect } from '../world/layout';
import { helpLadder, makeSwatch, meant, moveTo, smooth, tapButton, TAP_SETTLE, FINGER_SETTLE, type Handy } from './hands';
import { box, choice, goLive, pickAny, PLAY, progressed, row, type ActivityCtx, type Point } from './kit';
import { nearAngle, type Line } from './wear-path';

/** A room behind the stop, in place of the garden. */
export function openRoom(ctx: ActivityCtx, markup: string): HTMLElement {
  const room = el('div', { class: 'stage-fill act-backdrop studio-room' });
  room.innerHTML = markup;
  ctx.root.before(room);
  return room;
}

/* ---------- A tool on its way along a line ---------- */

export interface AlongOpts {
  /** The button that covers the whole work (root units). */
  rect: Rect;
  /** The way (root units). */
  line: Line;
  /** Taps from one end to the other. */
  steps: number;
  tool: {
    svg: string;
    w: number;
    h: number;
    /** The point of the tool that is on the line, as a part of its size. */
    ax: number;
    ay: number;
    /** Turn it the way the line goes (its drawing looks to the right). */
    turn?: boolean;
  };
  /** Draw the work done so far; `p` runs smoothly from 0 to `steps`. */
  draw?(p: number): void;
  /** A step was made: 1, 2, 3 ... */
  onStep?(n: number): void;
  /** What the tool itself does at every step: the element inside its place. */
  beat?(tool: HTMLElement, n: number): void;
  sound: SfxName;
  /** It is a lane's own effect, or it should not climb. */
  flat?: boolean;
}

/** Something to do along a line: cut, sew, measure, wind. */
export function makeAlong(ctx: ActivityCtx, parent: HTMLElement, o: AlongOpts): Handy {
  const node = tapButton(parent, o.rect, 'tool', 'wear-along');
  const tool = el('div', { class: 'wear-tool' });
  tool.style.width = U(o.tool.w);
  tool.style.height = U(o.tool.h);
  tool.style.marginLeft = U(-o.tool.w * o.tool.ax);
  tool.style.marginTop = U(-o.tool.h * o.tool.ay);
  tool.style.transformOrigin = `${o.tool.ax * 100}% ${o.tool.ay * 100}%`;
  const inner = el('div', { class: 'wear-fill' });
  inner.innerHTML = o.tool.svg;
  inner.style.transformOrigin = tool.style.transformOrigin;
  const ring = el('div', { class: 'wear-ring' });
  ring.style.left = `${o.tool.ax * 100}%`;
  ring.style.top = `${o.tool.ay * 100}%`;
  tool.append(ring, inner);
  node.append(tool);

  let count = 0;
  let angle = o.line.at(0).angle;
  const picture = smooth(ctx.scope, 0, (p) => {
    const q = o.line.at(p / o.steps);
    angle = nearAngle(angle, q.angle);
    tool.style.transform = `translate(${U(q.x - o.rect.x)}, ${U(q.y - o.rect.y)})${o.tool.turn ? ` rotate(${angle.toFixed(1)}deg)` : ''}`;
    o.draw?.(p);
  });
  const here = (): Point => o.line.at(count / o.steps);
  return {
    el: node,
    total: o.steps,
    get count() {
      return count;
    },
    step(_at, dragged = false) {
      if (count >= o.steps) return false;
      count += 1;
      const n = count;
      progressed(ctx);
      node.dataset.count = String(n);
      picture.to(n, dragged ? FINGER_SETTLE : TAP_SETTLE);
      audio.sfx(o.sound, o.flat ? {} : { step: ((n - 1) % 7) + 1 });
      if (!motion.reduced) o.beat?.(inner, n);
      o.onStep?.(n);
      if (n === o.steps) {
        node.dataset.done = 'true';
        ctx.scope.after(420, () => {
          tool.style.opacity = '0';
          audio.sfx('seat');
          ctx.sparkles(o.line.at(1), 4);
        }, 'anim');
      }
      return true;
    },
    hold() {},
    show: (p) => picture.to(p, FINGER_SETTLE),
    stride: Math.min(84, Math.max(44, (o.line.length / o.steps) * 0.8)),
    at: here,
    get way() {
      const c = here();
      return [0.4, 0.8, 1.2, 1.6].map((k) => {
        const p = o.line.at((count + k) / o.steps);
        return { x: p.x - c.x, y: p.y - c.y };
      });
    },
  };
}

/* ---------- A tray that never runs empty ---------- */

export interface Dish<T> {
  rect: Rect;
  value: T;
  svg: string;
}
export interface FillOpts<T> {
  dishes: ReadonlyArray<Dish<T>>;
  /** How many are used in all. */
  need: number;
  /** One more: `n` counts 1, 2, 3 ... `el` is the dish it came from. */
  use(value: T, n: number, el: HTMLButtonElement): void;
  /** Runs when a dish is pressed; may give a new picture (a dish that changes what it holds). */
  cls?: string;
  /** How long the last one needs to arrive (design ms). */
  settle?: number;
}
/** Uses come at least this far apart (design ms), and a finger that stays down goes on at this pace. */
const NEXT = 240;
const HOLDING = 620;

/** Tap any dish, in any order, as often as it takes: every tap uses one of what is in it. */
export function fillFrom<T>(ctx: ActivityCtx, o: FillOpts<T>): Promise<void> {
  return new Promise<void>((resolve) => {
    const s = ctx.scope.child();
    const nodes = o.dishes.map((d, i) => {
      const b = tapButton(ctx.root, d.rect, 'part', `wear-dish ${o.cls ?? ''}`, `<div class="act-swatch-art">${d.svg}</div>`);
      b.dataset.item = String(i);
      const art = b.firstElementChild;
      if (art) void popIn(art, ctx.scope, i * 50);
      return b;
    });
    // What the game itself would take, fixed beforehand so that no tap changes it.
    const order = ctx.rng.shuffle(o.dishes.map((_, i) => i));
    let used = 0;
    let lastAt = -Infinity;
    const use = (i: number): boolean => {
      const now = performance.now();
      if (used >= o.need || !s.alive || now - lastAt < ms(NEXT)) return false;
      lastAt = now;
      used += 1;
      progressed(ctx);
      void press(nodes[i], ctx.scope);
      ctx.focus(nodes[i]);
      o.use(o.dishes[i].value, used, nodes[i]);
      if (used >= o.need) {
        for (const b of nodes) b.dataset.done = 'true';
        void ctx.scope.wait(o.settle ?? 700).then(async () => {
          s.dispose();
          await Promise.all(nodes.map((b) => animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 280 }, ctx.scope)));
          for (const b of nodes) b.remove();
          resolve();
        });
      }
      return true;
    };
    const ladder = helpLadder(ctx, s, {
      next: () => (used >= o.need ? null : { el: nodes[order[used % order.length]], run: () => void use(order[used % order.length]), times: Math.min(2, o.need - used), rest: o.need - used }),
    });
    const holding = new Map<number, () => void>();
    onFingers(ctx.root, {
      down(ev) {
        const i = meant(ctx, ev, nodes, 36);
        if (i < 0) return false;
        ev.preventDefault();
        ladder.touch();
        use(i);
        const go = (): void => {
          ladder.touch();
          use(i);
          holding.set(ev.pointerId, s.after(HOLDING, go, 'anim'));
        };
        holding.set(ev.pointerId, s.after(HOLDING, go, 'anim'));
        return true;
      },
      move() {},
      up(id) {
        holding.get(id)?.();
        holding.delete(id);
      },
    }, s);
    nodes.forEach((b, i) => onKey(b, () => {
      ladder.touch();
      use(i);
    }, s));
    for (const e of goLive(ctx, s, nodes)) {
      ladder.touch();
      use(nodes.indexOf(e.el as HTMLButtonElement));
    }
  });
}

/** Something small on its way from one place to another; it is gone when it arrives. */
export async function fly(ctx: ActivityCtx, svg: string, size: number, from: Point, to: Point, end = 1, duration = 420): Promise<void> {
  const node = box(ctx.root, { x: from.x - size / 2, y: from.y - size / 2, w: size, h: size }, 'wear-flying', svg);
  const d = { x: to.x - from.x, y: to.y - from.y };
  const t = (k: number, lift: number, scale: number): string => `translate(${U(d.x * k)}, ${U(d.y * k - lift)}) scale(${scale})`;
  await animate(node, motion.reduced ? [{ transform: t(1, 0, end), opacity: 0 }, { transform: t(1, 0, end), opacity: 1 }] : [{ transform: t(0, 0, 1) }, { transform: t(0.5, 26, 1.1), offset: 0.5 }, { transform: t(1, 0, end) }], { duration, easing: EASE }, ctx.scope);
  node.remove();
}

/* ---------- Spools: another colour, any time ---------- */

/** Colours beside the work. One is in the hand; a tap on another changes what comes next. */
export function makeSpools<T>(ctx: ActivityCtx, s: Scope, items: ReadonlyArray<{ rect: Rect; value: T; svg: string }>, onPick: (value: T, el: HTMLButtonElement) => void): { nodes: HTMLButtonElement[]; remove(): void } {
  const nodes = items.map((it) => makeSwatch(ctx.root, it.rect, it.svg, 'studio-swatch'));
  const pick = (i: number): void => {
    nodes.forEach((b, k) => (b.dataset.picked = k === i ? 'true' : 'false'));
    onPick(items[i].value, nodes[i]);
  };
  nodes.forEach((b, i) =>
    onTap(b, () => {
      audio.sfx('tap');
      void press(b, s);
      pick(i);
    }, s),
  );
  pick(0);
  return {
    nodes,
    remove: () => {
      for (const b of nodes) void animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, ctx.scope).then(() => b.remove());
    },
  };
}

/* ---------- Cards and pictures ---------- */

export interface CardOpts {
  /** Where the cards are; default: a row in the middle of the play area. */
  rects?: readonly Rect[];
  cls?: string;
  /** Every pick, at once (she may change her mind until it settles). */
  onPick?(i: number): void;
  settleMs?: number;
}
/** A few big picture cards; any of them is right. */
export async function cards(ctx: ActivityCtx, pictures: readonly string[], o: CardOpts = {}): Promise<number> {
  const rects = o.rects ?? row(PLAY, pictures.length, Math.min(126, (PLAY.w - 18 * (pictures.length - 1)) / pictures.length), 18, PLAY.y + 14, 170);
  const nodes = rects.map((r, i) => {
    const b = choice(ctx.root, r, true, o.cls ?? 'rh-tile wear-card', pictures[i]);
    void popIn(b.querySelector('svg') as Element, ctx.scope, 120 + i * 60);
    return b;
  });
  const i = await pickAny(ctx, nodes, {
    settleMs: o.settleMs ?? 1200,
    maxPicks: 10,
    onPick(k) {
      audio.sfx('pick');
      progressed(ctx);
      o.onPick?.(k);
    },
  });
  for (const b of nodes) b.dataset.used = 'true';
  await Promise.all(nodes.map((b) => animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 280 }, ctx.scope)));
  for (const b of nodes) b.remove();
  return Math.max(0, i);
}

/** Take things off the stage. */
export async function clear(ctx: ActivityCtx, ...nodes: Array<HTMLElement | null | undefined>): Promise<void> {
  const list = nodes.filter((n): n is HTMLElement => !!n);
  await Promise.all(list.map((n) => animate(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope)));
  for (const n of list) n.remove();
}
/** Bring something on. */
export const appear = (ctx: ActivityCtx, node: HTMLElement, from = 14, duration = 420): Promise<void> =>
  animate(node, [{ opacity: 0, transform: motion.reduced ? 'translateY(0)' : `translateY(${U(from)})` }, { opacity: 1, transform: 'translateY(0)' }], { duration, easing: EASE_OUT }, ctx.scope);

/** Move and scale a box about its middle until it lies on `to`, and leave it there. */
export function carryTo(ctx: ActivityCtx, node: HTMLElement, from: Rect, to: Rect, duration = 600): Promise<void> {
  const dx = to.x + to.w / 2 - from.x - from.w / 2;
  const dy = to.y + to.h / 2 - from.y - from.h / 2;
  return moveTo(node, `translate(${U(dx)}, ${U(dy)}) scale(${(to.w / from.w).toFixed(4)})`, duration, ctx.scope, EASE);
}

/** One proud little hop. */
export function hop(ctx: ActivityCtx, node: Element, height = 14, delay = 0): Promise<void> {
  return motion.reduced ? ctx.scope.wait(300) : animate(node, [{ transform: 'translateY(0)' }, { transform: `translateY(${U(-height)})`, offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 560, delay, easing: EASE }, ctx.scope);
}

/** Boxes of five cells beside the work for a player on the left: three above, two below. */
export const CELLS: readonly Rect[] = [
  { x: 381, y: 122, w: 80, h: 80 },
  { x: 479, y: 122, w: 80, h: 80 },
  { x: 577, y: 122, w: 80, h: 80 },
  { x: 381, y: 220, w: 80, h: 80 },
  { x: 479, y: 220, w: 80, h: 80 },
];
/** The same for a player on the right. */
export const mirror = (r: Rect, on: boolean): Rect => (on ? { ...r, x: FIELD.w - r.x - r.w } : r);
