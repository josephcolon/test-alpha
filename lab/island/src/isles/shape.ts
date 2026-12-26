/** Pure helpers for land(): soft hills, wobbly coasts, roads. No DOM, no three.js. */
import { clamp, lerp, smoothstep } from '../core/math.ts';
import type { Road } from './types.ts';

const RIM_DEPTH = -3.4;

/** A soft round hill of height 1 with half-width `s`. */
export const bump = (x: number, z: number, cx: number, cz: number, s: number): number =>
  Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));

/** Distance from a point to the nearest of these roads. */
export function roadDistance(roads: readonly Road[], x: number, z: number): number {
  let best = 99;
  for (const r of roads) for (let i = 0; i + 1 < r.length; i++) {
    const a = r[i]!, b = r[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
}

/** 0..1 how much road there is at a point. */
export const roadCover = (roads: readonly Road[], x: number, z: number, half = 1.1): number =>
  1 - smoothstep(half - 0.35, half + 0.4, roadDistance(roads, x, z));

export interface Coast {
  x: number;
  z: number;
  /** Half axes. */
  rx: number;
  rz: number;
  /** How wobbly: 0 a clean ellipse, 1 bays and capes. */
  wobble?: number;
  /** Different numbers give different coasts. */
  seed?: number;
}

/** Units inland from a wobbly ellipse: positive on land, negative at sea. */
export function inland(c: Coast, x: number, z: number): number {
  const ax = x - c.x, az = z - c.z, w = c.wobble ?? 0.5, s = c.seed ?? 0;
  const r = Math.max(0.0001, Math.hypot(ax / c.rx, az / c.rz)), size = Math.hypot(ax, az) / r || c.rz;
  const th = Math.atan2(az, ax);
  const wob = w * (0.09 * Math.sin(3 * th + 0.6 + s) + 0.06 * Math.sin(5 * th + 2.1 + s * 1.7) + 0.028 * Math.sin(9 * th + s * 2.3));
  return (1 - r + wob) * size;
}

/** Height of a plain isle from the distance inland: sea bed, a shore `shore` wide, then level turf at about 1.45. */
export function coastHeight(d: number, shore = 3.2, steep = 0.3): number {
  if (d < 0) return RIM_DEPTH * (1 - Math.exp((d * steep) / -RIM_DEPTH));
  return 0.85 * Math.min(d / shore, 1) + 0.6 * smoothstep(shore - 1.2, shore + 2.2, d);
}

/** Deep water all round the rim of the world, so the sea bed ends out of sight. Call it last. */
export function drownRim(h: number, x: number, z: number): number {
  const rim = Math.min(x + 48, 48 - x, z + 36, 36 - z);
  const wavy = rim + 1.5 * Math.sin(x * 0.31 + z * 0.37) + 1.1 * Math.sin(z * 0.71 - x * 0.19);
  return lerp(h, RIM_DEPTH, Math.max(1 - smoothstep(0, 1.6, rim), 1 - smoothstep(-0.5, 5.5, wavy)));
}

/** 1 well inside a rectangle, 0 outside, with a soft edge of `soft` units inside it. */
export function box(x: number, z: number, x0: number, z0: number, x1: number, z1: number, soft: number): number {
  const d = Math.min(x - x0, x1 - x, z - z0, z1 - z);
  return smoothstep(0, soft, d);
}

/**
 * A field with round corners and an edge drawn by hand: 1 inside, 0 outside. cx, cz is its middle,
 * rx, rz half its size; `soft` is the width of the edge (at least 1.2, the grid is 0.5).
 */
export function patch(x: number, z: number, cx: number, cz: number, rx: number, rz: number, soft = 1.4): number {
  const dx = Math.abs(x - cx) / rx, dz = Math.abs(z - cz) / rz;
  const wob = 0.035 * Math.sin(x * 0.55 + 1.3) + 0.035 * Math.sin(z * 0.8 + x * 0.21);
  const r = Math.pow(dx ** 3.4 + dz ** 3.4, 1 / 3.4) + wob;
  return 1 - smoothstep(1 - soft / Math.min(rx, rz), 1, r);
}
