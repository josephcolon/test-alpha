/**
 * Ready-made wishes: bring me the ball, take me there, paint my house, dig here, come and hop with
 * me. Each returns what a WishSpec needs, so they serve twice:
 *
 *   is.folk.wish(goose, { id: 'swim', ...asks.carry(is, goose, { x: 4, z: 9 }, 'pond'), grant: ... });
 *   is.grow.endless({ id: 'hop', make: () => asks.hop(is, pick(is)) });
 *
 * All of them can be done by both heroes, with a finger or with one tap on the picture, and none can
 * be lost: a thing that rolled away is still wanted wherever it is.
 */
import { WHO, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Spot } from '../isles/types.ts';
import type { Body } from '../play/physics.ts';
import { addIcon } from '../ui/icons.ts';
import { SAND, STUFF } from '../world/land.ts';
import type { Paintable } from '../world/paintable.ts';
import type { Friend } from './friends.ts';
import { leads, standBy, standToDig } from './stand.ts';
import type { WishSpec } from './wishes.ts';

// Friends ask for these on every isle. Snow and seaside wishes use them too.
addIcon('greyhouse', '<path d="M8 32h34v24H8z" fill="#dcdbe4"/><path d="M3 33 25 13l22 20z" fill="#bcbac9" stroke="#bcbac9" stroke-width="5" stroke-linejoin="round"/><rect x="19" y="40" width="12" height="16" rx="5" fill="#a9a5bc"/><path d="M60 5 45 25l5 5L64 11z" fill="#c4925f"/><path d="M44 25c-6 1-7 8-13 10 7 6 18 4 19-5z" fill="#ff8a7a"/>');
addIcon('seek', '<circle cx="27" cy="27" r="17" fill="#d8f2fb" stroke="#c9a8ff" stroke-width="8"/><path d="M40 40 55 55" stroke="#ffb84d" stroke-width="11" stroke-linecap="round"/><circle cx="21" cy="27" r="3.4" fill="#4a4060"/><circle cx="33" cy="27" r="3.4" fill="#4a4060"/>');
addIcon('mill', '<path d="M24 60 28 28h8l4 32z" fill="#fff1dc"/><g fill="#ff8d7c"><path d="M29 26 25 4h12l-2 22z"/><path d="m35 26 22-4v12l-22-3z" fill="#ffd05e"/><path d="m35 31 4 22H27l3-22z" fill="#7fd6a8"/><path d="M29 31 7 35V23l22 3z" fill="#c3a6f5"/></g><circle cx="32" cy="28.500" r="5" fill="#fffaf0"/>');

/** Everything but the id. */
export type Ask = Omit<WishSpec, 'id'>;

/** Thanks: hops, hearts and a hum. The least that every wish gives back. */
export const thanks = (is: Island, f: Friend) => (again: boolean): void => {
  if (again) return;
  f.joy(3);
  for (const w of WHO) if (Math.hypot(is.heroes[w].pos.x - f.x, is.heroes[w].pos.z - f.z) < 12) is.heroes[w].cheer();
};

/** A friend who has no open wish and is not carried just now, or null. */
export function idleFriend(is: Island): Friend | null {
  const { friends } = is.folk, n = friends.length, from = is.rng.int(0, Math.max(0, n - 1));
  for (let i = 0; i < n; i++) {
    const f = friends[(from + i) % n]!;
    if (!f.on && !f.going && !is.folk.openWish(f)) return f;
  }
  return null;
}

