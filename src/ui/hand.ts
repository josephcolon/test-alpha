/**
 * The demonstration hand: it shows what to tap, so nothing depends on reading
 * or on sound. One shared hand so it looks and moves the same in every scene.
 *
 * It hangs from its fingertip towards the middle of the field: down and to the
 * right on the left half, mirrored on the right half, so it never leaves the
 * field and never covers the thing beside the point it taps.
 */
import { HAND, handSvg } from '../art';
import { animate, EASE, motion } from '../core/anim';
import { el, sprite, U } from '../core/dom';
import { FIELD_H, FIELD_W, stage } from '../core/stage';
import type { Scope } from '../core/time';

export interface Point {
  x: number;
  y: number;
}

export interface TapOpts {
  /** Called at the moment the fingertip presses down (to make the demonstrated thing happen under the finger). */
  onPress?: () => void;
}

export interface DemoHand {
  /**
   * One demonstration tap at a point (design units, relative to the layer).
   * Resolves when the hand has gone again, or when it is cut short by `stop()`
   * or by the next gesture (while the hand itself lives), so nothing waiting
   * on a demonstration is ever stranded. (`tap`, `sweep` and `hold` alike.)
   */
  tap(x: number, y: number, opts?: TapOpts): Promise<void>;
  /**
   * "One of these": the hand glides over the points in turn, dipping a little
   * at each, without pressing. Shows where to tap without giving the answer away.
   */
  sweep(points: Point[]): Promise<void>;
  /**
   * Several taps in one go: the hand arrives once, presses each point in turn
   * (calling `onPress(i)` under the finger) and leaves. `until()` returning
   * true ends it early, gently. Same settling as `tap`.
   */
  chain(points: Point[], opts?: { onPress?: (i: number) => void; until?: () => boolean }): Promise<void>;
  /**
   * The easiest way first, then the other one: a tap at (x, y), and then the
   * finger stays down and goes along `way` (offsets from there, closed or not).
   */
  tapThenMove(x: number, y: number, way: readonly Point[]): Promise<void>;
  /** "Press and keep holding": the hand presses at a point and stays down for `holdMs` (design ms). */
  hold(x: number, y: number, holdMs?: number): Promise<void>;
  /**
   * Keep demonstrating at the point `where()` returns (null skips a round):
   * first after `firstMs` of idle time, then every `everyMs`.
   */
  loop(where: () => Point | null, opts?: { firstMs?: number; everyMs?: number }): void;
  /** Stop looping and hide the hand. */
  stop(): void;
}

/** Keep this much of the field clear between the hand and the field's edge. */
const EDGE = 4;

/**
 * Which way the hand hangs from its fingertip. On the left half of the field
 * it hangs down and to the right (towards the middle); on the right half it is
 * mirrored and hangs down and to the left, so it never leaves the field and
 * both players see the same gesture. If the usual way would still cross an
 * edge, it hangs the other way. `fieldX` is the fingertip in field units.
 */
export function handFlip(fieldX: number): boolean {
  const reach = HAND.w - HAND.tipX; // how far the drawing reaches past the tip, on the side it hangs
  const flip = fieldX > FIELD_W / 2;
  if (!flip && fieldX + reach > FIELD_W - EDGE) return true;
  if (flip && fieldX - reach < EDGE) return false;
  return flip;
}

/** A few points on the hand's outline, relative to the fingertip, unmirrored and upright. */
const OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [-12, 50],
  [-2, 62],
  [20, 63],
  [34, 54],
  [38, 30],
];

/**
 * How far (degrees) the hand leans over sideways so that it stays above the
 * field's bottom edge when the fingertip is low: 0 when it fits upright.
 */
export function handLean(fieldY: number): number {
  const room = FIELD_H - EDGE - fieldY;
  for (let deg = 0; deg <= 80; deg += 5) {
    const a = (deg * Math.PI) / 180;
    const low = Math.max(...OUTLINE.map(([x, y]) => y * Math.cos(a) - x * Math.sin(a)));
    if (low <= room) return deg;
  }
  return 80;
}

/** The hand's transform: tip at (x, y), mirrored or not, leaning sideways by `lean` degrees (away from its finger). */
function pose(x: number, y: number, scale: number, flip: boolean, lean: number): string {
  const r = lean ? ` rotate(${flip ? lean : -lean}deg)` : '';
  return `translate(${U(x)}, ${U(y)})${r} scale(${flip ? -scale : scale}, ${scale})`;
}

