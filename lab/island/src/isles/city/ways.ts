/**
 * The steps the stories of the city are made of (adventures.ts, tales.ts). Each is one machine used in
 * one way: one place to go to, one button, and something everybody sees when it is done. The machines
 * help: the crane's magnet glides to the right place by itself, the tram comes when it is wanted, and
 * the wall prints on every press. What is left for the child is the good part.
 */
import { WHO, type Who } from '../../core/types.ts';
import { each } from '../../guide/steps.ts';
import type { StepSpec, Touch } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { Asks, FRONT_Z, type Job } from './asks.ts';
import { MAST, PAD } from './crane.ts';
import { LOT } from './land.ts';
import { WALL } from './mural.ts';
import { BOOM } from './models.ts';
import { DRUM } from './parade.ts';
import { STOPS } from './pegs.ts';
import { plotX } from './site.ts';
import { cityOf } from './toys.ts';
import { HOARD } from './treasure.ts';
import { HYDRANTS } from './water.ts';
import { WASH } from './wash.ts';
import { HIGH, R, WHEEL } from './wheel.ts';

/** How near the tram has to be for a child to walk up to it; from farther away it comes to a stop. */
const TRAM_NEAR = 13;
/** Where a parade goes: over the square, and along the street to the park. */
const ROUTE = [{ x: -3, z: 4.4 }, { x: -15, z: 5.4 }] as const;

export type Ways = ReturnType<typeof waysOf>;

