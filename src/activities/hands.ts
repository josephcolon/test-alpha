/**
 * Hands-on mechanics. CONTRACT for defs that fix, build, dress or paint.
 *
 *   makeFastener / makeNail / makePump / makeRub    one thing to work on
 *   workAll(ctx, things)                            work on them, in any order, until all are done
 *   makePart, fitParts(ctx, parts)                  send parts to their places
 *   makeSwatch, makeRegion, paintRegions(ctx, ...)  colours and cloths onto regions
 *   tapButton                                       a bare button of a given kind
 *
 * The same promises everywhere:
 *  - A tap always does it, and so does any other honest effort (gesture.ts):
 *    a circle either way, twisting to and fro, a swipe, a scribble, two
 *    fingers, or a finger that just stays down. It may start beside the thing.
 *    A part let go anywhere goes to its place.
 *  - State changes at the moment of the touch; pictures catch up. So mashing,
 *    ten fingers and pausing cannot lose or double a step.
 *  - Help escalates like everywhere else: about 2 s the hand shows how, 8 s the
 *    teammate hints and it glows, 8 s more "together": the hand does it, and
 *    keeps going until it is finished or the child joins in.
 *
 * Attributes for the test bots (see tests/e2e/bot.ts):
 *   data-tap="tool"    tap again and again until it has data-done="true"
 *   data-tap="part"    tap once; data-done="true" once it is in its place
 *   data-tap="swatch"  optional; data-picked="true" on the one in the hand
 *   data-tap="region"  tap to fill; data-filled="true" once filled (stays tappable)
 *   data-tap="done"    ends open-ended making (project.ts)
 *   data-progress on .act-root goes up with every step (kit `progressed`)
 */
import './hands.css';
import { audio, type SfxName } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, sprite, U } from '../core/dom';
import { onDrag, onFingers, onKey, onTap } from '../core/input';
import { clock, ms, Scope } from '../core/time';
import { press } from '../ui/fx';
import type { DemoHand } from '../ui/hand';
import { FIELD, type Rect } from '../world/layout';
import { carriedOver, carriedTo, Effort, NEAR, nearestBox, SLIDE_NEAR } from './gesture';
import {
  aim,
  DEMO_AFTER,
  DEMO_FALLBACK,
  DEMO_NEXT,
  gesture,
  goLive,
  handWhenGlowing,
  HINT_AFTER,
  innerOf,
  intro,
  nobody,
  patience,
  present,
  progressed,
  quiet,
  type ActivityCtx,
  type Point,
} from './kit';
import { boltHeadSvg, driverSvg, hammerSvg, holeSvg, nailHeadSvg, nailShankSvg, pumpHandleSvg, pumpSvg, rubberSvg, roughSvg, screwHeadSvg, shankSvg, spannerSvg, type Metal, type RubLook } from './hands-art';

export type TapKind = 'tool' | 'part' | 'swatch' | 'region' | 'done';

/* ---------- Small shared pieces ---------- */

/** A bare button placed in root units, for work of any kind. */
export function tapButton(parent: HTMLElement, r: Rect, kind: TapKind, cls = '', markup = ''): HTMLButtonElement {
  const b = el('button', { class: `act-work ${cls}`.trim(), type: 'button', 'data-tap': kind });
  b.style.left = U(r.x);
  b.style.top = U(r.y);
  b.style.width = U(r.w);
  b.style.height = U(r.h);
  if (markup) b.innerHTML = markup;
  parent.append(b);
  return b;
}

const layer = (parent: HTMLElement, cls: string, r: Rect, markup = ''): HTMLDivElement => {
  const d = el('div', { class: `act-layer ${cls}`.trim() });
  d.style.left = U(r.x);
  d.style.top = U(r.y);
  d.style.width = U(r.w);
  d.style.height = U(r.h);
  d.innerHTML = markup;
  parent.append(d);
  return d;
};

const moving = new WeakMap<Element, Scope>();
/**
 * Move `node` to `transform` from wherever it is on screen right now, so quick
 * taps blend into one smooth movement. The style is set at once: nothing that
 * matters waits for the picture.
 */
export function moveTo(node: HTMLElement, transform: string, duration: number, scope: Scope, easing = EASE_OUT): Promise<void> {
  const from = getComputedStyle(node).transform;
  moving.get(node)?.dispose();
  const own = scope.child();
  moving.set(node, own);
  node.style.transform = transform;
  void animate(node, [{ transform: from === 'none' ? 'translate(0, 0)' : from }, { transform }], { duration: motion.reduced ? 160 : duration, easing }, own).then(() => own.dispose());
  // The wait belongs to the scene, not to this movement, so a movement that is overtaken still settles.
  return scope.wait(motion.reduced ? 160 : duration);
}

/** A point in root units under a pointer event (the element's middle for keyboard taps). */
function rootPoint(ctx: ActivityCtx, ev: PointerEvent, node: Element): Point {
  if (!ev.clientX && !ev.clientY) return ctx.centreOf(node);
  const o = ctx.root.getBoundingClientRect();
  const u = o.width / FIELD.w || 1;
  return { x: (ev.clientX - o.left) / u, y: (ev.clientY - o.top) / u };
}

/** An element's box in root units. */
function boxOf(ctx: ActivityCtx, node: Element): Rect {
  const o = ctx.root.getBoundingClientRect();
  const u = o.width / FIELD.w || 1;
  const r = node.getBoundingClientRect();
  return { x: (r.left - o.left) / u, y: (r.top - o.top) / u, w: r.width / u, h: r.height / u };
}

/** Screen pixels to root units, measured once for a whole path. */
function toRoot(ctx: ActivityCtx): (p: Point) => Point {
  const o = ctx.root.getBoundingClientRect();
  const u = o.width / FIELD.w || 1;
  return (p) => ({ x: (p.x - o.left) / u, y: (p.y - o.top) / u });
}

/**
 * Which of `els` a finger means: the one it is on, or the nearest one within
 * `reach` when it is on no other control and nearer to none. -1 for none.
 */
export function meant(ctx: ActivityCtx, ev: PointerEvent, els: readonly HTMLElement[], reach = NEAR): number {
  const control = ev.target instanceof Element ? ev.target.closest('[data-tap]') : null;
  if (control) return els.indexOf(control as HTMLElement);
  const others = [...ctx.root.querySelectorAll<HTMLElement>('[data-tap]')].filter((e) => !els.includes(e) && !(e as HTMLButtonElement).disabled && getComputedStyle(e).pointerEvents !== 'none');
  const i = nearestBox(rootPoint(ctx, ev, ctx.root), [...els, ...others].map((e) => boxOf(ctx, e)), reach);
  return i < els.length ? i : -1;
}

