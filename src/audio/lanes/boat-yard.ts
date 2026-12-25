/** The boat yard: a plank lets go, filling squeezes out, a boat meets the sea. */
import { C5, E5, G4, noise, slide, swell, tone, warm, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** Wood creaks a little. */
  creak: (step) => [slide(330 + step * 30, 392 + step * 34, 0.16, 0, 0.06, 0.2), noise(900, 2, 0.04, 0.03, 0.12)],
  /** Filling comes out of the tube. */
  squeeze: (step) => [slide(420 + step * 24, 350 + step * 24, 0.24, 0, 0.05, 0.28, 0.04), noise(1500, 1, 0, 0.02, 0.24, 0.05)],
  /** Down the slip: a long soft slide. */
  slip: () => [{ ...noise(700, 0.8, 0, 0.06, 0.6, 0.15), to: 420, glide: 0.6 }, { ...swell(294, 262, 0.05, 0.2, 0.4) }],
  /** A small friendly horn, never loud. */
  horn: () => [...warm(G4, 0, 0.08, 0.4), ...warm(C5, 0.34, 0.08, 0.5), tone(E5, 0.34, 0.025, 0.4)],
};
