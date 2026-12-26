/**
 * The sled run as numbers: a smooth line from the top of the hill, past the houses and over the
 * frozen lake to the shore by the jetty. No three.js, no isle state.
 */
import { clamp } from '../../core/math.ts';

/** The run goes through these points. */
const POINTS = [
  [-24, -11.6], [-20.6, -9.4], [-18.6, -5.6], [-14.6, -4], [-10, -3], [-5, -2.3], [0, -1.9], [4.6, -0.8], [9, 0.4], [13.6, 1], [17.4, 2.8], [19.6, 5.8],
] as const;
const STEP = 0.25;

/** Points at equal steps along the line. */
export const RX: number[] = [];
export const RZ: number[] = [];

function curve(k: number, u: number, axis: 0 | 1): number {
  const p = (i: number): number => POINTS[clamp(i, 0, POINTS.length - 1)]![axis];
  const a = p(k - 1), b = p(k), c = p(k + 1), d = p(k + 2);
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
}

{
  let x = POINTS[0][0] as number, z = POINTS[0][1] as number, gone = 0;
  RX.push(x);
  RZ.push(z);
  for (let k = 0; k < POINTS.length - 1; k++) for (let i = 1; i <= 200; i++) {
    const nx = curve(k, i / 200, 0), nz = curve(k, i / 200, 1);
    gone += Math.hypot(nx - x, nz - z);
    x = nx;
    z = nz;
    if (gone >= STEP) { gone -= STEP; RX.push(x); RZ.push(z); }
  }
}

export const COUNT = RX.length;
/** Its length in units. */
export const LENGTH = (COUNT - 1) * STEP;

/** A value along the line, from one of the lists above or your own list of the same length. */
export function along(list: ArrayLike<number>, s: number): number {
  const f = clamp(s / STEP, 0, COUNT - 1.001), i = f | 0;
  return list[i]! + (list[i + 1]! - list[i]!) * (f - i);
}

/** Which way it goes at s, as a heading. */
export function headingAt(s: number): number {
  const a = clamp(s, 0.5, LENGTH - 0.5);
  return Math.atan2(along(RX, a + 0.5) - along(RX, a - 0.5), along(RZ, a + 0.5) - along(RZ, a - 0.5));
}

/** Distance from a point to the run. */
export function offTrack(x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < COUNT; i += 2) best = Math.min(best, (RX[i]! - x) ** 2 + (RZ[i]! - z) ** 2);
  return Math.sqrt(best);
}

/** Where jumps can be built, and where bells hang, as places along the run. */
export const JUMPS = [13.5, 23, 31.5] as const;
export const BELLS = [9, 11, 17, 19, 26, 28, 34.5, 36.5] as const;
