/**
 * Small parts for the steps of an isle: counting from now on, a way with several places, and wishes
 * that an adventure has answered on its way.
 */
import { WHO, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Ask } from '../life/asks.ts';
import type { Friend } from '../life/friends.ts';
import type { Goal } from '../life/wishes.ts';
import type { Kind } from '../life/friends.ts';
import { TOO } from './steps.ts';
import type { StepSpec } from './types.ts';

type Count = Pick<StepSpec, 'done'> & { begin: () => void };

/** This number has grown by `n` since the step began. With two children by twice as much, or by `n` and a while longer. */
export function grew(is: Island, read: () => number, n = 1): Count {
  let from = 0, first = -1;
  return {
    begin: () => { from = read(); first = -1; },
    done: () => {
      const k = read() - from;
      if (k < n) return false;
      if (first < 0) first = is.time;
      return k >= n * 2 || is.party.count === 1 || !(is.party.steered('truck') && is.party.steered('unicorn')) || is.time - first > TOO;
    },
  };
}

/** The same for what happens only once, whoever does it. */
export function once(read: () => number, n = 1): Count {
  let from = 0;
  return { begin: () => { from = read(); }, done: () => read() - from >= n };
}

/** From place to place: whoever `leads` (or anybody) has to come past each of them. */
export function route(is: Island, places: readonly (readonly [number, number])[], leads: (who: Who) => boolean = () => true, near = 2.8): Count & { target: (who: Who, out: Goal) => void } {
  let k = 0;
  return {
    begin: () => { k = 0; },
    done: () => {
      const p = places[k];
      if (p) for (const w of WHO) if (leads(w) && Math.hypot(is.heroes[w].pos.x - p[0], is.heroes[w].pos.z - p[1]) < near) { k++; is.sound.play('plip', { x: p[0], z: p[1], pitch: 0.8 + k * 0.15 }); break; }
      return k >= places.length;
    },
    target: (_who, out) => { const p = places[Math.min(k, places.length - 1)]!; is.folk.to(out, p[0], p[1], 0.8, 1); },
  };
}

/** Somebody of this kind, or null while nobody of them lives here. */
export const someone = (is: Island, kind: Kind): Friend | null => is.folk.friends.find((f) => f.kind === kind) ?? null;

/** These wishes were answered on the way: they come true now, with everything that belongs to it. */
export function answer(is: Island, ...ids: string[]): void {
  for (const w of is.wishes.list) if (ids.includes(w.id) && !w.granted) w.done = () => true;
}

/** Evening for the end of a story. It is a short one: there is so much left to do in the sun. */
export function nightfall(is: Island, sec = 7): void {
  if (is.day.t > 0.6) return;
  is.adventures.dawn = true;
  is.day.to(1, is.reduced ? sec * 0.6 : sec);
  is.tasks.after(34, () => { is.adventures.dawn = false; if (is.day.t > 0.9) is.day.to(0, is.reduced ? 5 : 12); });
}

/** One of the ready-made wishes as a step inside a story: made when it begins, without thanks of its own. */
export function part(words: Pick<StepSpec, 'picture' | 'caption'> & Partial<StepSpec>, make: () => Ask): StepSpec {
  let now: Ask | null = null;
  return {
    action: '',
    begin: () => { now = make(); },
    done: () => !!now?.done(),
    target: (who, out) => now?.goal(who, out),
    help: (who) => now?.help?.(who),
    end: () => { now = null; },
    ...words,
  };
}

let last = '';
/** Somebody who stands about, not the same as the time before. A wish of their own may be open: that one waits. */
export function anyone(is: Island): Friend | null {
  const free = is.folk.friends.filter((f) => !f.on && !f.going && f.swim === null), other = free.filter((f) => f.kind !== last), f = other.length ? is.rng.pick(other) : free[0] ?? null;
  if (f) last = f.kind;
  return f;
}
