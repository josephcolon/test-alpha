/** One thing at a time: what other friends wish for shows its picture only to somebody who stands beside them. */
import { WHO, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Side } from './side.ts';

/** A wish that is not the next step shows its picture only this near. */
const CLOSE = 6.5;

export function hush(is: Island, sides: Record<Who, Side>, plays: (w: Who) => boolean, on: boolean): void {
  const { list } = is.wishes;
  for (let i = 0; i < list.length; i++) {
    const b = list[i]!.bubble;
    if (!b) continue;
    b.mini = on && !b.call;
    // What calls from the edge (bedtime) waits as well until it is the next step: two things that point are one too many.
    if (!b.mini) { b.quiet = on && b.call === true && is.adventures.current !== null && is.adventures.wish !== list[i]; continue; }
    let far = true;
    for (let k = 0; k < 2; k++) {
      const w = WHO[k]!, a = sides[w], p = is.heroes[w].pos;
      if (!plays(w)) continue;
      // Not on the way to the step: every picture in sight looks like something that has to be done.
      if (a.free > 0 && Math.hypot(b.x - p.x, b.z - p.z) < CLOSE) far = false;
      // Where the big arrow stands there is no room for a second picture.
      if (Math.hypot(b.x - a.x, b.z - a.z) < 2.5) { far = true; break; }
    }
    b.quiet = far;
  }
}
