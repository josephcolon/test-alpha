/**
 * How the farm grows. The hand-made wishes use the big toys, each in another way; the wool house,
 * the orchard and the harvest table are new toys themselves and stay to be played with.
 */
import { inView } from '../../toys/build/shared.ts';
import type { InstallToy, Island } from '../../island.ts';
import { commonEndless, thanks, type Ask } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import { PAL } from '../../render/palette.ts';
import { stall } from '../../world/buildings.ts';
import { raiseBuilding, raisePavilion } from '../../world/late.ts';
import { endless } from './endless.ts';
import type { FarmDeed } from './hub.ts';
import { PLACES } from './land.ts';
import { Line, poles } from './line.ts';
import { Orchard } from './orchard.ts';
import { residentOf, settle } from './residents.ts';
import { RED, SKY, SUN, steps, type Steps } from './steps.ts';
import { garlands, Table, tableModel } from './table.ts';

export const RISES = { wool: PLACES.wool, orchard: PLACES.orchard, feast: PLACES.feast } as const;

/** Counts deeds from now on; `fits` says which. */
export function counter(is: Island, what: FarmDeed, fits: (e: { kind: string; hex: number }) => boolean = () => true): () => number {
  let n = 0;
  is.events.on('farm', (e) => { if (e.what === what && fits(e)) n++; });
  return () => n;
}

/** The farm of the first day: muddy sheep, a hungry pig, a goose who wants to see the world. */
export const installFirst: InstallToy = (is) => {
  const { folk } = is, S = steps(is), { farm } = S, dog = folk.by('dog'), pig = folk.by('pig'), goose = folk.by('goose');

  const muddy = (): number => farm.flock.all.filter((s) => s.mud > 0.3).length, washed = counter(is, 'washed', (e) => e.kind === 'sheep');
  folk.wish(dog, {
    id: 'sheepwash', icon: 'mudsheep|sheep', done: () => washed() >= 2 || muddy() === 0,
    goal: (w, o) => { const h = is.heroes[w].pos, s = farm.flock.nearest(h.x, h.z, (q) => q.mud > 0.05 && q.wagon < 0) ?? farm.flock.all[0]!; S.water(w, o, s.x, s.z); },
    help: () => { for (const s of farm.flock.all) if (s.mud > 0) { is.tasks.after(0.3, () => farm.flock.shower(s.x, s.z, 1, 0, null)); is.tasks.after(0.8, () => farm.flock.shower(s.x, s.z, 1, 0, null)); is.tasks.after(1.3, () => farm.flock.shower(s.x, s.z, 1, 0, null)); } },
    grant: thanks(is, dog),
  });

  const meals = counter(is, 'fed', (e) => e.kind === 'pig');
  folk.wish(pig, { id: 'firstcrop', icon: 'carrot|feedpig', done: () => meals() >= 3, goal: (w, o) => S.give(w, o, ['carrot'], 'pig'), help: S.gift('carrot', 'pig'), grant: thanks(is, pig) });
  folk.wish(goose, { id: 'trainride', ...journey(is, S, goose) });
  return { id: 'first' };
};

