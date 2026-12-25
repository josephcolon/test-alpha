/**
 * The shape of the islands, as pure functions plus one base grid. No DOM, no
 * three.js: the unit tests and the CPU side of the game share it.
 *
 * World units are roughly "one step". x runs east, z runs south (towards the
 * camera), y is up and 0 is the sea.
 */
import { clamp, lerp, smoothstep } from '../core/math.ts';
import { noise2 } from '../core/rng.ts';

/** World rectangle covered by the grids. */
export const WORLD = { x0: -48, z0: -36, x1: 48, z1: 36, w: 96, d: 72 } as const;
export const CELL = 0.5;
export const NX = WORLD.w / CELL + 1; // 193
export const NZ = WORLD.d / CELL + 1; // 145

/** The part of the beach that can be dug: multiples of CELL, so its edge meets the base mesh. */
export const SAND = { x0: -20, z0: 6, x1: 8, z1: 24, cell: 0.25 } as const;
export const SX = (SAND.x1 - SAND.x0) / SAND.cell + 1; // 113
export const SZ = (SAND.z1 - SAND.z0) / SAND.cell + 1; // 73

/** Places everybody may use. y is found with ground.height(). */
export const PLACES = {
  start: { x: -5, z: 4.6 },
  square: { x: 1.5, z: 1.5 },
  /** Where the bridge leaves the main island and where it lands. */
  bridgeWest: { x: 17.6, z: -4 },
  bridgeEast: { x: 28.2, z: -4 },
  lighthouse: { x: 36, z: -8.2 },
  isle: { x: 34, z: -4.4 },
  pierLand: { x: -32.4, z: 3 },
  pierEnd: { x: -43, z: 3 },
  hill: { x: -21, z: -9 },
  beach: { x: -6, z: 11 },
} as const;

/** Roads, drawn on the grass. */
const ROADS: readonly (readonly [number, number])[][] = [
  [[-32, 3], [-26, 2.4], [-19, 3.4], [-12, 2.6], [-5, 2.6], [1.5, 1.8], [8, 1], [13, -2.4], [18.5, -4]],
  [[1.5, 1.8], [-1, 6], [-3, 10]],
  [[-12, 2.6], [-14.5, -2], [-19, -4.5], [-21, -9]],
  [[1.5, 1.8], [2.5, -5], [1.5, -9.5]],
  [[27, -4], [31, -4.2], [35, -5.4]],
];
function roadDistance(x: number, z: number): number {
  let best = 99;
  for (const r of ROADS) for (let i = 0; i + 1 < r.length; i++) {
    const a = r[i]!, b = r[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
}
const bump = (x: number, z: number, cx: number, cz: number, s: number): number => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));

export interface LandSample { h: number; grass: number; path: number }
/** The untouched land at a point: height, and how grassy / how much road (0..1). */
export function land(x: number, z: number, out: LandSample): LandSample {
  // Main island: distance inland from a wobbly ellipse.
  const ax = x + 8, az = z + 3;
  const r = Math.max(0.0001, Math.hypot(ax / 27, az / 19.5)), R = Math.hypot(ax, az) / r || 19.5;
  const th = Math.atan2(az, ax);
  const wob = 0.045 * Math.sin(3 * th + 0.6) + 0.03 * Math.sin(5 * th + 2.1) + 0.014 * Math.sin(9 * th);
  const D = (1 - r + wob) * R;
  const south = smoothstep(3, 9, z) * smoothstep(-27, -20, x) * (1 - smoothstep(8, 15, x));
  const shore = lerp(3.2, 9.4, south);
  const east = smoothstep(11, 17, x);
  let h: number;
  if (D < 0) h = -3.4 * (1 - Math.exp((D * lerp(0.17, 0.5, east)) / 3.4));
  else {
    h = 0.85 * Math.min(D / shore, 1) + 0.6 * smoothstep(shore - 1.2, shore + 2.2, D);
    const inl = smoothstep(2, 8, D);
    h += (3.7 * bump(x, z, -21.5, -9.5, 5.2) + 1.7 * bump(x, z, 2, -14.5, 3.8) + 0.9 * bump(x, z, 11, 5.5, 3.2)) * inl;
    h += (noise2(x * 0.22, z * 0.22) - 0.5) * 0.45 * inl;
  }
  // Lighthouse isle.
  const bx = x - 35.5, bz = z + 6, br = Math.hypot(bx, bz), bt = Math.atan2(bz, bx);
  const E = 8.7 + 0.5 * Math.sin(3 * bt + 1) + 0.3 * Math.sin(5 * bt) - br;
  const h2 = E < 0 ? -3.4 * (1 - Math.exp((E * 0.42) / 3.4)) : 0.8 * Math.min(E / 2.6, 1) + 0.55 * smoothstep(1.6, 4.4, E) + 1.0 * bump(x, z, 36.4, -9, 2.6);
  h = Math.max(h, h2);
  // The channel under the bridge is always too deep to wade.
  if (h < 0) h -= 0.9 * Math.exp(-((x - 22.8 - 1.3 * Math.sin((z + 4) * 0.42)) ** 2) / 7) * smoothstep(0, -0.5, h);
  // Deep all round the rim of the world, so the sea bed ends out of sight.
  const rim = Math.min(x - WORLD.x0, WORLD.x1 - x, z - WORLD.z0, WORLD.z1 - z);
  h = lerp(h, -3.4, Math.max(1 - smoothstep(0, 1.6, rim), 1 - smoothstep(-0.5, 5.5, rim + 1.5 * Math.sin(x * 0.31 + z * 0.37) + 1.1 * Math.sin(z * 0.71 - x * 0.19))));
  const g1 = smoothstep(shore - 0.9, shore + 0.9, D), g2 = smoothstep(1.4, 3, E);
  out.h = h;
  out.grass = Math.max(g1, g2);
  out.path = (1 - smoothstep(0.75, 1.5, roadDistance(x, z))) * out.grass;
  return out;
}

/** The base grid, filled once. */
export const baseH = new Float32Array(NX * NZ);
export const baseGrass = new Float32Array(NX * NZ);
export const basePath = new Float32Array(NX * NZ);
{
  const s: LandSample = { h: 0, grass: 0, path: 0 };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    land(WORLD.x0 + i * CELL, WORLD.z0 + j * CELL, s);
    const n = j * NX + i;
    baseH[n] = s.h; baseGrass[n] = s.grass; basePath[n] = s.path;
  }
}
/** Bilinear sample of a base grid. Outside the world the edge value goes on for ever. */
export function sampleBase(a: Float32Array, x: number, z: number): number {
  const fx = clamp((x - WORLD.x0) / CELL, 0, NX - 1.001), fz = clamp((z - WORLD.z0) / CELL, 0, NZ - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, n = j * NX + i;
  return (a[n]! * (1 - u) + a[n + 1]! * u) * (1 - v) + (a[n + NX]! * (1 - u) + a[n + NX + 1]! * u) * v;
}
