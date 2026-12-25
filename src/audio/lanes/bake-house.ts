/** The bake house: pouring, a small oven bell, somebody enjoying a bite. */
import { A5, bell, C6, D6, E5, E6, G5, noise, pick, slide, type Recipe } from '../parts';

const UP: readonly number[] = [E5, G5, A5, C6];

export const sfx: Readonly<Record<string, Recipe>> = {
  /** Something goes into the bowl. */
  pour: (step) => [{ ...noise(1600, 0.9, 0, 0.05, 0.3, 0.03), to: 900, glide: 0.3 }, ...bell(pick(UP, step), 0.16, 0.05, 0.25)],
  /** The buns are golden. */
  ready: () => [...bell(C6, 0, 0.07, 0.4), ...bell(E6, 0.16, 0.06, 0.6)],
  /** A small happy bite. */
  yum: (step) => [slide(pick(UP, step), pick([G5, A5, C6, D6], step), 0.14, 0, 0.07, 0.2), slide(pick(UP, step), pick([A5, C6, D6, E6], step), 0.14, 0.2, 0.06, 0.26)],
};
