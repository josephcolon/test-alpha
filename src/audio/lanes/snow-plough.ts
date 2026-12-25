/** The snow plough: soft snow, grit and the little globe. */
import { bell, C6, E6, G5, noise, slide, tone, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** Snow slides to the side: a soft sweep. */
  push: () => [{ ...noise(1500, 0.7, 0, 0.09, 0.34, 0.06), to: 2600, glide: 0.3 }, slide(G5 / 2, G5 * 0.75, 0.24, 0, 0.03, 0.26, 0.05)],
  /** Grit rattles out of the tin. */
  grit: () => [0, 0.07, 0.15, 0.22].map((at, i) => noise(3000 + (i % 2) * 700, 1.6, at, 0.055, 0.06)),
  /** Snow puffs off. */
  puff: () => [{ ...noise(2200, 0.7, 0, 0.09, 0.26, 0.03), to: 1200, glide: 0.24 }, tone(C6, 0, 0.018, 0.12)],
  /** The present: a music-box flutter. */
  globe: () => [...bell(G5, 0, 0.06, 0.4), ...bell(C6, 0.16, 0.06, 0.4), ...bell(E6, 0.32, 0.06, 0.6)],
};
