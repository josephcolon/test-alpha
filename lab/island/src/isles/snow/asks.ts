/**
 * Wishes that are answered with the toys of the snow isle. Each is a small job: the goal always says
 * what comes next, so that tapping the picture again and again does the whole of it, while a child
 * with ideas of its own does it in any order and any other way. Each counts from now on, so all of
 * them can come back as endless wishes.
 */
import { WHO, type Who } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import { thanks, type Ask } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { ink } from '../../toys/build/shared.ts';
import type { Figure } from './figures.ts';
import { SOFT, hubOf } from './hub.ts';
import { HOLE } from './hole.ts';
import { CLIFF } from './iceworks.ts';
import { TARGET } from './lake.ts';
import { LAKE, PLACES, SPRING } from './land.ts';
import { LAMPS } from './lanterns.ts';
import { JUMPS, RX, RZ, along } from './track.ts';

const spot = { x: 0, z: 0 };
const base = (is: Island, f: Friend, icon: string): Pick<Ask, 'icon' | 'by' | 'at' | 'grant'> => ({ icon, by: f, at: is.folk.over(f), grant: thanks(is, f) });

/** To the nearest snowball, and up with it onto the next snow friend. */
function toBall(is: Island, w: Who, o: Goal, at: () => { x: number; z: number } | null = () => null): void {
  const hub = hubOf(is), h = is.heroes[w], b = hub.balls?.nearest(h.pos.x, h.pos.z);
  if (!b) { is.folk.to(o, PLACES.field.x, PLACES.field.z, 2); return; }
  is.folk.to(o, b.body.x, b.body.z, 2.2 + b.body.r, b.body.y);
  is.folk.face(o, b.body.x, b.body.z);
  o.then = (v) => { hub.balls!.stack(v, b, at()); };
}
const stackHelp = (is: Island, at: () => { x: number; z: number } | null = () => null) => (w: Who): void => { const h = is.heroes[w].pos, b = hubOf(is).balls; b?.stack(w, b.nearest(h.x, h.z), at()); };

/** Balls onto snow friends: two for a small one, more for a tall one. */
export function pal(is: Island, f: Friend, n: number, icon = 'rollball|snowman'): Ask {
  const F = hubOf(is).figures!, from = F.stacked;
  return { ...base(is, f, icon), done: () => F.stacked >= from + n, goal: (w, o) => toBall(is, w, o), help: stackHelp(is) };
}

/** From the first ball to the last button: roll, set up, and dress the one that came of it. */
export function wholePal(is: Island, f: Friend): Ask {
  const F = hubOf(is).figures!, balls = pal(is, f, 2, 'rollball|snowman'), from = F.dressed;
  const latest = (): Figure | null => { for (let i = F.list.length - 1; i >= 0; i--) if (F.list[i]!.balls.length > 1) return F.list[i]!; return null; };
  return {
    ...balls, done: () => balls.done() && F.dressed >= from + 2,
    goal: (w, o) => {
      const g = latest();
      if (!balls.done() || !g) { balls.goal(w, o); return; }
      is.folk.to(o, g.x, g.z, 2.7, g.y + 1);
      is.folk.face(o, g.x, g.z);
      o.then = (v) => F.dress(g, v);
    },
    help: (w) => { const g = latest(); if (balls.done() && g) F.dress(g, w); else balls.help!(w); },
  };
}

/** Every one of them that can still be dressed or dyed, the nearest first. */
function figureFor(is: Island, x: number, z: number, ok: (f: Figure) => boolean): Figure | null {
  let best: Figure | null = null, bd = 1e9;
  for (const g of hubOf(is).figures?.list ?? []) { const d = Math.hypot(g.x - x, g.z - z); if (g.balls.length > 1 && ok(g) && d < bd) { bd = d; best = g; } }
  return best;
}