/** One stop further on the train; the friend climbs in as well and gets off there. */
export function journey(is: Island, S: Steps, f: Friend, icon = 'train|heart'): Ask {
  const T = S.farm.train;
  let there = false;
  const off = is.events.on('farm', (e) => {
    if (e.what !== 'arrived' || !e.hex) return;
    if (f.on) { f.leave(T.nose.x + Math.cos(T.nose.yaw) * 3, T.nose.z - Math.sin(T.nose.yaw) * 3); there = true; }
  });
  return {
    icon, by: f, at: is.folk.over(f),
    done: () => {
      // It hurries over as soon as somebody sits on the engine.
      const h = T.seats.truck.sits() ? is.heroes.truck : T.seats.unicorn.sits() ? is.heroes.unicorn : null;
      if (h && !f.on && !there) { f.swim = null; f.board(h); is.sound.play('boop', { x: f.x, z: f.z }); }
      return there;
    },
    goal: (w, o) => S.ride(w, o),
    help: () => { there = true; },
    grant: (again) => { off(); if (f.on) f.leave(f.x + 2, f.z + 1); thanks(is, f)(again); },
  };
}

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is, S = steps(is), { farm } = S;

  // ---- 1: the wool house with its line, and a hedgehog who knits ----
  grow.at(1, { ...PLACES.wool, dist: 25, build: (again) => {
    const P = PLACES.wool, line = (farm.line = new Line(is)), house = raiseBuilding(is, 'woolhouse', stall(0xffd9e4, PAL.lilac, 'flower'), P.x, P.z, -0.15, { grey: true });
    const rope = folk.rise(poles(), line.x, line.z, again), hog = settle(is, 'hedgehog', P.x - 3.4, P.z + 2.2, -0.3), cow = folk.by('cow'), goose = folk.by('goose');
    for (const s of [-3.6, 3.6]) is.ground.addCollider({ id: 'post', x: line.x + s, z: line.z, r: 0.16, top: 3 });
    folk.wish(hog, {
      id: 'yarnflag', icon: 'yarn|flags', done: () => line.colours >= 3,
      goal: (w, o) => S.give(w, o, ['yarn'], 'line', [0, RED, SUN, SKY][line.colours] ?? 0),
      help: (w) => S.gift('yarn', 'line', [RED, SUN, SKY].find((h) => !line.hung.includes(h)))(w), grant: thanks(is, hog),
    });
    const sacks = counter(is, 'ground');
    folk.wish(goose, { id: 'flour', icon: 'wheat|sack', done: () => sacks() >= 2, goal: (w, o) => S.give(w, o, ['wheat', 'corn', 'sunflower'], 'watermill'), help: S.gift('wheat', 'watermill'), grant: thanks(is, goose) });
    const most = counter(is, 'stacked');
    folk.wish(cow, {
      id: 'haystack', icon: 'hay|haystack', done: () => most() > 0 && farm.hay.pile.length >= 4,
      // A stack that is full already (the train's story piles it up) takes no more: first somebody jumps into it.
      goal: (w, o) => {
        if (farm.hay.pile.length < 6) { S.give(w, o, ['hay'], 'haystack'); return; }
        is.folk.to(o, farm.hay.x, farm.hay.z, 2.4, 3.6);
        o.then = (v) => { is.heroes[v].jolt(2); farm.hay.tumble(); };
      },
      help: (w) => { if (farm.hay.pile.length < 6) S.gift('hay', 'haystack')(w); else farm.hay.tumble(); }, grant: thanks(is, cow),
    });
    return [house.mesh, rope];
  } });

  // ---- 2: the orchard, and a rabbit who bakes ----
  grow.at(2, { ...PLACES.orchard, dist: 24, build: () => {
    const P = PLACES.orchard, orchard = (farm.orchard = new Orchard(is)), rabbit = settle(is, 'rabbit', P.x - 3.6, P.z + 0.6, 0.5), pig = folk.by('pig'), dog = folk.by('dog');
    const pies = counter(is, 'baked');
    folk.wish(rabbit, { id: 'applepie', icon: 'apple|pie', done: () => pies() > 0, goal: (w, o) => S.give(w, o, ['apple'], 'kitchen'), help: S.gift('apple', 'kitchen'), grant: thanks(is, rabbit) });
    folk.wish(dog, { id: 'sheeptrain', ...sheepRide(is, S, dog) });
    folk.wish(pig, { id: 'mudbath', ...mudbath(is, S, pig) });
    return orchard.wood;
  } });

  // ---- 3: the harvest table under garlands ----
  grow.at(3, { ...PLACES.feast, dist: 26, build: (again) => {
    const P = PLACES.feast, hall = raisePavilion(is, 'feast', garlands(), P.x, P.z, 0), desk = folk.rise(tableModel(), P.x, P.z, again), table = (farm.table = new Table(is));
    is.ground.addCollider({ id: 'table', x: P.x - 0.9, z: P.z, r: 0.75, top: 1.1 });
    is.ground.addCollider({ id: 'table', x: P.x + 0.9, z: P.z, r: 0.75, top: 1.1 });
    is.ground.collidersChanged();
    const cow = folk.by('cow'), pig = folk.by('pig'), hog = folk.by('hedgehog'), menu = ['apple', 'corn', 'pumpkin', 'carrot', 'wheat', 'sunflower'] as const;
    // Six things, whatever they are; asked for help it is something different each time.
    folk.wish(cow, {
      id: 'harvestfeast', icon: 'pumpkin|table', done: () => table.feasts > 0,
      goal: (w, o) => S.give(w, o, [menu.find((k) => S.has(w, [k])) ?? menu[table.dishes.length] ?? 'apple'], 'table'),
      help: (w) => S.gift(menu[table.dishes.length] ?? 'apple', 'table')(w), grant: thanks(is, cow),
    });
    folk.wish(pig, { id: 'giantpumpkin', ...giant(is, S, pig) });
    const colours = (): number => new Set(farm.flock.all.filter((s) => s.hex && s.wool > 0.4).map((s) => s.hex)).size;
    folk.wish(hog, {
      id: 'rainbowsheep', icon: 'sheep|pinksheep', done: () => colours() >= 3,
      goal: (w, o) => S.dye(w, o, [RED, SUN, SKY].find((h) => !farm.flock.all.some((s) => s.hex === h)) ?? RED),
      help: () => { const s = farm.flock.all.find((q) => !q.hex); if (s) farm.flock.dye(s, [RED, SUN, SKY].find((h) => !farm.flock.all.some((q) => q.hex === h)) ?? 0x74cf74, null); },
      grant: thanks(is, hog),
    });
    return [hall.mesh, desk];
  } });

  endless(is, S);
  commonEndless(is);
  return { id: 'stages', state: () => grow.state() };
};