export function waysOf(is: Island) {
  const city = cityOf(is), { crane, posts, site, traffic, water, mud, treasure } = city, { folk } = is, asks = new Asks(city);
  let arrived = 0, cuts = 0, showers = 0;
  const washed: Record<Who, boolean> = { truck: false, unicorn: false };
  is.events.on('city:arrived', () => { if (traffic.ridden) arrived++; });
  is.events.on('city:cut', (e) => { if (e.ridden) cuts++; });
  is.events.on('city:washed', (e) => { washed[e.who] = true; });
  is.onLeave(() => { crane.plan = null; });

  // ---- The crane ----

  const spot = { x: 0, y: 0, z: 0 };
  /** One child works the crane. The other one paints what it has put down, or cheers beside it. */
  const crew = (plot: () => number) => (w: Who, o: Goal): void => {
    const on = posts.on(crane);
    if (on && on !== w) {
      const p = plot();
      folk.to(o, plotX(p), FRONT_Z, 0.9, 2);
      folk.face(o, plotX(p), LOT.z);
      if (site.wants(w, p)) o.then = folk.sign('brush', (v) => { site.work(v, p); });
      return;
    }
    // Aboard, the arrow stands where the magnet is wanted next.
    if (on && crane.plan) { crane.wanted(spot); folk.to(o, spot.x, spot.z, 1, spot.y); return; }
    folk.to(o, PAD.x, PAD.z, 1.6, 1);
    if (!on) o.then = folk.sign('crane', (v) => { crane.enter(v); });
  };
  /** Whoever works the crane is there already: no arrows lead away from the lever. The big arrow shows where the hook goes. */
  const atLever = (w: Who): number | undefined => (posts.on(crane) === w ? 99 : undefined);
  /** The job is done and seen: the lever is let go, so that nothing of it is offered in the next step. */
  const offCrane = (): void => { crane.finished(); const w = posts.on(crane); if (w) posts.leave(w); };
  /** The crane is what the picture shows, not the pad one works it from: its mast, its arm and its hook count as well. */
  const onCrane = (_w: Who, at: Touch): boolean => {
    const y = is.ground.height(MAST.x, MAST.z);
    for (let k = 0; k <= BOOM; k += 1.6) if (at.on(MAST.x, y + k, MAST.z, 1.3)) return true;
    for (let k = 0; k <= 1; k += 0.25) if (at.on(MAST.x + (crane.x - MAST.x) * k, y + BOOM, MAST.z + (crane.z - MAST.z) * k, 1.1)) return true;
    for (let k = crane.y; k < y + BOOM; k += 1.4) if (at.on(crane.x, k, crane.z, 1.3)) return true;
    return false;
  };
  const intoCrane = (): StepSpec => ({
    picture: 'crane', action: 'crane', caption: 'into the crane', target: crew(() => 3), also: onCrane,
    done: () => posts.on(crane) !== null, help: (w) => { crane.enter(w); },
  });
  /** `next` says which piece is missing and where it goes; null when all of it stands. */
  const lift = (picture: string, caption: string, next: () => Job | null): StepSpec => {
    let left = true;
    return {
      picture, caption, button: 'post', near: atLever,
      action: (w) => (posts.on(crane) === w ? crane.icon() : posts.on(crane) ? 'brush' : 'crane'),
      target: crew(() => next()?.plot ?? 3), also: (w, at) => !posts.on(crane) && onCrane(w, at),
      begin: () => { left = true; crane.plan = next; },
      end: offCrane,
      // A house stands only when its last piece is off the hook.
      done: () => { if (!crane.busyHook) left = next() !== null; return !left; },
      help: () => { const j = next(); if (j) crane.build(j.kind, j.plot); },
    };
  };

  // ---- Fronts ----

  /** Windows and colours for one plot until somebody can live there. */
  const front = (plot: () => number, words: { picture: string; caption: string }): StepSpec => ({
    ...words,
    action: (w) => (site.wants(w, plot()) === 'window' ? (w === 'truck' ? 'hammer' : 'sparkle') : 'brush'),
    also: (_w, at) => { for (let k = 1; k < 7; k += 1.6) if (at.on(plotX(plot()), site.y + k, LOT.z, 1.6)) return true; return false; },
    target: (_w, o) => {
      const p = plot();
      folk.to(o, plotX(p), FRONT_Z, 0.9, 2);
      folk.face(o, plotX(p), LOT.z);
      o.then = (v) => { site.work(v, p); };
    },
    // The window is what counts: should the crane have carried the roof off meanwhile, nobody waits for it.
    done: () => site.home(plot()) || !site.bare(plot()),
    help: (w) => { site.work(w, plot()); },
  });

  // ---- The tram ----

  /** Until when somebody who has rung for the tram is waiting for it. */
  const rung: Record<Who, number> = { truck: -1, unicorn: -1 };
  const riding = (w: Who): boolean => posts.at[w] === traffic;
  /** To the wagon; when the tram is far away to the stop beside us, and it comes. */
  const toTram = (w: Who, o: Goal): void => {
    if (riding(w)) { const h = is.heroes[w].pos; folk.to(o, h.x, h.z, 3, 1); return; }
    const h = is.heroes[is.party.lead].pos, t = traffic.poses[1]!;
    if (Math.hypot(t.x - h.x, t.z - h.z) < TRAM_NEAR && !(is.time < rung[w] && Math.hypot(t.x - is.heroes[w].pos.x, t.z - is.heroes[w].pos.z) < 5)) {
      traffic.wait(3);
      folk.to(o, t.x, t.z, 3.4, 2);
      o.then = folk.sign('tram', (v) => traffic.catch(v));
      return;
    }
    let best: (typeof STOPS)[number] = STOPS[0];
    for (const s of STOPS) if (Math.hypot(s.x - h.x, s.z - h.z) < Math.hypot(best.x - h.x, best.z - h.z)) best = s;
    traffic.come(best.x, best.line);
    // Whoever has rung gets on as soon as it is here: no press is for nothing.
    if (is.time < rung[w] && !riding(w) && posts.free(w) && Math.hypot(t.x - is.heroes[w].pos.x, t.z - is.heroes[w].pos.z) < 5) { traffic.catch(w); return; }
    folk.to(o, best.x, best.line, 3.6, 2);
    o.then = folk.sign('bell', (v) => { rung[v] = is.time + 14; folk.stay(v, 3); traffic.bell(); });
  };
  const board = (caption = 'ride the tram'): StepSpec => ({
    picture: 'tram', action: '', caption, target: toTram, done: each(is, riding), help: (w) => traffic.catch(w),
  });
  const passengers = (many = 1): StepSpec => {
    let from = 0;
    return {
      picture: 'peg', caption: 'bring the passengers', action: (w) => (riding(w) ? 'bell' : 'tram'), button: 'post', target: toTram, also: riding,
      begin: () => { from = arrived; traffic.crowd(); }, done: () => arrived >= from + many, help: () => { arrived = from + many; traffic.press(); },
      // It stands at a stop: everybody out.
      end: allOff,
    };
  };
  /** The tram stands or rolls slowly: everybody hops off beside whom they came to see. */
  const allOff = (): void => { for (const w of WHO) if (riding(w)) posts.leave(w); };
  /** One press: down from the tram, over to this friend, and hello. The step is over when they have said it, not when the tram happens to come past. */
  const visit = (f: () => Friend, words: { picture: string; caption: string }): StepSpec => {
    const hi = is.adventures.step.hello(f, words);
    return { ...hi, end: () => { hi.end?.(); allOff(); f().joy(2); } };
  };
  const shortcut = (): StepSpec => {
    let from = 0;
    return {
      picture: 'switch', caption: 'the short cut', action: (w) => (riding(w) ? 'bell' : 'tram'), button: 'post', target: toTram, also: riding,
      can: () => traffic.middle,
      begin: () => { from = cuts; traffic.point(true, true); traffic.point(false, true); }, done: () => cuts > from, help: () => traffic.press(), end: allOff,
    };
  };

  // ---- Water and mud ----

  const fetch = (hydrant: { x: number; z: number }): StepSpec => ({
    picture: 'hydrant', action: 'hydrant', caption: 'fetch some water',
    target: (_w, o) => toHydrant(o, hydrant),
    // Whichever hydrant they see first.
    also: (_w, at) => { for (const n of HYDRANTS) if (at.on(n.x, is.ground.height(n.x, n.z) + 0.7, n.z, 1.3)) return (o) => { toHydrant(o, n); return true; }; return false; },
    done: each(is, (w) => water.tank[w] > 0.3), help: (w) => water.fill(w, water.nearest(hydrant.x, hydrant.z)),
    // Who was slower gets some from the friend: nobody is sent back to the hydrant while the other one washes already.
    end: () => { if (water.tank.truck > 0.3 || water.tank.unicorn > 0.3) for (const w of WHO) water.tank[w] = 1; },
  });
  const toHydrant = (o: Goal, n: { x: number; z: number }): void => { folk.to(o, n.x, n.z, 2.2, 1.4); o.then = (v) => water.fill(v, water.nearest(n.x, n.z)); };
  /** One press, one splash: up to it, look at it, and there it goes. Without any water left to the hydrant first. */
  const splash = (w: Who, o: Goal, x: number, z: number, stop: number, sec = 2.2): void => {
    if (water.tank[w] <= 0) { toHydrant(o, HYDRANTS[water.nearest(x, z)]!); return; }
    folk.to(o, x, z, stop, 2);
    folk.face(o, x, z);
    o.then = (v) => { is.heroes[v].gaze(x, z, sec); water.sprayFor(v, sec); folk.stay(v, sec); };
  };
  const hose = (w: Who): string => (water.tank[w] > 0 ? 'spray' : 'hydrant');
  /** Mud on the front of a house: it is thrown there when nobody has done it yet. */
  const washHouse = (id: () => string, caption = 'wash the house'): StepSpec => {
    const at = () => is.paint.get(id())!.mesh.position;
    return {
      picture: 'muddyhouse', action: hose, caption,
      begin: () => { if (mud.stained(id()) <= 0) mud.soil(id()); },
      done: () => mud.stained(id()) <= 0,
      // The tram stays away meanwhile. When it stands right on the way to the house it has to move on, or it would bar the way for ever.
      target: (w, o) => { const p = at(), h = is.heroes[w].pos; if (!traffic.between(h.x, h.z, p.x, p.z + 2.2)) traffic.wait(1); splash(w, o, p.x, p.z + 2.2, 4.8, 2.6); },
      help: () => { const p = at(); for (let i = 0; i < 8; i++) is.tasks.after(i * 0.2, () => city.onWet.forEach((g) => g(p.x, p.z + 1.9, 1.5, null))); },
    };
  };
  /** Somebody is hot: a shower from the big button. */
  const shower = (f: () => Friend, words: { picture: string; caption: string }): StepSpec => {
    let from = 0;
    return {
      ...words, action: hose,
      begin: () => { from = showers; hot = f(); f().stay = true; },
      end: () => { hot = null; f().stay = false; },
      done: () => showers >= from + 5, progress: () => Math.min(1, (showers - from) / 5),
      target: (w, o) => splash(w, o, f().x, f().z, 4.6),
      help: () => { showers = from + 5; f().joy(1); },
    };
  };
  let hot: Friend | null = null;
  city.onWet.push((x, z, r, who) => { if (who && hot && Math.hypot(hot.x - x, hot.z - z) < r + 0.9) showers++; });

  const bath = (): StepSpec => ({
    picture: 'soap', action: 'soap', caption: 'a bubble bath', can: () => city.wash !== null,
    begin: () => { washed.truck = washed.unicorn = false; },
    done: each(is, (w) => washed[w]),
    target: (_w, o) => { folk.to(o, WASH.x, WASH.z, 4.4, 2.4); o.then = (v) => city.wash!.through(v); },
    help: (w) => { washed[w] = true; },
  });

  // ---- Under the ground ----

  /** The treasures lie in one row, and they are dug up from one end to the other. */
  const hoard = (): { x: number; z: number } | null => treasure.next(HOARD[2]!.x, HOARD[2]!.z);
  const dig = (): StepSpec => ({
    picture: 'treasure', action: '', caption: 'dig the treasure',
    can: () => hoard() !== null || crane.treasures > 0,
    done: () => crane.treasures > 0,
    target: (w, o) => { const t = hoard(); if (t) folk.digAt(w, o, t.x - 2.7, t.z + 0.2, t.x, t.z, 1.6); else folk.to(o, PAD.x, PAD.z, 3, 1); },
    help: () => { const t = hoard(); if (t) treasure.up(HOARD.findIndex((k) => k === t)); },
    end: () => {
      // Whoever has dug is muddy up to the ears: the reason for the bath that comes next.
      for (const w of WHO) if (!is.heroes[w].carried && Math.hypot(is.heroes[w].pos.x - 18, is.heroes[w].pos.z - 13) < 9) mud.on[w] = Math.max(mud.on[w], 0.8);
      is.sound.play('blob', is.heroes[is.party.lead].pos);
    },
  });
  /** Where a dome, a clock or a bell looks best: on a house, and not on the highest one. */
  const crown = (): Job | null => {
    if (!crane.treasures) return null;
    let plot = 5;
    for (let i = LOT.plots - 1; i >= 0; i--) if (site.top(i) > 0 && site.top(i) < 5) plot = i;
    return { kind: crane.special, plot };
  };

  // ---- Paint, music, the wheel ----

  const paintWall = (words: { picture: string; caption: string }, more = 0.12): StepSpec => {
    let goal = 1;
    const M = () => city.mural!, at = (w: Who): boolean => city.mural !== null && posts.at[w] === city.mural;
    return {
      ...words, button: 'post', near: (w) => (at(w) ? 99 : undefined), action: (w) => (at(w) ? 'stamp' : 'mural'), can: () => city.mural !== null,
      begin: () => { goal = Math.min(0.92, M().look().full + more); },
      // A wall that is nearly full does not get fuller: then it is enough to have printed.
      done: () => M().look().full >= goal || M().prints > 7,
      also: (_w, at) => { for (let k = -3; k <= 3; k += 1.5) if (at.on(WALL.x + k, is.ground.height(WALL.x, WALL.z) + 2, WALL.z, 1.8)) return true; return false; },
      target: (_w, o) => {
        folk.to(o, WALL.x, WALL.z + 3, 1.6, 2.4);
        folk.face(o, WALL.x, WALL.z);
        if (!at(_w)) o.then = folk.sign('mural', (v) => M().begin(v));
      },
      help: () => { for (let i = 0; i < 4; i++) is.tasks.after(i * 0.4, () => M().stamp(0.15 + i * 0.23, 0.3 + (i % 2) * 0.3, i, 1 + i, 15)); },
      // They step back from the wall to look at it.
      end: () => { for (const w of WHO) if (at(w)) posts.leave(w); },
    };
  };
  const music = (many: () => number): StepSpec => {
    const B = () => city.band!, silent = (): number => { const { plays } = B(); for (let i = 0; i < 4; i++) if (!plays[i]) return i; return -1; };
    return {
      picture: 'band', action: 'band', caption: 'play the music', can: () => city.band !== null,
      done: () => B().playing >= many(),
      // One instrument after the other, and always the one the arrow stands on.
      target: (_w, o) => { const i = Math.max(0, silent()); play(o, i, B().spot(i)); },
      // Any of them, and the big drum in front of the others too: it is the largest one, and the one on the picture.
      also: (_w, at) => {
        for (let i = 0; i < 4; i++) { const s = B().spot(i); if (!B().plays[i] && at.on(s.x, is.ground.height(s.x, s.z) + 0.8, s.z, 1.4)) return (o) => { play(o, i, s); return !B().plays[i]; }; }
        const i = silent();
        return i >= 0 && at.on(DRUM.x, is.ground.height(DRUM.x, DRUM.z) + 1.2, DRUM.z, 1.5) && ((o) => { play(o, i, DRUM, 2.7); return !B().plays[i]; });
      },
      help: () => { const i = silent(); if (i >= 0) B().touch(i); },
    };
  };
  const play = (o: Goal, i: number, at: { x: number; z: number }, stop = 2.3): void => { folk.to(o, at.x, at.z, stop, 1.8); o.then = (v) => { is.heroes[v].jolt(0.4, 0, 1); if (!city.band!.plays[i]) city.band!.touch(i); }; };
  const toDrum = (_w: Who, o: Goal): void => { folk.to(o, DRUM.x, DRUM.z, 2.6, 1.8); o.then = folk.sign('parade', (v) => { const P = city.parade!; if (!P.on) P.start(v); }); };
  const drum = (): StepSpec => ({
    picture: 'drum', action: 'parade', caption: 'start the parade', can: () => city.parade !== null, done: () => city.parade!.on, target: toDrum, help: (w) => { if (!city.parade!.on) city.parade!.start(w); },
  });
  const lead = (): StepSpec => {
    let i = 0;
    return {
      picture: 'parade', action: '', caption: 'lead the parade', near: 2.6,
      begin: () => { i = 0; city.parade!.led = true; },
      done: () => {
        // It walks for as long as the story is about it, whoever of the two goes first.
        if (!city.parade!.on) city.parade!.start(is.party.lead);
        for (const w of WHO) if (i < ROUTE.length && Math.hypot(is.heroes[w].pos.x - ROUTE[i]!.x, is.heroes[w].pos.z - ROUTE[i]!.z) < 3) i++;
        return i >= ROUTE.length;
      },
      target: (_w, o) => { const p = ROUTE[Math.min(i, ROUTE.length - 1)]!; folk.to(o, p.x, p.z, 1.5, 2); },
      help: () => { i++; },
      end: () => { const P = city.parade; if (P) { P.led = false; P.stop(); } },
    };
  };

  const turning = (w: Who): boolean => city.wheel !== null && posts.at[w] === city.wheel;
  const toWheel = (w: Who, o: Goal): void => { folk.to(o, WHEEL.x, WHEEL.z, 4.4, 3.4); if (!turning(w)) o.then = folk.sign('wheel', (v) => city.wheel!.enter(v)); };
  /** Down again, a moment after the last petal: up there one sees best what has been done. */
  const offWheel = (): void => { is.tasks.after(2.4, () => { if (is.adventures.current?.target !== toWheel) for (const w of WHO) if (turning(w)) posts.leave(w); }); };
  const wheel = (): StepSpec => ({ picture: 'wheel', action: 'wheel', caption: 'ride the wheel', also: (_w, at) => at.on(WHEEL.x, is.ground.height(WHEEL.x, WHEEL.z) + HIGH, WHEEL.z, R), can: () => city.wheel !== null, done: each(is, turning), target: toWheel, help: (w) => city.wheel!.enter(w) });

  return { city, asks, crew, atLever, offCrane, offWheel, intoCrane, lift, front, riding, board, passengers, visit, allOff, shortcut, fetch, washHouse, shower, bath, dig, crown, paintWall, music, drum, lead, turning, toWheel, wheel };
}
