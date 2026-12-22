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
 *  - A tap always does it. Turning or dragging with a finger is a second way
 *    to do the same thing; doing it "wrongly" is never punished.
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
import { el, U } from '../core/dom';
import { onDrag, onTap } from '../core/input';
import { ms, Scope } from '../core/time';
import { press } from '../ui/fx';
import { FIELD, type Rect } from '../world/layout';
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

/** Screen pixels per unit. */
const unit = (ctx: ActivityCtx): number => ctx.root.getBoundingClientRect().width / FIELD.w || 1;

/* ---------- The shared help ladder ---------- */

export interface NextThing {
  /** What glows and what the hand taps. */
  el: HTMLElement;
  /** Where exactly the hand taps (root units); default: low on the element. */
  at?: Point;
  /** Do it (the hand's tap). */
  run(): void;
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
      cancelHand = handWhenGlowing(ctx, s, n.el, () => hinted !== h || help === 2);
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
    gesture(ctx, (hand) => hand.tap(at.x, at.y));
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
  /** The optional finger way: call `stepped` for every step a drag has made. */
  follow?(s: Scope, stepped: (at?: Point) => void): void;
  /** Where the hand taps it (root units), when the middle is not right. */
  at?(): Point;
}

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
  /** Part-turns until it is home (default 4). */
  turns?: number;
  metal?: Metal;
  /** Leave the hole undrawn (the picture under it has its own). */
  noHole?: boolean;
  /** Finished already (a stop that goes on where it was left). */
  done?: boolean;
}

/** Each tap turns it this far (degrees); a finger must turn as far for one step. */
const PART_TURN = 90;

/**
 * A screw or a bolt. Every tap turns it a quarter turn and moves it one step in
 * or out; going round with a finger does the same, whichever way it goes round.
 */
export function makeFastener(ctx: ActivityCtx, parent: HTMLElement, o: FastenerOpts): Handy {
  const S = o.size ?? 88;
  const kind = o.kind ?? 'bolt';
  const dir = o.dir ?? 'in';
  const total = Math.max(1, o.turns ?? 4);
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

  let count = o.done ? total : 0;
  if (o.done) finish(node);
  let angle = kind === 'bolt' ? 0 : 20;
  const lift = (n: number): number => (dir === 'in' ? travel * (1 - n / total) : travel * (n / total));
  const place = (duration: number): void => {
    const y = `translateY(${U(-lift(count))})`;
    if (duration === 0) {
      rise.style.transform = y;
      shank.style.transform = y;
      return;
    }
    void moveTo(rise, y, duration, ctx.scope);
    void moveTo(shank, y, duration, ctx.scope);
  };
  place(0);
  spin.style.transform = `rotate(${angle}deg)`;

  const step = (_at?: Point, dragged = false): boolean => {
    if (count >= total) return false;
    count += 1;
    progressed(ctx);
    node.dataset.count = String(count);
    if (!dragged) {
      angle += dir === 'in' ? PART_TURN : -PART_TURN;
      void moveTo(spin, `rotate(${angle}deg)`, 340, ctx.scope);
    }
    place(340);
    if (grip) {
      // The driver's handle turns in the hand: its ridges slide across.
      const g = grip as unknown as HTMLElement;
      g.style.transform = 'translateX(0)';
      void animate(g, [{ transform: `translateX(${dir === 'in' ? -8 : 8}px)` }, { transform: 'translateX(0px)' }], { duration: 340 }, ctx.scope);
    }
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
    follow(s, stepped) {
      let last = 0;
      let turned = 0;
      let ready = false;
      const angleOf = (ev: PointerEvent): number | null => {
        const r = node.getBoundingClientRect();
        const dx = ev.clientX - (r.left + r.width / 2);
        const dy = ev.clientY - (r.top + r.height / 2);
        // Right in the middle a finger has no direction.
        return Math.hypot(dx, dy) < r.width * 0.16 ? null : (Math.atan2(dy, dx) * 180) / Math.PI;
      };
      onDrag(node, {
        onDown(ev) {
          const a = angleOf(ev);
          ready = a !== null;
          last = a ?? 0;
          turned = 0;
        },
        onMove(ev) {
          if (count >= total) return;
          const a = angleOf(ev);
          if (a === null) return;
          if (!ready) {
            ready = true;
            last = a;
            return;
          }
          const d = ((a - last + 540) % 360) - 180;
          last = a;
          turned += d;
          // It goes with the finger.
          moving.get(spin)?.dispose();
          angle += d;
          spin.style.transform = `rotate(${angle}deg)`;
          if (Math.abs(turned) >= PART_TURN * 0.8) {
            turned = 0;
            stepped();
          }
        },
      }, s);
    },
  };
}

