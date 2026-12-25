/** The flower studio: watering, a plant stretching up, and a stem picked. */
import { bell, BUBBLE_PITCHES, MAJOR_SCALE, noise, pick, slide, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  water: (step) => [{ ...noise(2600, 0.7, 0, 0.05, 0.42, 0.08), to: 2000, glide: 0.4 }, ...[0.05, 0.16, 0.27].map((at, i) => slide(BUBBLE_PITCHES[(step + i) % 6], BUBBLE_PITCHES[(step + i) % 6] * 1.3, 0.07, at, 0.035, 0.1)), slide(420, 760, 0.3, 0.2, 0.05, 0.34)],
  pick: (step) => [noise(2300, 1.4, 0, 0.05, 0.06), ...bell(pick(MAJOR_SCALE, step), 0.04, 0.08, 0.45)],
};
