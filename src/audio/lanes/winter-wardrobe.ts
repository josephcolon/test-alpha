/** The knitting cabin: needles, yarn going round, a pompom that springs open. */
import { MAJOR_SCALE, noise, pick, slide, tone, warm, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** Wooden needles, a few soft clicks, and a note that climbs with the rows. */
  knit: (step) => [0, 0.09, 0.18].flatMap((at) => [noise(2100, 3, at, 0.05, 0.03), tone(880, at, 0.02, 0.03)]).concat(warm(pick(MAJOR_SCALE, step), 0.16, 0.08, 0.3)),
  /** Yarn once round. */
  wind: (step) => [{ ...noise(1300, 0.9, 0, 0.05, 0.3, 0.06), to: 2200, glide: 0.3 }, slide(pick(MAJOR_SCALE, step) * 0.9, pick(MAJOR_SCALE, step), 0.2, 0.05, 0.06, 0.3)],
  /** Snip, and it springs open. */
  poof: () => [noise(2600, 2, 0, 0.05, 0.05), { ...noise(1100, 0.7, 0.12, 0.065, 0.4, 0.03), to: 2400, glide: 0.3 }, ...warm(783.99, 0.14, 0.07, 0.5)],
};
