/** Home: a small round isle. The house stands on a low rise in the middle, the garden lies in front of it. */
import { lerp, smoothstep } from '../../core/math.ts';
import { noise2 } from '../../core/rng.ts';
import { bump, coastHeight, drownRim, inland, patch, roadCover, type Coast } from '../shape.ts';
import type { LandSample, Road } from '../types.ts';

export const PLACES = {
  start: { x: 1, z: 2.4 },
  house: { x: 0, z: -7.4 },
  garage: { x: -7.6, z: -6.6 },
  tower: { x: 7.4, z: -7 },
  garden: { x: -11, z: 7 },
  /** Open grass where made things can stand. */
  lawn: { x: 15, z: -1.4 },
  tree: { x: 17.4, z: -9.4 },
  lantern: { x: 8.4, z: 6.8 },
} as const;

/** In the garden: how high its soil lies, the cart of seeds, and where the little cloud sleeps. */
export const GARDEN = {
  level: 1.32,
  cart: { x: -5, z: 3.4 },
  cloud: { x: -10.4, z: 3 },
} as const;

/** Where made things stand: the shelf, and free places on the grass before it. */
export const LAWN = {
  /** Beside the way to the treehouse, not in front of its ladder. */
  shelf: { x: 22, z: -2.4 },
  spots: [{ x: 15.4, z: -2.6 }, { x: 18.2, z: -0.6 }, { x: 13.6, z: -0.6 }, { x: 18.8, z: -3.4 }, { x: 16, z: 0.8 }, { x: 13, z: -3.8 }, { x: 17.4, z: 3.2 }, { x: 19.8, z: 2.2 }],
} as const;

/** The nest, and where the eggs lie: the first in the flowers, the others where the ferry brings them. */
export const NEST = {
  x: 12.4,
  z: 7.6,
  eggs: [{ x: 5.4, z: 9.6 }, { x: 19.4, z: 8.2 }, { x: 20.8, z: 7.2 }, { x: 18.2, z: 9.2 }, { x: 21, z: 4 }],
} as const;

export const ROADS: readonly Road[] = [
  [[22, 5], [16, 4], [9, 2], [1, 1.4], [-6.5, 1], [-13, 1.2], [-20, -1]],
  [[0, -3.6], [1, 1.4]],
  [[-7.6, -2.6], [-6.5, 1]],
  [[7.4, -3], [6.5, 1.6]],
  [[9, 2], [8.6, 4.6]],
];

const COAST: Coast = { x: 0, z: -1, rx: 27, rz: 18.5, wobble: 0.55, seed: 2.2 };

export function land(x: number, z: number, out: LandSample): LandSample {
  const d = inland(COAST, x, z), inl = smoothstep(2, 7, d);
  let h = coastHeight(d, 2.6, 0.42);
  h += (1.5 * bump(x, z, 18.5, -9.5, 4.2) + 1.6 * bump(x, z, -18.5, -7.5, 3.8) + 0.35 * bump(x, z, 0, -8, 7)) * inl;
  h += (noise2(x * 0.2, z * 0.2) - 0.5) * 0.3 * inl;
  // The garden bed: level and bare.
  const bed = patch(x, z, -11.4, 7.6, 9.4, 4.9) * smoothstep(3.2, 5, d);
  h = lerp(h, 1.32, bed * 0.9);
  out.h = drownRim(h, x, z);
  out.grass = smoothstep(2.1, 3.9, d) * (1 - bed);
  out.stuff = bed;
  out.path = roadCover(ROADS, x, z) * out.grass;
  return out;
}
