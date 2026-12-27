/**
 * Small stories for every isle, told again and again when its own adventures are done: 2 to 4 steps,
 * each time with another friend, place or thing. An isle picks what it has (`commonTales`) and adds
 * its own with is.adventures.endless().
 */
import type { Goal } from '../life/wishes.ts';
import { hole, hop, idleFriend, paint, seek } from '../life/asks.ts';
import type { Island } from '../island.ts';
import { ink } from '../toys/build/shared.ts';
import type { Friend } from '../life/friends.ts';
import type { Spot } from '../isles/types.ts';
import { faceOf } from './faces.ts';
import { anyone } from './parts.ts';
import { each } from './steps.ts';
import type { AdventureSpec, StepSpec } from './types.ts';

/** What can be made here: the door, what is behind it, and how to say it. */
export interface Shop { door: string; project: string; picture: string; caption: string; action?: string }

/** Go and hop with this friend: how most stories end. */
export const hopWith = (is: Island, f: Friend): StepSpec => is.adventures.step.ask({ picture: faceOf(f.kind), action: (w) => (w === 'unicorn' ? 'jump' : 'horn'), caption: 'hop together' }, () => (f.on ? null : hop(is, f)));

/** The truck's brush is dry: through a puddle first. The unicorn has her horn, and skips it. */
export const fetchPaint = (is: Island): StepSpec => ({
  picture: 'brush', action: 'brush', caption: 'fetch some paint',
  can: () => (is.party.count === 2 || is.party.lead === 'truck') && ink.truck.left <= 0 && is.folk.puddle !== null,
  done: each(is, (w) => ink[w].left > 0),
  // Each child has a puddle of its own: in the same one they would stand in each other's way.
  target: (w, o) => { const p = w === 'unicorn' && is.folk.puddles[0] ? is.folk.puddles[0] : is.folk.puddle!; into(is, o, p); },
  also: (_w, at) => { for (const p of is.folk.puddles) if (at.on(p.x, is.ground.height(p.x, p.z), p.z, 1.2)) return (o) => { into(is, o, p); return true; }; return false; },
  help: (w) => { const p = is.folk.puddle!; is.folk.dip(w, p.x, p.z); },
});
const into = (is: Island, o: Goal, p: Spot): void => { is.folk.to(o, p.x, p.z, 0.5, 0.6); o.then = is.folk.sign('brush', (v) => { if (ink[v].left <= 0) is.folk.dip(v, p.x, p.z); }); };

/** Show this friend what has just been made. */
export const showTo = (is: Island, f: Friend): StepSpec => is.adventures.step.hello(() => f, { picture: faceOf(f.kind), caption: `show the ${f.kind}` }, () => {
  f.hop(4);
  is.fx.burst('star', f.x, f.y + f.look.tall, f.z, { n: 10, color: [0xffe28a, 0xffffff, 0xff9fc4], size: 0.2, out: 1.8, up: 2.4, fall: 0.25, life: 1 });
});

export function commonTales(is: Island, shops: readonly Shop[], hides: readonly Spot[]): void {
  const A = is.adventures, { step } = A, { rng } = is;
  const tale = (id: string, make: (f: Friend) => Omit<AdventureSpec, 'id' | 'friend'> | null): void => A.endless(id, () => {
    // Whoever has nothing on the mind first; later in the game everybody has a wish of their own.
    const f = idleFriend(is) ?? anyone(is), s = f && make(f);
    return s && { id, friend: () => f, ...s };
  });

  // Make something, show it. The workshops take turns.
  let shop = rng.int(0, shops.length);
  if (shops.length) tale('make', (f) => {
    const { door, project, ...words } = shops[shop++ % shops.length]!;
    return { steps: [step.workshop(door, project, words), showTo(is, f), hopWith(is, f)] };
  });
  // Hide and seek.
  tale('seek', (f) => {
    const far = hides.filter((p) => { const d = Math.hypot(p.x - f.x, p.z - f.z); return d > 8 && d < 30; });
    if (!far.length || f.swim !== null) return null;
    return { steps: [
      step.hello(() => f, { picture: faceOf(f.kind), caption: 'say hello' }),
      step.ask({ picture: 'seek', action: 'seek', caption: `find the ${f.kind}` }, () => seek(is, f, rng.pick(far))),
      hopWith(is, f),
    ] };
  });
  // Another colour for a house.
  tale('colour', (f) => {
    const all = is.scenery.houses;
    if (!all.length) return null;
    const h = rng.pick([...all]);
    return { steps: [fetchPaint(is), step.ask({ picture: 'house', caption: 'paint the house' }, () => paint(is, f, h, 'brush|house')), hopWith(is, f)] };
  });
  // Dig, and there was something in it.
  tale('treasure', (f) => ({ steps: [
    step.ask({ picture: 'scoop', caption: 'dig a hole' }, () => {
      const h = hole(is, f);
      return h && { ...h, grant: (again) => { h.grant(again); if (!again) found(is); } };
    }),
    showTo(is, f),
  ] }));
}

/** A little gold flies out of the ground, for whoever stands there. */
function found(is: Island): void {
  const h = is.heroes[is.party.lead], x = h.pos.x + h.fx * 2, z = h.pos.z + h.fz * 2, y = is.ground.height(x, z);
  is.sound.play('sparkle', { x, z });
  for (let i = 0; i < 3; i++) is.tasks.after(i * 0.25, () => is.fx.burst('star', x, y + 0.4, z, { n: 12, color: [0xffd267, 0xfff0b8, 0xffffff], size: 0.26, out: 1.8, up: 4, fall: 0.5, life: 1.3 }));
}
