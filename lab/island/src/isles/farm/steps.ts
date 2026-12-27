/**
 * How to help. One tap on a wish does the next real step of the work, whatever that is just now:
 * pick up the sack; or fill the hopper because there is no sack yet; or water the wheat because
 * there is nothing to grind. All of it is what a child can do by hand, in the same order.
 */
import { clamp } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import type { Choice, Touch } from '../../guide/types.ts';
import type { Goal } from '../../life/wishes.ts';
import { ink } from '../../toys/build/shared.ts';
import { MIX } from '../../toys/paint/brush.ts';
import { CROPS, type Crop } from './cropmodels.ts';
import type { Sheep } from './flock.ts';
import type { Good } from './goods.ts';
import { farmOf } from './hub.ts';
import { PLACES, riverX } from './land.ts';

/** The colours of the three puddles. */
export const RED = MIX[1]!, SUN = MIX[2]!, SKY = MIX[4]!;
const isCrop = (k: Good): k is Crop => (CROPS as readonly string[]).includes(k);
/** 0: any colour will do. */
const same = (a: number, b: number): boolean => !b || a === b;
const spot = { x: 0, z: 0 };

export function steps(is: Island) {
  const farm = farmOf(is), { folk } = is;
  const has = (w: Who, kinds: readonly Good[], hex = 0): boolean => farm.goods.carried[w].some((c) => kinds.includes(c.kind) && same(c.hex, hex));

  /** Into the river beside (.., z), and drink: whatever lay in the bed is put down first. */
  const river = (o: Goal, z: number): void => {
    const rz = clamp(z, -10, 9);
    folk.to(o, riverX(rz), rz, 0.9, 0.5);
    o.then = folk.sign('water', (v) => { if (farm.goods.carried[v].length) farm.goods.drop(v); folk.doing('tipAway', 0.1)(v); folk.stay(v, 2.2); });
  };
  /** The ripe one of this kind that was touched. */
  const anyRipe = (at: Touch, kind: Crop): Choice | false => {
    const C = farm.crops, k = CROPS.indexOf(kind), i = C.find(at.x, at.z, (n) => C.kind[n] === k && C.ripe(n) && at.on(C.x(n), is.ground.height(C.x(n), C.z(n)) + 0.6, C.z(n), 0.9));
    return i >= 0 && ((o) => { if (!C.ripe(i) || C.kind[i] !== k) return false; folk.to(o, C.x(i), C.z(i), 1.3); o.then = folk.sign(kind, (v) => { if (C.ripe(i)) C.pick(i, v); }); return true; });
  };

  /** Water on the plants (or sheep) round a point. */
  const water = (w: Who, o: Goal, x: number, z: number): void => {
    const W = farm.water;
    if (w === 'unicorn') {
      if (W.owner !== 'unicorn') { folk.to(o, W.x, W.z, 3.4, 3); o.then = folk.sign('cloud', (v) => { folk.doing('jump', 0.1)(v); W.owner = 'unicorn'; }); return; }
      folk.to(o, x, z, 1, 1);
      o.then = folk.sign('rain', (v) => { if (!folk.doing('rain', 1.8)(v)) folk.stay(v, 2); });
      return;
    }
    if (W.tank < 0.15) { river(o, z); return; }
    folk.to(o, x, z, 3.5, 1);
    folk.face(o, x, z);
    o.then = folk.sign('spray', (v) => { folk.doing('spray', 1.6)(v); });
  };

  const grow = (w: Who, o: Goal, kinds: readonly Good[]): void => {
    const C = farm.crops, h = is.heroes[w].pos, mine = (i: number): boolean => C.kind[i]! >= 0 && kinds.includes(CROPS[C.kind[i]!]!);
    const ripe = C.find(h.x, h.z, (i) => mine(i) && C.ripe(i));
    if (ripe >= 0) { folk.to(o, C.x(ripe), C.z(ripe), 1.3); o.then = folk.sign(CROPS[C.kind[ripe]!]!, (v) => { if (C.ripe(ripe)) C.pick(ripe, v); }); return; }
    const young = C.find(h.x, h.z, (i) => mine(i) && C.thirsty(i));
    if (young >= 0) { water(w, o, C.x(young), C.z(young)); return; }
    const free = C.find(h.x, h.z, (i) => C.empty(i)), kind = CROPS.indexOf(kinds.find(isCrop) ?? 'carrot');
    if (free >= 0) { folk.to(o, C.x(free), C.z(free), 1.2); o.then = folk.sign('seeds', (v) => { C.sow(C.x(free), C.z(free), 1.9, kind, 0, v); }); return; }
    folk.to(o, PLACES.field.x, PLACES.field.z - 2, 1);
    o.then = (v) => { is.heroes[v].jolt(1.4); C.till(PLACES.field.x, PLACES.field.z - 2, 2.4, true); };
  };

  /** Two children stand side by side in it, one to the left and one to the right. */
  const colourIn = (o: Goal, hex: number, w: Who | null = null): void => {
    // The three puddles; the mixed colours need two of them, so what is asked for is always a plain one.
    const P = PLACES.paint, at = hex === RED ? [-1.2, 0.65] : hex === SUN ? [1.25, 0.7] : [0, -0.85];
    const x = P.x + at[0]! + (is.party.count === 2 ? (w === 'truck' ? 0.75 : w ? -0.75 : 0) : 0), z = P.z + at[1]!;
    folk.to(o, x, z, 0.5, 0.4);
    o.then = folk.sign('jump', (v) => { if (ink[v].left <= 0 || ink[v].hex !== hex) { ink[v].left = 0; folk.dip(v, P.x + at[0]!, z); } });
  };

  /** One of these things, into the bed or onto her magic. Leaves the goal alone and says true when it is there already. */
  const get = (w: Who, o: Goal, kinds: readonly Good[], hex = 0): boolean => {
    if (has(w, kinds, hex)) return true;
    const g = farm.goods, h = is.heroes[w].pos, c = g.nearest(h.x, h.z, 99, (q) => kinds.includes(q.kind) && same(q.hex, hex) && Math.hypot(q.body.vx, q.body.vz) < 1.5);
    if (c) {
      folk.to(o, c.body.x, c.body.z, 1.9, c.body.y);
      o.then = (v) => {
        const take = (): void => { if (c.where === 'free') g.pick(v, c); };
        if (!g.fits(v, c.kind)) { g.drop(v); folk.doing('tip', 0.1)(v); is.tasks.after(1, take); } else take();
      };
      return false;
    }
    const kind = kinds[0]!;
    if (kind === 'yarn') shear(w, o, hex);
    else if (kind === 'sack') { if (farm.mills.water.jobs.length) wait(o, farm.mills.water.out.x, farm.mills.water.out.z); else give(w, o, ['wheat', 'corn', 'sunflower', 'pumpkin', 'carrot', 'apple'], 'watermill'); }
    else if (kind === 'pie') bakePie(w, o);
    else if (kind === 'apple') shake(o);
    else if (kind === 'hay') wait(o, PLACES.hay.x + 3, PLACES.hay.z + 1);
    else grow(w, o, kinds);
    return false;
  };
  const wait = (o: Goal, x: number, z: number): void => { folk.to(o, x, z, 2); o.then = (v) => folk.stay(v, 1.5); };

  const shake = (o: Goal): void => {
    const t = farm.orchard?.full() ?? null;
    if (!t) { folk.to(o, PLACES.orchard.x, PLACES.orchard.z, 2); return; }
    folk.to(o, t.x, t.z, 2, 2);
    folk.face(o, t.x, t.z);
    o.then = folk.sign('shake', () => farm.orchard!.shake(t));
  };
  const bakePie = (w: Who, o: Goal): void => {
    if (farm.mills.baking) wait(o, farm.mills.kitchen.x, farm.mills.kitchen.z + 1.6);
    else give(w, o, farm.orchard ? ['apple'] : ['sack', 'carrot', 'pumpkin', 'corn'], 'kitchen');
  };

  /** Woolly sheep, the right colour first; without one, the colour first. */
  const shear = (w: Who, o: Goal, hex: number): void => {
    const F = farm.flock, h = is.heroes[w].pos, full = (s: Sheep): boolean => s.wool > 0.85 && s.wagon < 0 && s.mud < 0.3, s = F.nearest(h.x, h.z, (q) => full(q) && same(q.hex, hex));
    if (s) { folk.to(o, s.x, s.z, 2.1, 1); o.then = folk.sign('shears', (v) => { if (s.wool > 0.85) F.shear(s, v); }); return; }
    if (hex) dye(w, o, hex); else wait(o, PLACES.meadow.x, PLACES.meadow.z);
  };
  const dye = (w: Who, o: Goal, hex: number): void => {
    if (ink[w].left <= 0 || ink[w].hex !== hex) { colourIn(o, hex, w); return; }
    const h = is.heroes[w].pos, s = farm.flock.nearest(h.x, h.z, (q) => q.wool > 0.6 && q.wagon < 0 && q.hex !== hex);
    if (!s) { wait(o, PLACES.meadow.x, PLACES.meadow.z); return; }
    folk.to(o, s.x, s.z, 2.1, 1);
    o.then = folk.sign('brush', (v) => farm.flock.dye(s, hex, v));
  };

  /** Get one and bring it to whoever takes it. */
  const give = (w: Who, o: Goal, kinds: readonly Good[], taker: string, hex = 0): void => {
    if (!get(w, o, kinds, hex)) return;
    const t = farm.takers.find((q) => q.id === taker);
    if (!t) return;
    folk.to(o, t.x, t.z, Math.max(1.6, t.reach - 0.7), 1.4);
    folk.face(o, t.x, t.z);
    o.then = (v) => farm.goods.give(v, t);
  };

  /** Onto the train; it knows the way. While they ride there is nothing to do but enjoy it. */
  const ride = (w: Who, o: Goal): void => {
    const T = farm.train;
    if (T.seats[w].sits() || T.riding(w)) { folk.to(o, is.heroes[w].pos.x, is.heroes[w].pos.z, 3); return; }
    if (T.ready) { folk.to(o, T.nose.x, T.nose.z, 3, 1.4); o.then = (v) => T.board(v); return; }
    const b = T.nearestStop(is.heroes[w].pos.x, is.heroes[w].pos.z);
    folk.to(o, b.x, b.z, 3, 1.6);
    o.then = () => T.call(b.id);
  };

  /** Things simply come, for a hand that has asked again and again. */
  const gift = (kind: Good, taker: string, hex = 0) => (w: Who): void => {
    const t = farm.takers.find((q) => q.id === taker), h = is.heroes[w].pos;
    if (!t) return;
    is.ground.nearestOpen(h.x + 1.5, h.z + 1, 0.6, spot);
    const c = farm.goods.make(kind, spot.x, spot.z, hex);
    if (c) farm.goods.send(c, t, w);
  };
  const growOne = (w: Who, o: Goal, kind: Good): void => grow(w, o, [kind]);
  return { farm, river, anyRipe, growOne, has, get, give, water, shear, dye, shake, ride, gift, wait, puddle: colourIn };
}
export type Steps = ReturnType<typeof steps>;
