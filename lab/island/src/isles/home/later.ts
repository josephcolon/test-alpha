/**
 * Home after its first evening: the other two benches, whatever has grown, the party when all five
 * lanterns hang there, and small stories for ever. adventures.ts has the first ones.
 */
import { WHO, type Who } from '../../core/types.ts';
import { faceOf } from '../../guide/faces.ts';
import { each } from '../../guide/steps.ts';
import { commonTales, fetchPaint, hopWith, showTo } from '../../guide/tales.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import '../city/animals.ts';
import '../farm/beasts.ts';
import '../snow/kinds.ts';
import { giftsOf } from './gifts.ts';
import { forFriend, givenTo, growing, type Taker } from './growing.ts';
import { handsOf } from './hands.ts';
import { LAWN, PLACES } from './land.ts';
import { lawnOf } from './lawn.ts';
import { petsOf } from './pets.ts';
import type { PlantId } from './plants.ts';
import { RISES } from './stages.ts';
import { treeOf } from './treehouse.ts';

/** How a plant is called while it is picked. */
const NAME: Readonly<Record<string, string>> = { tulip: 'flower', sunflower: 'sunflower', strawberry: 'strawberry', carrot: 'carrot', corn: 'corn', pumpkin: 'pumpkin' };

export function installLater(is: Island, eggs: () => StepSpec[]): void {
  const A = is.adventures, { step } = A, { folk } = is;
  const dog = (): Friend => folk.by('dog'), sheep = (): Friend => folk.by('sheep'), rabbit = (): Friend => folk.by('rabbit'), cat = (): Friend => folk.by('cat');

  // ---- A toy and a crown from the other two benches ----
  let shown = false;
  is.events.on('placed', (e) => { const f = dog(); if (Math.hypot(e.x - f.x, e.z - f.z) < 5.5) shown = true; });
  const carries = (w: Who): boolean => handsOf(is).carries(w, 'made'), carried = (): boolean => carries('truck') || carries('unicorn');
  const toy = (): StepSpec[] => [
    step.workshop('garage', 'workbench', { picture: 'workbench', caption: 'build a toy' }),
    {
      // It lies on the shelf or on the grass, a moment after it was made.
      picture: 'gift', action: 'gift', caption: 'pick it up', done: carried,
      target: (w, o) => {
        const p = lawnOf(is).nearest(w);
        if (!p) { folk.to(o, LAWN.shelf.x, LAWN.shelf.z + 2, 1.4); return; }
        folk.to(o, p.x, p.z, 2, p.y);
        o.then = (v) => lawnOf(is).lift(p, v);
      },
    },
    {
      picture: 'face:dog', action: 'gift', caption: 'show the puppy', begin: () => { shown = false; }, done: () => shown, can: carried,
      target: (w, o) => { const f = dog(); folk.to(o, f.x, f.z, 3.4, f.y + 2); if (carries(w)) o.then = folk.doing('drop', 0.1); },
      help: () => { shown = true; },
    },
  ];
  A.add({ id: 'toy', suits: 'truck', order: 5, friend: dog, steps: toy(), payoff: () => dog().hop(5) });
  A.add({ id: 'crown', suits: 'unicorn', order: 5, friend: sheep, steps: [step.workshop('tower', 'jeweller', { picture: 'hat:crown', action: 'sparkle', caption: 'make a crown' }), showTo(is, sheep()), hopWith(is, sheep())] });

  // ---- What has grown: friends move in later, so they are asked for only when their adventure is told ----
  /** Its wish is there, and so are the friends it needs: the stage alone is reached a second before they have moved in. */
  const grown = (wish: string) => (): boolean => is.wishes.list.some((w) => w.id === wish);
  const greet = (f: () => Friend, kind: string): StepSpec => step.hello(f, { picture: faceOf(kind), caption: 'say hello' });
  const decked = { window: 0, pumpkin: 0 };
  is.events.on('decked', (e) => { decked[e.what]++; });
  const front = (): Taker => ({ id: 'house', x: giftsOf(is).front.x, z: giftsOf(is).front.z, y: 2, stop: 0.8 });
  /** Flowers for the windows, a pumpkin for the door: planted, and brought to the house. */
  const toHouse = (kind: PlantId, what: 'window' | 'pumpkin', held = false): StepSpec[] => growing(is, kind, NAME[kind]!, front, () => decked[what], { picture: what === 'window' ? 'windowbox' : 'house', caption: 'to the house' }, held);
  A.add({ id: 'flowers', order: 6, friend: rabbit, when: grown('flowerhouse'), steps: [greet(rabbit, 'rabbit'), fetchPaint(is), step.wish('flowerhouse', { picture: 'house' })] });
  A.add({ id: 'bouquet', order: 7, friend: rabbit, when: grown('bouquet'), steps: growing(is, 'tulip', 'flower', forFriend(rabbit), givenTo(is, 'tulip', 'rabbit'), { picture: 'face:rabbit', caption: 'give the flower' }) });
  A.add({ id: 'windows', order: 8, friend: dog, when: grown('windows'), steps: toHouse('tulip', 'window') });
  A.add({ id: 'cottage', order: 9, friend: cat, when: grown('cottage'), steps: [greet(cat, 'cat'), fetchPaint(is), step.wish('cottage', { picture: 'house' })] });
  A.add({ id: 'pumpkin', order: 10, friend: cat, when: grown('lanterns'), steps: toHouse('pumpkin', 'pumpkin') });
  A.add({ id: 'giant', order: 11, friend: rabbit, when: grown('giant'), steps: [step.wish('giant', { picture: 'p:pumpkin' }), step.wish('sunny', { picture: 'p:sunflower' }), step.hello(rabbit, { picture: 'face:rabbit', caption: 'show the rabbit' })] });
  // One dish from the child, the others the friends bring themselves; and the feast begins.
  let dishes = 0;
  is.events.on('feast', (e) => { if (!e.on) dishes++; });
  const table = (): Taker => ({ id: 'table', x: RISES.pavilion.x, z: RISES.pavilion.z, y: 2.4, stop: 2.9 });
  A.add({ id: 'feast', order: 12, friend: cat, when: grown('feast'), steps: growing(is, 'corn', 'corn', table, () => dishes, { picture: 'table', caption: 'to the table' }), payoff: () => is.camera.glance(RISES.pavilion.x, RISES.pavilion.z, 3, 24) });

  party(is, dog);

  // ---- For ever ----
  const KINDS: readonly PlantId[] = ['tulip', 'carrot', 'strawberry', 'sunflower', 'corn'], P = petsOf.get(is)!, tree = treeOf(is);
  let n = is.rng.int(0, KINDS.length - 1);
  // Counters are made once for each plant, not once for each story.
  const got: Partial<Record<PlantId, number>> = {};
  let to: Friend | null = null;
  is.events.on('given', (e) => { if (e.to === to) got[e.kind as PlantId] = (got[e.kind as PlantId] ?? 0) + 1; });
  A.endless('egg', () => (P.egg() ? { id: 'egg', steps: eggs() } : null));
  A.endless('toy', () => ({ id: 'toy', friend: dog, steps: toy(), payoff: () => dog().hop(5) }));
  let done = false;
  is.events.on('tree', (e) => { if (e.what === 'furnished') done = true; });
  A.endless('cosy', () => ({ id: 'cosy', friend: sheep, steps: [
    { picture: 'treehouse', action: 'climb', caption: 'climb the tree', target: (_w, o) => { folk.to(o, tree.foot.x, tree.foot.z, 1.6, 4); o.then = (v) => tree.climb(v); }, done: () => tree.up('truck') >= 0 || tree.up('unicorn') >= 0 },
    { picture: 'teddy', action: 'teddy', caption: 'make it cosy', begin: () => { done = false; }, button: 'tree', target: (_w, o) => { folk.to(o, tree.foot.x, tree.foot.z, 1.6, 4); o.then = (v) => tree.climb(v); }, done: () => done, help: (w) => { if (tree.up(w) >= 0) tree.furnish(w); } },
  ] }));
  A.endless('grow', () => {
    // Anybody, also somebody who is wishing for something else: later on they nearly always are.
    const near = folk.friends.filter((x) => !x.on && !x.going), f = near[n % Math.max(1, near.length)], kind = KINDS[n++ % KINDS.length]!;
    if (!f) return null;
    to = f;
    return { id: 'grow', friend: () => f, steps: growing(is, kind, NAME[kind]!, forFriend(() => f), () => got[kind] ?? 0, { picture: faceOf(f.kind), caption: `for the ${f.kind}` }, true) };
  });
  A.endless('windows', () => ({ id: 'windows', friend: dog, steps: toHouse('tulip', 'window', true) }));
  A.endless('meal', () => {
    const p = P.list.find((q) => q.state === 'out');
    return p ? { id: 'meal', steps: growing(is, 'strawberry', 'strawberry', () => ({ id: 'pet:' + p.id, x: p.x, z: p.z, y: 1.8, stop: 2 }), () => P.meals, { picture: 'cuddle', caption: 'feed the baby' }, true) } : null;
  });
  commonTales(is, [
    { door: 'garage', project: 'truck-garage', picture: 'truck', caption: 'build your truck' },
    { door: 'tower', project: 'dressing-tower', picture: 'cape', action: 'sparkle', caption: 'dress the unicorn' },
    { door: 'tower', project: 'jeweller', picture: 'hat:crown', action: 'sparkle', caption: 'make a crown' },
  ], [PLACES.house, PLACES.garage, PLACES.tower, { x: 15, z: 9 }, { x: -4, z: 13 }].map((p) => ({ x: p.x, z: p.z + 3.4 })));
}

