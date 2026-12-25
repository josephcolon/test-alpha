/**
 * The geometry of the big machines: how an arm of two bars reaches a point,
 * and how something rides along a path. Pure.
 */
import type { Point } from '../ui/hand';

export interface Reach {
  /** Angle of the first bar, from the pin (degrees, 0 is to the right, positive is down). */
  first: number;
  /** The elbow. */
  elbow: Point;
  /** Angle of the second bar, from the elbow. */
  second: number;
  /** How long each bar is: the arm slides in and out a little, so the elbow never goes higher than `lift`. */
  bar: number;
}

const DEG = 180 / Math.PI;

/** Two equal bars from `pin` to `to`, the elbow always up and `lift` above the line between them. */
export function reach(pin: Point, to: Point, lift: number): Reach {
  const dx = to.x - pin.x;
  const dy = to.y - pin.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  // Square to the line, on its upper side.
  const [nx, ny] = dx >= 0 ? [dy / d, -dx / d] : [-dy / d, dx / d];
  const elbow = { x: (pin.x + to.x) / 2 + nx * lift, y: (pin.y + to.y) / 2 + ny * lift };
  return {
    first: Math.atan2(elbow.y - pin.y, elbow.x - pin.x) * DEG,
    elbow,
    second: Math.atan2(to.y - elbow.y, to.x - elbow.x) * DEG,
    bar: Math.hypot(d / 2, lift),
  };
}

/** Ease-in-out, 0..1 to 0..1. */
export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** The point a part (0..1) of the way along a line of points, measured by length. */
export function along(line: readonly Point[], part: number): Point {
  if (line.length < 2) return line[0] ?? { x: 0, y: 0 };
  const lengths = line.slice(1).map((p, i) => Math.hypot(p.x - line[i].x, p.y - line[i].y));
  let left = Math.min(1, Math.max(0, part)) * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i += 1) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] ? Math.min(1, left / lengths[i]) : 0;
      return { x: line[i].x + (line[i + 1].x - line[i].x) * t, y: line[i].y + (line[i + 1].y - line[i].y) * t };
    }
    left -= lengths[i];
  }
  return line[line.length - 1];
}
