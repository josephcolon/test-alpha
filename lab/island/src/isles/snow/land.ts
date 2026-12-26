/** The snow isle: white hills in the north, a frozen lake in the middle, deep snow to plough in the west. */
import { lerp, smoothstep } from '../../core/math.ts';
import { noise2 } from '../../core/rng.ts';
import { bump, coastHeight, drownRim, inland, patch, roadCover, type Coast } from '../shape.ts';
import type { LandSample, Road } from '../types.ts';

export const PLACES = {
  start: { x: 0, z: 1.2 },
  shop: { x: -8, z: -8.6 },
  cabin: { x: 2, z: -10 },
  hut: { x: 25, z: -4.6 },
  lake: { x: 14.5, z: 1.4 },
  field: { x: -15, z: 8 },
  slope: { x: -22, z: -10.5 },
  spring: { x: 14, z: -12 },
  lantern: { x: 4, z: 10.2 },
} as const;

export const ROADS: readonly Road[] = [
  [[21, 12.4], [14, 10.4], [7, 6.6], [0, 1.6], [-7, 0], [-14, -1.4], [-21, -5]],
  [[-8, -4.6], [-7, 0]],
  [[2, -6.6], [0, 1.6]],
  [[2, -4.6], [9, -8], [13.4, -9.4]],
];

/** The frozen lake: middle, half axes, height of the ice. */
export const LAKE = { x: 14.5, z: 0.8, rx: 7.2, rz: 4.6, y: 1.1 } as const;

const COAST: Coast = { x: 0, z: -1, rx: 32, rz: 20.5, wobble: 0.6, seed: 0.9 };

export function land(x: number, z: number, out: LandSample): LandSample {
  const d = inland(COAST, x, z), inl = smoothstep(2, 8, d);
  let h = coastHeight(d, 2.4, 0.4);
  h += (4.2 * bump(x, z, -23, -11.5, 4.6) + 2.2 * bump(x, z, 21, -13, 4.4) + 1.2 * bump(x, z, -3, -16, 4)) * inl;
  h += (noise2(x * 0.18, z * 0.18) - 0.5) * 0.5 * inl;
  const e = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  h = lerp(h, LAKE.y, 1 - smoothstep(0.95, 1.4, e));
  const field = patch(x, z, -15.4, 8.8, 13.2, 7) * smoothstep(2.6, 4.4, d);
  h = lerp(h, 1.35, field * 0.9);
  out.h = drownRim(h, x, z);
  out.grass = smoothstep(1.7, 3.4, d) * (1 - field);
  out.stuff = field;
  out.path = roadCover(ROADS, x, z) * out.grass;
  return out;
}
