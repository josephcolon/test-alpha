/** The tailor's shop: the tape, a stitch, the little machine, the warm iron. */
import { MAJOR_SCALE, noise, pick, slide, tone, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** The tape comes out by one more mark. */
  tape: (step) => [{ ...noise(1800, 1.4, 0, 0.04, 0.2, 0.03), to: 2600, glide: 0.2 }, tone(pick(MAJOR_SCALE, step), 0.1, 0.07, 0.26)],
  /** The needle goes down and the thread is pulled through. */
  stitch: (step) => [tone(pick(MAJOR_SCALE, step), 0, 0.03, 0.1), slide(pick(MAJOR_SCALE, step), pick(MAJOR_SCALE, step) * 1.12, 0.16, 0.06, 0.05, 0.22)],
  /** A few soft turns of the sewing machine. */
  machine: (step) => [0, 0.07, 0.14, 0.21].flatMap((at) => [noise(1500, 1.2, at, 0.03, 0.05), tone(pick(MAJOR_SCALE, step), at, 0.045, 0.06)]),
  /** Steam from the iron. */
  steam: () => [{ ...noise(2300, 0.7, 0, 0.06, 0.5, 0.08), to: 3400, glide: 0.5 }, tone(523.25, 0.02, 0.03, 0.3)],
};