/** Clothes and buttons for snow friends. */
export function dressUp(is: Island, f: Friend, n = 3): Ask {
  const F = hubOf(is).figures!, from = F.dressed, any = (w: Who): Figure | null => figureFor(is, is.heroes[w].pos.x, is.heroes[w].pos.z, (g) => Object.values(g.wear).some((v) => !v)) ?? figureFor(is, is.heroes[w].pos.x, is.heroes[w].pos.z, () => true);
  return {
    ...base(is, f, 'snowman|hat'), done: () => F.dressed >= from + n,
    goal: (w, o) => {
      const g = any(w);
      if (!g) { toBall(is, w, o); return; }
      is.folk.to(o, g.x, g.z, 2.7, g.y + 1);
      is.folk.face(o, g.x, g.z);
      o.then = (v) => { F.dress(g, v); is.tasks.after(0.7, () => F.dress(g, v)); is.folk.stay(v, 2); };
    },
    help: (w) => { const g = any(w); if (g) for (let i = 0; i < n; i++) is.tasks.after(i * 0.5, () => F.dress(g, w)); },
  };
}

/** A coloured snow friend: colour from the puddles, or a ball rolled through one. */
export function dyed(is: Island, f: Friend, n = 2): Ask {
  const hub = hubOf(is), F = hub.figures!, from = F.dyes, near = (w: Who): Figure | null => figureFor(is, is.heroes[w].pos.x, is.heroes[w].pos.z, () => true);
  const bright = (): number => F.list.reduce((k, g) => k + g.balls.filter((q) => q.hex !== 0xffffff).length, 0), had = bright();
  return {
    ...base(is, f, 'snowman|brush'), done: () => F.dyes >= from + n || bright() >= had + n,
    goal: (w, o) => {
      const g = near(w);
      if (!g) { toBall(is, w, o); return; }
      is.folk.to(o, g.x, g.z, 2.7, g.y + 1);
      is.folk.face(o, g.x, g.z);
      if (ink[w].left <= 0 && is.folk.puddle) { o.via = true; o.vx = is.folk.puddle.x; o.vz = is.folk.puddle.z; }
      o.then = (v) => { const hex = ink[v].left > 0 ? ink[v].hex : SOFT[F.dyes % 6]!; F.dye(g, hex); is.tasks.after(0.6, () => F.dye(g, hex)); is.folk.stay(v, 2); };
    },
    help: (w) => { const g = near(w); if (g) for (let i = 0; i < n; i++) is.tasks.after(i * 0.5, () => F.dye(g, SOFT[(F.dyes + i) % 6]!)); },
  };
}

/** Once down the hill; with `jump`, over a heap that has been built first. */
export function sledRide(is: Island, f: Friend, jump = false): Ask {
  const hub = hubOf(is), S = hub.sled!, rides = S.rides, flown = S.flown, best = (): number => S.levels.reduce((b, v, i) => (v > S.levels[b]! ? i : b), 0);
  const built = S.levels.reduce((a, b) => a + b, 0), room = built < 9;
  const heaped = (): boolean => S.levels[best()]! >= 2 && (!room || S.levels.reduce((a, b) => a + b, 0) > built);
  return {
    ...base(is, f, jump ? 'jumpheap|sled' : 'sled'),
    done: () => (jump ? S.flown > flown && heaped() : S.rides > rides),
    goal: (w, o) => {
      if (hub.riders?.on(w)) { is.folk.to(o, is.heroes[w].pos.x, is.heroes[w].pos.z, 1); return; }
      if (jump && !heaped()) {
        let i = best();
        if (S.levels[i]! >= 3) i = S.levels.findIndex((v) => v < 3);
        const x = along(RX, JUMPS[i]!), z = along(RZ, JUMPS[i]!);
        is.folk.to(o, x, z, 2.6);
        is.folk.face(o, x, z);
        o.then = (v) => { for (let k = 0; k < 3; k++) is.tasks.after(k * 0.6, () => S.heapUp(i, v)); is.folk.stay(v, 3); };
        return;
      }
      is.folk.to(o, S.x, S.z, 2.8);
      o.then = (v) => S.board(v);
    },
    help: (w) => { if (S.waiting) S.board(w); },
  };
}