/** Create a hand inside `layer` (an element whose top-left is the origin of the coordinates you will pass). */
export function createDemoHand(layer: HTMLElement, scope: Scope): DemoHand {
  const hand = sprite(handSvg(), HAND.w, HAND.h, HAND.tipX / HAND.w, HAND.tipY / HAND.h);
  hand.classList.add('rh-hand');
  hand.style.opacity = '0';
  hand.style.zIndex = '5';
  const ring = el('div', { class: 'rh-hand-ring' });
  ring.style.cssText =
    `position:absolute;left:0;top:0;width:${U(44)};height:${U(44)};margin:${U(-22)} 0 0 ${U(-22)};` +
    'border-radius:50%;border:0.4rem solid var(--gold);opacity:0;pointer-events:none;will-change:transform;z-index:4;';
  layer.append(ring, hand);
  scope.add(() => {
    hand.remove();
    ring.remove();
  });

  let run: Scope | null = null;

  /** A point in layer units -> field units (the hand may live in a panel, not only in a full-field layer). */
  const fieldX = (x: number): number => {
    const f = stage.field;
    if (!f || !layer.isConnected) return x;
    const u = stage.u || 1;
    return x + (layer.getBoundingClientRect().left - f.getBoundingClientRect().left) / u;
  };

  const fieldY = (y: number): number => {
    const f = stage.field;
    if (!f || !layer.isConnected) return y;
    const u = stage.u || 1;
    return y + (layer.getBoundingClientRect().top - f.getBoundingClientRect().top) / u;
  };

  /** Which way the hand hangs and leans for a fingertip at (x, y) in layer units. */
  const lie = (x: number, y: number): { flip: boolean; lean: number } => ({ flip: handFlip(fieldX(x)), lean: handLean(fieldY(y)) });

  const pulse = (x: number, y: number, s: Scope, duration = 600): void => {
    const from = `translate(${U(x)}, ${U(y)}) scale(0.4)`;
    ring.style.transform = from;
    void animate(
      ring,
      [
        { transform: from, opacity: 0.9 },
        { transform: `translate(${U(x)}, ${U(y)}) scale(1.5)`, opacity: 0 },
      ],
      { duration, easing: EASE },
      s,
    );
  };

  /** Fade in on the way to a point (from below, on the side the hand hangs). */
  const arrive = async (x: number, y: number, flip: boolean, lean: number, s: Scope): Promise<void> => {
    hand.dataset.flip = flip ? 'true' : 'false';
    const near = pose(x, y, 1, flip, lean);
    if (motion.reduced) {
      hand.style.transform = near;
      await animate(hand, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, s);
      return;
    }
    // From further along the arm: down and out, turned with the lean.
    const a = (lean * Math.PI) / 180;
    const ox = 30 * Math.cos(a) + 34 * Math.sin(a);
    const oy = 34 * Math.cos(a) - 30 * Math.sin(a);
    const far = pose(x + (flip ? -ox : ox), y + oy, 1, flip, lean);
    hand.style.transform = far;
    await animate(
      hand,
      [
        { transform: far, opacity: 0 },
        { transform: near, opacity: 1 },
      ],
      { duration: 520, easing: EASE },
      s,
    );
  };

  const leave = (s: Scope): Promise<void> => animate(hand, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, s);

  const one = async (x: number, y: number, s: Scope, opts: TapOpts = {}): Promise<void> => {
    const { flip, lean } = lie(x, y);
    const near = pose(x, y, 1, flip, lean);
    const down = pose(x, y, 0.9, flip, lean);
    await arrive(x, y, flip, lean, s);
    pulse(x, y, s);
    await animate(hand, [{ transform: near }, { transform: down }], { duration: 180, easing: EASE }, s);
    opts.onPress?.();
    await animate(hand, [{ transform: down }, { transform: near }], { duration: 220, easing: EASE }, s);
    await s.wait(320);
    await leave(s);
  };

  const trace = async (x: number, y: number, way: readonly Point[], s: Scope): Promise<void> => {
    const flip = handFlip(fieldX(x));
    const lean = Math.max(...[{ x: 0, y: 0 }, ...way].map((p) => lie(x + p.x, y + p.y).lean));
    const near = pose(x, y, 1, flip, lean);
    const down = pose(x, y, 0.9, flip, lean);
    await arrive(x, y, flip, lean, s);
    pulse(x, y, s);
    await animate(hand, [{ transform: near }, { transform: down }], { duration: 180, easing: EASE }, s);
    await animate(hand, [{ transform: down }, { transform: near }], { duration: 220, easing: EASE }, s);
    if (!motion.reduced && way.length > 0) {
      await s.wait(420);
      await animate(hand, [{ transform: near }, { transform: down }], { duration: 220, easing: EASE }, s);
      // The ring stays round the fingertip as long as it is down.
      const ringAt = (p: Point): string => `translate(${U(x + p.x)}, ${U(y + p.y)}) scale(0.8)`;
      const path = [{ x: 0, y: 0 }, ...way];
      const duration = Math.max(600, path.length * 130);
      ring.style.transform = ringAt(path[0]);
      void animate(ring, path.map((p, i) => ({ transform: ringAt(p), opacity: i === path.length - 1 ? 0 : 0.9 })), { duration, easing: 'linear' }, s);
      await animate(hand, path.map((p) => ({ transform: pose(x + p.x, y + p.y, 0.9, flip, lean) })), { duration, easing: 'linear' }, s);
    }
    await s.wait(300);
    await leave(s);
  };

  const series = async (
    points: Point[],
    s: Scope,
    opts: { onPress?: (i: number) => void; until?: () => boolean },
  ): Promise<void> => {
    if (points.length === 0) return;
    // One way for the whole series, chosen by where it starts, so the hand never turns over mid-air.
    const flip = handFlip(fieldX(points[0].x));
    const lean = Math.max(...points.map((p) => lie(p.x, p.y).lean));
    let prev: Point | null = null;
    for (let i = 0; i < points.length && s.alive; i += 1) {
      if (opts.until?.()) break;
      const p = points[i];
      const near = pose(p.x, p.y, 1, flip, lean);
      const down = pose(p.x, p.y, 0.9, flip, lean);
      if (!prev) {
        await arrive(p.x, p.y, flip, lean, s);
      } else if (motion.reduced) {
        hand.style.transform = near;
        await animate(hand, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 300 }, s);
      } else {
        await animate(hand, [{ transform: pose(prev.x, prev.y, 1, flip, lean) }, { transform: near }], { duration: 420, easing: EASE }, s);
      }
      pulse(p.x, p.y, s);
      await animate(hand, [{ transform: near }, { transform: down }], { duration: 180, easing: EASE }, s);
      opts.onPress?.(i);
      await animate(hand, [{ transform: down }, { transform: near }], { duration: 220, easing: EASE }, s);
      // A calm counting beat between presses: "one ... two ...".
      await s.wait(440);
      prev = p;
    }
    await s.wait(200);
    await leave(s);
  };

  const glide = async (points: Point[], s: Scope): Promise<void> => {
    if (points.length === 0) return;
    // One way for the whole glide, chosen by where it starts, so the hand never turns over mid-air.
    const flip = handFlip(fieldX(points[0].x));
    const lean = Math.max(...points.map((p) => lie(p.x, p.y).lean));
    const at = (x: number, y: number, scale: number, f: boolean): string => pose(x, y, scale, f, lean);
    const [first, ...rest] = points;
    await arrive(first.x, first.y, flip, lean, s);
    let prev = first;
    for (const p of [first, ...rest]) {
      if (p !== first) {
        if (motion.reduced) {
          hand.style.transform = at(p.x, p.y, 1, flip);
          await animate(hand, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 300 }, s);
        } else {
          await animate(
            hand,
            [{ transform: at(prev.x, prev.y, 1, flip) }, { transform: at(p.x, p.y, 1, flip) }],
            { duration: 560, easing: EASE },
            s,
          );
        }
      }
      // A small nod at each, no ring: "this one, or this one".
      if (!motion.reduced) {
        await animate(
          hand,
          [{ transform: at(p.x, p.y, 1, flip) }, { transform: at(p.x, p.y, 0.95, flip), offset: 0.5 }, { transform: at(p.x, p.y, 1, flip) }],
          { duration: 360, easing: EASE },
          s,
        );
      } else {
        await s.wait(360);
      }
      prev = p;
    }
    await s.wait(200);
    await leave(s);
  };

  const press = async (x: number, y: number, holdMs: number, s: Scope): Promise<void> => {
    const { flip, lean } = lie(x, y);
    const near = pose(x, y, 1, flip, lean);
    const down = pose(x, y, 0.9, flip, lean);
    await arrive(x, y, flip, lean, s);
    await animate(hand, [{ transform: near }, { transform: down }], { duration: 240, easing: EASE }, s);
    // Slow rings while the finger stays down: "keep holding".
    const rings = Math.max(1, Math.round(holdMs / 900));
    for (let i = 0; i < rings && s.alive; i += 1) {
      pulse(x, y, s, 900);
      await s.wait(holdMs / rings);
    }
    await animate(hand, [{ transform: down }, { transform: near }], { duration: 260, easing: EASE }, s);
    await s.wait(200);
    await leave(s);
  };

  const stop = (): void => {
    run?.dispose();
    run = null;
    hand.style.opacity = '0';
    ring.style.opacity = '0';
  };

  const fresh = (): Scope => {
    stop();
    return (run = scope.child());
  };

  /**
   * A gesture's promise settles when it ends, and also when it is cut short
   * (stopped, or replaced by the next gesture). It never settles once the
   * hand's own scope is gone, so a dead scene's flow simply stops.
   */
  const settled = (s: Scope, body: (s: Scope) => Promise<void>): Promise<void> =>
    new Promise<void>((resolve) => {
      s.add(() => {
        if (scope.alive) resolve();
      });
      void body(s).then(resolve);
    });

  return {
    tap(x, y, opts) {
      return settled(fresh(), (s) => one(x, y, s, opts));
    },
    sweep(points) {
      return settled(fresh(), (s) => glide(points, s));
    },
    chain(points, opts = {}) {
      return settled(fresh(), (s) => series(points, s, opts));
    },
    tapThenMove(x, y, way) {
      return settled(fresh(), (s) => trace(x, y, way, s));
    },
    hold(x, y, holdMs = 1800) {
      return settled(fresh(), (s) => press(x, y, holdMs, s));
    },
    loop(where, opts = {}) {
      const s = fresh();
      const first = opts.firstMs ?? 4000;
      const every = opts.everyMs ?? 3200;
      const cycle = async (): Promise<void> => {
        await s.idle(first);
        while (s.alive) {
          const p = where();
          if (p) await one(p.x, p.y, s);
          await s.idle(every);
        }
      };
      void cycle();
    },
    stop,
  };
}
