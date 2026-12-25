/** The tractor shop: pouring, and an engine that wakes up softly. */
import { A4, bell, C5, E5, G4, G5, noise, slide, tone, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** A gentle glug. */
  pour: (step) => [slide(300 + step * 30, 430 + step * 34, 0.14, 0, 0.07, 0.2), slide(340 + step * 30, 500 + step * 34, 0.12, 0.18, 0.06, 0.2), noise(1400, 0.8, 0, 0.02, 0.4, 0.05)],
  /** It tries: putt, putt. */
  putt: (step) => [0, 0.13, 0.26].slice(0, 1 + Math.min(2, step)).flatMap((at) => [tone(G4 * 1.02 ** step, at, 0.08, 0.1), noise(520, 1.2, at, 0.04, 0.09)]),
  /** It runs: a row of soft putts and a warm chord. */
  runs: () => [...[0, 0.11, 0.22, 0.33, 0.44, 0.55].flatMap((at, i) => [tone(i % 2 ? A4 : G4, at, 0.06, 0.1), noise(560, 1.2, at, 0.025, 0.08)]), ...bell(C5, 0.5, 0.045, 0.5), ...bell(E5, 0.62, 0.045, 0.45), ...bell(G5, 0.74, 0.045, 0.4)],
};