/** Lines on the ice, and a flower in the middle of them. */
export function draw(is: Island, f: Friend, n = 1): Ask {
  const L = hubOf(is).lake!, from = L.spins, far = L.drawn;
  return {
    ...base(is, f, 'twirl|heart'), done: () => L.spins >= from + n && L.drawn > far + 10,
    goal: (w, o) => {
      // Each time to another place, so that a picture comes of it.
      // One for each hero: chosen by where they stand, it would jump away from under them half way.
      const k = L.spins - from + (w === 'truck' ? 1 : 0), x = LAKE.x + (k % 2 ? -3.6 : 3), z = LAKE.z + (k % 3 ? 1.2 : -1.8);
      is.folk.to(o, x, z, 1);
      o.then = is.folk.sign('twirl', (v) => { L.spin(v); });
    },
    help: (w) => { L.drawn = far + 11; if (L.on(is.heroes[w].pos.x, is.heroes[w].pos.z)) for (let i = 0; i < n; i++) is.tasks.after(i * 1.8, () => L.spin(w)); },
  };
}

/** Stones into the rings: `n` of them lie there at once. */
export function curl(is: Island, f: Friend, n = 3): Ask {
  const S = hubOf(is).stones!, games = S.games;
  return {
    ...base(is, f, 'curling|heart'), done: () => S.inside >= n || S.games > games,
    goal: (w, o) => {
      const q = S.next();
      if (!q) { is.folk.to(o, TARGET.x, TARGET.z, 3); return; }
      // Behind it, as seen from the rings.
      const d = Math.hypot(q.x - TARGET.x, q.z - TARGET.z) || 1;
      is.ground.nearestOpen(q.x + ((q.x - TARGET.x) / d) * 2.2, q.z + ((q.z - TARGET.z) / d) * 2.2, 1, spot);
      is.folk.to(o, spot.x, spot.z, 0.8);
      is.folk.face(o, TARGET.x, TARGET.z);
      o.then = (v) => S.push(v, q.i);
    },
    help: () => S.helpIn(),
  };
}

/** Let the line down and see what comes up. */
export function fishFor(is: Island, f: Friend, n = 1): Ask {
  const H = hubOf(is).hole!, from = H.caught;
  return {
    ...base(is, f, 'fishing|catch'), done: () => H.caught >= from + n,
    goal: (w, o) => { is.folk.to(o, HOLE.x, HOLE.z, 2.9); is.folk.face(o, HOLE.x, HOLE.z); o.then = (v) => H.fish(v); },
    help: (w) => H.fish(w),
  };
}

/** Saw, carry, build: `n` more blocks in place. */
export function iceBlocks(is: Island, f: Friend, n: number, icon = 'icecut|icehouse'): Ask {
  const I = hubOf(is).works!, want = Math.min(28, I.placed + n);
  return {
    ...base(is, f, icon), done: () => I.placed >= want,
    goal: (w, o) => {
      if (I.carried[w] > 0) { const s = I.site(); is.folk.to(o, s.x, s.z, 4.4); is.folk.face(o, s.x, s.z); o.then = (v) => I.build(v); return; }
      is.folk.to(o, CLIFF.x - 2.4, CLIFF.z + 2.8, 1.4);
      is.folk.face(o, CLIFF.x, CLIFF.z);
      o.then = (v) => {
        I.cut(v);
        // One tap for the whole load: on to the building site by itself.
        is.folk.whenFree(v, () => { is.tasks.after(0.7, () => { const s = I.site(), h = is.heroes[v]; if (h.idle > 0.5 && !h.busy && !h.going && I.carried[v] > 0) h.goTo(s.x, s.z, { stop: 4.4, then: () => { h.face(s.x, s.z, 1, 9); I.build(v); } }); }); });
      };
    },
    // The friend brings the last ones itself.
    help: (w) => { for (let i = 0; i < 6; i++) is.tasks.after(i * 1.3, () => { if (I.placed < want) { I.carried[w] = 4; I.build(w); } }); },
  };
}