export interface NailOpts {
  /** The middle of the button (root units); the wood's surface is a little below it. */
  x: number;
  y: number;
  size?: number;
  /** Taps until it is in (default 4). */
  taps?: number;
  metal?: Metal;
  /** Finished already (a stop that goes on where it was left). */
  done?: boolean;
}

/** A nail (or a peg). Every tap swings the hammer and it sinks one step. */
export function makeNail(ctx: ActivityCtx, parent: HTMLElement, o: NailOpts): Handy {
  const S = o.size ?? 88;
  const total = Math.max(1, o.taps ?? 4);
  const node = tapButton(parent, { x: o.x - S / 2, y: o.y - S / 2, w: S, h: S }, 'tool', 'act-nail');
  const woodY = S * 0.78;
  const travel = S * 0.42;
  layer(node, '', { x: S * 0.3, y: woodY - S * 0.07, w: S * 0.4, h: S * 0.14 }, holeSvg());
  const well = layer(node, 'act-well', { x: S * 0.3, y: -S * 0.4, w: S * 0.4, h: woodY + S * 0.4 + S * 0.02 });
  const shank = layer(well, '', { x: S * 0.13, y: S * 0.4 + woodY - S * 0.04, w: S * 0.14, h: S * 0.7 }, nailShankSvg(o.metal ?? 'silver'));
  const rise = layer(node, '', { x: S * 0.29, y: woodY - S * 0.13, w: S * 0.42, h: S * 0.2 }, nailHeadSvg(o.metal ?? 'silver'));
  const hammer = layer(rise, 'act-toolhold act-hammer', { x: S * 0.04, y: -S * 0.46, w: S * 0.9, h: S * 0.54 }, hammerSvg());
  hammer.style.transform = 'rotate(20deg)';

  let count = o.done ? total : 0;
  if (o.done) finish(node);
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
  /** Pushes until it is done (default 5). */
  pushes?: number;
  /** Called as the air goes out of each push, with 0..1 of the way: inflate something. */
  onAir?(fraction: number): void;
}

/** A foot pump. Every tap pushes the handle down once and up it comes again. */
export function makePump(ctx: ActivityCtx, parent: HTMLElement, o: PumpOpts): Handy {
  const { w, h } = o.rect;
  const total = Math.max(1, o.pushes ?? 5);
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
  /** Rubs each spot needs (default 2). */
  passes?: number;
  /** What the spots look like. */
  look?: RubLook;
  /** What is in the hand. */
  tool?: 'sander' | 'cloth' | 'brush';
}

