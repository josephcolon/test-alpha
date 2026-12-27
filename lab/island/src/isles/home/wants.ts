/**
 * What the friends at home wish for: something from the garden, an egg hatched, a trip into the
 * tree. Each is a small job of several steps. A tap on the picture does the next step for the child
 * and says so with stars; a finger can do any of them in any order.
 */
import type { Who } from '../../core/types.ts';
import { WHO, other } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import type { Ask } from '../../life/asks.ts';
import { thanks } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { gardenOf, type Plant } from './garden.ts';
import { giftsOf } from './gifts.ts';
import { handsOf } from './hands.ts';
import { NEST } from './land.ts';
import { lawnOf } from './lawn.ts';
import { petsOf } from './pets.ts';
import { PETS } from './petmodels.ts';
import type { PlantId } from './plants.ts';
import { treeOf } from './treehouse.ts';

/** Where garden things are wanted: a place of hands.ts, and where one stands to give. */
interface Taker { id: string; x: number; z: number; stop: number }

/** Rain for this one plant: fetch the cloud, and stand so that it hangs right over it. */
function water(is: Island, w: Who, o: Goal, plant: Plant): void {
  const G = gardenOf(is), { folk } = is;
  // The cloud floats 1.7 ahead of whoever it follows: so far from the plant one has to stand.
  const rain = (v: Who): void => {
    const h = is.heroes[v];
    h.goTo(plant.x, plant.z, { stop: 1.75, then: () => { h.face(plant.x, plant.z, 1); folk.stay(v, 6); } });
  };
  if (G.cloudWith(w)) { folk.to(o, plant.x, plant.z, 1.75); folk.face(o, plant.x, plant.z); return; }
  folk.to(o, G.cloudAt.x, G.cloudAt.z, 2.2, 3);
  o.then = (v) => { if (!G.cloudWith(v)) G.call(v); folk.stay(v, 3); is.tasks.after(0.6, () => { if (folk.onErrand(v)) rain(v); }); };
}

/** The next step on the way to having `kind` and bringing it: seeds, sowing, rain, picking, giving. */
function grow(is: Island, w: Who, o: Goal, kind: PlantId, to: () => Taker): void {
  const G = gardenOf(is), hands = handsOf(is), { folk } = is, fits = (k: PlantId): boolean => k === kind;
  const bring = (v: Who): void => {
    const t = to(), h = is.heroes[v];
    h.goTo(t.x, t.z, { stop: t.stop, then: () => { hands.giveTo(v, t.id); } });
  };
  if (hands.carries(w, kind)) {
    const t = to();
    folk.to(o, t.x, t.z, t.stop);
    o.then = (v) => { hands.giveTo(v, t.id); };
    return;
  }
  // Both arms full of something else: put it down first, right here.
  if (hands.held[w][0]?.big) {
    folk.to(o, is.heroes[w].pos.x, is.heroes[w].pos.z, 2);
    o.then = folk.doing('drop', 0.1);
    return;
  }
  const ripe = G.ripeOne(fits, w);
  if (ripe) {
    folk.to(o, ripe.x, ripe.z, 1.7);
    folk.face(o, ripe.x, ripe.z);
    o.then = (v) => { G.pick(ripe, v); folk.stay(v, 3); is.tasks.after(0.9, () => { if (folk.onErrand(v) && hands.carries(v, kind)) bring(v); }); };
    return;
  }
  const young = G.list.find((p) => p.k === kind && p.g < 3);
  if (young) { water(is, w, o, young); return; }
  const sow = (v: Who): void => {
    const s = G.soil(v), h = is.heroes[v];
    h.goTo(s.x, s.z, { stop: v === 'truck' ? 2.2 : 1.4, then: () => { h.face(s.x, s.z, 1); G.sow(v); } });
  };
  if (G.seeds(w) === kind) {
    const s = G.soil(w);
    folk.to(o, s.x, s.z, w === 'truck' ? 2.2 : 1.4);
    folk.face(o, s.x, s.z);
    o.then = (v) => G.sow(v);
    return;
  }
  folk.to(o, G.cart.x, G.cart.z, 2.6);
  o.then = (v) => { G.take(v, kind); folk.stay(v, 3); is.tasks.after(0.7, () => { if (folk.onErrand(v)) sow(v); }); };
}