/** One friend from each of the other isles, and where they come from: the ferry. */
const GUESTS = ['otter', 'cow', 'elephant', 'penguin'] as const;

/** Five lanterns: tonight everybody comes. Guests off the ferry, the lantern lit, lanterns into the sky, a dance. */
function party(is: Island, dog: () => Friend): void {
  const A = is.adventures, { step } = A, { folk } = is, L = is.def.lantern, D = is.def.dock;
  const guests: Friend[] = [], flown: Record<Who, boolean> = { truck: false, unicorn: false }, danced: Record<Who, boolean> = { truck: false, unicorn: false };
  let lit = false;
  is.events.on('lantern', (e) => { flown[e.who] = true; });
  const arrive = (): void => {
    if (guests.length) return;
    const back = D.yaw + Math.PI;
    GUESTS.forEach((kind, i) => {
      const f = folk.add(kind, D.x + Math.sin(back) * (1.6 + i * 0.5) + (i - 1.5) * 1.5, D.z + Math.cos(back) * (1.6 + i * 0.5) + (i % 2) * 1.2, back);
      f.stay = true;
      guests.push(f);
      is.tasks.after(0.3 + i * 0.35, () => f.joy(2.4));
    });
  };
  /** They hop along to the lantern and stay there for the evening. */
  const along = (): void => guests.forEach((f, i) => is.tasks.after(0.8 + i * 0.5, () => {
    const a = -0.9 + i * 0.6;
    f.home(L.x + Math.sin(a + Math.PI) * 4.4, L.z + Math.cos(a + Math.PI) * 4.4);
    f.goTo(f.homeX, f.homeZ);
  }));
  const meet = step.hello(() => guests[1] ?? dog(), { picture: 'party', caption: 'meet the guests' }, along);
  A.add({
    id: 'party', order: -5, when: () => A.thread.all, friend: dog,
    steps: [
      { ...meet, begin: () => { arrive(); meet.begin!(); } },
      { picture: 'lantern', action: 'moon', caption: 'light the lantern', begin: () => { lit = false; }, done: () => lit || is.day.t > 0.6, target: (_w, o) => { folk.to(o, L.x, L.z, 2.2, 2); folk.face(o, L.x, L.z); o.then = () => { lit = true; is.day.to(1, is.reduced ? 4 : 7); }; }, help: () => { lit = true; is.day.to(1, 7); } },
      { picture: 'lantern', action: 'lantern', caption: 'let lanterns fly', button: 'lantern', begin: () => { flown.truck = flown.unicorn = false; }, done: each(is, (w) => flown[w]), target: (_w, o) => { folk.to(o, L.x, L.z, 5, 2); } },
      {
        // Everybody hops, and each child has a turn at it.
        picture: 'party', action: (w) => (w === 'unicorn' ? 'jump' : 'horn'), caption: 'dance together',
        begin: () => { danced.truck = danced.unicorn = false; }, done: each(is, (w) => danced[w]),
        target: (_w, o) => {
          folk.to(o, L.x, L.z, 5, 2);
          o.then = (v) => {
            const verb = is.interact.verbs.find((k) => k.id === (v === 'unicorn' ? 'jump' : 'horn'));
            for (const f of folk.friends) if (!f.on) f.hop(3);
            is.tasks.after(0.2, () => { danced[v] = true; verb?.run(v); });
          };
        },
      },
    ],
    payoff: () => {
      for (const f of folk.friends) f.joy(5);
      for (let i = 0; i < 6; i++) is.tasks.after(0.4 + i * 0.6, () => { const f = folk.friends[i % folk.friends.length]!; is.fx.burst(i % 2 ? 'heart' : 'star', f.x, f.y + 2.4, f.z, { n: 12, color: [0xffd267, 0xff9fb4, 0x8fd2f5, 0xffffff], size: 0.26, out: 2.6, up: 3.4, fall: 0.2, life: 1.6 }); });
      for (const w of WHO) is.tasks.after(1.2, () => is.heroes[w].cheer());
      // Another evening, other lanterns to win.
      is.tasks.after(20, () => A.thread.again());
    },
  });
}