/** Sanding, wiping, polishing: every tap (or slide) rubs the nearest spot a little cleaner. */
export function makeRub(ctx: ActivityCtx, parent: HTMLElement, o: RubOpts): Handy {
  const passes = Math.max(1, o.passes ?? 2);
  const total = o.spots.length * passes;
  const node = tapButton(parent, o.rect, 'tool', 'act-rub');
  const spots = o.spots.map((p, i) => ({
    ...p,
    left: passes,
    el: layer(node, '', { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 }, roughSvg(o.look ?? 'rough', i)),
  }));
  const T = 58;
  const hand = layer(node, 'act-toolhold', { x: -T / 2, y: -T / 2, w: T, h: T });
  const swing = layer(hand, '', { x: 0, y: 0, w: T, h: T }, rubberSvg(o.tool ?? 'sander'));
  let count = 0;
  const at = (x: number, y: number): string => `translate(${U(x)}, ${U(y)})`;
  hand.style.transform = at(o.rect.w / 2, o.rect.h / 2);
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
      void moveTo(hand, at(dragged || near ? x : spot.x, dragged || near ? y : spot.y), dragged ? 90 : 220, ctx.scope);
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
    follow(s, stepped) {
      let from: Point | null = null;
      onDrag(node, {
        onDown(ev) {
          from = rootPoint(ctx, ev, node);
        },
        onMove(ev) {
          const p = rootPoint(ctx, ev, node);
          if (!from || Math.hypot(p.x - from.x, p.y - from.y) < 30) return;
          from = p;
          stepped(p);
        },
      }, s);
    },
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

/** Work on every item, in any order, until all are finished. */
export function workAll(ctx: ActivityCtx, items: readonly Handy[], opts: WorkOpts = {}): Promise<void> {
  return new Promise<void>((resolve) => {
    const s = ctx.scope.child();
    const lastAt = new Map<Handy, number>();
    let finished = items.filter((i) => i.count >= i.total).length;
    let current: Handy | null = null;
    let over = false;

    const left = (): Handy[] => items.filter((i) => i.count < i.total);
    const take = (item: Handy | undefined): void => {
      if (!item || current === item) return;
      if (current && current.count < current.total) current.hold(false);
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
      lastAt.set(item, performance.now());
      opts.onStep?.(item, item.count);
      if (item.count < item.total) return;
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

    if (finished >= items.length) {
      void end();
      return;
    }
    const ladder = helpLadder(ctx, s, {
      idleMs: opts.idleMs,
      next() {
        const item = current && current.count < current.total ? current : left()[0];
        if (!item) return null;
        return { el: item.el, at: item.at?.(), run: () => step(item, item.at?.(), false), times: item.at ? 1 : item.total - item.count, rest: item.total - item.count };
      },
    });
    for (const item of items) {
      onTap(item.el, (ev) => {
        if (over || item.count >= item.total) return;
        ladder.touch();
        if (performance.now() - (lastAt.get(item) ?? -Infinity) < ms(STEP_GAP)) return;
        step(item, rootPoint(ctx, ev, item.el), false);
      }, s);
      item.follow?.(s, (at) => {
        ladder.touch();
        step(item, at, true);
      });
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
  /** How close (units) a dragged part must be let go to its place (default 80: generous). */
  snap?: number;
  idleMs?: number;
}

/**
 * Tap a part and it goes to its place. Dragging it there works too: anywhere
 * near is near enough, and let go elsewhere it glides back to wait.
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

    const send = async (p: Part): Promise<void> => {
      if (taken.has(p) || taken.size >= need || !s.alive) return;
      taken.add(p);
      finish(p.el);
      progressed(ctx);
      p.el.classList.remove('is-lifted');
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

    for (const p of parts) {
      let start: PointerEvent | null = null;
      let dragging = false;
      let where: Point = { x: 0, y: 0 };
      let cancelGo: () => void = () => {};
      const drop = (): void => {
        cancelGo();
        if (!start) return;
        start = null;
        if (taken.has(p)) return;
        if (!dragging) {
          void send(p);
          return;
        }
        dragging = false;
        const t = target(p);
        const cx = p.from.x + p.from.w / 2 + where.x;
        const cy = p.from.y + p.from.h / 2 + where.y;
        const reach = opts.snap ?? 80;
        const dx = Math.max(0, Math.abs(cx - (t.x + t.w / 2)) - t.w / 2);
        const dy = Math.max(0, Math.abs(cy - (t.y + t.h / 2)) - t.h / 2);
        if (Math.hypot(dx, dy) <= reach) {
          void send(p);
          return;
        }
        // Not near its place: it goes back to wait, unhurried. Nothing was wrong.
        placeOf.delete(p);
        p.el.classList.remove('is-lifted');
        audio.sfx('rustle', { gain: 0.6 });
        void moveTo(p.el, 'translate(0, 0)', 480, s, EASE);
      };
      onDrag(p.el, {
        onDown(ev) {
          if (taken.has(p) || taken.size >= need) return;
          ladder.touch();
          start = ev;
          dragging = false;
          where = { x: 0, y: 0 };
          audio.sfx('tap');
          p.el.classList.add('is-lifted');
          // A finger that simply stays down is a tap too: off it goes.
          cancelGo = s.after(240, () => {
            if (start && !dragging) drop();
          }, 'anim');
        },
        onMove(ev) {
          if (!start || taken.has(p)) return;
          const u = unit(ctx);
          const x = (ev.clientX - start.clientX) / u;
          const y = (ev.clientY - start.clientY) / u;
          if (!dragging && Math.hypot(x, y) < 10) return;
          if (!dragging) {
            dragging = true;
            cancelGo();
            moving.get(p.el)?.dispose();
          }
          where = { x, y };
          p.el.style.transform = `translate(${U(x)}, ${U(y)})`;
        },
        onUp: drop,
      }, s);
      // Keyboard only: pointer taps are handled above, where they may become a drag.
      s.listen(p.el, 'keydown', (ev: KeyboardEvent) => {
        if (ev.repeat || (ev.key !== 'Enter' && ev.key !== ' ')) return;
        ev.preventDefault();
        ladder.touch();
        void send(p);
      });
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
 * Pick a colour (or cloth), tap a region: it fills. Any order, any number of
 * times, change your mind freely. Give it the `touch` of an `openMaking`,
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
  o.swatches.forEach((w, i) =>
    onTap(w.el, () => {
      touch();
      if (hand !== i) audio.sfx('tap');
      void press(w.el, s);
      pick(i);
    }, s),
  );
  o.regions.forEach((r, i) =>
    onTap(r.el, () => {
      touch();
      fill(i, o.swatches[hand].value);
    }, s),
  );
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
