/** The engine room: water running, a lever, a tram's bell. */
import { A5, bell, C5, E5, noise, slide, tone, type Recipe } from '../parts';

export const sfx: Readonly<Record<string, Recipe>> = {
  /** Water comes along the pipes, a step higher each time. */
  flow: (step) => [slide(360 + step * 34, 520 + step * 40, 0.3, 0, 0.055, 0.34, 0.03), noise(1300, 0.8, 0, 0.025, 0.42, 0.08)],
  /** A lever clicks down. */
  lever: (step) => [slide(520 - (step % 3) * 30, 380, 0.09, 0, 0.07, 0.12), tone(392, 0.09, 0.06, 0.12), noise(1100, 1.4, 0.08, 0.03, 0.05)],
  /** Two soft rings. */
  ding: () => [...bell(E5, 0, 0.06, 0.5), ...bell(E5, 0.32, 0.06, 0.6)],
  /** The motor hums up. */
  wake: () => [slide(262, 392, 0.7, 0, 0.06, 0.8, 0.12), ...bell(C5, 0.55, 0.04, 0.45), ...bell(A5, 0.68, 0.03, 0.4)],
};