/** A picture that follows a number smoothly: `to` may be asked again at any moment, and it goes on from where it is. */
export function smooth(scope: Scope, from: number, draw: (v: number) => void): { to(v: number, settle: number): void } {
  let now = from;
  let goal = from;
  let settle = 300;
  let raf = 0;
  let last = 0;
  draw(now);
  scope.add(() => cancelAnimationFrame(raf));
  const frame = (t: number): void => {
    const dt = Math.max(1, Math.min(64, t - last));
    last = t;
    // Nearly there (95%) after `settle`.
    now += (goal - now) * (1 - Math.exp((-3 * dt) / Math.max(1, ms(settle))));
    if (Math.abs(goal - now) < 0.002) now = goal;
    draw(now);
    raf = now === goal ? 0 : requestAnimationFrame(frame);
  };
  return {
    to(v, time) {
      goal = v;
      settle = motion.reduced ? 120 : time;
      if (raf || now === goal || !scope.alive) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
  };
}

/** Pictures follow a tap in this time, and a finger in this one (design ms). */
export const TAP_SETTLE = 340;
export const FINGER_SETTLE = 110;

/** A ring of soft arcs round the button that fills step by step. It shows while a finger covers the work. */
function progressRing(node: HTMLElement, S: number, total: number): (count: number) => void {
  const R = 50;
  const space = total > 1 ? 9 : 0;
  const arc = (i: number): string => {
    if (total === 1) return `<circle r="${R}"/>`;
    const at = (deg: number): string => `${(R * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(-R * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`;
    const [a, b] = [(i * 360) / total + space, ((i + 1) * 360) / total - space];
    return `<path d="M${at(a)}A${R} ${R} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b)}"/>`;
  };
  const arcs = Array.from({ length: total }, (_, i) => arc(i));
  const ring = layer(node, 'act-ring', { x: 0, y: 0, w: S, h: S }, `<svg viewBox="-50 -50 100 100">${arcs.join('')}${arcs.map((a) => `<g class="act-ring-on">${a}</g>`).join('')}</svg>`);
  const on = ring.querySelectorAll<SVGGElement>('.act-ring-on');
  return (count) => on.forEach((g, i) => (g.style.opacity = i < count ? '1' : '0'));
}

/* ---------- The shared help ladder ---------- */

export interface NextThing {
  /** What glows and what the hand taps. */
  el: HTMLElement;
  /** Where exactly the hand taps (root units); default: low on the element. */
  at?: Point;
  /** Do it (the hand's tap). */
  run(): void;
  /** Another way to do it, shown after the tap: the finger goes along these places (offsets from the middle, or from `at` when given). */
  way?: readonly Point[];
  /** How many taps in one go when the game does it (default 1, at most 4). */
  times?: number;
  /** How many taps would finish it, for when nobody is there at all. */
  rest?: number;
}
export interface LadderOpts {
  /** What is still to do; null when there is nothing. Asked afresh each time. */
  next(): NextThing | null;
  idleMs?: number;
  /** Open-ended play: hints and doing it together do not count as "helped". */
  open?: boolean;
}
export interface Ladder {
  /** A child did something: the hand and the glow go, and the wait starts again. */
  touch(): void;
  /** The thing being offered changed (without a child's touch): start the wait again. */
  again(): void;
}

/** @internal Shared by the helpers here and in project.ts. */
export function helpLadder(ctx: ActivityCtx, s: Scope, opts: LadderOpts): Ladder {
  const idle = opts.idleMs ?? HINT_AFTER;
  const inner = innerOf(ctx);
  let help: 0 | 1 | 2 = 0;
  let touches = 0;
  let showing = false;
  let hinted: HTMLElement | null = null;
  let cancelIdle: () => void = () => {};
  let cancelHand: () => void = () => {};

  /** The easiest way, a tap, and then the way with a moving finger. */
  const showHow = (hand: DemoHand, n: NextThing): Promise<void> => {
    const at = n.at ?? aim(ctx.root, n.el, ctx.centreOf(n.el));
    // Round the middle of the thing, beginning on the side where the hand is.
    const c = n.at ?? ctx.centreOf(n.el);
    const side = at.x < c.x ? -1 : 1;
    return hand.tapThenMove(at.x, at.y, (n.way ?? []).map((p) => ({ x: c.x + side * p.x - at.x, y: c.y + p.y - at.y })));
  };
  const unhint = (): void => {
    cancelHand();
    const h = hinted;
    hinted = null;
    if (!h) return;
    h.classList.remove('is-hint');
    // The glow may still be on its way with the teammate's sparkles.
    s.after(900, () => {
      if (hinted !== h) h.classList.remove('is-hint');
    }, 'anim');
  };
  const arm = (wait = help === 2 ? DEMO_NEXT : help === 1 ? DEMO_AFTER : idle): void => {
    cancelIdle();
    if (s.alive) cancelIdle = s.after(patience(ctx, wait), onIdle);
  };

  function onIdle(): void {
    const n = opts.next();
    if (showing) return;
    if (!n) {
      arm(idle);
      return;
    }
    if (!opts.open) ctx.markAssisted();
    if (help === 0) {
      help = 1;
      hinted = n.el;
      ctx.hintAt(n.el);
      const h = n.el;
      const way = n.way;
      cancelHand = handWhenGlowing(ctx, s, n.el, () => hinted !== h || help === 2, way && ((hand) => showHow(hand, n)));
      arm(DEMO_AFTER);
      return;
    }
    if (help === 1 && !opts.open) ctx.caption('together');
    help = 2;
    nobody(ctx);
    showing = true;
    const mark = touches;
    // Two things have been done for them already: nobody is there, so the hand finishes this one in one go.
    const alone = (inner?.alone ?? 0) > 2;
    const times = Math.min(alone ? 12 : 4, Math.max(1, (alone ? n.rest : undefined) ?? n.times ?? 1));
    const at = n.at ?? aim(ctx.root, n.el, ctx.centreOf(n.el));
    let given = 0;
    let ended = false;
    let cancelFallback: () => void = () => {};
    const give = (): void => {
      if (!s.alive || given >= times || touches !== mark) return;
      given += 1;
      unhint();
      n.run();
    };
    const end = (): void => {
      if (ended || !s.alive) return;
      ended = true;
      cancelFallback();
      showing = false;
      arm();
    };
    // Whatever becomes of the hand, what it shows always happens.
    cancelFallback = s.after(DEMO_FALLBACK + 1000 * times, () => {
      while (given < times && touches === mark && s.alive) give();
      end();
    }, 'anim');
    const i = inner;
    const points = Array.from({ length: times }, () => at);
    void (i
      ? i.demoRun(() => i.hand.chain(points, { onPress: give, until: () => touches !== mark || !s.alive }), DEMO_FALLBACK + 1000 * times)
      : ctx.demoAt(at, { onPress: give })
    ).then(end);
  }

  arm();
  intro(ctx, s, () => touches > 0, () => {
    const n = opts.next();
    if (!n) return;
    const at = n.at ?? aim(ctx.root, n.el, ctx.centreOf(n.el));
    gesture(ctx, (hand) => (n.way ? showHow(hand, n) : hand.tap(at.x, at.y)));
  });
  s.add(() => hinted?.classList.remove('is-hint'));

  return {
    touch() {
      touches += 1;
      present(ctx);
      quiet(ctx);
      unhint();
      // Joining in after a demonstration: the game waits patiently again.
      help = help === 2 ? 1 : 0;
      arm();
    },
    again() {
      unhint();
      if (!showing) arm();
    },
  };
}

/* ---------- Things to work on ---------- */

export interface Handy {
  readonly el: HTMLButtonElement;
  /** Steps it takes in all, and how many are done. */
  readonly total: number;
  readonly count: number;
  /** One step (a part-turn, a tap of the hammer, a push, a rub). False when it is already finished. */
  step(at?: Point, dragged?: boolean): boolean;
  /** Bring its tool out (true) or put it away. */
  hold(on: boolean): void;
  /** Finger travel (units, in any direction) that makes one more step (default 80). */
  stride?: number;
  /** This many last steps do themselves, so nobody has to hunt for a final spot. */
  tail?: number;
  /** Steps done so far with a fraction, while a finger works: move the picture along. It never goes down. */
  show?(progress: number): void;
  /** Where the working finger is now (root units): the tool goes along. */
  drag?(at: Point): void;
  /** For the demonstration: where a finger may go (offsets from the middle, or from `at` when given). */
  way?: readonly Point[];
  /** Where the hand taps it (root units), when the middle is not right. */
  at?(): Point;
}

/** Round about: the way a finger turns something. */
export const WAY_ROUND: readonly Point[] = [45, 85, 125, 165, 205, 245, 285, 325, 365, 405].map((a) => ({ x: 27 * Math.cos((a * Math.PI) / 180), y: 27 * Math.sin((a * Math.PI) / 180) }));
/** To and fro: the way a finger rubs. */
export const WAY_RUB: readonly Point[] = [[30, -6], [-24, 4], [32, 10], [-18, 16], [26, 20]].map(([x, y]) => ({ x, y }));

const finish = (node: HTMLElement): void => {
  node.dataset.done = 'true';
};

export interface FastenerOpts {
  /** The middle of the button (root units); the hole sits a little below it. */
  x: number;
  y: number;
  /** The button's size, at least 80 (default 88). */
  size?: number;
  kind?: 'screw' | 'bolt';
  /** 'in' screws it home; 'out' takes it out (it lifts away and leaves the hole). */
  dir?: 'in' | 'out';
  /** Part-turns until it is home (default 3). */
  turns?: number;
  metal?: Metal;
  /** Leave the hole undrawn (the picture under it has its own). */
  noHole?: boolean;
  /** Finished already (a stop that goes on where it was left). */
  done?: boolean;
}

/** Each step turns it this far (degrees). */
const PART_TURN = 120;

/**
 * A screw or a bolt. Every tap turns it a third of the way round and moves it
 * one step in or out; a finger that moves on it turns it as it goes, always the
 * right way round, whichever way the finger goes.
 */
export function makeFastener(ctx: ActivityCtx, parent: HTMLElement, o: FastenerOpts): Handy {
  const S = o.size ?? 88;
  const kind = o.kind ?? 'bolt';
  const dir = o.dir ?? 'in';
  const total = Math.max(1, o.turns ?? 3);
  const metal = o.metal ?? 'silver';
  const node = tapButton(parent, { x: o.x - S / 2, y: o.y - S / 2, w: S, h: S }, 'tool', `act-fastener act-fastener--${kind}`);
  const holeY = S * 0.66;
  const travel = S * 0.34;
  if (!o.noHole) layer(node, '', { x: S * 0.2, y: holeY - S * 0.12, w: S * 0.6, h: S * 0.24 }, holeSvg());
  // The shank goes down behind the hole's front edge: it is cut off there by its box.
  const well = layer(node, 'act-well', { x: S * 0.32, y: -S * 0.5, w: S * 0.36, h: holeY + S * 0.5 + S * 0.03 });
  const shank = layer(well, '', { x: 0, y: S * 0.5 + holeY - S * 0.03, w: S * 0.36, h: S * 0.5 }, shankSvg(metal));
  const rise = layer(node, '', { x: S * 0.17, y: holeY - S * 0.33, w: S * 0.66, h: S * 0.66 });
  const flat = layer(rise, 'act-flat', { x: 0, y: 0, w: S * 0.66, h: S * 0.66 });
  const spin = layer(flat, '', { x: 0, y: 0, w: S * 0.66, h: S * 0.66 }, kind === 'bolt' ? boltHeadSvg(metal) : screwHeadSvg(metal));
  const follow = layer(spin, 'act-toolhold', kind === 'bolt' ? { x: -S * 0.02, y: -S * 0.02, w: S * 1.24, h: S * 0.7 } : { x: 0, y: 0, w: 1, h: 1 }, kind === 'bolt' ? spannerSvg() : '');
  const driver = kind === 'screw' ? layer(rise, 'act-toolhold', { x: S * 0.21, y: -S * 0.62, w: S * 0.24, h: S * 0.95 }, driverSvg()) : null;
  const grip = driver?.querySelector<SVGGElement>('.act-grip') ?? null;

  const ring = progressRing(node, S, total);

  let count = o.done ? total : 0;
  if (o.done) finish(node);
  ring(count);
  const start = kind === 'bolt' ? 0 : 20;
  // One number moves everything: how many steps it is in (or out), with fractions.
  const picture = smooth(ctx.scope, count, (p) => {
    const y = `translateY(${U(-(dir === 'in' ? travel * (1 - p / total) : travel * (p / total)))})`;
    rise.style.transform = y;
    shank.style.transform = y;
    spin.style.transform = `rotate(${(start + (dir === 'in' ? 1 : -1) * PART_TURN * p).toFixed(2)}deg)`;
    if (!grip) return;
    // The driver's handle turns in the hand: its ridges slide across.
    const slid = (p * 24) % 8;
    grip.style.transform = `translateX(${(dir === 'in' ? slid - 8 : -slid).toFixed(2)}px)`;
  });

  const step = (_at?: Point, dragged = false): boolean => {
    if (count >= total) return false;
    count += 1;
    progressed(ctx);
    node.dataset.count = String(count);
    ring(count);
    picture.to(count, dragged ? FINGER_SETTLE : TAP_SETTLE);
    if (count < total) {
      audio.sfx(kind === 'bolt' ? 'ratchet' : 'screw', { step: dir === 'in' ? count : total - count });
      return true;
    }
    finish(node);
    audio.sfx(kind === 'bolt' ? 'ratchet' : 'screw', { step: dir === 'in' ? count : 1 });
    ctx.scope.after(260, () => {
      audio.sfx('seat');
      hold(false);
      if (dir === 'in') {
        const c = ctx.centreOf(node);
        ctx.sparkles({ x: c.x, y: c.y + S * 0.16 }, 4);
      } else {
        // Out it comes: up, and away.
        const up = `translateY(${U(-travel - 16)})`;
        void animate(rise, [{ transform: `translateY(${U(-travel)})`, opacity: 1 }, { transform: up, opacity: 1, offset: 0.55 }, { transform: up, opacity: 0 }], { duration: 560 }, ctx.scope);
        void animate(shank, [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: 560 }, ctx.scope);
      }
    }, 'anim');
    return true;
  };

  function hold(on: boolean): void {
    node.classList.toggle('is-held', on);
  }

  return {
    el: node,
    total,
    get count() {
      return count;
    },
    step,
    hold,
    show: (p) => picture.to(p, FINGER_SETTLE),
    // The down is one step; from there a swipe across the button does the rest.
    stride: 56,
    way: WAY_ROUND,
  };
}

export interface NailOpts {
  /** The middle of the button (root units); the wood's surface is a little below it. */
  x: number;
  y: number;
  size?: number;
  /** Taps until it is in (default 3). */
  taps?: number;
  metal?: Metal;
  /** Finished already (a stop that goes on where it was left). */
  done?: boolean;
}

/** A nail (or a peg). Every tap swings the hammer and it sinks one step. */
export function makeNail(ctx: ActivityCtx, parent: HTMLElement, o: NailOpts): Handy {
  const S = o.size ?? 88;
  const total = Math.max(1, o.taps ?? 3);
  const node = tapButton(parent, { x: o.x - S / 2, y: o.y - S / 2, w: S, h: S }, 'tool', 'act-nail');
  const woodY = S * 0.78;
  const travel = S * 0.42;
  layer(node, '', { x: S * 0.3, y: woodY - S * 0.07, w: S * 0.4, h: S * 0.14 }, holeSvg());
  const well = layer(node, 'act-well', { x: S * 0.3, y: -S * 0.4, w: S * 0.4, h: woodY + S * 0.4 + S * 0.02 });
  const shank = layer(well, '', { x: S * 0.13, y: S * 0.4 + woodY - S * 0.04, w: S * 0.14, h: S * 0.7 }, nailShankSvg(o.metal ?? 'silver'));
  const rise = layer(node, '', { x: S * 0.29, y: woodY - S * 0.13, w: S * 0.42, h: S * 0.2 }, nailHeadSvg(o.metal ?? 'silver'));
  const hammer = layer(rise, 'act-toolhold act-hammer', { x: S * 0.04, y: -S * 0.46, w: S * 0.9, h: S * 0.54 }, hammerSvg());
  hammer.style.transform = 'rotate(20deg)';
  const ring = progressRing(node, S, total);

  let count = o.done ? total : 0;
  if (o.done) finish(node);
  ring(count);
  const place = (duration: number): void => {
    const y = `translateY(${U(-travel * (1 - count / total))})`;
    if (!duration) {
      rise.style.transform = y;
      shank.style.transform = y;
      return;
    }
    void moveTo(rise, y, duration, ctx.scope);
    void moveTo(shank, y, duration, ctx.scope);
  };
  place(0);

  return {
    el: node,
    total,
    get count() {
      return count;
    },
    step() {
      if (count >= total) return false;
      count += 1;
      const n = count;
      progressed(ctx);
      node.dataset.count = String(count);
      ring(count);
      if (n === total) finish(node);
      // Down, tock, and back up.
      void moveTo(hammer, 'rotate(-3deg)', 120, ctx.scope, 'ease-in');
      ctx.scope.after(110, () => {
        audio.sfx('hammer', { step: n });
        place(180);
        if (n === total) {
          audio.sfx('seat');
          const c = ctx.centreOf(node);
          ctx.sparkles({ x: c.x, y: c.y + S * 0.24 }, 4);
        }
        if (n === count) void moveTo(hammer, 'rotate(20deg)', 340, ctx.scope, EASE);
      }, 'anim');
      if (n === total) ctx.scope.after(420, () => node.classList.remove('is-held'), 'anim');
      return true;
    },
    hold(on) {
      node.classList.toggle('is-held', on);
    },
  };
}

export interface PumpOpts {
  /** The button (at least 80 x 100 units). */
  rect: Rect;
  /** Pushes until it is done (default 4). */
  pushes?: number;
  /** Called as the air goes out of each push, with 0..1 of the way: inflate something. */
  onAir?(fraction: number): void;
}

/** A foot pump. Every tap pushes the handle down once and up it comes again. */
export function makePump(ctx: ActivityCtx, parent: HTMLElement, o: PumpOpts): Handy {
  const { w, h } = o.rect;
  const total = Math.max(1, o.pushes ?? 4);
  const node = tapButton(parent, o.rect, 'tool', 'act-pump');
  const handle = layer(node, '', { x: 0, y: 0, w, h }, pumpHandleSvg());
  layer(node, '', { x: 0, y: 0, w, h }, pumpSvg());
  let count = 0;
  return {
    el: node,
    total,
    get count() {
      return count;
    },
    step() {
      if (count >= total) return false;
      count += 1;
      const n = count;
      progressed(ctx);
      node.dataset.count = String(count);
      if (n === total) finish(node);
      audio.sfx('pump', { step: n });
      void moveTo(handle, `translateY(${U(h * 0.24)})`, 200, ctx.scope);
      ctx.scope.after(170, () => {
        o.onAir?.(n / total);
        if (n === total) audio.sfx('seat');
        if (n === count) void moveTo(handle, 'translateY(0)', 320, ctx.scope, EASE);
      }, 'anim');
      return true;
    },
    hold() {},
  };
}

export interface RubOpts {
  /** The button that covers the whole surface. */
  rect: Rect;
  /** Spots to rub away, relative to the rect's top left. */
  spots: ReadonlyArray<{ x: number; y: number; r: number }>;
  /** Rubs each spot needs (default 2, or 1 when there are more than three spots). */
  passes?: number;
  /** What the spots look like. */
  look?: RubLook;
  /** What is in the hand. */
  tool?: 'sander' | 'cloth' | 'brush';
}

/** Sanding, wiping, polishing: every tap, and every bit of a slide, rubs the nearest spot a little cleaner. */
export function makeRub(ctx: ActivityCtx, parent: HTMLElement, o: RubOpts): Handy {
  const passes = Math.max(1, o.passes ?? (o.spots.length > 3 ? 1 : 2));
  const total = o.spots.length * passes;
  const node = tapButton(parent, o.rect, 'tool', 'act-rub');
  const spots = o.spots.map((p, i) => ({
    ...p,
    left: passes,
    el: layer(node, '', { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 }, roughSvg(o.look ?? 'rough', i)),
  }));
  // Bigger than a fingertip, and held a little above it, so it can be seen.
  const T = 74;
  const ABOVE = 20;
  const hand = layer(node, 'act-toolhold', { x: -T / 2, y: -T / 2, w: T, h: T });
  const swing = layer(hand, '', { x: 0, y: 0, w: T, h: T }, rubberSvg(o.tool ?? 'sander'));
  let count = 0;
  const at = (x: number, y: number): string => `translate(${U(x)}, ${U(y)})`;
  hand.style.transform = at(o.rect.w / 2, o.rect.h / 2);
  /** The tool under a finger: above it, and never far off the work. */
  const held = (p: Point): string => at(Math.min(o.rect.w - 8, Math.max(8, p.x - o.rect.x)), Math.min(o.rect.h - 8, Math.max(0, p.y - o.rect.y - ABOVE)));
  const dirty = (): typeof spots => spots.filter((p) => p.left > 0);

  return {
    el: node,
    total,
    get count() {
      return count;
    },
    step(point, dragged) {
      const left = dirty();
      if (left.length === 0) return false;
      const x = point ? point.x - o.rect.x : left[0].x;
      const y = point ? point.y - o.rect.y : left[0].y;
      const spot = left.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
      spot.left -= 1;
      count += 1;
      progressed(ctx);
      node.dataset.count = String(count);
      audio.sfx('sand');
      // The tool goes where the finger is, or helpfully to the spot when a tap lands beside it.
      const near = Math.hypot(spot.x - x, spot.y - y) < spot.r + 26;
      if (!dragged) void moveTo(hand, point && near ? held(point) : at(spot.x, spot.y), 220, ctx.scope);
      if (!motion.reduced) void animate(swing, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(7)})`, offset: 0.3 }, { transform: `translateX(${U(-7)})`, offset: 0.7 }, { transform: 'translateX(0)' }], { duration: 320 }, ctx.scope);
      const o0 = Number(spot.el.style.opacity || 1);
      void animate(spot.el, [{ opacity: o0 }, { opacity: (spot.left / passes) * 0.8 }], { duration: 360 }, ctx.scope);
      if (spot.left === 0) ctx.sparkles({ x: o.rect.x + spot.x, y: o.rect.y + spot.y }, 3);
      if (count >= total) {
        finish(node);
        ctx.scope.after(420, () => node.classList.remove('is-held'), 'anim');
      }
      return true;
    },
    hold(on) {
      node.classList.toggle('is-held', on);
    },
    at() {
      const p = dirty()[0] ?? spots[0];
      return { x: o.rect.x + (p?.x ?? o.rect.w / 2), y: o.rect.y + (p?.y ?? o.rect.h / 2) };
    },
    drag(p) {
      moving.get(hand)?.dispose();
      hand.style.transform = held(p);
    },
    stride: 36,
    tail: total > 3 ? 1 : 0,
    way: WAY_RUB,
  };
}

/* ---------- Working on them ---------- */

export interface WorkOpts {
  /** After every step on one thing. */
  onStep?(item: Handy, n: number): void;
  /** One thing is finished; `k` counts the finished ones (1, 2, 3 ...): a good moment to count aloud. */
  onDone?(item: Handy, k: number): void;
  idleMs?: number;
}

/** Steps on one thing are at least this far apart (design ms): ten fingers landing together are one tap. */
const STEP_GAP = 130;
/** Finger travel for one step, unless the thing says otherwise. */
const STRIDE = 80;
/** A finger that stays down: how long before the work goes on by itself, and how long each step then takes (design ms). */
const HOLD_STILL = 320;
const HOLD_STEP = 640;
/** The last little bits come this far apart when they do themselves. */
const TAIL_GAP = 420;
/** A finger that was down already joins in once it has moved this far (units). */
const JOIN_AFTER = 24;

/** Work on every item, in any order, until all are finished. */
export function workAll(ctx: ActivityCtx, items: readonly Handy[], opts: WorkOpts = {}): Promise<void> {
  return new Promise<void>((resolve) => {
    const s = ctx.scope.child();
    const efforts = new Map<Handy, Effort>(
      items.map((i) => [i, new Effort({ stride: i.stride ?? STRIDE, hold: ms(HOLD_STEP), still: ms(HOLD_STILL), gap: ms(STEP_GAP) })]),
    );
    const effortOf = (i: Handy): Effort => efforts.get(i) as Effort;
    /** The fingers at work: what each is on (null: it finished that and may slide on to the next) and where it is. */
    const fingers = new Map<number, { item: Handy | null; at: Point }>();
    let finished = items.filter((i) => i.count >= i.total).length;
    let current: Handy | null = null;
    let over = false;

    const left = (): Handy[] => items.filter((i) => i.count < i.total);
    const take = (item: Handy | undefined): void => {
      if (!item || current === item) return;
      // Two fingers may work on two things: a tool is put away only when nobody uses it.
      if (current && current.count < current.total && !effortOf(current).touching) current.hold(false);
      current = item;
      item.hold(true);
      ctx.focus(item.at?.() ?? item.el);
    };
    const end = async (): Promise<void> => {
      if (over) return;
      over = true;
      // Let the last one settle before the scene moves on.
      await s.wait(760);
      resolve();
      s.dispose();
    };
    const step = (item: Handy, at: Point | undefined, dragged: boolean): void => {
      if (over || !s.alive || item.count >= item.total) return;
      take(item);
      if (!item.step(at, dragged)) return;
      opts.onStep?.(item, item.count);
      if (item.count < item.total) {
        picture(item);
        const n = item.count;
        if (item.tail && item.total - n <= item.tail) {
          s.after(TAIL_GAP, () => {
            if (item.count === n) step(item, item.at?.(), false);
          }, 'anim');
        }
        return;
      }
      free(item);
      finished += 1;
      opts.onDone?.(item, finished);
      if (finished >= items.length) void end();
      else {
        // The tool moves on to the next one, so what is left is plain to see.
        s.after(520, () => {
          if (!over && current === item) take(left()[0]);
        }, 'anim');
      }
    };

    /** Show the bit of the next step that is done already. */
    const picture = (item: Handy): void => {
      const part = effortOf(item).part;
      if (part > 0 && item.count < item.total) item.show?.(Math.min(item.total, item.count + part));
    };
    /** It is finished: the fingers on it may slide on. */
    function free(item: Handy): void {
      for (const [id, f] of fingers) {
        if (f.item !== item) continue;
        effortOf(item).lift(id);
        f.item = null;
      }
      s.after(300, () => item.el.classList.remove('is-worked'), 'anim');
    }

    /* The clock of the work: it runs only while a finger is down or a quick swipe is still being worked off. */
    let raf = 0;
    let last = 0;
    const frame = (): void => {
      const now = performance.now();
      const dt = Math.min(64, now - last);
      last = now;
      raf = 0;
      let busy = false;
      for (const item of items) {
        const e = effortOf(item);
        if (item.count >= item.total) continue;
        if (!clock.paused) e.rest(dt, now);
        if (e.due(now)) {
          ladder.touch();
          step(item, [...fingers.values()].find((f) => f.item === item)?.at ?? lastPoint.get(item), true);
        }
        picture(item);
        busy ||= item.count < item.total && (e.touching > 0 || e.waiting);
      }
      if (busy && !over && s.alive) run();
    };
    const run = (): void => {
      if (raf || over) return;
      if (last < performance.now() - 100) last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    s.add(() => cancelAnimationFrame(raf));
    const lastPoint = new Map<Handy, Point>();

    if (finished >= items.length) {
      void end();
      return;
    }
    const ladder = helpLadder(ctx, s, {
      idleMs: opts.idleMs,
      next() {
        const item = current && current.count < current.total ? current : left()[0];
        if (!item) return null;
        return { el: item.el, at: item.at?.(), way: item.way, run: () => step(item, item.at?.(), false), times: item.at ? 1 : item.total - item.count, rest: item.total - item.count };
      },
    });
    const workOn = (id: number, item: Handy, at: Point): void => {
      fingers.set(id, { item, at });
      lastPoint.set(item, at);
      effortOf(item).press(id, at, performance.now());
      item.el.classList.add('is-worked');
      ladder.touch();
      run();
    };
    onFingers(ctx.root, {
      down(ev) {
        if (over) return false;
        const open = left();
        const item = open[meant(ctx, ev, open.map((i) => i.el))];
        if (!item) {
          // On one that is finished: it does nothing there, but it may slide on to the next.
          const old = items.find((i) => ev.target instanceof Node && i.el.contains(ev.target));
          if (!old) return false;
          ev.preventDefault();
          fingers.set(ev.pointerId, { item: null, at: rootPoint(ctx, ev, old.el) });
          return true;
        }
        ev.preventDefault();
        const at = rootPoint(ctx, ev, item.el);
        workOn(ev.pointerId, item, at);
        if (effortOf(item).tap(performance.now())) step(item, at, false);
        return true;
      },
      move(ev, path) {
        const f = fingers.get(ev.pointerId);
        if (!f || over) return;
        const place = toRoot(ctx);
        const now = performance.now();
        for (const p of path) {
          f.at = place(p);
          if (f.item) effortOf(f.item).move(ev.pointerId, f.at, now);
        }
        if (f.item) {
          lastPoint.set(f.item, f.at);
          f.item.drag?.(f.at);
          run();
          return;
        }
        // Done with that one: whatever it slides over next is worked on too.
        const open = left();
        const next = open[nearestBox(f.at, open.map((i) => boxOf(ctx, i.el)), SLIDE_NEAR)];
        if (next) workOn(ev.pointerId, next, f.at);
      },
      up(id) {
        const f = fingers.get(id);
        fingers.delete(id);
        const item = f?.item;
        if (!item) return;
        const e = effortOf(item);
        e.lift(id);
        s.after(300, () => {
          if (!e.touching) item.el.classList.remove('is-worked');
        }, 'anim');
        if (current !== item && !e.touching && item.count < item.total) item.hold(false);
      },
      // Still down from the step before: it joins in when it moves, unless it began on some other control.
      join(ev) {
        if (over || (ev.target instanceof Element && (!ctx.root.contains(ev.target) || ev.target.closest('[data-tap]')))) return false;
        const at = rootPoint(ctx, ev, ctx.root);
        const from = roaming.get(ev.pointerId);
        if (!from) roaming.set(ev.pointerId, at);
        if (!from || Math.hypot(at.x - from.x, at.y - from.y) < JOIN_AFTER) return false;
        fingers.set(ev.pointerId, { item: null, at });
        return true;
      },
    }, s);
    const roaming = new Map<number, Point>();
    s.listen(window, 'pointerdown', (ev: PointerEvent) => roaming.delete(ev.pointerId), { capture: true });
    for (const item of items) {
      onKey(item.el, () => {
        ladder.touch();
        if (item.count < item.total && effortOf(item).tap(performance.now())) step(item, undefined, false);
      }, s);
    }
    take(left()[0]);
    for (const e of goLive(ctx, s, items.map((i) => i.el))) {
      const item = items.find((i) => i.el === e.el);
      if (item) {
        ladder.touch();
        step(item, e.point, false);
      }
    }
  });
}

/* ---------- Fitting parts ---------- */

export interface Part {
  el: HTMLButtonElement;
  from: Rect;
  /** Where it goes (root units). A function is asked when the part is taken: the next free place, for example. */
  to: Rect | (() => Rect);
}

export interface PartOpts {
  /** Where it lies waiting: the button, at least 80 x 80. */
  rect: Rect;
  /** Where the picture ends up (same shape as `rect`; it is scaled to this width). */
  to: Rect | (() => Rect);
  markup: string;
  cls?: string;
}

/** A loose part in a tray. Use `cls: 'act-part--bare'` for one without its paper tile. */
export function makePart(parent: HTMLElement, o: PartOpts): Part {
  return { el: tapButton(parent, o.rect, 'part', `act-part ${o.cls ?? ''}`, `<div class="act-part-art">${o.markup}</div>`), from: o.rect, to: o.to };
}

export interface FitOpts {
  /** How many must be fitted (default: all of them). */
  need?: number;
  /** Runs when a part has landed in its place. */
  onFit?(part: Part, n: number): void;
  idleMs?: number;
}

/** A finger this close beside a waiting part takes it. */
const PART_NEAR = 36;
/** A finger that stays down this long without moving sends the part off (design ms). */
const STAY = 420;

/**
 * Tap a part and it goes to its place. Dragging it works too, and so does a
 * flick: wherever it is let go, or lost, it goes on to its place by itself.
 */
export function fitParts(ctx: ActivityCtx, parts: readonly Part[], opts: FitOpts = {}): Promise<void> {
  return new Promise<void>((resolve) => {
    const s = ctx.scope.child();
    const need = Math.min(opts.need ?? parts.length, parts.length);
    const taken = new Set<Part>();
    let landed = 0;
    if (need === 0) {
      resolve();
      return;
    }
    const placeOf = new Map<Part, Rect>();
    const target = (p: Part): Rect => {
      let r = placeOf.get(p);
      if (!r) {
        r = typeof p.to === 'function' ? p.to() : p.to;
        placeOf.set(p, r);
      }
      return r;
    };
    const home = (p: Part): string => {
      const t = target(p);
      const dx = t.x + t.w / 2 - (p.from.x + p.from.w / 2);
      const dy = t.y + t.h / 2 - (p.from.y + p.from.h / 2);
      return `translate(${U(dx)}, ${U(dy)}) scale(${(t.w / p.from.w).toFixed(4)})`;
    };
    const next = (): Part | undefined => parts.find((p) => !taken.has(p));

    /** The parts in somebody's hand: let go of one without sending it. */
    const inHand = new Map<Part, () => void>();

    const send = async (p: Part): Promise<void> => {
      if (taken.has(p) || taken.size >= need || !s.alive) return;
      taken.add(p);
      inHand.delete(p);
      // That was the last one needed: one still in another hand goes back to wait.
      if (taken.size >= need) for (const back of [...inHand.values()]) back();
      finish(p.el);
      progressed(ctx);
      p.el.classList.remove('is-lifted', 'is-carried');
      p.el.classList.add('is-going');
      await moveTo(p.el, home(p), 460, s, EASE);
      audio.sfx('fit');
      const t = target(p);
      ctx.sparkles({ x: t.x + t.w / 2, y: t.y + t.h / 2 }, 4);
      landed += 1;
      opts.onFit?.(p, landed);
      if (landed < need) {
        const n = next();
        if (n) ctx.focus(n.el);
        return;
      }
      await s.wait(520);
      resolve();
      s.dispose();
    };

    const ladder = helpLadder(ctx, s, {
      idleMs: opts.idleMs,
      next() {
        const p = taken.size < need ? next() : undefined;
        return p ? { el: p.el, run: () => void send(p) } : null;
      },
    });

    /** The finger on each part, and where it took hold (screen pixels). */
    const carrying = new Map<number, { part: Part; x: number; y: number; dragging: boolean; cancelGo: () => void }>();
    onFingers(ctx.root, {
      down(ev) {
        if (taken.size >= need) return false;
        const open = parts.filter((p) => !taken.has(p) && p.el.dataset.used !== 'true');
        const part = open[meant(ctx, ev, open.map((p) => p.el), PART_NEAR)];
        if (!part) return false;
        ev.preventDefault();
        ladder.touch();
        // A second finger or a palm on a part already in hand changes nothing.
        if (inHand.has(part)) return false;
        const id = ev.pointerId;
        audio.sfx('tap');
        part.el.classList.add('is-lifted');
        const c = {
          part,
          x: ev.clientX,
          y: ev.clientY,
          dragging: false,
          // A finger that simply stays down is a tap too: off it goes.
          cancelGo: s.after(STAY, () => {
            if (carrying.delete(id)) void send(part);
          }, 'anim'),
        };
        carrying.set(id, c);
        inHand.set(part, () => {
          c.cancelGo();
          carrying.delete(id);
          inHand.delete(part);
          part.el.classList.remove('is-lifted', 'is-carried');
          void moveTo(part.el, 'translate(0, 0)', 480, ctx.scope, EASE);
        });
        return true;
      },
      move(ev) {
        const c = carrying.get(ev.pointerId);
        if (!c) return;
        const u = ctx.root.getBoundingClientRect().width / FIELD.w || 1;
        const [x, y] = [(ev.clientX - c.x) / u, (ev.clientY - c.y) / u];
        if (!c.dragging) {
          if (Math.hypot(x, y) < 10) return;
          c.dragging = true;
          c.cancelGo();
          moving.get(c.part.el)?.dispose();
          // Held above the finger, so it can be seen.
          c.part.el.classList.add('is-carried');
        }
        c.part.el.style.transform = `translate(${U(x)}, ${U(y)})`;
      },
      // Let go here, there or anywhere, or taken away by the phone: it goes to its place.
      up(id) {
        const c = carrying.get(id);
        if (!c) return;
        c.cancelGo();
        carrying.delete(id);
        ladder.touch();
        void send(c.part);
      },
    }, s);
    for (const p of parts) {
      onKey(p.el, () => {
        ladder.touch();
        void send(p);
      }, s);
    }
    const first = next();
    if (first) ctx.focus(first.el);
    for (const e of goLive(ctx, s, parts.map((p) => p.el))) {
      const p = parts.find((x) => x.el === e.el);
      if (p) {
        ladder.touch();
        void send(p);
      }
    }
  });
}

/* ---------- Painting ---------- */

/** A round colour, cloth or paper to pick up (at least 80 units). */
export function makeSwatch(parent: HTMLElement, r: Rect, markup: string, cls = ''): HTMLButtonElement {
  return tapButton(parent, r, 'swatch', `act-swatch ${cls}`, `<div class="act-swatch-art">${markup}</div>`);
}

/** A tappable region over the picture (at least 80 units). It shows nothing itself except the glow. */
export function makeRegion(parent: HTMLElement, r: Rect, cls = '', markup = ''): HTMLButtonElement {
  const b = tapButton(parent, r, 'region', `act-region ${cls}`, markup);
  b.dataset.filled = 'false';
  return b;
}

/** A colour let go on another one within this distance (units) was only a slip. */
const SLIP = 80;

export interface CarryOpts {
  /** The picture that goes along above the finger. */
  art(): string;
  /** The finger came down (or a key was pressed): this one is in the hand now. */
  take(): void;
  /** The place a finger at this point means. */
  target(at: Point, from: Point): Rect;
  /** It was let go over that place, or on the way there, or flicked towards it. */
  drop(at: Point, from: Point): void;
}

/**
 * A swatch can be tapped, and it can also be carried over with a finger. It
 * need not get all the way there; a carry that goes nowhere simply picks it.
 */
export function carrySwatch(ctx: ActivityCtx, s: Scope, b: HTMLElement, o: CarryOpts): void {
  let from: Point = { x: 0, y: 0 };
  let at = from;
  let drop: HTMLElement | null = null;
  s.add(() => drop?.remove());
  onDrag(b, {
    onDown(ev) {
      ev.preventDefault();
      at = from = rootPoint(ctx, ev, b);
      o.take();
    },
    onMove(ev) {
      at = rootPoint(ctx, ev, b);
      if (!drop) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < 16) return;
        drop = sprite(o.art(), 54, 54, 0.5, 0.9);
        drop.classList.add('act-carry');
        ctx.root.append(drop);
      }
      drop.style.transform = `translate(${U(at.x)}, ${U(at.y)})`;
    },
    onUp(ev) {
      if (!drop) return;
      drop.remove();
      drop = null;
      // The other swatches often lie on the way: only a short slip onto one of them was not meant for the picture.
      const slip = Math.hypot(at.x - from.x, at.y - from.y) < SLIP && ev !== null && !!document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-tap="swatch"], [data-tap="done"]');
      if (!slip && carriedOver(from, at, o.target(at, from))) o.drop(at, from);
    },
  }, s);
  onKey(b, () => o.take(), s);
}

export interface PaintOpts<V> {
  swatches: ReadonlyArray<{ el: HTMLButtonElement; value: V }>;
  /** `paint` redraws the region at once in the given colour or cloth. */
  regions: ReadonlyArray<{ el: HTMLButtonElement; paint(value: V): void }>;
  /** Which swatch is in the hand at first (default: one by the seed), so a tap on a region works straight away. */
  start?: number;
  onPick?(value: V, index: number): void;
  onPaint?(region: number, value: V): void;
  /** What a stroke sounds like: 'brush' for paint, 'rustle' for cloth. */
  sound?: SfxName;
}
export interface Painter {
  /** Every region has been filled at least once. */
  full(): boolean;
  filled(): number;
  /** The next thing to do, for `openMaking`. */
  next(): NextThing | null;
  /** Take a swatch in hand, as a tap on it would (for a demonstration that shows more than one). */
  pick(i: number): void;
}

/**
 * Pick a colour (or cloth), tap a region: it fills. Sliding over regions and
 * carrying a colour over work too. Any order, any number of times, change your
 * mind freely. Give it the `touch` of an `openMaking`,
 * which provides the help and the done button.
 */
export function paintRegions<V>(ctx: ActivityCtx, s: Scope, touch: () => void, o: PaintOpts<V>): Painter {
  let hand = Math.min(o.swatches.length - 1, Math.max(0, o.start ?? ctx.rng.int(0, o.swatches.length - 1)));
  const done = new Set<number>();
  const paintedAt = new Map<number, number>();
  const pick = (i: number): void => {
    hand = i;
    o.swatches.forEach((w, k) => {
      w.el.dataset.picked = k === i ? 'true' : 'false';
    });
    o.onPick?.(o.swatches[i].value, i);
  };
  const fill = (r: number, value: V): void => {
    const region = o.regions[r];
    const now = performance.now();
    if (now - (paintedAt.get(r) ?? -Infinity) < ms(110)) return;
    paintedAt.set(r, now);
    region.paint(value);
    region.el.dataset.filled = 'true';
    done.add(r);
    progressed(ctx);
    audio.sfx(o.sound ?? 'brush', { step: (hand % 7) + 1 });
    ctx.focus(region.el);
    o.onPaint?.(r, value);
  };
  const take = (i: number): void => {
    touch();
    if (hand !== i) audio.sfx('tap');
    void press(o.swatches[i].el, s);
    pick(i);
  };
  const paint = (i: number): void => {
    touch();
    fill(i, o.swatches[hand].value);
  };
  const aimedAt = (at: Point, from: Point): number => carriedTo(from, at, o.regions.map((r) => boxOf(ctx, r.el)), o.regions.map((_, i) => !done.has(i)));
  o.swatches.forEach((w, i) =>
    carrySwatch(ctx, s, w.el, {
      art: () => w.el.firstElementChild?.innerHTML ?? '',
      take: () => take(i),
      target: (at, from) => boxOf(ctx, o.regions[aimedAt(at, from)].el),
      drop(at, from) {
        touch();
        fill(aimedAt(at, from), w.value);
      },
    }),
  );
  o.regions.forEach((r, i) => onKey(r.el, () => paint(i), s));

  /** A sliding brush colours what has no colour yet; only a new touch changes something that was chosen already. */
  const brushes = new Map<number, { boxes: Rect[]; on: number }>();
  onFingers(ctx.root, {
    down(ev) {
      const swatches = o.swatches.map((w) => w.el);
      const regions = o.regions.map((r) => r.el);
      const i = meant(ctx, ev, [...swatches, ...regions]);
      if (i < 0) return false;
      if (i < swatches.length) {
        // Right on it, the swatch answers for itself.
        if (!swatches[i].contains(ev.target as Node)) take(i);
        return false;
      }
      ev.preventDefault();
      const on = i - swatches.length;
      brushes.set(ev.pointerId, { boxes: regions.map((r) => boxOf(ctx, r)), on });
      paint(on);
      return true;
    },
    move(ev, path) {
      const f = brushes.get(ev.pointerId);
      if (!f) return;
      const place = toRoot(ctx);
      for (const p of path) {
        const i = nearestBox(place(p), f.boxes, 0);
        if (i < 0 || i === f.on) continue;
        f.on = i;
        if (!done.has(i)) paint(i);
      }
    },
    up: (id) => void brushes.delete(id),
  }, s);
  if (o.swatches.length) pick(hand);
  return {
    full: () => done.size >= o.regions.length,
    filled: () => done.size,
    pick,
    next() {
      const r = o.regions.findIndex((_, i) => !done.has(i));
      if (r < 0) return null;
      return {
        el: o.regions[r].el,
        at: ctx.centreOf(o.regions[r].el),
        run: () => fill(r, o.swatches[hand].value),
      };
    },
  };
}
