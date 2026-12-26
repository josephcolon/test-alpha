/**
 * How the toys of the snow isle find each other: a ball that rolls into the warm spring, a hat out
 * of the fishing hole that flies to a snow friend, a sled that writes on the ice. Each toy hangs its
 * handle in here when it is installed. A toy that is missing is simply not asked (hence the `?.`).
 */
import type { Who } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import type { Aurora } from './aurora.ts';
import type { Balls } from './balls.ts';
import type { Carousel } from './carousel.ts';
import type { Chicks } from './chicks.ts';
import type { Figures } from './figures.ts';
import type { Hole } from './hole.ts';
import type { IceWorks } from './iceworks.ts';
import type { Lake } from './lake.ts';
import type { Lanterns } from './lanterns.ts';
import type { Riders } from './riders.ts';
import type { Sled } from './sled.ts';
import type { Spring } from './spring.ts';
import type { Stones } from './stones.ts';

export interface Hub {
  riders?: Riders;
  balls?: Balls;
  figures?: Figures;
  lake?: Lake;
  stones?: Stones;
  chicks?: Chicks;
  hole?: Hole;
  sled?: Sled;
  works?: IceWorks;
  spring?: Spring;
  lanterns?: Lanterns;
  aurora?: Aurora;
  carousel?: Carousel;
}

const hubs = new WeakMap<Island, Hub>();

export function hubOf(is: Island): Hub {
  let h = hubs.get(is);
  if (!h) hubs.set(is, (h = {}));
  return h;
}

/** Soft pastel colours for things that choose their own. */
export const SOFT = [0xff9fc4, 0x8fd2f5, 0xffd76e, 0x8fdcb4, 0xc0a5f5, 0xffb38a] as const;

/** Numbers out of a save, whatever came back: a list of finite numbers, or null. */
export function numbers(v: unknown, least = 0): number[] | null {
  return Array.isArray(v) && v.length >= least && v.every((n) => Number.isFinite(n)) ? (v as number[]) : null;
}

/** A whole number between two ends, whatever it was. */
export const whole = (v: unknown, a: number, b: number): number => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v as number))) : a);

/** Both heroes near a place are glad about it. */
export function cheerNear(is: Island, x: number, z: number, r = 9): void {
  for (const w of ['truck', 'unicorn'] as Who[]) {
    const h = is.heroes[w];
    if (!h.busy && Math.hypot(h.pos.x - x, h.pos.z - z) < r) h.cheer();
  }
}
