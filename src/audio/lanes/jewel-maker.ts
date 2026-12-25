/** The beach workshop: wire that bends, beads that slide and click. */
import { bell, MAJOR_SCALE, noise, pick, slide, tone, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** The wire gives a little, a bright soft bend. */
  bend: (step) => [slide(pick(MAJOR_SCALE, step) * 0.94, pick(MAJOR_SCALE, step) * 1.06, 0, 0.16, 0.08, 0.28), noise(3200, 2, 0, 0.02, 0.06)],
  /** A bead runs down the string and touches the next one. */
  bead: (step) => [{ ...noise(2600, 1.6, 0, 0.03, 0.26, 0.04), to: 3600, glide: 0.26 }, ...bell(pick(MAJOR_SCALE, step) * 2, 0.3, 0.07, 0.4), tone(pick(MAJOR_SCALE, step), 0.3, 0.06, 0.16)],
};
