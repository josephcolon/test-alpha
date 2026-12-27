/**
 * Two children, one thing. Nobody can see from a touch which of them it was, and a thing that is for both must
 * not send only one away: then both go. Whoever has a finger on the glass or plays something else is left alone.
 */
import { other } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Side } from './side.ts';

/** So near to each other (units) two places are one thing. */
const SAME = 2.6;
/** A child who has done nothing for so long does not mind coming along. */
const STILL = 1.2;

/** Do both go to the same thing now? Then it wears the colours of both. */
export const shared = (is: Island, T: Side, U: Side): boolean => is.party.count === 2 && !T.finished && !U.finished && Math.hypot(T.x - U.x, T.z - U.z) < SAME;

/** The other child's hero comes along to what this one has touched. */
export function along(is: Island, mate: Side): boolean {
  const w = mate.who, h = is.heroes[w];
  return !is.input.touching(w) && h.idle > STILL && mate.free <= 0 && !is.folk.onErrand(w) && !(mate.walks && h.going);
}

/** On the ferry already, and the other one is still on its way: a stray touch on the land does not take anybody off again. A finger that steers does. */
export function boarded(is: Island, a: Side): boolean {
  if (is.adventures.now?.spec.id !== 'ferry' || !is.together.asking) return false;
  const p = is.heroes[a.who].pos;
  return is.party.waits === a.who || is.party.waits === other(a.who) && Math.hypot(p.x - a.tx, p.z - a.tz) < 6;
}
