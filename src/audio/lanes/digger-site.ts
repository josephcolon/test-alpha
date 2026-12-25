/** The building site: soil, loads, the roller and the swing. */
import { C5, D5, E5, G4, G5, noise, slide, tone, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** The bucket goes into the soil: a soft crunch. */
  dig: () => [{ ...noise(1100, 0.9, 0, 0.09, 0.22, 0.02), to: 700, glide: 0.2 }, noise(1900, 1.4, 0.07, 0.04, 0.1), tone(G4, 0, 0.04, 0.12)],
  /** Little stones trickle down. */
  pour: () => [0, 0.09, 0.17, 0.27, 0.38, 0.5].flatMap((at, i) => [noise(2100 + (i % 3) * 420, 1.6, at, 0.05, 0.09), tone([E5, G5, D5][i % 3], at, 0.016, 0.06)]),
  /** The heavy drum goes over a lump. */
  roll: () => [{ ...noise(800, 0.8, 0, 0.09, 0.36, 0.06), to: 1200, glide: 0.3 }, slide(G4, C5, 0.26, 0, 0.05, 0.3, 0.04)],
  /** The swing goes out and comes back. */
  swing: () => [slide(D5, G5, 0.5, 0, 0.05, 0.55, 0.12), slide(G5, D5, 0.45, 0.52, 0.04, 0.5, 0.12)],
};