/** Into the warm water, and stay a little. */
export function bathe(is: Island, f: Friend, sec = 5): Ask {
  const S = hubOf(is).spring!, had = S.bathed.truck + S.bathed.unicorn;
  return {
    ...base(is, f, 'bath|heart'), done: () => S.bathed.truck + S.bathed.unicorn > had + sec,
    goal: (w, o) => { is.folk.to(o, SPRING.x + (w === 'truck' ? 0.6 : -0.6), SPRING.z + 0.2, 0.8, 1); o.then = (v) => { S.splash(v); is.folk.stay(v, sec + 1); }; },
  };
}

/** The pool in a new colour. */
export function mixPool(is: Island, f: Friend): Ask {
  const S = hubOf(is).spring!, had = S.washed;
  return {
    ...base(is, f, 'brush|bath'), done: () => S.washed > had,
    goal: (w, o) => {
      is.folk.to(o, SPRING.x + (w === 'truck' ? 0.6 : -0.6), SPRING.z + 0.2, 0.8, 1);
      if (ink[w].left <= 0 && is.folk.puddle) { o.via = true; o.vx = is.folk.puddle.x; o.vz = is.folk.puddle.z; }
      o.then = (v) => S.splash(v);
    },
    help: () => S.fizz(SPRING.x, SPRING.z, 0.5, SOFT[S.washed % 6]!),
  };
}

/** Ice lanterns set out: beside whoever wants light. */
export function light(is: Island, f: Friend, n = 3): Ask {
  const L = hubOf(is).lanterns!, from = L.set;
  return {
    ...base(is, f, 'icelamp|heart'), done: () => L.set >= from + n,
    goal: (w, o) => {
      if (L.carried[w].length) {
        is.folk.to(o, f.x, f.z, 3.4);
        o.then = (v) => { for (let i = 0; i < 3; i++) is.tasks.after(i * 0.8, () => { if (L.carried[v].length) { L.putDown(v); is.heroes[v].face(is.heroes[v].pos.x + 2 * (i - 0.5), is.heroes[v].pos.z + 2, 1); } }); is.folk.stay(v, 3); };
        return;
      }
      is.folk.to(o, LAMPS.x, LAMPS.z, 3.6);
      is.folk.face(o, LAMPS.x, LAMPS.z);
      o.then = (v) => { for (let i = 0; i < 3; i++) is.tasks.after(i * 0.4, () => { if (L.carried[v].length < 3) L.take(v); }); is.folk.stay(v, 2); };
    },
    help: (w) => { for (let i = 0; i < n; i++) is.tasks.after(i * 0.5, () => { const h = is.heroes[w].pos; if (!L.carried[w].length) L.take(w); void h; L.putDown(w); }); },
  };
}

/** Ribbons in the sky. By day the big lantern has to bring the evening first. */
export function lights(is: Island, f: Friend, n = 1): Ask {
  const A = hubOf(is).aurora!, from = A.painted;
  /** The night was only called for this. */
  let called = false;
  return {
    ...base(is, f, 'moon|aurora'),
    grant: (again) => {
      thanks(is, f)(again);
      // Down low for a moment, to see it hang over the isle.
      if (!again) { const h = is.heroes[is.party.lead].pos; is.camera.cinema({ x: h.x, y: 4.6, z: h.z - 2, dist: 25, pitch: 0.16, yaw: 0 }, 5.5); }
      // Then it is a short one: there was so much left to do in the sun.
      if (called) is.tasks.after(26, () => { if (is.day.t > 0.9) is.day.to(0, is.reduced ? 5 : 12); });
    },
    done: () => A.painted >= from + n,
    goal: (w, o) => {
      const L = PLACES.lantern;
      if (!A.ready) { is.folk.to(o, L.x, L.z + 2.4, 0.8); is.folk.face(o, L.x, L.z); o.then = () => { if (is.day.t < 0.6) { is.sound.play('chime', { x: L.x, z: L.z }); called = true; is.day.to(1, 5); } }; return; }
      const h = is.heroes[w].pos, far = h.x < -2 ? 9 : -9;
      is.folk.to(o, h.x, h.z, 1.5);
      o.then = (v) => { A.paint(v); is.folk.whenFree(v, () => { const c = is.heroes[v]; if (!c.going) { is.ground.nearestOpen(c.pos.x + far, c.pos.z + 1.5, 1, spot); c.goTo(spot.x, spot.z, { stop: 1 }); } }); };
    },
    help: (w) => { if (!A.ready) { called = true; is.day.to(1, 3); } is.tasks.after(3.2, () => { A.paint(w); const c = is.heroes[w]; is.ground.nearestOpen(c.pos.x + 7, c.pos.z, 1, spot); c.goTo(spot.x, spot.z); }); },
  };
}

