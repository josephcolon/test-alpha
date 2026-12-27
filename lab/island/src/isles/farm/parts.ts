/**
 * The steps the stories of the farm are made of. Each is one place and one press: whatever would take
 * long (a seed that has to grow, a sheep that walks away) is ready when the step begins.
 */
import { WHO, type Who } from '../../core/types.ts';
import { grew, once } from '../../guide/parts.ts';
import { each } from '../../guide/steps.ts';
import type { Choice, StepSpec, Touch } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { ink } from '../../toys/build/shared.ts';
import { CROPS, type Crop } from './cropmodels.ts';
import './faces.ts';
import type { Sheep } from './flock.ts';
import type { Good } from './goods.ts';
import { PLACES, riverX } from './land.ts';
import { counter } from './stages.ts';
import { RED, SKY, SUN, steps } from './steps.ts';

/** The three plain colours: name of the pictures, colour, and what the grown-up reads. */
export const HUES = [['red', RED, 'red'], ['sun', SUN, 'yellow'], ['sky', SKY, 'blue']] as const;
export type Hue = (typeof HUES)[number];

export function partsOf(is: Island) {
  const S = steps(is), { farm } = S, { folk } = is;
  /** Nothing to do but be here. */
  const stay = (w: Who, o: Goal): void => { const p = is.heroes[w].pos; folk.to(o, p.x, p.z, 3, p.y + 2); };
  const has = (kinds: readonly Good[], hex = 0) => (w: Who): boolean => S.has(w, kinds, hex);
  const either = (f: (w: Who) => boolean): boolean => f('truck') || f('unicorn');

  /** Fetch one: from the field, from the ground, from wherever it is made. */
  const fetch = (kind: Good, caption: string, words: Partial<StepSpec> = {}): StepSpec => {
    const crop = (CROPS as readonly string[]).includes(kind);
    return {
      picture: kind, action: kind, caption, begin: () => { if (crop) farm.crops.stand(kind as Crop, 4); },
      target: (w, o) => { if (S.get(w, o, [kind])) stay(w, o); },
      // Whichever of them they press, not only the nearest one.
      also: (_w, at) => crop && S.anyRipe(at, kind as Crop),
      done: each(is, has([kind])),
      help: (w) => { const h = is.heroes[w].pos, c = farm.goods.make(kind, h.x + 1, h.z + 1); if (c && farm.goods.fits(w, kind)) farm.goods.pick(w, c); },
      ...words,
    };
  };
  /** Bring it to whoever takes it. */
  const bring = (kind: Good, taker: string, words: { picture: string; caption: string }, count: Pick<StepSpec, 'done' | 'begin'>): StepSpec => ({
    ...words, ...count, begin: () => { farm.goods.holds = true; count.begin?.(); }, end: () => { farm.goods.holds = false; }, action: kind, target: (w, o) => S.give(w, o, [kind], taker), help: S.gift(kind, taker),
    // The mill itself, not only its funnel.
    also: (_w, at) => { if (taker !== 'windmill') return false; const M = PLACES.windmill, y = is.ground.height(M.x, M.z); for (let k = 1; k < 7; k += 1.5) if (at.on(M.x, y + k, M.z, 1.8)) return true; return false; },
  });
  const fed = (kind: string): Pick<StepSpec, 'done' | 'begin'> => grew(is, counter(is, 'fed', (e) => e.kind === kind));
  const feed = (kind: Good, who: string, eaten = fed(who)): StepSpec => bring(kind, who, { picture: 'face:' + who, caption: `feed the ${who}` }, eaten);

  // ---- Sheep: they stand still while it is about them ----
  const mine: Record<Who, Sheep | null> = { truck: null, unicorn: null };
  /** One for each hero, the nearest ones to the meadow. */
  const choose = (fits: (s: Sheep) => boolean, ready: (s: Sheep) => void): void => {
    const { flock } = farm, d = (s: Sheep): number => Math.hypot(s.x - PLACES.meadow.x, s.z - PLACES.meadow.z) + (fits(s) ? 0 : 50), all = flock.all.filter((s) => s.wagon < 0).sort((a, b) => d(a) - d(b));
    WHO.forEach((w, i) => { const s = all[i] ?? flock.all[i]!; mine[w] = s; ready(s); });
    flock.calm = true;
  };
  const let0 = (): void => { farm.flock.calm = false; };
  const muddy = (): void => { farm.flock.calm = true; for (const w of WHO) { const s = mine[w]; if (s && s.mud < 0.6) s.mud = 0.9; } };
  /** The one of mine that is not done yet: with one child both are its own, one after the other. */
  const next = (w: Who, open: (s: Sheep) => boolean): Sheep | null => {
    const a = mine[w], b = mine[w === 'truck' ? 'unicorn' : 'truck'];
    return a && open(a) ? a : is.party.count === 1 && b && open(b) ? b : null;
  };

  const inRiver = (w: Who, at: Touch): Choice | false => { const { x, z } = at; return w === 'truck' && Math.abs(x - riverX(z)) < 2.6 && Math.abs(z) < 14 && ((o) => { S.river(o, z); return farm.water.tank < 0.6; }); };
  const herself = (): boolean => is.party.count === 1 && is.party.lead === 'unicorn';
  const water: StepSpec = {
    // Hers comes from the little cloud: then that is what the picture shows.
    get picture() { return herself() ? 'cloud' : 'water'; }, action: (w) => (w === 'unicorn' ? 'cloud' : 'water'), get caption() { return herself() ? 'fetch the cloud' : 'fetch some water'; },
    begin: () => { choose((s) => s.mud > 0.3, () => {}); muddy(); },
    target: (w, o) => { const s = mine[w]!; S.water(w, o, s.x, s.z); },
    // The whole river is water, not only the place under the arrow.
    also: inRiver,
    done: each(is, (w) => (w === 'unicorn' ? farm.water.owner === 'unicorn' : farm.water.tank > 0.6)),
    help: (w) => { if (w === 'unicorn') farm.water.owner = 'unicorn'; else farm.water.tank = 1; }, end: let0,
  };
  const clean = counter(is, 'washed', (e) => e.kind === 'sheep');
  /** One white sheep is done, for each child who plays. The other muddy ones may be washed as well, and any of them counts. */
  const muddyOne = (at: Touch, fits: (q: Sheep) => boolean, go: (s: Sheep) => (o: Goal) => void): Choice | false => {
    for (const s of farm.flock.all) if (s.wagon < 0 && fits(s) && at.on(s.x, s.y + 0.8, s.z, 1.1)) { const to = go(s); return (o) => { if (!fits(s)) return false; to(o); return true; }; }
    return false;
  };
  const wash: StepSpec = {
    ...grew(is, clean), also: (w, at) => muddyOne(at, (q) => q.mud > 0.05, (s) => (o) => S.water(w, o, s.x, s.z)) || (farm.water.tank < 0.15 && inRiver(w, at)), picture: 'mudsheep', caption: 'wash the sheep',
    action: (w) => (w === 'unicorn' ? (farm.water.owner === 'unicorn' ? 'rain' : 'cloud') : farm.water.tank < 0.15 ? 'water' : 'spray'), onward: true,
    target: (w, o) => { const s = next(w, (q) => q.mud > 0.05) ?? mine[w]!; S.water(w, o, s.x, s.z); },
    help: () => { for (const w of WHO) { const s = mine[w]; if (s && s.mud > 0) for (let i = 0; i < 3; i++) is.tasks.after(0.3 + i * 0.4, () => farm.flock.shower(s.x, s.z, 1, 0, null)); } },
    end: let0,
  };
  /**
   * The picture says sheep, so the sheep are what is touched: the water is there already. Her cloud comes to her
   * by itself, wherever it has flown meanwhile, and his bed is full, whatever else lay in it.
   */
  const ready = (): void => {
    const W = farm.water;
    if (farm.goods.carried.truck.length) farm.goods.drop('truck');
    W.owner = 'unicorn';
    W.full = 1;
    W.tank = Math.max(W.tank, 0.9);
  };
  const washing: StepSpec = { ...wash, begin: () => { /* The game may have been closed in the middle, and begin again right here. */ if (!mine.truck) choose((s) => s.mud > 0.3, () => {}); muddy(); ready(); wash.begin!(); }, target: (w, o) => { if (w === 'unicorn' && farm.water.owner === null) farm.water.owner = 'unicorn'; wash.target(w, o); } };
  const toShear = (o: Goal, s: Sheep): void => { folk.to(o, s.x, s.z, 2.1, 1); folk.face(o, s.x, s.z); o.then = folk.sign('shears', (v) => { if (s.wool > 0.85) farm.flock.shear(s, v); }); };
  const cut = (picture: string, hex: () => number): StepSpec => ({
    ...grew(is, counter(is, 'sheared')), picture, action: 'shears', caption: 'cut the wool',
    target: (w, o) => {
      const s = next(w, (q) => q.wool > 0.85);
      if (!s) { stay(w, o); return; }
      toShear(o, s);
    },
    also: (_w, at) => muddyOne(at, (q) => q.wool > 0.85 && (!hex() || q.hex === hex()), (s) => (o) => toShear(o, s)),
    help: (w) => { const s = next(w, (q) => q.wool > 0.85); if (s) farm.flock.shear(s, w); },
    end: let0, can: () => farm.flock.all.some((s) => !hex() || s.hex === hex()),
  });
  const shearing = (picture = 'sheep', hex: () => number = () => 0): StepSpec => {
    const c = cut(picture, hex);
    return { ...c, begin: () => { choose((s) => !hex() || s.hex === hex(), (s) => { s.wool = 1; s.mud = 0; }); c.begin!(); } };
  };

  const toDye = (o: Goal, s: Sheep, hex: number): void => { folk.to(o, s.x, s.z, 2.1, 1); folk.face(o, s.x, s.z); o.then = folk.sign('brush', (v) => farm.flock.dye(s, hex, v)); };
  /** A ball of this wool onto the back or into the bed. */
  const take = (w: Who, hex: number): void => {
    const g = farm.goods, h = is.heroes[w].pos;
    if (S.has(w, ['yarn'], hex)) return;
    for (const c of g.carried[w]) if (c.kind !== 'yarn') { g.drop(w); break; }
    is.tasks.after(0.7, () => { const c = g.nearest(h.x, h.z, 14, (q) => q.kind === 'yarn' && q.hex === hex) ?? g.make('yarn', h.x + 1, h.z + 1, hex); if (c && !S.has(w, ['yarn'], hex)) g.pick(w, c); });
  };
  /** Through the puddle, a sheep in that colour, its wool, and up on the line. */
  const colour = (hue: () => Hue): StepSpec[] => {
    const hex = (): number => hue()[1], dipped: Record<Who, number> = { truck: 0, unicorn: 0 };
    /** Once through the puddle is enough for the whole story, however far the sheep is, and whatever other puddle lies on the way. */
    const wet = (w: Who): boolean => { if (ink[w].left > 0 && ink[w].hex === hex()) dipped[w] = hex(); return dipped[w] === hex(); };
    const dyed = grew(is, counter(is, 'dyed', (e) => e.hex === hex())), hung = grew(is, counter(is, 'hung', (e) => e.hex === hex())), wool = shearing('sheep', hex);
    return [
      { get picture() { return 'puddle-' + hue()[0]; }, action: 'jump', get caption() { return `hop in ${hue()[2]}`; }, target: (w, o) => { S.puddle(o, hex(), w); }, begin: () => { dipped.truck = dipped.unicorn = 0; }, done: each(is, wet), help: (w) => { ink[w].hex = hex(); ink[w].left = 20; } },
      {
        get picture() { return 'sheep-' + hue()[0]; }, action: (w) => (wet(w) ? 'brush' : 'jump'), caption: 'colour a sheep', onward: true,
        begin: () => { choose((s) => s.hex !== hex(), (s) => { if (s.hex === hex()) s.hex = 0; s.wool = 1; }); dyed.begin(); }, done: dyed.done,
        target: (w, o) => {
          const s = next(w, (q) => q.hex !== hex());
          if (!s) { stay(w, o); return; }
          if (!wet(w)) { S.puddle(o, hex(), w); return; }
          toDye(o, s, hex());
        },
        also: (w, at) => wet(w) && muddyOne(at, (q) => q.hex !== hex(), (s) => (o) => toDye(o, s, hex())),
        help: (w) => { const s = next(w, (q) => q.hex !== hex()); if (s) farm.flock.dye(s, hex(), w); }, end: let0,
      },
      { ...wool, get picture() { return 'sheep-' + hue()[0]; } },
      {
        ...hung, picture: 'flags', action: () => 'yarn-' + hue()[0], caption: 'hang it up', can: () => farm.line !== null,
        // The wool comes along by itself: nobody runs after a ball that rolls into the river.
        begin: () => { hung.begin(); farm.goods.holds = true; for (const w of WHO) take(w, hex()); }, end: () => { farm.goods.holds = false; },
        target: (w, o) => { if (S.has(w, ['yarn'], hex())) S.give(w, o, ['yarn'], 'line', hex()); else stay(w, o); }, help: (w) => S.gift('yarn', 'line', hex())(w),
      },
    ];
  };

  // ---- The train ----
  const T = farm.train, plat = { x: 0, z: 0 };
  const hopOn: StepSpec = {
    picture: 'train', action: 'train', caption: 'hop on', begin: () => T.fetch(), done: each(is, (w) => T.seats[w].sits()),
    target: (w, o) => { T.platform(plat); folk.to(o, plat.x, plat.z, 3, 1.6); if (T.ready) o.then = (v) => T.board(v); else o.then = folk.sign('bell', () => { is.sound.play('ding'); T.fetch(); }); },
    help: (w) => { if (T.ready) T.board(w); },
  };
  const arrived = once(counter(is, 'arrived', () => T.ridden > 0));
  const toot = (guest: () => Friend | null): StepSpec => ({
    picture: 'whistle', action: (w) => (T.riding(w) ? 'whistle' : 'train'), caption: 'toot toot', button: 'whistle',
    // Aboard any touch toots: a tap beside the engine must not put them out of it.
    also: (w) => T.seats[w].sits(),
    begin: () => {
      T.outing = true;
      arrived.begin();
      const f = guest(), h = T.seats.truck.sits() ? is.heroes.truck : is.heroes.unicorn;
      if (f && !f.on) { f.swim = null; f.board(h); }
    },
    // Whoever gets off on the way has arrived as well.
    done: () => arrived.done() || !either((w) => T.riding(w)), target: (w, o) => S.ride(w, o),
    // It stands, and everybody hops out: a train that rolls on with a child who has not found the button is no fun.
    end: () => { T.outing = false; for (const w of WHO) if (T.seats[w].sits()) T.seats[w].off(); const f = guest(); if (f?.on) f.leave(T.nose.x + Math.cos(T.nose.yaw) * 3, T.nose.z - Math.sin(T.nose.yaw) * 3); },
  });

  // ---- Hay ----
  const tumbled = once(counter(is, 'tumbled'));
  const pileUp = (): void => { const { hay, goods } = farm; for (let i = hay.pile.length; i < 6; i++) { const c = goods.make('hay', hay.x, hay.z); if (c) hay.put(c, null); } };
  const hayJump: StepSpec = {
    ...tumbled, picture: 'haystack', action: 'jump', caption: 'jump in hay',
    target: (_w, o) => { folk.to(o, farm.hay.x, farm.hay.z, 2.4, 3.6); folk.face(o, farm.hay.x, farm.hay.z); o.then = (v) => { is.heroes[v].jolt(2); farm.hay.tumble(); }; },
    help: () => { pileUp(); is.tasks.after(1.6, () => farm.hay.tumble()); },
  };
  return { S, farm, stay, has, either, fetch, bring, fed, feed, water, washing, shearing, colour, hopOn, toot, pileUp, hayJump, choose, let0 };
}
export type Parts = ReturnType<typeof partsOf>;
