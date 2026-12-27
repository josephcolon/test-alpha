/**
 * The steps the stories of the farm are made of. Each is one place and one press: whatever would take
 * long (a seed that has to grow, a sheep that walks away) is ready when the step begins.
 */
import { WHO, type Who } from '../../core/types.ts';
import { grew, once } from '../../guide/parts.ts';
import { each } from '../../guide/steps.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { ink } from '../../toys/build/shared.ts';
import { CROPS, type Crop } from './cropmodels.ts';
import './faces.ts';
import type { Sheep } from './flock.ts';
import type { Good } from './goods.ts';
import { PLACES } from './land.ts';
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
      done: each(is, has([kind])),
      help: (w) => { const h = is.heroes[w].pos, c = farm.goods.make(kind, h.x + 1, h.z + 1); if (c && farm.goods.fits(w, kind)) farm.goods.pick(w, c); },
      ...words,
    };
  };
  /** Bring it to whoever takes it. */
  const bring = (kind: Good, taker: string, words: { picture: string; caption: string }, count: Pick<StepSpec, 'done' | 'begin'>): StepSpec => ({
    ...words, ...count, begin: () => { farm.goods.holds = true; count.begin?.(); }, end: () => { farm.goods.holds = false; }, action: kind, target: (w, o) => S.give(w, o, [kind], taker), help: S.gift(kind, taker),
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

  const water: StepSpec = {
    picture: 'water', action: (w) => (w === 'unicorn' ? 'cloud' : 'water'), caption: 'fetch some water',
    begin: () => { choose((s) => s.mud > 0.3, () => {}); muddy(); },
    target: (w, o) => { const s = mine[w]!; S.water(w, o, s.x, s.z); },
    done: each(is, (w) => (w === 'unicorn' ? farm.water.owner === 'unicorn' : farm.water.tank > 0.6)),
    help: (w) => { if (w === 'unicorn') farm.water.owner = 'unicorn'; else farm.water.tank = 1; }, end: let0,
  };
  const clean = counter(is, 'washed', (e) => e.kind === 'sheep');
  const wash: StepSpec = {
    ...once(clean, 2), picture: 'mudsheep', caption: 'wash the sheep',
    action: (w) => (w === 'unicorn' ? (farm.water.owner === 'unicorn' ? 'rain' : 'cloud') : farm.water.tank < 0.15 ? 'water' : 'spray'),
    target: (w, o) => { const s = next(w, (q) => q.mud > 0.05) ?? mine[w]!; S.water(w, o, s.x, s.z); },
    help: () => { for (const w of WHO) { const s = mine[w]; if (s && s.mud > 0) for (let i = 0; i < 3; i++) is.tasks.after(0.3 + i * 0.4, () => farm.flock.shower(s.x, s.z, 1, 0, null)); } },
    end: let0,
  };
  const washing: StepSpec = { ...wash, begin: () => { muddy(); wash.begin!(); } };
  const cut = (picture: string, hex: () => number): StepSpec => ({
    ...grew(is, counter(is, 'sheared')), picture, action: 'shears', caption: 'cut the wool',
    target: (w, o) => {
      const s = next(w, (q) => q.wool > 0.85);
      if (!s) { stay(w, o); return; }
      folk.to(o, s.x, s.z, 2.1, 1);
      folk.face(o, s.x, s.z);
      o.then = folk.sign('shears', (v) => { if (s.wool > 0.85) farm.flock.shear(s, v); });
    },
    help: (w) => { const s = next(w, (q) => q.wool > 0.85); if (s) farm.flock.shear(s, w); },
    end: let0, can: () => farm.flock.all.some((s) => !hex() || s.hex === hex()),
  });
  const shearing = (picture = 'sheep', hex: () => number = () => 0): StepSpec => {
    const c = cut(picture, hex);
    return { ...c, begin: () => { choose((s) => !hex() || s.hex === hex(), (s) => { s.wool = 1; s.mud = 0; }); c.begin!(); } };
  };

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
      { get picture() { return 'puddle-' + hue()[0]; }, action: 'jump', get caption() { return `hop in ${hue()[2]}`; }, target: (w, o) => { S.puddle(o, hex()); }, begin: () => { dipped.truck = dipped.unicorn = 0; }, done: each(is, wet), help: (w) => { ink[w].hex = hex(); ink[w].left = 20; } },
      {
        get picture() { return 'sheep-' + hue()[0]; }, action: (w) => (wet(w) ? 'brush' : 'jump'), caption: 'colour a sheep',
        begin: () => { choose((s) => s.hex !== hex(), (s) => { if (s.hex === hex()) s.hex = 0; s.wool = 1; }); dyed.begin(); }, done: dyed.done,
        target: (w, o) => {
          const s = next(w, (q) => q.hex !== hex());
          if (!s) { stay(w, o); return; }
          if (!wet(w)) { S.puddle(o, hex()); return; }
          folk.to(o, s.x, s.z, 2.1, 1);
          folk.face(o, s.x, s.z);
          o.then = folk.sign('brush', (v) => farm.flock.dye(s, hex(), v));
        },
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
    begin: () => {
      arrived.begin();
      const f = guest(), h = T.seats.truck.sits() ? is.heroes.truck : is.heroes.unicorn;
      if (f && !f.on) { f.swim = null; f.board(h); }
    },
    // Whoever gets off on the way has arrived as well.
    done: () => arrived.done() || !either((w) => T.riding(w)), target: (w, o) => S.ride(w, o),
    // It stands, and everybody hops out: a train that rolls on with a child who has not found the button is no fun.
    end: () => { for (const w of WHO) if (T.seats[w].sits()) T.seats[w].off(); const f = guest(); if (f?.on) f.leave(T.nose.x + Math.cos(T.nose.yaw) * 3, T.nose.z - Math.sin(T.nose.yaw) * 3); },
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