/** A sheep goes by train: the whistle calls one into an empty wagon. */
export function sheepRide(is: Island, S: Steps, f: Friend): Ask {
  const T = S.farm.train;
  let done = false;
  const off = is.events.on('farm', (e) => { if (e.what === 'arrived' && e.hex && T.cars.some((c) => c.sheep >= 0)) done = true; });
  // They sit in the train already, and no sheep does: at the next stop one is waiting. Otherwise they could ride round for ever.
  const hopOn = (): void => {
    if (!T.ridden || !T.here || T.cars.some((c) => c.sheep >= 0)) return;
    const n = T.emptyWagon(), car = T.cars[n];
    if (n < 1 || !car) return;
    const all = S.farm.flock.all, i = all.findIndex((q) => q.wagon < 0 && (Math.hypot(q.x - car.x, q.z - car.z) < 14 || !inView(is, q.x, q.z, 2)));
    const s = all[i];
    if (!s) return;
    if (Math.hypot(s.x - car.x, s.z - car.z) > 14) is.ground.nearestOpen(car.x + 3, car.z + 3, 0.6, s);
    T.seatSheep(n, i);
  };
  return {
    icon: 'sheep|train', by: f, at: is.folk.over(f), done: () => { hopOn(); return done; },
    goal: (w, o) => {
      // No sheep near the train: she comes along when it is called to the meadow.
      if (!T.ridden && !T.cars.some((c) => c.sheep >= 0) && T.here !== 'jetty' && T.goal !== 'jetty') { const b = T.bellAt('jetty'); is.folk.to(o, b.x, b.z, 3, 1.6); o.then = () => T.call('jetty'); return; }
      S.ride(w, o);
      const go = o.then;
      if (T.here && !T.ridden) o.then = (v) => { const n = T.emptyWagon(), s = S.farm.flock.nearest(T.nose.x, T.nose.z, (q) => q.wagon < 0); if (n > 0 && s && !T.cars.some((c) => c.sheep >= 0)) T.seatSheep(n, S.farm.flock.all.indexOf(s)); go?.(v); };
    },
    help: () => { done = true; }, grant: (again) => { off(); thanks(is, f)(again); },
  };
}

/** A hollow beside the creek fills by itself; then the pig comes and rolls in it. */
function mudbath(is: Island, S: Steps, pig: Friend): Ask {
  const P = PLACES.mud, { folk, sand } = is, home = residentOf(is, pig), wet = (): boolean => sand.sample(sand.w, P.x, P.z) > 0.14;
  let asked = 0;
  return {
    icon: 'scoop|muddy', by: pig, at: folk.over(pig),
    done: () => { if (home.wallow > 0) return true; if (!pig.going && !pig.on && (asked -= 0.5) <= 0) { asked = 4; home.toMud(); } return false; },
    goal: (w, o) => {
      if (wet()) { folk.to(o, P.x, P.z - 2.6, 1.2); o.then = () => { home.toMud(); }; return; }
      if (sand.sample(sand.h, P.x, P.z) > -0.22) { folk.digAt(w, o, P.x, P.z - 2.4, P.x, P.z, 1.6); return; }
      // Deep enough. The ground water comes slowly by itself; rain or the hose are faster.
      S.water(w, o, P.x, P.z);
    },
    help: () => {
      for (let i = 0; i < 4; i++) is.tasks.after(i * 0.3, () => { sand.dig(P.x, P.z, 1.5, 0.4); is.events.emit('sand', { x: P.x, z: P.z, volume: 0 }); });
      for (let i = 0; i < 5; i++) is.tasks.after(1.6 + i * 0.3, () => S.farm.water.pour(P.x, P.z, 1.6));
    },
    grant: thanks(is, pig),
  };
}
/** A ripe pumpkin that gets rain and more rain, until it is as big as the pig, and three good pushes. */
function giant(is: Island, S: Steps, f: Friend): Ask {
  const C = S.farm.crops;
  let out = false;
  const off = is.events.on('farm', (e) => { if (e.what === 'giant') out = true; });
  return {
    icon: 'rain|pumpkin', by: f, at: is.folk.over(f), done: () => out,
    goal: (w, o) => {
      const i = C.giantAt, h = is.heroes[w].pos;
      if (i >= 0 && C.giant[i]! > 5) { is.folk.to(o, C.x(i), C.z(i), 0.9); return; }
      const p = i >= 0 ? i : C.find(h.x, h.z, (k) => C.ripe(k, 'pumpkin'));
      if (p >= 0) S.water(w, o, C.x(p), C.z(p)); else S.growOne(w, o, 'pumpkin');
    },
    help: () => { const i = C.giantAt >= 0 ? C.giantAt : C.find(f.x, f.z, (k) => C.kind[k] === 1); if (i >= 0) { C.size[i] = 3; C.giant[i] = 8; is.tasks.after(1.6, () => C.release(i, null)); } else C.sow(PLACES.field.x + 4, PLACES.field.z - 3, 1.8, 1, 0, null); },
    grant: (again) => { off(); thanks(is, f)(again); },
  };
}
