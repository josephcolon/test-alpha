/**
 * The seven stories of the city. The first is a ride on the tram that stands beside the start. Then a house for the
 * mouse and a wash for the elephant; the park brings a picture and a parade; the building ground a
 * treasure; and at the end the big wheel, where the lantern of the city is hung. tales.ts goes on from there.
 */
import type { InstallToy } from '../../island.ts';
import { WHO } from '../../core/types.ts';
import { FRONT_Z } from './asks.ts';
import { LOT } from './land.ts';
import { plotX } from './site.ts';
import { installTales } from './tales.ts';
import { HYDRANTS } from './water.ts';
import { waysOf } from './ways.ts';

export const installAdventures: InstallToy = (is) => {
  const A = is.adventures, { step } = A, { folk } = is, W = waysOf(is), { city, asks } = W, { site } = city;
  const by = (kind: string) => () => folk.by(kind), cat = by('cat'), mouse = by('mouse'), elephant = by('elephant'), raccoon = by('raccoon'), pigeon = by('pigeon'), dog = by('dog');

  A.add({
    id: 'tram', order: 0, friend: cat,
    steps: [W.board(), W.passengers(2), W.visit(cat, { picture: 'face:cat', caption: 'visit the cat' })],
    payoff: () => { city.traffic.bell(); cat().hop(4); },
  });

  // ---- A house for the mouse: the crane, a window, and in it goes ----
  let plot = -1;
  /**
   * Kept until its roof is on, also when the other child has finished the front before that: else the
   * crane would begin house after house. After a reload it is the one that was begun.
   */
  const lot = (): number => (plot >= 0 ? plot : (plot = asks.lot()));
  A.add({
    id: 'house', suits: 'truck', order: 1, friend: mouse, when: () => site.homes < LOT.plots,
    steps: [
      { ...W.intoCrane(), begin: () => { plot = asks.lot(); } },
      W.lift('house', 'build a house', () => asks.needs(lot())[0] ?? null),
      W.front(lot, { picture: 'window', caption: 'add a window' }),
      step.hello(mouse, { picture: 'face:mouse', caption: 'call the mouse' }),
    ],
    payoff: () => {
      // Into its own street: it lives before its new door from now on.
      const m = mouse(), x = plotX(Math.max(0, plot));
      if (!m.on) m.goTo(x, FRONT_Z - 0.6, () => { m.home(x, FRONT_Z - 0.6); m.joy(4); });
    },
  });

  A.add({
    id: 'water', suits: 'unicorn', order: 1, friend: elephant,
    steps: [
      W.fetch(HYDRANTS[0]),
      W.washHouse(() => 'house2'),
      W.shower(elephant, { picture: 'elephant', caption: 'wash the elephant' }),
      step.hello(elephant, { picture: 'elephant', caption: 'hello, elephant' }),
    ],
    // And now it is the elephant's turn to blow.
    payoff: () => { const w = is.party.lead, h = is.heroes[w].pos; city.habits.shower(h.x, h.z, w); },
  });

  // ---- The park ----
  A.add({
    id: 'picture', suits: 'unicorn', order: 2, friend: pigeon, when: () => city.mural !== null,
    steps: [
      step.workshop('garage', 'fashion-house', { picture: 'cape', action: 'scissors', caption: 'make some clothes' }),
      W.paintWall({ picture: 'mural', caption: 'paint the wall' }),
      step.hello(pigeon, { picture: 'face:pigeon', caption: 'show the pigeon' }),
    ],
    payoff: () => { pigeon().hop(5); is.sound.play('coo', pigeon()); },
  });
  A.add({
    id: 'parade', suits: 'truck', order: 2, friend: dog, when: () => city.parade !== null,
    steps: [
      step.workshop('bakery', 'cake', { picture: 'cake', action: 'cake', caption: 'bake a cake' }),
      W.music(() => 3),
      W.drum(),
      W.lead(),
    ],
    payoff: () => { for (const f of folk.friends) f.joy(3); },
  });

  // ---- The building ground ----
  A.add({
    id: 'treasure', order: 3, friend: raccoon, when: () => city.wash !== null && (city.treasure.left > 0 || city.crane.treasures > 0),
    steps: [
      W.dig(),
      W.bath(),
      { ...W.intoCrane(), can: () => city.crane.treasures > 0 },
      W.lift('belltower', 'lift it up', W.crown),
      step.hello(raccoon, { picture: 'face:raccoon', caption: 'show the raccoon' }),
    ],
    payoff: () => is.sound.play('tram', { x: LOT.x, z: LOT.z, pitch: 0.75 }),
  });

  // ---- The lantern of the city, up on the wheel ----
  let hanging = false;
  for (const w of WHO) is.interact.addVerb({
    id: 'hang', who: w, rank: 4, icon: 'lantern', can: () => hanging && W.turning(w),
    run: (v) => {
      const p = is.heroes[v].pos;
      city.wheel!.lit = true;
      is.save.touch();
      is.sound.play('sparkle');
      is.fx.burst('star', p.x, p.y + 1.6, p.z + 0.6, { n: 18, color: [0xffd267, 0xffffff, 0xff9fb4], size: 0.24, out: 3, up: 2.6, fall: 0.2, life: 1.4 });
      hung = true;
    },
  });
  let hung = false;
  A.add({
    id: 'wheel', order: 4, friend: dog, lantern: true, when: () => city.wheel !== null,
    steps: [
      step.workshop('station', 'tall-machine', { picture: 'tallcrane', action: 'hammer', caption: 'build a crane' }),
      W.wheel(),
      {
        picture: 'lantern', caption: 'hang the lantern', button: 'hang', also: W.turning, action: (w) => (W.turning(w) ? 'lantern' : 'wheel'), target: W.toWheel,
        begin: () => { hanging = true; hung = false; }, end: () => { hanging = false; W.offWheel(); }, done: () => hung,
      },
    ],
  });

  installTales(is, W);
  return { id: 'adventures', state: () => ({ plot, hung }) };
};