/** A loose thing hops through the air to a place on land, and lies there. */
export function toss(is: Island, b: Body, x: number, z: number, sec = 1.1, then: (() => void) | null = null): void {
  if (b.held || !b.on) return;
  const spot = { x, z }, x0 = b.x, y0 = b.y, z0 = b.z;
  is.ground.nearestOpen(x, z, b.r, spot);
  const y1 = is.ground.height(spot.x, spot.z) + b.r, high = 1.6 + Math.hypot(spot.x - x0, spot.z - z0) * 0.16;
  b.held = true;
  b.vx = b.vy = b.vz = 0;
  if (b.wet) {
    is.fx.burst('drop', b.x, b.y, b.z, { n: 9, color: [0xffffff, 0xcdf3fa], size: 0.13, out: 1.6, up: 3, fall: 0.9, life: 0.7 });
    is.sound.play('splash', { x: b.x, z: b.z, gain: 0.5 });
  }
  is.tasks.tween(sec, (k) => {
    b.x = x0 + (spot.x - x0) * k;
    b.z = z0 + (spot.z - z0) * k;
    b.y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * high;
  }, () => {
    b.held = false;
    b.vx = b.vz = b.vy = 0;
    then?.();
  });
}

/** Bring one of these loose things (ids of bodies). They can be pushed, kicked, carried. */
export function bring(is: Island, f: Friend, ids: readonly string[], icon: string, near = 3): Ask {
  const nearest = (): Body | null => {
    let best: Body | null = null, bd = 1e9;
    for (const id of ids) {
      const b = is.physics.find(id);
      if (!b || !b.on) continue;
      const d = Math.hypot(b.x - f.x, b.z - f.z);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  };
  const away = (b: Body): number => Math.hypot(b.x - f.x, b.z - f.z);
  /** Where nobody can go behind it, in the water or over it: then it comes by itself when it is asked for. */
  const adrift = (b: Body, w: Who): boolean => {
    const h = is.heroes[w].pos;
    return is.ground.depth(b.x, b.z, b.y) > 0.5 || (Math.hypot(b.x - h.x, b.z - h.z) > 3 && !leads(is, h.x, h.z, b.x, b.z));
  };
  const balls = ids.some((id) => id.startsWith('ball'));

  // Up to it from wherever one comes, and one kick: the ball finds the friend by itself. It may have
  // rolled on meanwhile, so follow it a few times.
  const chase = (left: number) => (v: Who): void => {
    if (is.folk.doing('kick', 0.1)(v) || left <= 0) return;
    const c = nearest(), h = is.heroes[v];
    if (c) h.goTo(c.x, c.z, { stop: 2.2, then: () => { h.face(c.x, c.z, 1, 9); chase(left - 1)(v); } });
  };
  return {
    icon, by: f, wantsBall: balls, at: is.folk.over(f),
    done: () => { const b = nearest(); return b !== null && !b.held && away(b) < near; },
    help: () => { const b = nearest(); if (b) toss(is, b, f.x + Math.sin(f.heading) * near * 0.6, f.z + Math.cos(f.heading) * near * 0.6); },
    goal: (w, o) => {
      const b = nearest();
      if (!b) { is.folk.to(o, f.x, f.z, 2.8); return; }
      if (adrift(b, w)) {
        // The friend whistles, and it hops out of the water to somewhere near by.
        const a = Math.atan2(b.x - f.x, b.z - f.z), out = near + 3;
        is.folk.to(o, f.x, f.z, 3.4);
        is.folk.face(o, b.x, b.z);
        o.then = (v) => {
          const c = nearest();
          if (!c || !adrift(c, v)) return;
          f.joy(1);
          is.folk.stay(v, 2);
          toss(is, c, f.x + Math.sin(a) * out, f.z + Math.cos(a) * out, 1.1, () => { if (balls && is.folk.onErrand(v)) chase(3)(v); });
        };
        return;
      }
      if (balls) {
        is.folk.to(o, b.x, b.z, 2.3, b.y);
        is.folk.face(o, b.x, b.z);
        o.then = Object.assign(chase(3), { verb: 'kick' });
        return;
      }
      // Anything else is pushed: go behind it, seen from the friend, then straight on.
      const d = away(b) || 1, dx = (b.x - f.x) / d, dz = (b.z - f.z) / d, spot = { x: 0, z: 0 };
      is.ground.nearestOpen(b.x + dx * 2.4, b.z + dz * 2.4, 1.1, spot);
      is.folk.to(o, spot.x, spot.z, 0.7, b.y);
      is.folk.face(o, f.x, f.z);
      o.then = (v) => is.heroes[v].goTo(f.x, f.z, { stop: 1.4 });
    },
    grant: thanks(is, f),
  };
}

/** Take the friend somewhere. It climbs into the truck or onto the unicorn, and hops off when it is there. */
export function carry(is: Island, f: Friend, to: Spot, icon: string, near = 4): Ask {
  const lift = {
    icon: 'paw', can: (w: Who): boolean => !f.on && !is.heroes[w].mount && !is.heroes[w].carried,
    run: (w: Who): void => { f.board(is.heroes[w]); is.heroes[w].jolt(0, 0, 1.2); is.sound.play('pop'); },
  };
  const thing = is.interact.add({ id: 'lift', x: f.x, y: f.y + 1, z: f.z, size: 1.1, reach: 2.6, rank: 1.1, acts: { truck: lift, unicorn: lift } });
  is.folk.leaveTap(f, () => thing.on && !f.on);
  return {
    icon, by: f, at: is.folk.over(f),
    done: () => {
      // Looked at twice a second, which is often enough for the thing to stay with its friend.
      thing.x = f.x;
      thing.y = f.y + 1;
      thing.z = f.z;
      return Math.hypot(f.x - to.x, f.z - to.z) < near;
    },
    goal: (_w, o) => {
      if (f.on) { is.folk.to(o, to.x, to.z, 1, 1); return; }
      is.folk.to(o, f.x, f.z, 2.4, f.y + 1);
      o.then = (v) => {
        if (f.on || is.heroes[v].mount) return;
        lift.run(v);
        // One tap is enough for the whole way.
        is.tasks.after(0.8, () => { const h = is.heroes[v]; if (f.on === h && !h.going && !h.busy && h.idle > 0.3) h.goTo(to.x, to.z, { stop: 1 }); });
      };
    },
    // It knows the way itself, and has been walking about with them long enough.
    help: () => { if (!f.on && !f.going) { f.joy(1); f.goTo(to.x, to.z); } },
    grant: (again) => {
      thing.on = false;
      is.interact.remove(thing);
      if (again) f.put(to.x, to.z);
      else {
        const h = f.on;
        if (h) f.leave(h.pos.x + h.fz * 2, h.pos.z - h.fx * 2);
        thanks(is, f)(false);
      }
      f.home(to.x, to.z);
    },
  };
}

/** Paint or wake a building, a cart, anything that takes colour. */
export function paint(is: Island, f: Friend, thing: Paintable, icon = 'brush'): Ask {
  // Colour that was there before does not count, unless the thing only had to wake up.
  let touched = false;
  const grey = !thing.awake;
  const off = is.events.on('painted', (e) => { if (e.id === thing.id) touched = true; });
  return {
    icon, by: f, at: is.folk.over(f),
    done: () => (grey ? thing.awake : touched),
    help: (w) => is.folk.brush?.(w, thing),
    goal: (w, o) => {
      // In front of it if there is room. Porches and trees may be in the way: then beside it, wherever
      // the brush still reaches, so that the button offers it there too.
      const p = thing.mesh.position, spot = { x: 0, z: 0 }, far = Math.max(2, thing.reach - 0.6);
      if (!standBy(is, w, p.x, p.z, { near: Math.min(2, far), far }, spot)) is.ground.nearestOpen(p.x, p.z + far, 1.1, spot);
      is.folk.paintAt(w, o, spot.x, spot.z, p.y + 2, thing);
      is.folk.face(o, p.x, p.z);
    },
    grant: (again) => { off(); thanks(is, f)(again); },
  };
}

/** A hollow in the soft field, `deep` lower than it is now; or a heap when `deep` is negative. */
export function dig(is: Island, f: Friend, at: Spot, icon: string, deep = 0.7): Ask {
  const level = (): number => is.sand.sample(is.sand.h, at.x, at.z);
  const from = level();
  return {
    icon, by: f, at: is.folk.over(f),
    done: () => (deep > 0 ? level() < from - deep : level() > from - deep),
    help: () => {
      // The ground itself gives in, softly.
      for (let i = 0; i < 4; i++) is.tasks.after(i * 0.3, () => {
        if (deep > 0) is.sand.dig(at.x, at.z, 1.3, deep * 0.45); else is.sand.pour(at.x, at.z, 1.2, -deep * 1.6);
        is.fx.burst('dot', at.x, is.ground.height(at.x, at.z) + 0.3, at.z, { n: 8, color: STUFF.dust, size: 0.24, out: 1.8, up: 2, life: 0.6 });
        is.sound.play('sand', { x: at.x, z: at.z });
        is.events.emit('sand', { x: at.x, z: at.z, volume: 0 });
      });
    },
    goal: (w, o) => {
      const spot = { x: 0, z: 0 };
      if (deep > 0) {
        if (!standToDig(is, w, at.x, at.z, spot)) is.ground.nearestOpen(at.x - 2.6, at.z, 1, spot);
        is.folk.digAt(w, o, spot.x, spot.z, at.x, at.z, 1.6);
        const bite = o.then!;
        // One go is rarely deep enough: carry on until it is, but not for ever.
        const work = (left: number) => (v: Who): void => {
          bite(v);
          const h = is.heroes[v];
          // A castle on the very spot keeps her from pawing by accident, but here it is asked for.
          if (v === 'unicorn' && !h.busy && !h.air) is.interact.verbs.find((k) => k.id === 'paw')?.run(v);
          if (left > 0) is.folk.whenFree(v, () => {
            if (level() < from - deep) return;
            h.face(at.x, at.z, 1, 9);
            work(left - 1)(v);
          });
        };
        o.then = Object.assign(work(3), { verb: (bite as { verb?: string }).verb });
        return;
      }
      // A heap: fetch some from beside it and put it here. Her hooves throw the sand a little further on.
      const back = w === 'truck' ? 3.6 : 2.6;
      if (!standBy(is, w, at.x, at.z, { near: back, far: back }, spot)) is.ground.nearestOpen(at.x - back, at.z, 1, spot);
      is.folk.to(o, spot.x, spot.z, 0.6, 1);
      is.folk.face(o, at.x, at.z);
      o.then = (v) => { if (!is.folk.doing('tip', 0.1)(v) && !is.folk.doing('scoop', 1.2)(v)) is.folk.doing('paw', 0.1)(v); };
    },
    grant: thanks(is, f),
  };
}

/** Come and hop with me: the unicorn jumps, the truck honks, right beside the friend. */
export function hop(is: Island, f: Friend, icon = 'jump|heart'): Ask {
  let done = false;
  const close = (w: Who): boolean => Math.hypot(is.heroes[w].pos.x - f.x, is.heroes[w].pos.z - f.z) < 5;
  const off = is.events.on('hello', (e) => { if (close(e.who)) done = true; });
  return {
    icon, by: f, at: is.folk.over(f),
    done: () => done || (is.heroes.unicorn.air && !is.heroes.unicorn.carried && close('unicorn')),
    goal: (_w, o) => {
      is.folk.to(o, f.x, f.z, 3, f.y + 1);
      is.folk.face(o, f.x, f.z);
      o.then = (v) => {
        const verb = is.interact.verbs.find((k) => k.id === (v === 'unicorn' ? 'jump' : 'horn'));
        f.hop(3);
        is.tasks.after(0.3, () => { done = true; verb?.run(v); });
      };
    },
    grant: (again) => { off(); thanks(is, f)(again); },
  };
}

/** A visit: be at a place, together with nothing but yourself. For a look-out, a bench, a warm spring. */
export function visit(is: Island, f: Friend, to: Spot, icon: string, near = 2.6): Ask {
  return {
    icon, by: f, at: is.folk.over(f),
    done: () => WHO.some((w) => Math.hypot(is.heroes[w].pos.x - to.x, is.heroes[w].pos.z - to.z) < near && !is.heroes[w].carried),
    goal: (_w, o) => { is.folk.to(o, to.x, to.z, 0.8, 1); },
    grant: thanks(is, f),
  };
}

/** Hide and seek: the friend runs off to `to`, and is glad when somebody comes after it. */
export function seek(is: Island, f: Friend, to: Spot): Ask {
  let away = false, found = false;
  f.joy(1);
  is.tasks.after(1.2, () => { if (!f.on) f.goTo(to.x, to.z); away = true; });
  return {
    icon: 'seek|heart', by: f, at: is.folk.over(f),
    done: () => {
      if (away && !f.going && !found) found = WHO.some((w) => !is.heroes[w].carried && Math.hypot(is.heroes[w].pos.x - f.x, is.heroes[w].pos.z - f.z) < 3.4);
      return found;
    },
    goal: (_w, o) => { is.folk.to(o, away && !f.going ? f.x : to.x, away && !f.going ? f.z : to.z, 2.6, f.y + 1); },
    // Too well hidden: it comes out by itself.
    help: (w) => { found = true; f.goTo(is.heroes[w].pos.x + 2.4, is.heroes[w].pos.z + 1); },
    grant: (again) => { thanks(is, f)(again); f.home(f.x, f.z); },
  };
}

/** Dig a hole somewhere in the soft field, deep enough and where both heroes can get at it. Null when there is no such place just now. */
export function hole(is: Island, f: Friend): Ask | null {
  const { rng, sand } = is, spot = { x: 0, z: 0 };
  for (let i = 0; i < 12; i++) {
    const x = rng.range(SAND.x0 + 3, SAND.x1 - 3), z = rng.range(SAND.z0 + 3, SAND.z1 - 3);
    if (!sand.diggable(x, z) || sand.room(x, z) < 0.95) continue;
    if (standToDig(is, 'truck', x, z, spot) && standToDig(is, 'unicorn', x, z, spot)) return dig(is, f, { x, z }, 'scoop');
  }
  return null;
}

/** The endless wishes every isle can have. Add your own templates beside them. */
export function commonEndless(is: Island): void {
  const { grow, scenery, rng } = is, balls = is.physics.bodies.filter((b) => b.id.startsWith('ball')).map((b) => b.id);
  const somebody = (make: (f: Friend) => Ask | null) => (): Ask | null => { const f = idleFriend(is); return f && make(f); };
  grow.endless({ id: 'hop', make: somebody((f) => hop(is, f)) });
  if (balls.length) grow.endless({ id: 'ballagain', make: somebody((f) => {
    const a = bring(is, f, balls, 'ball');
    return a.done() ? null : a;
  }) });
  if (scenery.houses.length) grow.endless({ id: 'repaint', make: somebody((f) => {
    const h = rng.pick([...scenery.houses]);
    return h.awake ? paint(is, f, h, 'brush|house') : null;
  }) });
  /** A named place with room to stand, between `near` and `far` from the friend. */
  const place = (f: Friend, near: number, far: number): Spot | null => {
    const all = Object.values(is.def.places).filter((p) => {
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      return d > near && d < far && is.ground.open(p.x, p.z, 1.5, 1.2);
    });
    return all.length ? rng.pick(all) : null;
  };
  grow.endless({ id: 'trip', make: somebody((f) => {
    const to = place(f, 12, 99);
    return to && carry(is, f, to, 'ride|heart', 4.5);
  }) });
  grow.endless({ id: 'seek', make: somebody((f) => {
    const to = place(f, 9, 24);
    return to && seek(is, f, to);
  }) });
  grow.endless({ id: 'heap', make: somebody((f) => {
    const at = { x: (SAND.x0 + SAND.x1) / 2 + rng.range(-7, 7), z: (SAND.z0 + SAND.z1) / 2 + rng.range(-2, 2) }, spot = { x: 0, z: 0 };
    if (!is.sand.diggable(at.x, at.z) || !WHO.every((w) => standBy(is, w, at.x, at.z, { near: 3.6, far: 3.6 }, spot))) return null;
    return dig(is, f, at, 'tip', -0.35);
  }) });
  grow.endless({ id: 'hole', make: somebody((f) => hole(is, f)) });
}