/** Round and round. */
export function ride(is: Island, f: Friend): Ask {
  const C = hubOf(is).carousel!, from = C.turns;
  return {
    ...base(is, f, 'carousel|heart'), done: () => C.turns > from + 1,
    goal: (w, o) => {
      if (hubOf(is).riders?.on(w)) { is.folk.to(o, is.heroes[w].pos.x, is.heroes[w].pos.z, 1); return; }
      is.folk.to(o, PLACES.fair.x, PLACES.fair.z, 1.4);
      o.then = (v) => C.ride(v);
    },
    help: (w) => C.ride(w),
  };
}

/** A snowball for the seal's nose. */
export function juggle(is: Island): Ask {
  const H = hubOf(is).hole!, from = H.juggled, seal = H.seal;
  return {
    ...base(is, seal, 'throwball|heart'), done: () => H.juggled > from,
    goal: (w, o) => {
      is.folk.to(o, seal.x - 2, seal.z + 3.2, 1);
      is.folk.face(o, seal.x, seal.z);
      o.then = (v) => hubOf(is).balls?.throwAt(v, seal.x, seal.y + 1.4, seal.z, () => { H.bounce(seal, v); });
    },
    help: (w) => { H.bounce(seal, w); },
  };
}

/** Call out among at least three snow friends: they sing. */
export function choir(is: Island, f: Friend): Ask {
  const F = hubOf(is).figures!, from = F.choirs, grown = (): number => F.list.filter((g) => g.balls.length > 1).length;
  /** The best place to call from: where most of them hear it. */
  const middle = (): { x: number; z: number } => { let x = 0, z = 0; for (const g of F.list) { x += g.x; z += g.z; } const n = F.list.length || 1; return { x: x / n, z: z / n }; };
  const far = (): { x: number; z: number } => { const g = F.list[0]; return g ? { x: g.x + (F.list.length % 2 ? 4.6 : -4.6), z: g.z + 2.4 } : { x: -4, z: 6 }; };
  const close = (): { x: number; z: number } | null => (F.list.some((g) => g.balls.length === 1) ? F.list.find((g) => g.balls.length === 1)! : grown() < 3 ? far() : null);
  return {
    ...base(is, f, 'snowman|horn'), done: () => F.choirs > from,
    goal: (w, o) => {
      if (grown() < 3) { toBall(is, w, o, close); return; }
      const m = middle();
      is.ground.nearestOpen(m.x, m.z, 1.1, spot);
      is.folk.to(o, spot.x, spot.z, 1);
      o.then = (v) => { is.interact.verbs.find((k) => k.who === v && k.id === (v === 'unicorn' ? 'jump' : 'horn'))?.run(v); is.events.emit('hello', { who: v, x: is.heroes[v].pos.x, z: is.heroes[v].pos.z }); };
    },
    help: (w) => { if (grown() < 3) stackHelp(is, close)(w); else F.choirs++; },
  };
}

/** For templates: a hero near enough to be asked for something here. */
export const around = (is: Island, x: number, z: number, r: number): boolean => WHO.some((w) => Math.hypot(is.heroes[w].pos.x - x, is.heroes[w].pos.z - z) < r);