/** `many` things of one kind for this friend. */
export function wantsFrom(is: Island, f: Friend, kind: PlantId, many = 1): Ask {
  let got = 0;
  const off = is.events.on('given', (e) => { if (e.to === f && e.kind === kind) got++; });
  return {
    icon: many > 1 ? `p:${kind}|heart` : `p:${kind}`, by: f, at: is.folk.over(f),
    done: () => got >= many,
    goal: (w, o) => grow(is, w, o, kind, () => ({ id: 'friend:' + f.kind, x: f.x, z: f.z, stop: 2.4 })),
    // The garden is generous: everything in it is ripe at once.
    help: () => { gardenOf(is).grow(); got = Math.max(got, many - 1); },
    grant: (again) => { off(); thanks(is, f)(again); },
  };
}

/** Flowers for the window boxes, or pumpkins by the door. */
export function decks(is: Island, f: Friend, what: 'window' | 'pumpkin'): Ask {
  const gifts = giftsOf(is), kind: PlantId = what === 'window' ? 'tulip' : 'pumpkin';
  let n = 0;
  const off = is.events.on('decked', (e) => { if (e.what === what) n++; });
  return {
    icon: what === 'window' ? 'p:tulip|windowbox' : 'p:pumpkin|house', by: f, at: is.folk.over(f),
    done: () => n > 0,
    goal: (w, o) => grow(is, w, o, kind, () => ({ id: 'house', ...gifts.front, stop: 0.8 })),
    help: () => gardenOf(is).grow(),
    grant: (again) => { off(); thanks(is, f)(again); },
  };
}

/** The table in the pavilion full of good things. */
export function feast(is: Island, f: Friend, at: { x: number; z: number }): Ask {
  const gifts = giftsOf(is), had = gifts.feasts, FOOD: PlantId[] = ['strawberry', 'carrot', 'corn', 'pumpkin'];
  return {
    icon: 'table|heart', by: f, at: is.folk.over(f),
    done: () => gifts.feasts > had,
    goal: (w, o) => {
      // Whatever is there already is as good as anything.
      const G = gardenOf(is), kind = FOOD.find((k) => handsOf(is).carries(w, k)) ?? FOOD.find((k) => G.ripeOne((q) => q === k, w)) ?? FOOD.find((k) => G.list.some((p) => p.k === k)) ?? FOOD[gifts.laid % 4]!;
      grow(is, w, o, kind, () => ({ id: 'table', x: at.x, z: at.z, stop: 2.9 }));
    },
    help: () => gardenOf(is).grow(),
    grant: thanks(is, f),
  };
}

/** Something enormous: a pumpkin that was set into a hole. */
export function giant(is: Island, f: Friend): Ask {
  const G = gardenOf(is), had = G.giants;
  const at = { x: -8.6, z: 8.4 };
  return {
    icon: 'scoop|p:pumpkin', by: f, at: is.folk.over(f),
    done: () => G.giants > had,
    goal: (w, o) => {
      const { folk } = is, big = G.list.find((p) => p.k === 'pumpkin' && p.s > 1.35);
      // This one, and none of the ordinary pumpkins that may be ripe beside it.
      if (big && big.g < 3) { water(is, w, o, big); return; }
      if (big) {
        folk.to(o, big.x, big.z, 2.2);
        folk.face(o, big.x, big.z);
        o.then = folk.sign('p:pumpkin', (v) => G.pick(big, v));
        return;
      }
      const low = is.sand.sample(is.sand.h, at.x, at.z), away = w === 'truck' ? 2.2 : 1.4;
      if (low > 0.95) {
        folk.digAt(w, o, at.x - (w === 'truck' ? 2.6 : 2), at.z, at.x, at.z, 1.4);
        return;
      }
      const set = (v: Who): void => { const h = is.heroes[v]; h.face(at.x, at.z, 1); G.bury(v, at); };
      if (G.seeds(w) === 'pumpkin') { folk.to(o, at.x - away, at.z, 0.3); folk.face(o, at.x, at.z); o.then = set; return; }
      folk.to(o, G.cart.x, G.cart.z, 2.6);
      o.then = (v) => { G.take(v, 'pumpkin'); folk.stay(v, 3); is.tasks.after(0.7, () => { if (folk.onErrand(v)) is.heroes[v].goTo(at.x - away, at.z, { stop: 0.3, then: () => set(v) }); }); };
    },
    help: () => { if (!G.list.some((p) => p.k === 'pumpkin' && p.s > 1.35)) G.plantAt('pumpkin', at.x, at.z, 1.75); G.grow(); },
    grant: thanks(is, f),
  };
}

