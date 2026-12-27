/**
 * Ready-made steps. An adventure is mostly written with these:
 *
 *   const step = stepsOf(is);
 *   is.adventures.add({ id: 'pig', friend: () => is.folk.by('pig'), steps: [step.wish('firstcrop'), step.workshop('barn', 'tractor-shop'), step.hello(...)] });
 */
import { projectOf } from '../bench/index.ts';
import { WHO, other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { IsleId } from '../isles/types.ts';
import type { Ask } from '../life/asks.ts';
import type { Friend } from '../life/friends.ts';
import type { Wish } from '../life/wishes.ts';
import type { Each, StepSpec } from './types.ts';
import { ISLE, frames, sayWish } from './words.ts';

/** A child whose friend has done it already gets this long to do it too. */
export const TOO = 4;

/**
 * True when every child who plays has done it, or when one has and the other is busy elsewhere. Each has
 * a part of its own, but nobody is waited for for ever.
 */
export function each(is: Island, has: (who: Who) => boolean): Each {
  let first = -1;
  return Object.assign(() => {
    let n = 0;
    for (let i = 0; i < 2; i++) if (has(WHO[i]!)) n++;
    if (!n) { first = -1; return false; }
    if (first < 0) first = is.time;
    return n === 2 || is.party.count === 1 || !(is.party.steered('truck') && is.party.steered('unicorn')) || is.time - first > TOO;
  }, { has });
}

export interface Steps {
  /** Any wish of this isle. It is skipped while nobody has it, and ticked when it has come true. */
  wish(id: string, words?: Partial<Pick<StepSpec, 'picture' | 'action' | 'caption'>>): StepSpec;
  /** Make this at the workshop behind that door; no choosing in between. */
  workshop(door: string, project: string, words: { picture: string; action?: string; caption: string }): StepSpec;
  /** Onto the ferry, and the map shows which isle. */
  ferry(to: () => IsleId): StepSpec;
  /**
   * A ready-made wish of life/asks.ts as a step, made at the moment it begins: for hopping together at the
   * end, and for stories that are told again and again. Null: it does not fit just now, go on.
   */
  ask(words: { picture: string; action?: StepSpec['action']; caption: string }, make: () => Ask | null): StepSpec;
  /** Go to a friend and say hello: a honk or a whinny. */
  hello(f: () => Friend, words: { picture: string; caption: string }, then?: () => void): StepSpec;
}

export function stepsOf(is: Island): Steps {
  const { folk } = is;
  return {
    wish(id, words = {}) {
      const find = (): Wish | null => { const { list } = is.wishes; for (let i = 0; i < list.length; i++) if (list[i]!.id === id) return list[i]!; return null; };
      const open = (): Wish | null => { const w = find(); return w && !w.granted ? w : null; };
      return {
        get picture() { const w = find(); return words.picture ?? (w ? frames(w.icon)[0]! : 'heart'); },
        // Empty: the guide looks what the answer is just now (seeds, then a hoof, then a gift).
        action: words.action ?? '',
        get caption() { const w = find(); return words.caption ?? (w ? sayWish(w) : ''); },
        wish: open,
        can: () => { const w = find(); return !!w && is.wishes.ready(w); },
        // The friend may be thinking of something else: now it is this.
        begin: () => { const w = open(); if (w) is.wishes.first(w); },
        target: (who, out) => { const w = open(); if (w) w.goal(who, out); },
        done: () => !open(),
        help: (who) => open()?.help?.(who),
      };
    },

    workshop(id, project, words) {
      const door = is.doors.get(id), known = projectOf(project);
      let made = false, was: ((who: Who) => void) | null = null;
      // Going in and out again twice without making anything is an answer too.
      let tries = 0;
      is.events.on('worked', (e) => { if (e.project === project && (e.thing || ++tries > 1)) made = true; });
      const thing = is.interact.things.find((t) => t.id === 'door:' + id);
      return {
        ...words,
        action: words.action ?? 'hammer',
        can: () => !!door && !!known && !!thing,
        done: () => made,
        target: (_who, out) => {
          folk.to(out, thing!.x, thing!.z, 2.4, 3.4);
          out.then = (v) => thing!.acts[v]!.run(v);
        },
        begin: () => {
          if (!door) return;
          was = door.open;
          door.open = (who) => { if (!is.bench.open(project, who, door)) door.leave(); };
        },
        end: () => { if (door && was) door.open = was; was = null; made = false; tries = 0; },
      };
    },

    ferry(to) {
      const boat = is.interact.things.find((t) => t.id === 'ferry')!, d = is.def.dock;
      return {
        get picture() { return ISLE[to()].picture; },
        action: 'ferry',
        get caption() { return ISLE[to()].say; },
        done: () => false,
        own: true,
        target: (_who, out) => {
          // The far end of the jetty: from there the deck is one step away.
          folk.to(out, d.x + Math.sin(d.yaw) * d.length * 0.75, d.z + Math.cos(d.yaw) * d.length * 0.75, 1.6, 2.4);
          out.then = (v) => boat.acts[v]!.run(v);
        },
      };
    },

    ask(words, make) {
      let now: Ask | null = null;
      return {
        ...words,
        action: words.action ?? '',
        begin: () => { now = make(); },
        done: () => !now || now.done(),
        target: (who, out) => { now?.goal(who, out); },
        help: (who) => now?.help?.(who),
        end: () => {
          const a = now;
          now = null;
          if (!a) return;
          // Left half way (another picture was touched): it is put away without a show.
          const come = a.done();
          a.grant(!come);
          // It makes the isle grow like any other wish.
          if (come) is.events.emit('wish', { id: 'tale' });
        },
      };
    },

    hello(f, words, then) {
      const said: Record<Who, boolean> = { truck: false, unicorn: false };
      return {
        ...words,
        action: 'hello',
        near: 3.2,
        done: each(is, (w) => said[w]),
        begin: () => { said.truck = said.unicorn = false; },
        target: (_who, out) => {
          const at = f();
          folk.to(out, at.x, at.z, 2.4, at.y + at.look.tall);
          folk.face(out, at.x, at.z);
          out.then = (v) => {
            const h = is.heroes[v];
            is.interact.onHello(v);
            if (is.party.count === 1) said[other(v)] = true;
            said[v] = true;
            f().joy(2);
            h.gaze(at.x, at.z, 2);
            then?.();
          };
        },
      };
    },
  };
}
