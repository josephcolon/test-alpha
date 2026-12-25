/**
 * What a small hand means. Pure: no DOM, no clock of its own.
 *
 * One rule for all hands-on work: any honest effort moves it forward. A touch
 * is one step; after that the distance a finger travels counts, whichever way
 * it goes (circles either way, twisting to and fro, a swipe, a scribble, two
 * fingers at once), and a finger that simply stays down keeps the work going,
 * gently. Nothing is ever taken back.
 */
export interface Pt {
  x: number;
  y: number;
}
export interface Box extends Pt {
  w: number;
  h: number;
}

/** A finger that lands this close (units) beside something to work on means it. */
export const NEAR = 60;
/** A finger already sliding picks up the next thing when it comes this close. */
export const SLIDE_NEAR = 24;

export const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

/** How far a point is from a box; 0 inside it. */
export const distToBox = (p: Pt, r: Box): number => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));

/** Which box a point means: the nearest one within `reach` (the nearer middle wins a tie), or -1. */
export function nearestBox(p: Pt, boxes: readonly Box[], reach = NEAR): number {
  let best = -1;
  let bestD = Infinity;
  let bestC = Infinity;
  boxes.forEach((r, i) => {
    const d = distToBox(p, r);
    if (d > reach) return;
    const c = dist(p, { x: r.x + r.w / 2, y: r.y + r.h / 2 });
    if (d < bestD - 1e-6 || (d < bestD + 1e-6 && c < bestC)) [best, bestD, bestC] = [i, d, c];
  });
  return best;
}

/**
 * A colour or cloth picked up at `from` and let go at `to`: was it meant for
 * the picture? It need not get there: moving a fair way towards it is enough.
 */
export function carriedOver(from: Pt, to: Pt, target: Box): boolean {
  const left = distToBox(to, target);
  return left <= 8 || (dist(from, to) >= 30 && distToBox(from, target) - left >= 24);
}

/**
 * Which of several places a colour is meant for that was let go at `to`.
 * Right on one (or as good as), it is that one. Short of them all, a place
 * that is still pale and that it was going towards comes first: a carry that
 * falls short must not colour the neighbour again and again.
 */
export function carriedTo(from: Pt, to: Pt, boxes: readonly Box[], pale: readonly boolean[]): number {
  const on = nearestBox(to, boxes, 8);
  if (on >= 0) return on;
  let best = -1;
  boxes.forEach((b, i) => {
    if (pale[i] && carriedOver(from, to, b) && (best < 0 || distToBox(to, b) < distToBox(to, boxes[best]))) best = i;
  });
  return best >= 0 ? best : nearestBox(to, boxes, Infinity);
}

export interface EffortOpts {
  /** Finger travel (units) that makes one step. */
  stride: number;
  /** A finger that stays down makes one step in this time (ms). */
  hold: number;
  /** How long a finger must be still before that starts (ms): a tap is only a tap. */
  still: number;
  /** Steps are at least this far apart (ms), however many fingers there are. */
  gap: number;
}

/** Finger travel below this (units) is a finger lying still. */
const JITTER = 0.8;
/** Steps a quick movement may be ahead of the work. They still come, one `gap` after the other. */
const AHEAD = 2;

/** The work done on one thing, by any number of fingers. */
export class Effort {
  private readonly fingers = new Map<number, Pt>();
  private bank = 0;
  private last = -Infinity;
  private stillSince = Infinity;

  constructor(private readonly o: EffortOpts) {}

  /** Fingers on it now. */
  get touching(): number {
    return this.fingers.size;
  }
  /** Part of the next step that is done already, 0..1. */
  get part(): number {
    return Math.min(1, this.bank);
  }
  /** A whole step is waiting for its turn. */
  get waiting(): boolean {
    return this.bank >= 1;
  }
  /** A finger came down (or slid over from the thing before). */
  press(id: number, p: Pt, now: number): void {
    this.fingers.set(id, { ...p });
    this.stillSince = now;
  }
  /** Is a tap at this moment a step of its own? Fingers landing together are one tap. */
  tap(now: number): boolean {
    if (now - this.last < this.o.gap) return false;
    this.last = now;
    return true;
  }
  move(id: number, p: Pt, now: number): void {
    const f = this.fingers.get(id);
    if (!f) return;
    const d = dist(f, p);
    if (d < JITTER) return;
    this.fingers.set(id, { ...p });
    this.bank = Math.min(AHEAD, this.bank + d / this.o.stride);
    // A finger that only trembles is still lying there.
    if (d > JITTER * 3) this.stillSince = now;
  }
  /** Time went by (`dt` ms): a finger lying still keeps the work going. */
  rest(dt: number, now: number): void {
    if (this.fingers.size === 0 || now - this.stillSince < this.o.still) return;
    this.bank = Math.min(AHEAD, this.bank + dt / this.o.hold);
  }
  /** The finger went away, however that happened. What it did stays done. */
  lift(id: number): void {
    this.fingers.delete(id);
  }
  /** Take the next step if one is due. */
  due(now: number): boolean {
    if (this.bank < 1 - 1e-9 || now - this.last < this.o.gap) return false;
    this.bank = Math.max(0, this.bank - 1);
    this.last = now;
    return true;
  }
}
