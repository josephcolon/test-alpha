/**
 * The garden bed. A cart of seeds, six kinds: every packet holds three. The big button sets one into
 * the soil; in a hole that was dug first it grows much bigger. A little cloud comes along like a
 * balloon and rains on whatever is below, and what it rains on grows; without it things grow too, by
 * the clock on the wall, also while nobody plays. Tulips take the colour that is on the hooves or
 * tyres. What is ripe is picked, carried, eaten, given away. A giant pumpkin rolls.
 */
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Thing } from '../../play/interact.ts';
import type { Body } from '../../play/physics.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { aboard, ink } from '../../toys/build/shared.ts';
import { handsOf } from './hands.ts';
import { GARDEN } from './land.ts';
import { bigPumpkin, mound, plants, sprout, type PlantId } from './plants.ts';
import { poolOf, shapeOf, type Shape, type Slot } from './pool.ts';

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** A seed went into the soil; a plant became ripe; something was picked. */
    garden: { what: 'sown' | 'ripe' | 'picked'; kind: string; x: number; z: number; who: Who | null };
  }
}

export interface Plant {
  k: PlantId;
  x: number;
  z: number;
  /** 0 seed, 1 seedling, 2 half grown, 3 ripe. */
  g: number;
  /** When it last grew, in minutes of the real clock. */
  t: number;
  /** 1, or up to 1.8 when it was set into a hole. */
  s: number;
  c: number;
  slot: Slot;
  thing: Thing;
  wet: number;
  pop: number;
  y: number;
}

const ORDER: readonly PlantId[] = ['strawberry', 'tulip', 'pumpkin', 'sunflower', 'carrot', 'corn'];
const MAX = 24, CORNERS = 500, PACKET = 3;
/** Rain it takes for one step, and minutes without any. */
const DRINK = 0.9, ALONE = 14;
/** Seconds the cloud stays with somebody. */
const TRIP = 55;
const now = (): number => Date.now() / 60_000;