/** The egg: into the nest, and three cuddles. It floats over the egg itself. */
export function hatching(is: Island): Ask {
  const P = petsOf.get(is)!, had = P.hatched;
  return {
    icon: 'egg|nest',
    at: (o) => { const e = P.egg(); o.x = e?.x ?? NEST.x; o.z = e?.z ?? NEST.z; o.y = (e?.y ?? 1) + 1.6; if (e?.state === 'held') for (const w of WHO) if (handsOf(is).carries(w, 'egg')) { const p = is.heroes[w].pos; o.x = p.x; o.y = p.y + 3; o.z = p.z; } },
    done: () => P.hatched > had || !P.egg(),
    goal: (w, o) => {
      const e = P.egg(), { folk } = is, hands = handsOf(is);
      if (!e) { folk.to(o, NEST.x, NEST.z, 2.4); return; }
      const nestle = (v: Who): void => { hands.giveTo(v, 'nest'); };
      if (e.state === 'nest') { folk.to(o, NEST.x, NEST.z, 2.4); folk.face(o, NEST.x, NEST.z); o.then = (v) => P.cuddle(e, v); return; }
      if (hands.carries(w, 'egg')) { folk.to(o, NEST.x, NEST.z, 2.4); folk.face(o, NEST.x, NEST.z); o.then = nestle; return; }
      if (e.state === 'held') { folk.to(o, NEST.x, NEST.z, 2.4); folk.face(o, NEST.x, NEST.z); o.then = folk.sign('hello', (v) => is.heroes[v].cheer()); return; }
      folk.to(o, e.x, e.z, 2);
      folk.face(o, e.x, e.z);
      o.then = (v) => { P.lift(e, v); folk.stay(v, 3); is.tasks.after(0.9, () => { if (folk.onErrand(v) && hands.carries(v, 'egg')) is.heroes[v].goTo(NEST.x, NEST.z, { stop: 2.4, then: () => nestle(v) }); }); };
    },
    help: (w) => { const e = P.egg(); if (e?.state === 'nest') P.cuddle(e, w); },
    grant: () => {},
  };
}

/** A meal for one of the pets. Null when none has hatched. */
export function petMeal(is: Island, kind: PlantId): Ask | null {
  const P = petsOf.get(is)!, p = P.list.find((q) => q.state === 'out'), had = P.meals;
  if (!p) return null;
  return {
    icon: `p:${kind}|cuddle`,
    at: (o) => { o.x = p.x; o.z = p.z; o.y = is.ground.height(p.x, p.z) + 1.7; },
    done: () => P.meals > had,
    goal: (w, o) => grow(is, w, o, kind, () => ({ id: 'pet:' + PETS[PETS.indexOf(p.id)]!, x: p.x, z: p.z, stop: 2 })),
    help: () => gardenOf(is).grow(),
    grant: () => {},
  };
}

