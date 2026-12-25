/** The parade: a friendly horn (two warm notes) and a handful of petals. */
import { A5, bell, C5, C6, E5, G5, noise, pick, warm, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** Two soft notes, another pair each time. */
  horn: (step) => [...warm(pick([C5, E5, G5, E5], step), 0, 0.075, 0.26), ...warm(pick([G5, A5, C6, C6], step), 0.2, 0.075, 0.42)],
  petals: (step) => [{ ...noise(2400, 0.7, 0, 0.04, 0.5, 0.06), to: 1300, glide: 0.5 }, ...bell(pick([G5, A5, C6, A5], step), 0.05, 0.045, 0.4)],
};