export const installGarden: InstallToy = (is) => {
  const pool = poolOf(is), hands = handsOf(is), kinds = plants(), first = mound(), second = sprout(), list: Plant[] = [], { sound, fx } = is;
  const free: Slot[] = Array.from({ length: MAX }, () => pool.slot(CORNERS)), had: Partial<Record<PlantId, boolean>> = {};
  let sown = 0, ripened = 0, picked = 0;

  sound.define('drip', (k, t, o) => { k.tone(t, 900 * o.pitch, 0.05, 0.03 * o.gain, 'sine', 1500 * o.pitch); });

  // ---- Plants ----
  const look = (p: Plant): Shape => (p.g === 0 ? first : p.g === 1 ? second : p.g === 2 ? kinds[p.k].half : kinds[p.k].ripe);
  const size = (p: Plant): number => (p.g < 2 ? 1.3 : 1.4 * p.s);
  const keep = (): void => is.save.set('garden', list.map((p) => ({ k: p.k, x: +p.x.toFixed(2), z: +p.z.toFixed(2), g: p.g, t: Math.round(p.t), s: +p.s.toFixed(2), c: p.c })));

  const plant = (k: PlantId, x: number, z: number, g: number, t: number, s: number, c: number): Plant => {
    const slot = free.pop()!, y = is.ground.land(x, z);
    const act = {
      icon: `p:${k}`,
      can: (w: Who): boolean => p.g === 3 && !aboard[w],
      run: (w: Who): void => pick(p, w),
    };
    const p: Plant = {
      k, x, z, g, t, s, c, slot, y, wet: 0, pop: 0,
      thing: is.interact.add({ id: 'plant', x, y: y + 0.6, z, size: 0.8, reach: 2.5, rank: 1.5, acts: { truck: act, unicorn: act } }),
    };
    list.push(p);
    dress(p);
    return p;
  };
  const dress = (p: Plant): void => {
    p.slot.wear(look(p), p.c);
    p.slot.put(p.x, p.y, p.z, p.x * 7.3, size(p), 1, 0, 0);
  };
  const pull = (p: Plant): void => {
    list.splice(list.indexOf(p), 1);
    is.interact.remove(p.thing);
    p.slot.wear(null);
    p.slot.put(0, -50, 0);
    free.push(p.slot);
  };
  const step = (p: Plant): void => {
    p.g++;
    p.t = now();
    p.wet = 0;
    p.pop = 1;
    dress(p);
    sound.play('pop', { x: p.x, z: p.z, pitch: 0.9 + p.g * 0.2 });
    fx.burst('dot', p.x, p.y + 0.4, p.z, { n: 5, color: [0x9ce08f, 0xffffff], size: 0.14, out: 1, up: 1.6, fall: 0.3, life: 0.7 });
    if (p.g === 3) {
      ripened++;
      sound.play('sparkle', { x: p.x, z: p.z, gain: 0.6 });
      fx.burst('star', p.x, p.y + 1, p.z, { n: 7, color: [0xffe28a, 0xffffff], size: 0.18, out: 1.3, up: 2, fall: 0.2, life: 1 });
      is.events.emit('garden', { what: 'ripe', kind: p.k, x: p.x, z: p.z, who: null });
    }
    keep();
  };

  const old = is.save.get<unknown>('garden', []);
  if (Array.isArray(old)) for (const o of old.slice(0, MAX) as Partial<Plant>[]) {
    if (!o || !ORDER.includes(o.k as PlantId) || ![o.x, o.z, o.g, o.t].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    // Grown on while they were away.
    const grown = Math.max(0, Math.floor((now() - o.t!) / ALONE)), g = Math.min(3, Math.max(0, Math.round(o.g!)) + grown);
    plant(o.k!, o.x!, o.z!, g, grown ? now() : o.t!, Math.min(1.8, Math.max(1, Number(o.s) || 1)), Number(o.c) || kinds[o.k!].color);
    had[o.k!] = true;
  }

  // ---- The cart of seeds ----
  const cart = GARDEN.cart, cy = is.ground.height(cart.x, cart.z), b = new Builder();
  b.box(2.2, 0.5, 1.1, 0.1, PAL.mint, { at: [0, 0.75, 0] }).box(2.3, 0.1, 1.2, 0.04, PAL.cream, { at: [0, 1.0, 0] });
  for (const s of [-1, 1]) b.tube(0.42, 0.42, 0.14, PAL.sun, { at: [s * 0.7, 0.42, 0.62], rot: [Math.PI / 2, 0, 0], seg: 14 }).tube(0.12, 0.12, 0.2, PAL.cream, { at: [s * 0.7, 0.42, 0.64], rot: [Math.PI / 2, 0, 0], seg: 8 }).tube(0.06, 0.06, 1.7, PAL.wood, { at: [s * 1, 1.6, -0.45], seg: 6 });
  for (let i = 0; i < 8; i++) b.box(0.3, 0.1, 1.3, 0.04, i % 2 ? PAL.cream : PAL.pink, { at: [-1.05 + i * 0.3, 2.45, -0.1], rot: [0.25, 0, 0] });
  ORDER.forEach((k, i) => b.box(0.32, 0.46, 0.08, 0.03, [0xff7f78, 0xff9fc4, 0xffab57, 0xffd05e, 0xff9340, 0xffe58a][i]!, { at: [-0.85 + i * 0.34, 1.24, 0.12], rot: [-0.25, 0, 0] }).ball(0.09, kinds[k].color, { at: [-0.85 + i * 0.34, 1.28, 0.19], seg: 7 }));
  const stall = b.mesh(toyMat, true);
  stall.position.set(cart.x, cy, cart.z);
  is.scene.add(stall);
  is.ground.addCollider({ id: 'seedcart', x: cart.x, z: cart.z, r: 0.95, top: 2.4, onBump: () => { shake = 1; } });
  let shake = 0, turn = 0;
  const seeds: Record<Who, { k: PlantId; n: number } | null> = { truck: null, unicorn: null }, tokens = { truck: pool.slot(420), unicorn: pool.slot(420) };
  const take = (w: Who, want?: PlantId): void => {
    // Somebody wished for one kind: then it is that one, whatever is next in the row.
    const k = want ?? ORDER[turn++ % ORDER.length]!, h = is.heroes[w];
    seeds[w] = { k, n: PACKET };
    tokens[w].wear(kinds[k].fruit, kinds[k].color);
    tokens[w].put(cart.x, cy + 1.6, cart.z, 0, 0.5, 1, 0, 0);
    h.jolt(1);
    shake = 1;
    sound.play('rustle', { x: cart.x, z: cart.z });
    sound.play('pop', { x: cart.x, z: cart.z, pitch: 1.3 });
  };
  const seedAct = { icon: () => `p:${ORDER[turn % ORDER.length]!}`, run: (w: Who): void => take(w) };
  is.interact.add({ id: 'seedcart', x: cart.x, y: cy + 1.2, z: cart.z, size: 1.3, reach: 2.9, rank: 1.3, acts: { truck: seedAct, unicorn: seedAct } });

  // ---- Sowing ----
  const spot = { x: 0, z: 0 };
  /** A free place in the soil just in front of this hero, in `spot`. */
  const room = (w: Who): boolean => {
    const h = is.heroes[w], d = w === 'truck' ? 2.3 : 1.5;
    for (let i = 0; i < 7; i++) {
      const a = h.heading + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.45, x = h.pos.x + Math.sin(a) * d, z = h.pos.z + Math.cos(a) * d;
      if (!is.sand.diggable(x, z)) continue;
      let ok = true;
      for (let k = 0; k < list.length && ok; k++) ok = Math.hypot(list[k]!.x - x, list[k]!.z - z) > 1.4;
      if (!ok) continue;
      spot.x = x;
      spot.z = z;
      return true;
    }
    return false;
  };
  /** `at`: a free place for when there is none just in front, because the hero stands too near the edge of the bed. */
  const sow = (w: Who, at?: { x: number; z: number }, exact = false): void => {
    const s = seeds[w], h = is.heroes[w];
    if (!s) return;
    if (exact || !room(w)) { if (!at) return; spot.x = at.x; spot.z = at.z; }
    const { x, z } = spot, deep = Math.max(0, GARDEN.level - is.ground.land(x, z)), grand = Math.max(exact ? 1.5 : 1, 1 + Math.min(0.8, Math.max(0, deep - 0.12) * 1.7));
    const c = s.k === 'tulip' && ink[w].left > 0 ? ink[w].hex : kinds[s.k].color, y = is.ground.land(x, z), T = tokens[w];
    h.face(x, z, 1);
    h.jolt(w === 'truck' ? 2 : -1.8);
    if (--s.n <= 0) { seeds[w] = null; is.tasks.after(0.4, () => { if (!seeds[w]) { T.wear(null); T.put(0, -50, 0); } }); }
    // Seen at once: a ring where it goes, and earth that jumps.
    fx.burst('ring', x, y + 0.12, z, { n: 1, size: 1.8, life: 0.9, color: 0xffe9b0 });
    fx.burst('dot', T.x, T.y, T.z, { n: 8, color: 0xf3dcae, size: 0.24, out: 0.9, up: 1.6, fall: 0.7, life: 0.6 });
    is.tasks.after(0.28, () => {
      if (list.length >= MAX) pull(list.find((p) => p.g === 0 || p.g === 3) ?? list[0]!);
      if (deep > 0.1) { is.sand.pour(x, z, 0.9, deep * 0.5); is.events.emit('sand', { x, z, volume: 0 }); }
      const p = plant(s.k, x, z, 0, now(), grand, c);
      p.pop = 1;
      sown++;
      sound.play('knock', { x, z, pitch: 0.8 });
      fx.burst('dot', x, y + 0.2, z, { n: 14, color: [0xd9a884, 0xb98560], size: 0.3, out: 1.8, up: 2.8, fall: 0.9, life: 0.8 });
      fx.burst('star', x, y + 0.8, z, { n: 6, color: [0xffe28a, 0xffffff], size: 0.22, out: 1.2, up: 1.6, fall: 0.2, life: 1 });
      is.events.emit('garden', { what: 'sown', kind: s.k, x, z, who: w });
      keep();
    });
  };
  /** Into the hole that was dug for it, not beside it: whatever stands there already makes room. */
  const bury = (w: Who, at: { x: number; z: number }): void => {
    for (let i = list.length - 1; i >= 0; i--) if (Math.hypot(list[i]!.x - at.x, list[i]!.z - at.z) < 1.4) pull(list[i]!);
    sow(w, at, true);
  };
  for (const w of WHO) is.interact.addVerb({ id: 'sow', who: w, rank: 1.58, icon: () => `p:${seeds[w]?.k ?? 'tulip'}`, can: () => seeds[w] !== null && !aboard[w] && !is.heroes[w].air && room(w), run: () => sow(w) });

  // ---- Picking ----
  is.props.define('bigpumpkin', bigPumpkin(), { r: 0.85, shape: 'ball', mass: 2.2, bounce: 0.2, sink: 0.5 }, 3);
  const giants: Body[] = [];
  let rolled = 0;
  const giant = (p: Plant): boolean => p.k === 'pumpkin' && p.s > 1.35;
  const pick = (p: Plant, w: Who): void => {
    if (p.g !== 3) return;
    // Full arms are no reason to leave a ripe one standing.
    if (!giant(p) && !hands.free(w)) hands.clear(w);
    const kind = kinds[p.k], h = is.heroes[w], y = p.y + 0.4 * p.s;
    h.face(p.x, p.z, 1);
    picked++;
    sound.play('boing', { x: p.x, z: p.z, gain: 0.6, pitch: 1.2 });
    fx.burst('dot', p.x, p.y + 0.3, p.z, { n: 8, color: [0xd9a884, 0x9ce08f], size: 0.16, out: 1.4, up: 2.4, fall: 0.8, life: 0.7 });
    if (giant(p)) roll(p); else hands.take(w, p.k, kind.fruit, p.c, p.x, y, p.z, { tag: { c: p.c }, size: 0.9, low: 0.16 });
    is.events.emit('garden', { what: 'picked', kind: p.k, x: p.x, z: p.z, who: w });
    if (!kind.again) pull(p); else { p.g = 1; p.t = now(); p.pop = 1; dress(p); }
    keep();
  };
  /** Too big to carry: it pops out of the soil and rolls. The oldest makes room for a fourth. */
  const roll = (p: Plant): void => {
    const o = giants.length < 3 ? is.props.spawn('bigpumpkin', { id: 'giant' + giants.length, x: p.x, z: p.z }) : giants.shift()!;
    giants.push(o);
    rolled++;
    o.x = p.x;
    o.z = p.z;
    o.y = p.y + 1;
    o.vy = 5;
    o.vx = 1.2;
    o.on = true;
    sound.play('chime', { gain: 0.6 });
    fx.burst('star', p.x, p.y + 1.4, p.z, { n: 14, color: [0xffe28a, 0xffab57, 0xffffff], size: 0.24, out: 2.4, up: 3, fall: 0.3, life: 1.2 });
  };

  // ---- The cloud ----
  const home = GARDEN.cloud, hy = is.ground.height(home.x, home.z), cloud = pool.slot(540, true), puff = new Builder();
  for (const [x, y, z, r] of [[0, 0, 0, 0.72], [-0.78, -0.12, 0, 0.5], [0.8, -0.1, 0.02, 0.54], [-0.36, 0.34, -0.05, 0.5], [0.4, 0.36, -0.05, 0.46]] as const) puff.ball(r, 0xeaf6ff, { at: [x, y, z], scale: [1, 0.82, 0.8], seg: 10, rings: 6 });
  for (const s of [-1, 1]) puff.ball(0.085, PAL.ink, { at: [s * 0.24, 0.02, 0.57], scale: [1, 1.25, 0.5], seg: 6, rings: 4 }).ball(0.1, 0xffc4d4, { at: [s * 0.46, -0.13, 0.52], scale: [1, 0.6, 0.4], seg: 6, rings: 4 });
  cloud.wear(shapeOf(puff.build()));
  cloud.put(home.x, hy + 2.6, home.z, 0, 1);
  let with_: Who | null = null, left = 0, wet = 0, drops = 0, tick = 0, watered = 0;
  const call = (w: Who): void => {
    if (with_ === w) { with_ = null; sound.play('hum', { pitch: 0.8 }); return; }
    with_ = w;
    left = TRIP;
    sound.play('hum', { pitch: 1.5 });
    is.heroes[w].cheer();
    fx.burst('heart', cloud.x, cloud.y + 0.8, cloud.z, { n: 3, color: 0x9fd4f5, size: 0.2, up: 1.6, out: 0.8, fall: 0.1, life: 1 });
  };
  const cloudAct = { icon: 'raincloud', can: (w: Who): boolean => with_ !== w && !aboard[w], run: call };
  const cloudThing = is.interact.add({ id: 'cloud', x: home.x, y: hy + 2.6, z: home.z, size: 1.1, reach: 2.8, rank: 1.35, acts: { truck: cloudAct, unicorn: cloudAct } });
  const float = (dt: number): void => {
    const h = with_ ? is.heroes[with_] : null, bob = Math.sin(is.time * 1.7) * 0.12;
    if (with_ && ((left -= dt) <= 0 || h!.carried)) { with_ = null; sound.play('hum', { pitch: 0.8, x: cloud.x, z: cloud.z }); }
    // Ahead of its hero, over what the hero is looking at.
    const tx = h ? h.pos.x + h.fx * 1.7 : home.x, tz = h ? h.pos.z + h.fz * 1.7 - 0.2 : home.z, ty = (h ? h.pos.y + 3.1 : hy + 2.5) + bob, k = 1 - Math.exp(-(h ? 2.6 : 1.1) * dt), was = cloud.x;
    cloud.put(cloud.x + (tx - cloud.x) * k, cloud.y + (ty - cloud.y) * k, cloud.z + (tz - cloud.z) * k, 0, 1, 1 + Math.sin(is.time * 3.1) * 0.02, 0, Math.max(-0.25, Math.min(0.25, (was - cloud.x) * 2.5)));
    cloudThing.x = h ? cloud.x : home.x;
    cloudThing.z = h ? cloud.z : home.z;
    cloudThing.y = cloud.y;
    if (!h || Math.hypot(tx - cloud.x, tz - cloud.z) > 5) return;
    wet += dt;
    if (wet > 0.075) {
      wet = 0;
      const a = drops++ * 2.4, r = 0.25 + (drops % 5) * 0.17;
      fx.burst('drop', cloud.x + Math.sin(a) * r, cloud.y - 0.5, cloud.z + Math.cos(a) * r * 0.7, { n: 1, color: 0x7cc8ee, size: 0.13, out: 0, up: -2.4, fall: 1, life: 0.75 });
      if (drops % 4 === 0) sound.play('drip', { x: cloud.x, z: cloud.z, pitch: 0.8 + (drops % 7) * 0.08 });
    }
    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      if (p.g >= 3 || p.pop > 0 || Math.hypot(p.x - cloud.x, p.z - cloud.z) > 1.75) continue;
      if ((p.wet += dt) < DRINK) continue;
      watered++;
      step(p);
    }
  };

  // ---- What helps with a wish ----
  /** The nearest bare soil for this hero, with room all round. */
  const soil = (w: Who): { x: number; z: number } => {
    const h = is.heroes[w].pos, best = { x: is.def.places.garden!.x, z: is.def.places.garden!.z };
    let bd = 1e9;
    for (let i = 0; i < 40; i++) {
      const x = -18.4 + (i % 8) * 1.95, z = 4.6 + Math.floor(i / 8) * 1.45;
      // Not beside the stall: a plant behind its corner is hard to see and hard to press.
      if (!is.sand.diggable(x, z) || Math.hypot(x - cart.x, z - cart.z) < 2.6 || list.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6)) continue;
      const d = Math.hypot(x - h.x, z - h.z);
      if (d < bd && d > 1) { bd = d; best.x = x; best.z = z; }
    }
    return best;
  };

  const api: GardenApi = {
    kinds, list,
    get sown() { return sown; },
    get ripe() { return ripened; },
    get picked() { return picked; },
    seeds: (w) => seeds[w]?.k ?? null,
    get giants() { return rolled; },
    cloudWith: (w) => with_ === w,
    cart, cloudAt: home, soil, take, sow, bury, call,
    ripeOne: (test, w) => {
      const h = is.heroes[w].pos;
      let best: Plant | null = null, bd = 1e9;
      for (const p of list) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (p.g === 3 && test(p.k) && d < bd) { bd = d; best = p; } }
      return best;
    },
    dry: (w) => {
      const h = is.heroes[w].pos;
      let best: Plant | null = null, bd = 1e9;
      for (const p of list) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (p.g < 3 && d < bd) { bd = d; best = p; } }
      return best;
    },
    pick,
    grow: () => { for (const p of list) if (p.g < 3) step(p); },
    plantAt: (k, x, z, s = 1) => { if (!free.length) pull(list[0]!); const p = plant(k, x, z, 0, now(), s, kinds[k].color); p.pop = 1; sown++; keep(); },
  };
  gardens.set(is, api);

  return {
    id: 'garden',
    update(dt) {
      if (shake > 0) { shake = Math.max(0, shake - dt * 1.5); stall.rotation.z = Math.sin(shake * 15) * shake * 0.05; }
      for (let i = 0; i < 2; i++) {
        const w = WHO[i]!;
        if (!seeds[w]) continue;
        // The packet floats beside its hero.
        const T = tokens[w], h = is.heroes[w], k = 1 - Math.exp(-7 * dt), x = h.pos.x + h.fz * 0.95, y = h.pos.y + 2.35 + Math.sin(is.time * 2.4) * 0.08, z = h.pos.z - h.fx * 0.95;
        T.put(T.x + (x - T.x) * k, T.y + (y - T.y) * k, T.z + (z - T.z) * k, is.time * 1.3, 0.55);
      }
      float(dt);
      for (let i = 0; i < list.length; i++) {
        const p = list[i]!, y = is.ground.land(p.x, p.z);
        if (p.pop > 0) {
          p.pop = Math.max(0, p.pop - dt * 1.7);
          const e = 1 - p.pop, s = Math.min(1, e * 1.7), swing = Math.sin(e * 11) * (1 - e) * 0.3;
          p.y = y;
          p.slot.put(p.x, y, p.z, p.slot.yaw, size(p) * (0.4 + 0.6 * s), 1 + swing);
        } else if (Math.abs(y - p.y) > 0.02) {
          p.y = y;
          p.thing.y = y + 0.6;
          p.slot.put(p.x, y, p.z);
        }
      }
      if ((tick += dt) < 5) return;
      tick = 0;
      const t = now();
      for (let i = 0; i < list.length; i++) if (list[i]!.g < 3 && t - list[i]!.t > ALONE) step(list[i]!);
    },
    state: () => ({ plants: list.map((p) => [p.k, p.g, +p.x.toFixed(1), +p.z.toFixed(1), +p.s.toFixed(2)]), sown, ripened, picked, watered, cloud: with_, seeds: { truck: seeds.truck?.k ?? null, unicorn: seeds.unicorn?.k ?? null }, giants: giants.length }),
  };
};

export interface GardenApi {
  readonly kinds: ReturnType<typeof plants>;
  readonly list: readonly Plant[];
  readonly sown: number;
  readonly ripe: number;
  readonly picked: number;
  /** What seeds this hero has. */
  seeds(w: Who): PlantId | null;
  readonly giants: number;
  cloudWith(w: Who): boolean;
  readonly cart: { x: number; z: number };
  readonly cloudAt: { x: number; z: number };
  soil(w: Who): { x: number; z: number };
  take(w: Who, kind?: PlantId): void;
  sow(w: Who, at?: { x: number; z: number }): void;
  /** Exactly there, and it grows enormous. */
  bury(w: Who, at: { x: number; z: number }): void;
  call(w: Who): void;
  ripeOne(test: (k: PlantId) => boolean, w: Who): Plant | null;
  dry(w: Who): Plant | null;
  pick(p: Plant, w: Who): void;
  /** Everything one step on. */
  grow(): void;
  plantAt(k: PlantId, x: number, z: number, size?: number): void;
}
const gardens = new WeakMap<object, GardenApi>();
export const gardenOf = (is: object): GardenApi => gardens.get(is)!;
