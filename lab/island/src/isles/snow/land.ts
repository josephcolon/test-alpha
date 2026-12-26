/** The snow isle: white hills in the north, a frozen lake in the middle, deep snow to plough in the west. */
import { offTrack } from './track.ts';
import { lerp, smoothstep } from '../../core/math.ts';
import { noise2 } from '../../core/rng.ts';
import { bump, coastHeight, drownRim, inland, patch, roadCover, type Coast } from '../shape.ts';
import type { LandSample, Road } from '../types.ts';

export const PLACES = {
  start: { x: 0, z: 1.2 },
  shop: { x: -8, z: -8.6 },
  cabin: { x: 2, z: -10 },
  hut: { x: 26, z: -5.6 },
  lake: { x: 15, z: 1 },
  field: { x: -15, z: 8 },
  slope: { x: -22, z: -13.6 },
  spring: { x: 15.4, z: -8.6 },
  lantern: { x: 4, z: 10.2 },
  works: { x: 26.4, z: 3.4 },
  igloo: { x: 14.4, z: 11.8 },
  fair: { x: -14.2, z: -7 },
} as const;

export const ROADS: readonly Road[] = [
  [[21, 12.4], [14.6, 12.2], [8, 8.8], [0, 1.6], [-7, 0], [-14, -1.4], [-21, -5]],
  [[-8, -4.6], [-7, 0]],
  [[2, -6.6], [0, 1.6]],
  [[2, -4.6], [9, -7.6], [13.6, -7.6]],
];

/** The frozen lake: middle, half axes, height of the ice. */
export const LAKE = { x: 15, z: 1, rx: 8, rz: 5, y: 1.1 } as const;

/** The warm spring: a basin one can bathe in. Radius of the water, its surface, its bottom. */
export const SPRING = { x: 15.4, z: -12, r: 2.7, y: 1.36, floor: 0.86 } as const;

const COAST: Coast = { x: 0, z: -1, rx: 32, rz: 20.5, wobble: 0.6, seed: 0.9 };

export function land(x: number, z: number, out: LandSample): LandSample {
  const d = inland(COAST, x, z), inl = smoothstep(2, 8, d);
  let h = coastHeight(d, 2.4, 0.4);
  h += (4.8 * bump(x, z, -24, -11.8, 4.5) + 1.8 * bump(x, z, 21.6, -13.4, 3.4) + 1.2 * bump(x, z, -3, -16, 4)) * inl;
  h += (noise2(x * 0.18, z * 0.18) - 0.5) * 0.5 * inl;
  const e = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  h = lerp(h, LAKE.y, 1 - smoothstep(0.95, 1.4, e));
  const w = Math.hypot(x - SPRING.x, z - SPRING.z);
  h = lerp(h, SPRING.y + 0.12, 1 - smoothstep(SPRING.r + 0.6, SPRING.r + 2.4, w));
  h = lerp(h, SPRING.floor, 1 - smoothstep(SPRING.r - 1, SPRING.r + 0.3, w));
  // Nothing grows on the sled run, on the ice, in the pool or where something is to be built.
  const bare = smoothstep(1.7, 2.7, offTrack(x, z)) * smoothstep(1.02, 1.22, e) * smoothstep(3.4, 4.4, w) * smoothstep(2.6, 3.4, Math.hypot(x - 14.4, z - 8.7)) * smoothstep(3.6, 4.6, Math.hypot(x + 14, z + 11.6)) * smoothstep(3.4, 4.4, Math.hypot(x - 27.6, z - 2.4)) * smoothstep(2.6, 3.4, Math.hypot(x - 20.4, z + 9));
  h = lerp(h, 1.7, 1 - smoothstep(3.3, 5, Math.hypot(x + 14, z + 11.6)));
  const field = patch(x, z, -15.4, 8.8, 13.2, 7) * smoothstep(2.6, 4.4, d);
  h = lerp(h, 1.35, field * 0.9);
  out.h = drownRim(h, x, z);
  out.grass = smoothstep(1.7, 3.4, d) * (1 - field) * bare;
  out.stuff = field;
  out.path = roadCover(ROADS, x, z) * out.grass;
  return out;
}
