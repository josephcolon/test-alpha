/** The city: a level isle with two streets that the tram goes round, a square, a park and a building ground. */
import { lerp, smoothstep } from '../../core/math.ts';
import { noise2 } from '../../core/rng.ts';
import { box, coastHeight, bump, drownRim, inland, patch, roadCover, type Coast } from '../shape.ts';
import type { LandSample, Road } from '../types.ts';

export const PLACES = {
  start: { x: -2.4, z: -1 },
  garage: { x: -15.6, z: -9.8 },
  bakery: { x: 1.6, z: -10.2 },
  station: { x: 18.4, z: -9.9 },
  site: { x: 16, z: 13 },
  park: { x: -20, z: 9.6 },
  square: { x: -2, z: -1 },
  lantern: { x: -7.4, z: 10 },
} as const;

/** The two streets: the high street in front of the houses, and the harbour street. */
export const TOP = -4.2;
export const LOW = 2.2;

export const ROADS: readonly Road[] = [
  [[-26, TOP], [26.5, TOP], [28.8, -3.3], [29.7, -1], [28.8, 1.3], [26.5, LOW], [-26, LOW], [-28.3, 1.3], [-29.2, -1], [-28.3, -3.3], [-26, TOP]],
  [[28, LOW], [32, 4.2]],
  [[-2.4, TOP], [-2.4, LOW], [-3.2, 9], [-5, 15]],
  [[-15, LOW], [-17.5, 6.4]],
];

/** The paved strip the houses are built on: middle, width of one plot, how many plots. */
export const LOT = { x: 18.5, z: 9.4, step: 1.8, plots: 7 } as const;

const COAST: Coast = { x: 0, z: 0, rx: 36, rz: 22.4, wobble: 0.3, seed: 3.3 };

export function land(x: number, z: number, out: LandSample): LandSample {
  const d = inland(COAST, x, z), inl = smoothstep(2, 7, d);
  let h = coastHeight(d, 2.2, 0.45);
  h += 0.8 * bump(x, z, 0, -17, 6) * inl + (noise2(x * 0.15, z * 0.15) - 0.5) * 0.1 * inl;
  const site = patch(x, z, 16.4, 10.6, 12.6, 6.4) * smoothstep(3, 4.8, d);
  h = lerp(h, 1.45, site * 0.95);
  out.h = drownRim(h, x, z);
  const half = (LOT.plots * LOT.step) / 2;
  // The square and the building plots are paved: nobody digs a hole under a house.
  const paved = Math.max(box(x, z, -9, TOP, 3.4, LOW, 0.6), box(x, z, LOT.x - half - 0.6, LOT.z - 1.5, LOT.x + half + 0.6, LOT.z + 1.4, 0.4));
  const plots = box(x, z, LOT.x - half - 0.6, 3.4, LOT.x + half + 0.6, LOT.z + 1.4, 0.5);
  out.grass = Math.max(smoothstep(1.4, 3, d) * (1 - site), paved, plots * 0.9);
  out.stuff = site * (1 - plots);
  out.path = Math.max(roadCover(ROADS, x, z, 1.75) * smoothstep(1.4, 3, d), paved);
  return out;
}
