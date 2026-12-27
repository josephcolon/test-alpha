/**
 * Small stories of the farm that never run out: 2 to 4 steps with another animal, crop, colour or
 * place each time. They are put together once, here; `make` only picks the one that fits just now.
 */
import type { Who } from '../../core/types.ts';
import { anyone, grew, once, someone } from '../../guide/parts.ts';
import { faceOf } from '../../guide/faces.ts';
import { commonTales, hopWith } from '../../guide/tales.ts';
import type { AdventureSpec, StepSpec } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import { aboard } from '../../toys/build/shared.ts';
import { letOff, wheel } from '../../toys/machines/ride.ts';
import type { Good } from './goods.ts';
import { PLACES } from './land.ts';
import { HUES, type Hue, type Parts } from './parts.ts';
import { residentOf } from './residents.ts';
import { counter } from './stages.ts';

/** Who likes what. What is not from the field or a tree takes too many steps for a small story. */
const MENU: readonly (readonly [string, readonly Good[]])[] = [['pig', ['corn', 'carrot', 'pumpkin']], ['cow', ['wheat', 'corn']], ['goose', ['wheat', 'sunflower']], ['rabbit', ['carrot']]];
const SAY: Partial<Record<Good, string>> = { wheat: 'some wheat', corn: 'some corn' };
const HIDES = [PLACES.barn, PLACES.kitchen, PLACES.windmill, PLACES.hay, PLACES.wool, PLACES.orchard].map((p) => ({ x: p.x, z: p.z + 4 }));

