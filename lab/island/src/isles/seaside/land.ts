/** The shape of the seaside: a main island with a wide south beach, and a small isle with a lighthouse. */
import { lerp, smoothstep } from '../../core/math.ts';
import { noise2 } from '../../core/rng.ts';
import { bump, drownRim, roadDistance } from '../shape.ts';
import type { LandSample, Road } from '../types.ts';

/** Spots of the seaside. y is found with ground.height(). */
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
  /** The truck garage by the west road, let into the foot of the hill. */
  garage: { x: -22.2, z: -2 },
  beach: { x: -6, z: 11 },
} as const;

/** Roads, drawn on the grass. */
export const ROADS: readonly Road[] = [
  [[-32, 3], [-26, 2.4], [-19, 3.4], [-12, 2.6], [-5, 2.6], [1.5, 1.8], [8, 1], [13, -2.4], [18.5, -4]],
  [[1.5, 1.8], [-1, 6], [-3, 10]],
  [[-12, 2.6], [-14.5, -2], [-19, -4.5], [-21, -9]],
  [[1.5, 1.8], [2.5, -5], [1.5, -9.5]],
  [[27, -4], [31, -4.2], [35, -5.4]],
];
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
    // A level yard for the garage and its porch.
    const { garage: g } = PLACES, yard = Math.hypot(Math.max(Math.abs(x - g.x) - 3, 0), Math.max(Math.abs(z - g.z - 0.8) - 2.6, 0));
    h = lerp(h, 1.95, (1 - smoothstep(0, 2.4, yard)) * inl);
  }
  // Lighthouse isle.
  const bx = x - 35.5, bz = z + 6, br = Math.hypot(bx, bz), bt = Math.atan2(bz, bx);
  const E = 8.7 + 0.5 * Math.sin(3 * bt + 1) + 0.3 * Math.sin(5 * bt) - br;
  const h2 = E < 0 ? -3.4 * (1 - Math.exp((E * 0.42) / 3.4)) : 0.8 * Math.min(E / 2.6, 1) + 0.55 * smoothstep(1.6, 4.4, E) + 1.0 * bump(x, z, 36.4, -9, 2.6);
  h = Math.max(h, h2);
  // The channel under the bridge is always too deep to wade.
  if (h < 0) h -= 0.9 * Math.exp(-((x - 22.8 - 1.3 * Math.sin((z + 4) * 0.42)) ** 2) / 7) * smoothstep(0, -0.5, h);
  h = drownRim(h, x, z);
  const g1 = smoothstep(shore - 0.9, shore + 0.9, D), g2 = smoothstep(1.4, 3, E);
  out.h = h;
  out.grass = Math.max(g1, g2);
  out.path = (1 - smoothstep(0.75, 1.5, roadDistance(ROADS, x, z))) * out.grass;
  return out;
}

