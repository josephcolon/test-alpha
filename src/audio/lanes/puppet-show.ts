/** The puppet show: a curtain, a music box, a lamp. */
import { A5, bell, C5, C6, D6, E5, E6, G5, noise, slide, tone, type Recipe } from '../parts';

/** The little tune: one bar for each tap. */
const TUNE: readonly (readonly number[])[] = [[C6, E6, D6], [A5, C6, G5], [G5, A5, C6], [E6, D6, C6]];

export const sfx: Readonly<Record<string, Recipe>> = {
  /** The curtain slides open. */
  open: () => [{ ...noise(700, 0.8, 0, 0.05, 0.7, 0.15), to: 1500, glide: 0.7 }, ...bell(C5, 0.1, 0.05, 0.4), ...bell(E5, 0.3, 0.05, 0.4), ...bell(G5, 0.5, 0.05, 0.5)],
  /** Three notes from the music box; another bar at every tap. */
  tune: (step) => TUNE[(Math.max(1, Math.round(step) || 1) - 1) % TUNE.length].flatMap((f, i) => bell(f, i * 0.2, 0.06, 0.4)),
  /** A lamp comes on. */
  light: (step) => [slide(G5, [C6, D6, E6, C6][(Math.max(1, Math.round(step) || 1) - 1) % 4], 0.12, 0, 0.05, 0.3), tone(E6, 0.08, 0.03, 0.3)],
};
