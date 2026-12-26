/** The farm: wide meadows, a shallow river that can be forded anywhere, and ploughland in the west. */
import { lerp, smoothstep } from '../../core/math.ts';
import { noise2 } from '../../core/rng.ts';
import { bump, coastHeight, drownRim, inland, patch, roadCover, type Coast } from '../shape.ts';
import type { LandSample, Road } from '../types.ts';

export const PLACES = {
  start: { x: -1, z: -1 },
  barn: { x: -9.5, z: -11.4 },
  farmhouse: { x: -20, z: -10 },
  field: { x: -16, z: 9 },
  ford: { x: 9.4, z: 0.4 },
  watermill: { x: 13.6, z: -9.4 },
  windmill: { x: 25, z: -10.4 },
  meadow: { x: 22, z: 1.6 },
  kitchen: { x: 0.6, z: -11.6 },
  lantern: { x: 2.2, z: 8 },
} as const;

export const ROADS: readonly Road[] = [
  [[27, 11], [23, 7.6], [16, 2.4], [9.4, 0.4], [3, -1.4], [-4, -2.4], [-12, -2.6], [-20, -3.6], [-28, -3]],
  [[-9.5, -7], [-9.8, -2.6]],
  [[-20, -6.6], [-20, -3.6]],
  [[0.6, -8], [0, -1.8]],
  [[16, 2.4], [20.6, -3], [25, -7]],
  [[3, -1.4], [2.4, 5]],
];

const COAST: Coast = { x: 0, z: -1, rx: 36, rz: 21.5, wobble: 0.5, seed: 4.1 };

/** East-west position of the river at z. */
export const riverX = (z: number): number => 9 + 2.2 * Math.sin(z * 0.19 + 0.4);

export function land(x: number, z: number, out: LandSample): LandSample {
  const d = inland(COAST, x, z), inl = smoothstep(2, 8, d);
  let h = coastHeight(d, 2.4, 0.42);
  h += (2.5 * bump(x, z, 26, -11.5, 5) + 1.5 * bump(x, z, -29, -9.5, 4) + 1.0 * bump(x, z, 17, 9.5, 4)) * inl;
  h += (noise2(x * 0.17, z * 0.17) - 0.5) * 0.6 * inl;
  // The river: broad banks, never too deep to wade.
  const off = Math.abs(x - riverX(z)), bank = 1 - smoothstep(1.7, 5, off);
  if (h > -0.55) h = lerp(h, -0.55, bank);
  const field = patch(x, z, -16.8, 8.6, 13.4, 7) * smoothstep(3.2, 5, d);
  h = lerp(h, 1.4, field * 0.9);
  out.h = drownRim(h, x, z);
  out.grass = smoothstep(1.9, 3.7, d) * (1 - field) * smoothstep(2.4, 3.9, off);
  out.stuff = field;
  out.path = roadCover(ROADS, x, z) * out.grass;
  return out;
}
