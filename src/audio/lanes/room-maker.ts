/** The tower room: the lamp's soft click and glow, and three sleepy notes. */
import { bell, C5, C6, E5, E6, G5, noise, slide, warm, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  lamp: () => [noise(2400, 2, 0, 0.03, 0.05), slide(E5, G5, 0.3, 0.05, 0.06, 0.5, 0.06), ...bell(E6, 0.2, 0.05, 0.5)],
  night: () => [...warm(G5, 0, 0.07, 0.4), ...warm(E5, 0.28, 0.07, 0.4), ...warm(C5, 0.56, 0.07, 0.55), ...bell(C6, 0.6, 0.025, 0.4)],
};