export function tales(is: Island, P: Parts): void {
  const A = is.adventures, { rng, folk } = is, { S, farm } = P;
  const tale = (id: string, make: (f: Friend) => Omit<AdventureSpec, 'id' | 'friend'> | null): void => A.endless(id, () => {
    const f = anyone(is), s = f && make(f);
    return s && { id, friend: () => f, ...s };
  });

  // ---- Somebody is hungry ----
  const meals = MENU.flatMap(([who, foods]) => foods.map((k) => ({ who, steps: [P.fetch(k, `pick ${SAY[k] ?? 'a ' + k}`), P.feed(k, who)] })));
  let last = '';
  A.endless('meal', () => {
    const fits = meals.filter((m) => m.who !== last && someone(is, m.who));
    if (!fits.length) return null;
    const m = rng.pick(fits), f = someone(is, m.who)!;
    last = m.who;
    return { id: 'meal', friend: () => f, steps: [...m.steps, hopWith(is, f)] };
  });

  // ---- Another colour for a sheep, and a flag of its wool ----
  let hue: Hue = HUES[1], n = 1;
  const flag = P.colour(() => hue);
  tale('colours', () => {
    if (!farm.line) return null;
    hue = HUES[n++ % 3]!;
    return { steps: flag };
  });

  // ---- By train, and a friend comes along ----
  let guest: Friend | null = null;
  const ride = [P.hopOn, P.toot(() => guest)];
  tale('trip', (f) => {
    if (f.stay || f.swim !== null) return null;
    guest = f;
    return { steps: [...ride, hopWith(is, f)] };
  });

  // ---- One pumpkin gets more and more rain, until it is as big as the pig ----
  const C = farm.crops, pushed = once(counter(is, 'giant'));
  let big = -1;
  const pumpkin = (): number => (C.giantAt >= 0 ? C.giantAt : big);
  const at = (_w: Who, o: Parameters<StepSpec['target']>[1]): void => { const i = Math.max(0, pumpkin()); folk.to(o, C.x(i), C.z(i), 2.2); folk.face(o, C.x(i), C.z(i)); };
  const giant: StepSpec[] = [
    {
      picture: 'pumpkin', onward: true, action: (w) => (w === 'unicorn' ? (farm.water.owner === 'unicorn' ? 'rain' : 'cloud') : farm.water.tank < 0.15 ? 'water' : 'spray'), caption: 'water the pumpkin',
      begin: () => { C.stand('pumpkin', 1); big = C.find(PLACES.field.x + 5, PLACES.field.z - 1, (i) => C.ripe(i, 'pumpkin')); if (big >= 0) C.giant[big] = Math.max(C.giant[big]!, 3); },
      done: () => { const i = pumpkin(); return i < 0 || C.giant[i]! > 5; },
      target: (w, o) => { const i = Math.max(0, pumpkin()); S.water(w, o, C.x(i), C.z(i)); }, help: () => { const i = pumpkin(); if (i >= 0) C.giant[i] = 8; },
    },
    { ...pushed, picture: 'pumpkin', action: 'pumpkin', caption: 'pull it out', can: () => pumpkin() >= 0, target: (w, o) => { at(w, o); o.then = (v) => { is.heroes[v].jolt(2); C.release(Math.max(0, pumpkin()), v); }; }, help: (w) => C.release(Math.max(0, pumpkin()), w) },
  ];
  tale('giant', () => (is.physics.find('giant-0')?.on ? null : { steps: giant }));

  // ---- A bath for the pig ----
  const M = PLACES.mud, { sand } = is, deep = (): boolean => sand.sample(sand.h, M.x, M.z) < -0.16, wet = (): boolean => sand.sample(sand.w, M.x, M.z) > 0.14;
  const pig = folk.by('pig'), home = residentOf(is, pig);
  const mud: StepSpec[] = [
    { picture: 'scoop', action: 'scoop', caption: 'dig a hole', done: () => deep() || wet(), target: (w, o) => folk.digAt(w, o, M.x, M.z - 2.4, M.x, M.z, 1.6), help: () => { for (let i = 0; i < 4; i++) is.tasks.after(i * 0.3, () => sand.dig(M.x, M.z, 1.5, 0.4)); } },
    { picture: 'water', onward: true, action: (w) => (w === 'unicorn' ? (farm.water.owner === 'unicorn' ? 'rain' : 'cloud') : farm.water.tank < 0.15 ? 'water' : 'spray'), caption: 'fill the hole', done: wet, target: (w, o) => S.water(w, o, M.x, M.z), help: () => { for (let i = 0; i < 5; i++) is.tasks.after(i * 0.3, () => farm.water.pour(M.x, M.z, 1.6)); } },
    { picture: 'muddy', action: 'hello', caption: 'call the pig', done: () => home.wallow > 0, target: (_w, o) => { folk.to(o, pig.x, pig.z, 3, 1.6); folk.face(o, pig.x, pig.z); o.then = () => { pig.say(1); home.toMud(); }; }, help: () => { home.toMud(); } },
  ];
  A.endless('mud', () => (pig.on || pig.going ? null : { id: 'mud', friend: () => pig, steps: mud }));

  // ---- Flour in the wind ----
  const W = PLACES.windmill, poured = counter(is, 'ground'), ground = once(poured);
  const mills = (['corn', 'sunflower', 'wheat'] as const).map((k): StepSpec[] => [
    P.fetch(k, `pick ${SAY[k] ?? 'a ' + k}`),
    P.bring(k, 'windmill', { picture: 'mill', caption: 'fill the mill' }, grew(is, () => farm.mills.wind.jobs.length + poured())),
    { ...ground, picture: 'gust', action: 'gust', caption: 'blow the mill', button: 'windmill-blow', target: (_w, o) => { folk.to(o, W.x - 3.4, W.z + 2.6, 2.2, 5); folk.face(o, W.x, W.z); }, help: () => farm.mills.gust(null) },
  ]);
  tale('wind', () => ({ steps: rng.pick(mills) }));

  // ---- An apple pie from the window of the kitchen ----
  const baked = once(counter(is, 'baked')), oven = P.bring('apple', 'kitchen', { picture: 'pie', caption: 'bake a pie' }, baked), K = farm.mills.kitchen;
  /** While it bakes everybody waits at the window, and smells it. */
  const intoOven: StepSpec = { ...oven, target: (w, o) => { if (farm.mills.baking) S.wait(o, K.x, K.z + 1.6); else oven.target(w, o); } };
  const pies = ['pig', 'rabbit', 'hedgehog'].map((who): [string, StepSpec[]] => [who, [
    P.fetch('apple', 'fetch an apple', { action: 'shake' }),
    intoOven,
    P.fetch('pie', 'take the pie'),
    P.feed('pie', who),
  ]]);
  A.endless('pie', () => {
    const fits = pies.filter(([who]) => someone(is, who));
    if (!farm.orchard || !fits.length) return null;
    const [who, steps] = rng.pick(fits);
    return { id: 'pie', friend: () => someone(is, who), steps };
  });

  // ---- A dish for the table ----
  const served = grew(is, counter(is, 'served')), dishes = (['corn', 'carrot', 'sunflower', 'pumpkin'] as const).map((k) => [P.fetch(k, `pick ${SAY[k] ?? 'a ' + k}`), P.bring(k, 'table', { picture: 'table', caption: 'set the table' }, served)]);
  tale('table', (f) => (farm.table ? { steps: [...rng.pick(dishes), hopWith(is, f)] } : null));

  // ---- With the tractor to somebody ----
  const T = is.interact.things.find((t) => t.id === 'ride-tractor');
  tale('visit', (f) => {
    if (!T?.on || f.swim !== null) return null;
    const drives = (w: Who): boolean => aboard[w] && !farm.train.seats[w].sits();
    return { steps: [
      { picture: 'tractor', action: 'tractor', caption: 'climb on', button: 'ride-tractor', done: () => P.either(drives), target: (_w, o) => folk.to(o, T.x, T.z, 2.6, 2.6), help: (w) => T.acts[w]?.run(w) },
      { picture: faceOf(f.kind), action: 'tractor', caption: `drive to ${f.kind}`, drive: true, ...wheel(is), can: () => P.either(drives), target: (_w, o) => folk.to(o, f.x, f.z, 2.6, 1.6), done: () => P.either((w) => drives(w) && Math.hypot(is.heroes[w].pos.x - f.x, is.heroes[w].pos.z - f.z) < 4.5), begin: () => { f.stay = true; if (f.going) f.goTo(f.x, f.z); }, end: () => { f.stay = false; f.joy(3); letOff(is); } },
    ] };
  });

  commonTales(is, [
    { door: 'kitchen', project: 'cake', picture: 'cake', action: 'cake', caption: 'bake a cake' },
    { door: 'barn', project: 'tractor-shop', picture: 'tractor', caption: 'build a tractor' },
    { door: 'kitchen', project: 'weaving', picture: 'blanket', action: 'bn:loom', caption: 'weave a blanket' },
  ], HIDES);
}
