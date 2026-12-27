/**
 * The adventures of home, and the model for those of every other isle. A new game begins here: hello to
 * the puppy (how to steer, and the big button), the truck's garage (a workshop), then the garden, the
 * tower, a ball and an egg, and the treehouse, where the first lantern is hung for tonight. With it won,
 * the bird flies on to the ferry. later.ts has what comes after, and the party.
 */
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { each } from '../../guide/steps.ts';
import { hopWith } from '../../guide/tales.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { Goal } from '../../life/wishes.ts';
import { Builder } from '../../render/toy.ts';
import { ISLES } from '../types.ts';
import { forFriend, givenTo, growing } from './growing.ts';
import { installLater } from './later.ts';
import { handsOf } from './hands.ts';
import { petsOf } from './pets.ts';
import { poolOf, shapeOf } from './pool.ts';
import { treeOf } from './treehouse.ts';
import { hatching } from './wants.ts';

const COLORS = [0xff9fb4, 0xffd267, 0x8fd2f5, 0xb9a2ff, 0x9ce08f];

export const installAdventures: InstallToy = (is) => {
  const A = is.adventures, { step } = A, { folk } = is, dog = () => folk.by('dog'), sheep = () => folk.by('sheep');

  // ---- The truck's: hello, build at the garage, show it ----
  A.add({
    id: 'garage', suits: 'truck', order: 0, friend: dog,
    steps: [
      step.hello(dog, { picture: 'face:dog', caption: 'say hello' }),
      step.workshop('garage', 'truck-garage', { picture: 'truck', caption: 'build your truck' }),
      step.hello(dog, { picture: 'face:dog', caption: 'show the puppy' }),
    ],
    payoff: () => dog().hop(4),
  });

  // ---- Both: a strawberry from the seed to the puppy ----
  A.add({ id: 'garden', order: 1, friend: dog, steps: growing(is, 'strawberry', 'strawberry', forFriend(dog), givenTo(is, 'strawberry', 'dog'), { picture: 'face:dog', caption: 'feed the puppy' }), payoff: () => dog().hop(4) });

  // ---- The unicorn's: hello, dress up in the tower, show it ----
  A.add({
    id: 'tower', suits: 'unicorn', order: 0, friend: sheep,
    steps: [
      step.workshop('tower', 'dressing-tower', { picture: 'cape', action: 'sparkle', caption: 'dress the unicorn' }),
      step.hello(sheep, { picture: 'face:sheep', caption: 'show the sheep' }),
    ],
    payoff: () => sheep().hop(4),
  });

  // ---- The truck's: a ball for the puppy, and what he has buried ----
  A.add({
    id: 'puppy', suits: 'truck', order: 2, friend: dog,
    steps: [step.wish('fetch', { picture: 'ball', action: 'kick', caption: 'kick the ball' }), step.wish('bone', { picture: 'scoop', caption: 'dig a hole' }), hopWith(is, dog())],
    payoff: () => dog().hop(5),
  });

  // ---- The unicorn's: an egg, a nest, and somebody new ----
  const P = petsOf.get(is)!, egg = step.wish('egg');
  /** Every egg has a story of its own; `wish` only while the first one waits. */
  let hatched = 0;
  const hatch = hatching(is);
  const eggs = (): StepSpec[] => [
    { picture: 'egg', action: 'egg', caption: 'find the egg', begin: () => { hatched = P.hatched; }, can: () => !!P.egg(), wish: egg.wish!, done: () => P.egg()?.state !== 'egg', target: (w, o) => { hatch.goal(w, o); const e = P.egg(); if (o.then && e) o.then = (v) => P.lift(e, v); }, help: (w) => { const e = P.egg(); if (e) P.lift(e, w); } },
    { picture: 'nest', action: 'nest', caption: 'into the nest', can: () => !!P.egg(), wish: egg.wish!, done: () => P.egg()?.state === 'nest' || P.hatched > hatched, target: hatch.goal, help: () => { for (const w of WHO) handsOf(is).giveTo(w, 'nest'); } },
    { picture: 'cuddle', action: 'cuddle', caption: 'cuddle the egg', can: () => P.egg()?.state === 'nest', wish: egg.wish!, done: () => P.hatched > hatched, progress: () => P.warmth, target: hatch.goal, help: (w) => { const e = P.egg(); if (e) P.cuddle(e, w); } },
  ];
  A.add({ id: 'egg', suits: 'unicorn', order: 2, steps: eggs() });

  // ---- Both: up the tree, make it cosy, hang the lantern of home ----
  const trip = step.wish('treetrip'), tree = treeOf(is), up = (w: Who): boolean => tree.up(w) >= 0, cosy: Record<Who, boolean> = { truck: false, unicorn: false };
  is.events.on('tree', (e) => { if (e.what === 'furnished') cosy[e.who] = true; });
  const foot = (_w: Who, o: Goal): void => {
    folk.to(o, tree.foot.x, tree.foot.z, 1.6, is.ground.height(tree.foot.x, tree.foot.z) + 2.6);
    o.then = (v) => tree.climb(v);
  };
  let hung = false, hanging = false;
  for (const w of WHO) is.interact.addVerb({
    id: 'hang', who: w, rank: 4, icon: 'lantern', can: () => hanging && up(w),
    run: (v) => { const p = is.heroes[v].pos; hung = true; is.sound.play('sparkle'); is.fx.burst('star', p.x, p.y + 1.6, p.z, { n: 16, color: [0xffd267, 0xffffff, 0xff9fb4], size: 0.22, out: 2.4, up: 2.4, fall: 0.2, life: 1.3 }); },
  });
  A.add({
    id: 'treehouse', order: 3, friend: sheep, lantern: true,
    steps: [
      { picture: 'face:sheep', action: 'ride', caption: 'fetch the sheep', can: trip.can!, wish: trip.wish!, target: trip.target, help: trip.help!, done: () => !!sheep().on || trip.done() },
      { picture: 'treehouse', action: 'climb', caption: 'climb the tree', target: foot, begin: () => { cosy.truck = cosy.unicorn = hung = false; }, done: each(is, up) },
      { picture: 'teddy', action: 'teddy', caption: 'make it cosy', target: foot, button: 'tree', done: each(is, (w) => cosy[w]), help: (w) => { if (up(w)) tree.furnish(w); } },
      { picture: 'lantern', action: 'lantern', caption: 'hang the lantern', target: foot, button: 'hang', done: () => hung, help: (w) => { if (up(w)) hung = true; }, begin: () => { hanging = true; }, end: () => { hanging = false; } },
    ],
  });

  installLater(is, eggs);

  // The lanterns that are won hang in a row before the treehouse, for everybody to see how many there are.
  const pool = poolOf(is), { foot: at } = tree, rows = ISLES.map((id, i) => {
    const b = new Builder().ball(0.3, COLORS[i]!, { at: [0, 0, 0], scale: [1, 1.2, 1], seg: 9, rings: 6, pat: 'glow', color2: COLORS[i]! }).tube(0.12, 0.16, 0.08, 0xfff6e4, { at: [0, 0.38, 0], seg: 8 }).tube(0.02, 0.02, 0.5, 0xa9785a, { at: [0, 0.62, 0], seg: 4 });
    return { id, slot: pool.slot(420), shape: shapeOf(b.build()), k: 0, x: at.x - 2.6 + i * 1.3, y: is.ground.height(at.x, at.z) + 3.2 - Math.sin((i / 4) * Math.PI) * 0.45, z: at.z + 0.9 };
  });
  return {
    id: 'adventures',
    update(dt) {
      for (const l of rows) {
        const won = A.thread.has(l.id), to = won ? 1 : 0;
        if (l.k === to) continue;
        if (!l.k) l.slot.wear(l.shape);
        l.k = Math.max(0, Math.min(1, l.k + (won ? dt : -dt) * 1.6));
        l.slot.put(l.x, l.y, l.z, 0, Math.max(0.01, l.k));
        if (!l.k) l.slot.wear(null);
      }
    },
    state: () => ({ won: A.thread.won, hung }),
  };
};
