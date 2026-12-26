/** The city: a level isle with two streets, a square between them, a park and a building ground. */
import { lerp, smoothstep } from '../../core/math.ts';
import { noise2 } from '../../core/rng.ts';
import { box, coastHeight, bump, drownRim, inland, patch, roadCover, type Coast } from '../shape.ts';
import type { LandSample, Road } from '../types.ts';

export const PLACES = {
  start: { x: -2.4, z: 0.2 },
  garage: { x: -15.6, z: -9.4 },
  bakery: { x: 1.6, z: -10 },
  station: { x: 18.4, z: -9.6 },
  site: { x: 16, z: 8.6 },
  park: { x: -20, z: 7.4 },
  square: { x: -2, z: 2.8 },
  lantern: { x: -7.4, z: 9.6 },
} as const;

export const ROADS: readonly Road[] = [
  // The high street, and the harbour street in front of it.
  [[-30, -4], [-15, -4.2], [0, -4.4], [15, -4.2], [30, -3.4]],
  [[-27, 1.6], [-14, 2.2], [0, 2.6], [14, 1.4], [27, 1.6], [30, -3.4]],
  [[27, 1.6], [32, 4.2]],
  [[-30, -4], [-27, 1.6]],
  [[-2, -4.4], [-2, 2.6], [-4, 9], [-6, 15]],
  [[-14, 2.2], [-17, 5]],
];

const COAST: Coast = { x: 0, z: -1, rx: 36, rz: 20.5, wobble: 0.3, seed: 3.3 };

export function land(x: number, z: number, out: LandSample): LandSample {
  const d = inland(COAST, x, z), inl = smoothstep(2, 7, d);
  let h = coastHeight(d, 2.2, 0.45);
  h += (1.6 * bump(x, z, -25.5, 9.5, 3.6) + 0.8 * bump(x, z, 0, -16, 6)) * inl + (noise2(x * 0.15, z * 0.15) - 0.5) * 0.14 * inl;
  const site = patch(x, z, 16.4, 9.4, 12.6, 5.6) * smoothstep(3, 4.8, d);
  h = lerp(h, 1.45, site * 0.9);
  out.h = drownRim(h, x, z);
  // A paved square is all road.
  const paved = box(x, z, -8, -4.4, 4, 5.2, 0.6);
  out.grass = smoothstep(1.4, 3, d) * (1 - site);
  out.stuff = site;
  out.path = Math.max(roadCover(ROADS, x, z, 1.5), paved) * out.grass;
  return out;
}
