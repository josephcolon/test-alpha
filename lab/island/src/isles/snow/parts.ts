/**
 * The steps the stories of the snow isle are made of: one place and one press each. What a wish asks
 * for at length (three stones in the rings, eighteen blocks) is once here; the friends do the rest.
 */
import { WHO, type Who } from '../../core/types.ts';
import { grew, once, part } from '../../guide/parts.ts';
import { each } from '../../guide/steps.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { aboard } from '../../toys/build/shared.ts';
import { letOff, wheel } from '../../toys/machines/ride.ts';
import * as ask from './asks.ts';
import './faces.ts';
import type { Figure } from './figures.ts';
import { hubOf } from './hub.ts';
import { CLIFF } from './iceworks.ts';
import { LAKE, PLACES } from './land.ts';
import { LAMPS } from './lanterns.ts';

export interface Point { x: number; z: number }

const spot = { x: 0, z: 0 };

export function partsOf(is: Island) {
  const hub = hubOf(is), { folk } = is, S = hub.sled!, F = hub.figures!;
  const either = (f: (w: Who) => boolean): boolean => f('truck') || f('unicorn');
  /** On the sled, the carousel: nothing to do but be here. */
  const stay = (w: Who, o: Goal): void => { const p = is.heroes[w].pos; folk.to(o, p.x, p.z, 3, p.y + 2.4); };
  const sits = (w: Who): boolean => !!hub.riders?.on(w);
  /** For steps that need no friend of their own the ready-made wishes still want one. */
  const any = (): Friend => folk.by('penguin');

  /** The ride is over and something else is next: nobody has to find out how to get off. */
  const getOff = (x: number, z: number): void => { WHO.forEach((w, i) => { if (sits(w)) hub.riders!.off(w, x + i * 1.8, z); }); };

  // ---- The sled ----
  const toSled = (w: Who, o: Goal): void => { if (sits(w)) { stay(w, o); return; } folk.to(o, S.x, S.z, 2.8, 2); folk.face(o, S.x, S.z); o.then = (v) => S.board(v); };
  const rides = once(() => S.rides);
  const hopOn: StepSpec = { picture: 'sled', action: 'sled', caption: 'hop on', begin: rides.begin, done: each(is, sits), target: toSled, help: (w) => { if (S.waiting) S.board(w); } };
  const flyUp: StepSpec = { picture: 'balloon', action: 'balloon', caption: 'up we go', button: 'whee', rides: () => S.mode !== 'wait', also: sits, done: () => S.mode === 'ride' || rides.done(), can: () => either(sits), target: (w, o) => {
    toSled(w, o);
    // It starts by itself after a moment; whoever presses is off at once.
    if (S.waiting && hub.riders?.settled(w)) o.then = folk.sign('balloon', (v) => { const go = is.interact.verbs.find((k) => k.who === v && k.id === 'sledgo'); if (go?.can?.(v) !== false) go?.run(v); });
  } };
  const slideDown: StepSpec = { picture: 'sled', action: 'sled', caption: 'whee', button: 'whee', rides: () => S.mode !== 'wait', also: sits, done: rides.done, can: () => either(sits), target: toSled,
    // They hop out on the shore. Left aboard they flew off again by themselves, and the next steps went on without them.
    end: () => getOff(S.x - 1, S.z + 2.8) };

  // ---- Snow friends ----
  const ball = (caption: string, at: () => Point): StepSpec => {
    const n = once(() => F.stacked);
    return {
      ...n, picture: 'rollball', action: 'snowman', caption,
      target: (w, o) => {
        const h = is.heroes[w].pos, b = hub.balls?.nearest(h.x, h.z);
        if (!b) { folk.to(o, PLACES.field.x, PLACES.field.z, 2); return; }
        folk.to(o, b.body.x, b.body.z, 2.2 + b.body.r, b.body.y);
        folk.face(o, b.body.x, b.body.z);
        o.then = (v) => { hub.balls!.stack(v, b, at()); };
      },
      help: (w) => { const h = is.heroes[w].pos; hub.balls?.stack(w, hub.balls.nearest(h.x, h.z), at()); },
      // Any ball that lies there will do.
      also: (_w, t) => {
        const b = hub.balls?.nearest(t.x, t.z);
        return !!b && t.on(b.body.x, b.body.y, b.body.z, b.body.r * 1.3) && ((o) => {
          if (hub.balls!.nearest(b.body.x, b.body.z) !== b) return false;
          folk.to(o, b.body.x, b.body.z, 2.2 + b.body.r, b.body.y);
          folk.face(o, b.body.x, b.body.z);
          o.then = (v) => { hub.balls!.stack(v, b, at()); };
          return true;
        });
      },
    };
  };
  const nearest = (p: Point): Figure | null => { let best: Figure | null = null, bd = 1e9; for (const g of F.list) { const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < bd) { bd = d; best = g; } } return best; };
  const toFigure = (o: Goal, at: () => Point, then: (g: Figure, w: Who) => void): void => {
    const g = nearest(at());
    if (!g) { folk.to(o, at().x, at().z, 2); return; }
    folk.to(o, g.x, g.z, 2.7, g.y + 1);
    folk.face(o, g.x, g.z);
    o.then = (v) => then(g, v);
  };
  const dress = (caption: string, at: () => Point): StepSpec => ({
    ...grew(is, () => F.dressed), picture: 'snowman', action: 'hat', caption,
    target: (_w, o) => toFigure(o, at, (g, v) => { F.dress(g, v); is.tasks.after(0.5, () => F.dress(g, v)); }),
    help: (w) => { const g = nearest(at()); if (g) F.dress(g, w); },
  });
  const dye = (hex: () => number, at: () => Point): StepSpec => ({
    ...grew(is, () => F.dyes), picture: 'snowman', action: 'brush', caption: 'colour the snowman',
    target: (_w, o) => toFigure(o, at, (g) => { F.dye(g, hex()); is.tasks.after(0.5, () => F.dye(g, hex())); }),
    help: () => { const g = nearest(at()); if (g) F.dye(g, hex()); },
  });

  // ---- The snowcat ----
  const cat = is.interact.things.find((t) => t.id === 'ride-snowcat'), drives = (w: Who): boolean => aboard[w] && !sits(w);
  const climbOn: StepSpec = {
    picture: 'snowcat', action: 'snowcat', caption: 'climb on', button: 'ride-snowcat', can: () => !!cat?.on, done: () => either(drives),
    target: (_w, o) => { if (cat) folk.to(o, cat.x, cat.z, 2.6, 2.6); }, help: (w) => cat?.acts[w]?.run(w),
  };
  const wait = (p: Friend): void => { p.stay = true; if (p.going) p.goTo(p.x, p.z); };
  const driveTo = (f: () => Friend | null, caption: string): StepSpec => ({
    get picture() { return 'face:' + (f()?.kind ?? 'penguin'); }, action: 'snowcat', caption, drive: true, ...wheel(is), can: () => either(drives),
    // It waits where it is: nobody drives after a bear that walks away.
    begin: () => { const p = f(); if (p) wait(p); },
    target: (_w, o) => { const p = f(); if (p) folk.to(o, p.x, p.z, 2.6, 1.8); },
    done: () => { const p = f(); return !p || either((w) => drives(w) && Math.hypot(is.heroes[w].pos.x - p.x, is.heroes[w].pos.z - p.z) < 5); },
    end: () => { const p = f(); if (p) { p.stay = false; p.joy(3); } letOff(is); },
  });

  // ---- Ice to build with ----
  const works = hub.works!, built = once(() => works.placed);
  const cut: StepSpec = {
    picture: 'icecut', action: 'icecut', caption: 'cut the ice', can: () => !works.allDone, done: each(is, (w) => works.carried[w] > 0),
    target: (w, o) => { if (works.carried[w] > 0) { stay(w, o); return; } folk.to(o, CLIFF.x - 2.4, CLIFF.z + 2.8, 1.8); folk.face(o, CLIFF.x, CLIFF.z); o.then = (v) => works.cut(v); }, help: (w) => works.cut(w),
  };
  const build: StepSpec = {
    ...built, picture: 'icehouse', action: 'icehouse', caption: 'build with ice', can: () => either((w) => works.carried[w] > 0),
    target: (_w, o) => { const s = works.site(); folk.to(o, s.x, s.z, 4.4, 2); folk.face(o, s.x, s.z); o.then = (v) => works.build(v); }, help: () => { for (const w of WHO) if (works.carried[w] > 0) works.build(w); },
  };

  // ---- On the lake ----
  const spins = once(() => hub.lake!.spins);
  const draw: StepSpec = {
    ...spins, picture: 'twirl', action: 'twirl', caption: 'twirl on ice',
    target: (w, o) => { folk.to(o, LAKE.x + (w === 'truck' ? 3 : -3.4), LAKE.z + 0.6, 1.6); o.then = (v) => hub.lake!.spin(v); }, help: (w) => hub.lake!.spin(w),
  };
  const fish = part({ picture: 'fishing', action: 'fishing', caption: 'catch something' }, () => ask.fishFor(is, any()));
  const slid = once(() => hub.stones!.slid), stones = [0, 1, 2].map((i) => is.interact.things.find((t) => t.id === 'stone' + i)!);
  let mine = 0;
  // One and the same stone, from wherever they come: it knows the way to the rings.
  const curling: StepSpec = {
    ...slid, picture: 'curling', action: 'curling', caption: 'push the stone', begin: () => { slid.begin(); mine = hub.stones!.next()?.i ?? 0; },
    target: (_w, o) => { const t = stones[mine]!; folk.to(o, t.x, t.z, 2.4); folk.face(o, t.x, t.z); o.then = (v) => hub.stones!.push(v, mine); }, help: (w) => hub.stones!.push(w, mine),
  };
  const seal = part({ picture: 'face:seal', action: 'throwball', caption: 'throw a snowball' }, () => ask.juggle(is));

  // ---- Warm water and lamps ----
  const bath = part({ picture: 'bath', action: 'bath', caption: 'a warm bath' }, () => ask.bathe(is, any(), 2.5));
  const lamps = hub.lanterns!, set = grew(is, () => lamps.set);
  const takeLamps: StepSpec = {
    picture: 'icelamp', action: 'icelamp', caption: 'fetch a lamp', done: each(is, (w) => lamps.carried[w].length > 0), can: () => lamps.open,
    target: (w, o) => { if (lamps.carried[w].length) { stay(w, o); return; } folk.to(o, LAMPS.x, LAMPS.z, 3.6, 2.4); folk.face(o, LAMPS.x, LAMPS.z); o.then = (v) => { for (let i = 0; i < 3; i++) is.tasks.after(i * 0.3, () => { if (lamps.carried[v].length < 3) lamps.take(v); }); }; },
    help: (w) => lamps.take(w),
  };
  const setLamps = (f: () => Friend): StepSpec => ({
    ...set, get picture() { return 'face:' + f().kind; }, action: 'icelamp', caption: 'light for friends', can: () => either((w) => lamps.carried[w].length > 0),
    target: (_w, o) => { const p = f(); folk.to(o, p.x, p.z, 3.2, 1.8); folk.face(o, p.x, p.z); o.then = (v) => { for (let i = 0; i < 3; i++) is.tasks.after(i * 0.6, () => { if (lamps.carried[v].length) { is.heroes[v].face(is.heroes[v].pos.x + 2 * (i - 1), is.heroes[v].pos.z + 2, 1); lamps.putDown(v); } }); folk.stay(v, 2.4); }; },
    help: () => { for (const w of WHO) if (lamps.carried[w].length) lamps.putDown(w); },
  });

  // ---- The carousel and the sky ----
  const whirl = part({ picture: 'carousel', action: 'carousel', caption: 'ride the carousel' }, () => ({ ...ask.ride(is, any()), done: () => hub.carousel!.turns > from + 0.6 }));
  let from = 0;
  const whirling: StepSpec = { ...whirl, rides: () => either(sits), begin: () => { from = hub.carousel!.turns; whirl.begin!(); }, end: () => { whirl.end!(); getOff(PLACES.fair.x + 3, PLACES.fair.z + 2.4); } };
  const sky = hub.aurora!, painted = once(() => sky.painted);
  const stroke = (w: Who): void => {
    const h = is.heroes[w];
    sky.paint(w);
    folk.whenFree(w, () => { if (!h.going) { is.ground.nearestOpen(h.pos.x + (h.pos.x < 8 ? 9 : -9), h.pos.z + (w === 'truck' ? 1 : -1), 1, spot); h.goTo(spot.x, spot.z, { stop: 1 }); } });
  };
  const ribbon: StepSpec = {
    ...painted, picture: 'aurora', action: 'aurora', caption: 'paint the sky',
    // The ribbon hangs where the painter walks: one press, and off they go, away from the trees.
    target: (w, o) => { stay(w, o); if (sky.ready) o.then = folk.sign('aurora', stroke); }, help: (w) => stroke(w),
  };
  return { hub, either, stay, hopOn, flyUp, slideDown, ball, dress, dye, climbOn, driveTo, drives, cut, build, draw, fish, stone: curling, seal, bath, takeLamps, setLamps, whirl: whirling, ribbon, night: () => sky.ready, cat };
}
export type Parts = ReturnType<typeof partsOf>;