/** Up into the treehouse together: the friend rides along to the first deck. */
export function treeTrip(is: Island, f: Friend): Ask {
  const T = treeOf(is);
  const lift = {
    icon: 'paw', can: (w: Who): boolean => !f.on && !is.heroes[w].mount && !is.heroes[w].carried && T.up(w) < 0,
    run: (w: Who): void => { f.board(is.heroes[w]); is.heroes[w].jolt(0, 0, 1.2); is.sound.play('pop'); },
  };
  const thing = is.interact.add({ id: 'lift', x: f.x, y: f.y + 1, z: f.z, size: 1.1, reach: 2.6, rank: 1.1, acts: { truck: lift, unicorn: lift } });
  is.folk.leaveTap(f, () => thing.on && !f.on);
  return {
    icon: 'treehouse|heart', by: f, at: is.folk.over(f),
    done: () => {
      thing.x = f.x;
      thing.y = f.y + 1;
      thing.z = f.z;
      return WHO.some((w) => f.on === is.heroes[w] && T.up(w) >= 0);
    },
    goal: (w, o) => {
      const { folk } = is;
      if (f.on) { folk.to(o, T.foot.x, T.foot.z, 0.9, 3); o.then = (v) => T.climb(v); return; }
      folk.to(o, f.x, f.z, 2.4, f.y + 1);
      o.then = (v) => {
        if (f.on || is.heroes[v].mount) return;
        lift.run(v);
        folk.stay(v, 3);
        is.tasks.after(0.9, () => { if (f.on === is.heroes[v] && folk.onErrand(v)) is.heroes[v].goTo(T.foot.x, T.foot.z, { stop: 0.9, then: () => T.climb(v) }); });
      };
      if (T.up(w) >= 0) folk.to(o, f.x, f.z, 2.4, f.y + 1);
    },
    help: (w) => { if (!f.on) lift.run(w); },
    grant: (again) => {
      thing.on = false;
      is.interact.remove(thing);
      if (again) return;
      f.joy(3);
      is.camera.glance(T.foot.x, T.foot.z, 0.1);
      // It hops off at the foot of the tree when the hero has come down again.
      const off = is.events.on('tree', (e) => {
        if (e.what !== 'down' || f.on !== is.heroes[e.who]) return;
        off();
        f.leave(T.foot.x + 2.4, T.foot.z + 1);
        f.home(T.foot.x + 2.4, T.foot.z + 1);
        f.joy(2);
      });
    },
  };
}

/** Make the treehouse cosy: something new on a deck. */
export function cosy(is: Island, f: Friend): Ask {
  const T = treeOf(is);
  let done = false;
  const off = is.events.on('tree', (e) => { if (e.what === 'furnished') done = true; });
  return {
    icon: 'treehouse|teddy', by: f, at: is.folk.over(f),
    done: () => done,
    goal: (w, o) => {
      if (T.up(w) >= 0) { const p = is.heroes[w].pos; is.folk.to(o, p.x, p.z, 9); return; }
      is.folk.to(o, T.foot.x, T.foot.z, 0.9, 3);
      o.then = (v) => { T.climb(v); is.folk.stay(v, 4); is.tasks.after(1.6, () => { if (T.up(v) >= 0 && !done) T.furnish(v); }); };
    },
    grant: (again) => { off(); thanks(is, f)(again); },
  };
}

/** Show me something you made: carry it over. Null when there is nothing on the lawn. */
export function showMe(is: Island, f: Friend): Ask | null {
  const L = lawnOf(is), hands = handsOf(is);
  if (!WHO.some((w) => L.nearest(w))) return null;
  let done = false;
  const off = is.events.on('placed', (e) => { if (Math.hypot(e.x - f.x, e.z - f.z) < 5.5) done = true; });
  const show = (v: Who): void => { const h = is.heroes[v]; h.goTo(f.x, f.z, { stop: 3.4, then: () => { is.folk.doing('drop', 0.1)(v); } }); };
  return {
    icon: 'gift|heart', by: f, at: is.folk.over(f),
    done: () => done,
    goal: (w, o) => {
      if (hands.carries(w, 'made')) { is.folk.to(o, f.x, f.z, 3.4); o.then = is.folk.doing('drop', 0.1); return; }
      const p = L.nearest(w);
      if (!p) { is.folk.to(o, f.x, f.z, 3); return; }
      is.folk.to(o, p.x, p.z, 2, p.y);
      o.then = (v) => { L.lift(p, v); is.folk.stay(v, 3); is.tasks.after(0.9, () => { if (is.folk.onErrand(v) && hands.carries(v, 'made')) show(v); }); };
    },
    help: () => { done = true; },
    grant: (again) => { off(); thanks(is, f)(again); },
  };
}
