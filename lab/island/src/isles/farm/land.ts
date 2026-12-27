/** The farm: wide meadows, a shallow river that can be forded anywhere, and ploughland in the west with a creek beside it. */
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
  meadow: { x: 24.4, z: 1.6 },
  kitchen: { x: 0.6, z: -11.6 },
  /** By the beach at the jetty, with the sea behind it. */
  lantern: { x: 24, z: 12 },
  hay: { x: -25.4, z: -7.2 },
  gate: { x: -13, z: 1.6 },
  mud: { x: -10.8, z: 6.6 },
  paint: { x: 15, z: -3.2 },
  wool: { x: 28.8, z: -3 },
  orchard: { x: 15.8, z: 7.4 },
  /** At the end of its own little road, not on the way to a door. */
  feast: { x: 3.5, z: 5.1 },
} as const;

export const ROADS: readonly Road[] = [
  [[27, 11], [23, 7.6], [16, 2.4], [9.4, 0.4], [3, -1.4], [-4, -2.4], [-12, -2.6], [-20, -3.6], [-28, -3]],
  [[-9.5, -7], [-9.8, -2.6]],
  [[-20, -6.6], [-20, -3.6]],
  [[0.6, -8], [0, -1.8]],
  [[16, 2.4], [20.6, -3], [25, -7]],
  [[3, -1.4], [3.2, 2.4]],
];

const COAST: Coast = { x: 0, z: -1, rx: 36, rz: 21.5, wobble: 0.5, seed: 4.1 };

/** East-west position of the river at z. */
export const riverX = (z: number): number => 9 + 2.2 * Math.sin(z * 0.19 + 0.4);

/** The creek: a side arm of the river that ends just inside the soft field. Dig on from there and the water follows. */
export const CREEK = { x0: -6.4, x1: 11, z: 11.8 } as const;
const creekZ = (x: number): number => CREEK.z + 0.5 * Math.sin(x * 0.5);

export function land(x: number, z: number, out: LandSample): LandSample {
  const d = inland(COAST, x, z), inl = smoothstep(2, 8, d);
  let h = coastHeight(d, 2.4, 0.42);
  h += (2.5 * bump(x, z, 26, -11.5, 5) + 1.5 * bump(x, z, -29, -9.5, 4) + 1.0 * bump(x, z, 17, 9.5, 4)) * inl;
  h += (noise2(x * 0.17, z * 0.17) - 0.5) * 0.6 * inl;
  // The river: broad banks, never too deep to wade.
  const off = Math.abs(x - riverX(z)), bank = 1 - smoothstep(1.7, 5, off);
  if (h > -0.55) h = lerp(h, -0.55, bank);
  const field = patch(x, z, -16.8, 8.6, 13.4, 7) * smoothstep(3.2, 5, d);
  h = lerp(h, 0.72, field * 0.95);
  const in01 = smoothstep(CREEK.x0 - 0.8, CREEK.x0 + 0.8, x) * (1 - smoothstep(CREEK.x1 - 1, CREEK.x1, x));
  const creek = (1 - smoothstep(0.7, 2.4, Math.abs(z - creekZ(x)))) * in01;
  if (h > -0.42) h = lerp(h, -0.42, creek);
  out.h = drownRim(h, x, z);
  out.grass = smoothstep(1.9, 3.7, d) * (1 - field) * smoothstep(2.4, 3.9, off) * (1 - smoothstep(0.1, 0.5, creek));
  out.stuff = field;
  out.path = roadCover(ROADS, x, z) * out.grass;
  return out;
}

/** The little fence the sheep jump over at night. */
export const HURDLE = { x: 25, z: 4.6 } as const;
/** The bowl on the kitchen's sill. */
export const KITCHEN = { x: PLACES.kitchen.x + 2.5, z: PLACES.kitchen.z + 3.4 } as const;
