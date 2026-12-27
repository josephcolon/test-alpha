/**
 * The adventures of the farm: a ride on the train into a heap of hay; a tractor of one's own and clean
 * sheep; colours for their wool; a cake from the corn in the field; a picnic; and the harvest feast,
 * which wins the lantern. What the friends have earned rises at the end of a story, for all to see:
 * the wool house, the orchard, the table. After that small stories for ever (tales.ts).
 */
import type { Who } from '../../core/types.ts';
import { answer, grew, nightfall, once, route, someone } from '../../guide/parts.ts';
import { each } from '../../guide/steps.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import type { Good } from './goods.ts';
import { PLACES } from './land.ts';
import { HUES, partsOf } from './parts.ts';
import { aboard } from '../../toys/build/shared.ts';
import { counter } from './stages.ts';
import { tales } from './tales.ts';

export const installAdventures: InstallToy = (is) => {
  const A = is.adventures, { step } = A, { folk, grow } = is, P = partsOf(is), { farm, S } = P;
  const friend = (kind: string) => (): Friend | null => someone(is, kind);
  const joy = (...kinds: string[]): void => { for (const k of kinds) someone(is, k)?.hop(4); };

  // ---- Both, and the first: the train stands there, and at the end of the line is a heap of hay ----
  A.add({
    id: 'train', order: 0, friend: friend('goose'),
    steps: [P.hopOn, P.toot(friend('goose')), { ...P.hayJump, begin: () => { P.pileUp(); P.hayJump.begin!(); } }],
    payoff: () => { joy('goose', 'pig'); answer(is, 'trainride', 'haystack'); },
  });

  // ---- The truck's: build a tractor, drive it through the field, and the pig gets what grows there ----
  const tractor = is.interact.things.find((t) => t.id === 'ride-tractor'), drives = (w: Who): boolean => aboard[w] && !farm.train.seats[w].sits();
  const F = PLACES.field, rows = route(is, [[F.x + 7, F.z - 1], [F.x, F.z + 1], [F.x - 7, F.z - 1]], (w) => drives(w));
  A.add({
    id: 'tractor', suits: 'truck', order: 1, friend: friend('pig'),
    steps: [
      step.workshop('barn', 'tractor-shop', { picture: 'tractor', caption: 'build a tractor' }),
      {
        picture: 'tractor', action: 'tractor', caption: 'climb on', button: 'ride-tractor', can: () => !!tractor?.on, done: () => P.either(drives),
        target: (_w, o) => { if (tractor) folk.to(o, tractor.x, tractor.z, 2.6, 2.6); },
        help: (w) => tractor?.acts[w]?.run(w),
      },
      { ...rows, picture: 'plough', action: 'tractor', caption: 'drive the field', drive: true, can: () => P.either(drives), end: () => farm.crops.stand('carrot', 6) },
      P.fetch('carrot', 'pick a carrot'),
      P.feed('carrot', 'pig'),
    ],
    payoff: () => { joy('pig'); answer(is, 'firstcrop'); },
  });

  // ---- The unicorn's: the sheep are full of mud ----
  A.add({
    id: 'sheep', suits: 'unicorn', order: 1, friend: friend('dog'),
    steps: [P.water, P.washing, P.shearing()],
    payoff: () => { joy('dog'); answer(is, 'sheepwash'); grow.to(1); },
  });

  // ---- Both: the hedgehog of the wool house loves colours ----
  A.add({
    id: 'yarn', order: 2, friend: friend('hedgehog'), when: () => grow.stage >= 1,
    steps: P.colour(() => HUES[0]),
    payoff: () => { joy('hedgehog', 'dog'); answer(is, 'yarnflag'); },
  });

  // ---- Both: from the corn in the field to a cake ----
  const mill = farm.takers.find((t) => t.id === 'windmill'), ground = once(counter(is, 'ground')), W = PLACES.windmill;
  const milled = grew(is, () => farm.mills.wind.jobs.length + poured), blow = (_w: Who, o: Parameters<StepSpec['target']>[1]): void => { folk.to(o, W.x - 3.4, W.z + 2.6, 2.2, 5); folk.face(o, W.x, W.z); };
  let poured = 0;
  is.events.on('farm', (e) => { if (e.what === 'ground') poured++; });
  A.add({
    id: 'mill', order: 3, friend: friend('goose'), when: () => grow.stage >= 1,
    steps: [
      P.fetch('wheat', 'pick some wheat'),
      P.bring('wheat', 'windmill', { picture: 'mill', caption: 'fill the mill' }, milled),
      { ...ground, picture: 'gust', action: 'gust', caption: 'blow the mill', button: 'windmill-blow', can: () => !!mill, target: blow, help: () => { if (!farm.mills.wind.jobs.length) farm.mills.wind.jobs.push({ kind: 'wheat', hex: 0, who: null }); farm.mills.gust(null); } },
      step.workshop('kitchen', 'cake', { picture: 'cake', caption: 'bake a cake' }),
    ],
    payoff: () => { joy('goose', 'pig', 'cow'); answer(is, 'flour'); grow.to(2); },
  });

  // ---- Both: a picnic under the apple trees ----
  const apples = once(() => farm.orchard?.shaken ?? 0), eaten = P.fed('rabbit');
  A.add({
    id: 'picnic', order: 4, friend: friend('rabbit'), when: () => grow.stage >= 2,
    steps: [
      { ...apples, picture: 'shake', action: 'shake', caption: 'shake the tree', target: (_w, o) => S.shake(o), help: () => { const t = farm.orchard?.full(); if (t) farm.orchard!.shake(t); } },
      P.fetch('apple', 'fetch an apple'),
      P.feed('apple', 'rabbit', eaten),
      step.workshop('kitchen', 'weaving', { picture: 'blanket', action: 'bn:loom', caption: 'weave a blanket' }),
    ],
    payoff: () => { joy('rabbit', 'hedgehog', 'goose'); answer(is, 'applepie', 'picnic'); grow.to(3); },
  });

  // ---- Both, and the last: the table is laid, everybody comes, and the lantern of the farm is lit ----
  const L = PLACES.lantern, T = PLACES.feast, menu: readonly Good[] = ['pumpkin', 'apple', 'corn'];
  const served = once(counter(is, 'served', () => true)), feasted = once(() => farm.table?.feasts ?? 0);
  /** The friends have brought most of it: one more dish, and it is full. */
  const laid = (): void => {
    const t = farm.table;
    if (!t) return;
    for (let i = t.dishes.length; i < 4; i++) { const k = menu[i % 3]!, c = farm.goods.make(k, T.x, T.z - 1); if (c) t.bring(c); }
  };
  let lit = false;
  A.add({
    id: 'feast', order: 5, friend: friend('cow'), lantern: true, when: () => grow.stage >= 3,
    steps: [
      P.fetch('pumpkin', 'pick a pumpkin'),
      P.bring('pumpkin', 'table', { picture: 'table', caption: 'set the table' }, { ...served, begin: () => { laid(); served.begin(); } }),
      { ...feasted, picture: 'bell', action: 'bell', caption: 'call everybody', target: (_w, o) => { folk.to(o, T.x, T.z, 4.2, 2.4); folk.face(o, T.x, T.z); o.then = () => { is.sound.play('ding', { x: T.x, z: T.z }); farm.table?.feast(); }; } },
      {
        picture: 'lantern', action: 'moon', caption: 'light the lantern', begin: () => { lit = false; }, done: () => lit,
        target: (_w, o) => { folk.to(o, L.x, L.z, 2.2, 2); folk.face(o, L.x, L.z); o.then = () => { lit = true; nightfall(is); }; },
      },
    ],
    payoff: () => { for (const f of folk.friends) f.joy(3); answer(is, 'harvestfeast'); },
  });

  tales(is, P);
  return { id: 'adventures', state: () => ({ lit, poured }) };
};
