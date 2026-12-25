/**
 * The sounds of the map. Also the example for a lane's own effects: export
 * `sfx`, one recipe per name, and play it with audio.sfx('<file>.<name>').
 * Keep each at or under a summed peak of 0.18 and 1.2 s, between 190 and
 * 4800 Hz (tests/unit/lines.test.ts checks every file here).
 */
import { bell, C6, E5, E6, G5, noise, slide, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** A place is chosen: two warm notes going out. */
  go: () => [...bell(E5, 0, 0.08, 0.3), ...bell(C6, 0.14, 0.08, 0.45)],
  /** Clouds drift away from a new place. */
  clouds: () => [{ ...noise(900, 0.8, 0, 0.05, 0.7, 0.2), to: 1700, glide: 0.8 }, slide(G5, C6, 0.6, 0.1, 0.06, 0.8, 0.2), ...bell(E6, 0.7, 0.04, 0.4)],
};
