/** The railway: couplings, wheels and a soft whistle. */
import { A5, bell, E5, G5, noise, tone, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** Two wagons couple: a round wooden clack. */
  couple: () => [tone(E5, 0, 0.09, 0.08), tone(G5, 0.08, 0.08, 0.12), noise(1800, 1.2, 0, 0.04, 0.05)],
  /** Wheels over the joints. */
  wheels: () => [0, 0.11, 0.42, 0.53, 0.84, 0.95].map((at, i) => noise(i % 2 ? 1500 : 1150, 1.4, at, 0.055, 0.06)),
  /** A little whistle, two soft notes. */
  toot: () => [tone(G5, 0, 0.05, 0.26), tone(A5, 0.02, 0.03, 0.24), tone(G5, 0.32, 0.05, 0.42), ...bell(A5, 0.34, 0.025, 0.5)],
};
