/** The salon: foam, the little shower, a braid drawn tight, and the camera's soft chime (never a flash). */
import { bell, BUBBLE_PITCHES, C6, E6, G5, MAJOR_SCALE, noise, pick, slide, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  foam: (step) => [slide(BUBBLE_PITCHES[step % 6], BUBBLE_PITCHES[step % 6] * 1.5, 0.08, 0, 0.05, 0.12), slide(BUBBLE_PITCHES[(step + 2) % 6], BUBBLE_PITCHES[(step + 2) % 6] * 1.4, 0.08, 0.09, 0.045, 0.12), noise(2600, 0.8, 0, 0.025, 0.24, 0.05)],
  rinse: () => [{ ...noise(3000, 0.6, 0, 0.06, 0.5, 0.08), to: 2200, glide: 0.5 }, slide(900, 620, 0.12, 0.16, 0.03, 0.14)],
  braid: (step) => [noise(1700, 1, 0, 0.05, 0.16, 0.03), ...bell(pick(MAJOR_SCALE, step), 0.1, 0.07, 0.3)],
  photo: () => [noise(2200, 3, 0, 0.04, 0.05), ...bell(G5, 0.08, 0.06, 0.35), ...bell(C6, 0.22, 0.06, 0.4), ...bell(E6, 0.36, 0.05, 0.5)],
};
