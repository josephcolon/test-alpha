/**
 * Pets. One egg lies at home from the first day, and each other isle that has begun to bloom sends
 * another. An egg is carried to the nest and cuddled until it hatches; who comes out follows the
 * heroes about in a row, runs after a ball, may be stroked (a tap on it), and grows with what it is
 * fed. In the evening they all go to the nest and sleep.
 */
import { turn } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { IsleId } from '../types.ts';
import type { Thing } from '../../play/interact.ts';
import { toyMat } from '../../render/toy.ts';
import { aboard } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { FOOD, handsOf } from './hands.ts';
import { NEST } from './land.ts';
import { PETS, eggShape, nest, petShape, type PetId } from './petmodels.ts';
import { poolOf, type Slot } from './pool.ts';

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** An egg came into the nest, hatched; a pet was stroked or fed. */
    pet: { what: 'nest' | 'hatched' | 'stroked' | 'fed'; id: string; who: Who };
  }
}
addIcon('egg', '<path d="M32 6c12 0 20 18 20 32 0 12-8 20-20 20s-20-8-20-20C12 24 20 6 32 6z" fill="#fff0b8"/><g fill="#ffcf5a"><circle cx="25" cy="24" r="4"/><circle cx="39" cy="30" r="5"/><circle cx="26" cy="41" r="5"/><circle cx="40" cy="46" r="3.500"/></g>');
addIcon('nest', '<path d="M32 8c8 0 13 11 13 21H19C19 19 24 8 32 8z" fill="#fff0b8"/><path d="M6 32h52c0 15-10 24-26 24S6 47 6 32z" fill="#d8a873"/><path d="M8 40h48M13 49h38" stroke="#f0cd9a" stroke-width="5" stroke-linecap="round"/>');
addIcon('cuddle', '<path d="M32 46C14 34 14 22 20 17c5-4 11 0 12 4 1-4 7-8 12-4 6 5 6 17-12 29z" fill="#ff8dbd"/><path d="M6 40c8 0 10 8 18 11M58 40c-8 0-10 8-18 11" stroke="#ffc94d" stroke-width="7" stroke-linecap="round" fill="none"/>');

/** Which isle sends which egg. The duck was always here. */
const FROM: Record<PetId, IsleId | null> = { duck: null, dragon: 'farm', turtle: 'seaside', penguin: 'snow', owl: 'city' };
const TRAIL = 48, STEP = 0.45;

interface Pet {
  id: PetId;
  slot: Slot;
  thing: Thing;
  state: 'egg' | 'held' | 'nest' | 'out';
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Meals so far; three make it grown. */
  fed: number;
  warm: number;
  wob: number;
  joy: number;
  hop: number;
  /** Seconds the one who just hatched stays where everybody sees it. */
  look: number;
  walk: boolean;
  whose: Who;
}

export const installPets: InstallToy = (is) => {
  const pool = poolOf(is), hands = handsOf(is), { sound, fx, ground } = is, pets: Pet[] = [], kept = is.save.record<{ fed?: number; nest?: boolean }>('pets');
  const ny = ground.height(NEST.x, NEST.z) - 0.03, bed = nest().mesh(toyMat, true);
  bed.position.set(NEST.x, ny, NEST.z);
  is.scene.add(bed);
  ground.addCollider({ id: 'nest', x: NEST.x, z: NEST.z, r: 1.05, top: 0.8 });
  // Where the heroes have been, so that a row of pets never walks through a wall.
  const trail: Record<Who, Float32Array> = { truck: new Float32Array(TRAIL * 2), unicorn: new Float32Array(TRAIL * 2) }, head = { truck: 0, unicorn: 0 };
  for (const w of WHO) for (let i = 0; i < TRAIL; i++) { trail[w][i * 2] = is.heroes[w].pos.x; trail[w][i * 2 + 1] = is.heroes[w].pos.z; }
  let hatched = 0, stroked = 0, meals = 0, wait = 2, cheep = 6;

  const size = (p: Pet): number => 0.72 + Math.min(3, p.fed) * 0.14;
  const keep = (p: Pet): void => { kept[p.id] = p.state === 'out' ? { fed: p.fed } : { nest: true }; is.save.set('pets', kept); };
  const inNest = (): Pet | undefined => pets.find((p) => p.state === 'nest');
  const place = (p: Pet): void => { p.thing.x = p.x; p.thing.y = p.y + 0.6; p.thing.z = p.z; };

  // ---- Eggs ----
  const lift = (p: Pet, w: Who): void => {
    if (p.state !== 'egg') return;
    // A strawberry left in the bed is no reason not to take an egg.
    hands.clear(w);
    if (!hands.free(w, true)) return;
    p.state = 'held';
    p.thing.on = false;
    is.heroes[w].face(p.x, p.z, 1);
    hands.hug(w, 'egg', p, p.slot, 0.05, 1);
  };
  const cuddle = (p: Pet, w: Who): void => {
    if (p.state !== 'nest') return;
    is.heroes[w].face(p.x, p.z, 1);
    is.heroes[w].jolt(1.2);
    p.warm++;
    p.wob = 1;
    sound.play('hum', { x: p.x, z: p.z, pitch: 1.3 + p.warm * 0.15 });
    fx.burst('heart', p.x, p.y + 1.5, p.z, { n: Math.max(4, 3 + p.warm * 4), color: [0xff9fc4, 0xffc3d8], size: 0.2 + Math.max(0, p.warm) * 0.05, up: 1.6, out: 0.8, fall: 0.1, life: 1 });
    // One touch is enough: the hero goes on cuddling, and every further touch makes it quicker. Whoever has touched the egg must see at once that this was right.
    const n = p.warm;
    if (n >= 3) { p.warm = -99; is.tasks.after(0.9, () => hatch(p, w)); }
    else is.tasks.after(1.3, () => { const h = is.heroes[w].pos; if (p.state === 'nest' && p.warm === n && Math.hypot(h.x - p.x, h.z - p.z) < 4.5) cuddle(p, w); });
  };
  const hatch = (p: Pet, w: Who): void => {
    if (p.state !== 'nest') return;
    hatched++;
    p.state = 'out';
    p.whose = w;
    p.joy = 2.5;
    sound.play('chime');
    sound.play('pop', { x: p.x, z: p.z, pitch: 1.6 });
    fx.burst('petal', p.x, p.y + 0.7, p.z, { n: 14, color: [0xfff6dc, 0xffffff], size: 0.24, out: 2.2, up: 3, fall: 0.6, life: 1.1 });
    fx.burst('star', p.x, p.y + 1.2, p.z, { n: 10, color: [0xffe28a, 0xffb9d6], size: 0.2, out: 1.8, up: 2.4, fall: 0.2, life: 1.2 });
    p.slot.wear(shapes[p.id].pet);
    const { x, y, z } = p, a = Math.atan2(is.heroes[w].pos.x - x, is.heroes[w].pos.z - z),
      // Out of the nest to the free side of it, towards the picture: never behind the one who cuddled.
      side = is.heroes[w].pos.x > x ? -1 : 1, tx = x + side * 1.9, tz = z + 1.5, ty = ground.height(tx, tz);
    p.hop = 9;
    is.tasks.tween(0.7, (k) => { p.x = x + (tx - x) * k; p.z = z + (tz - z) * k; p.y = y + (ty - y) * k + Math.sin(k * Math.PI) * 1.4; }, () => { p.hop = 0; });
    p.yaw = side * 0.35;
    // Seen before it runs along behind them.
    p.look = 2.6;
    for (const v of WHO) is.heroes[v].cheer();
    keep(p);
    is.events.emit('pet', { what: 'hatched', id: p.id, who: w });
  };
  hands.places.push({
    id: 'nest', at: NEST, reach: 3, icon: 'nest', rank: 1,
    on: () => !inNest(),
    fits: (o) => o.kind === 'egg',
    got: (o, w) => {
      const p = o.tag as Pet;
      hands.fly(o, NEST.x, ny + 0.28, NEST.z, 0.6, () => { rest(p); sound.play('boop', { x: p.x, z: p.z }); p.wob = 1; keep(p); is.events.emit('pet', { what: 'nest', id: p.id, who: w }); }, 1);
    },
  });
  const rest = (p: Pet): void => {
    p.state = 'nest';
    p.x = NEST.x;
    p.y = ny + 0.28;
    p.z = NEST.z;
    p.thing.on = true;
    place(p);
  };
  // Put down somewhere else it simply waits there. It shares the hook with the made things.
  const onDrop = hands.onDrop;
  hands.onDrop = (o, w, x, z) => {
    if (o.kind !== 'egg') { onDrop(o, w, x, z); return; }
    const p = o.tag as Pet;
    // No egg stays in the water.
    if (ground.depth(x, z, 0) > 0.05) { x = p.x; z = p.z; }
    hands.fly(o, x, ground.height(x, z), z, 0.45, () => { p.state = 'egg'; p.x = x; p.z = z; p.y = ground.height(x, z); p.thing.on = true; p.wob = 1; place(p); }, 1);
  };

  // ---- Pets ----
  const stroke = (p: Pet, w: Who): void => {
    if (p.state !== 'out') return;
    p.joy = 2;
    p.whose = w;
    stroked++;
    sound.play('hum', { x: p.x, z: p.z, pitch: 1.9 });
    fx.burst('heart', p.x, p.y + 1.3, p.z, { n: 4, color: 0xff9fc4, size: 0.18, up: 1.5, out: 0.7, fall: 0.1, life: 1.1 });
    is.events.emit('pet', { what: 'stroked', id: p.id, who: w });
  };
  const eat = (p: Pet, w: Who): void => {
    p.fed++;
    meals++;
    p.joy = 2.4;
    p.whose = w;
    sound.play('chime', { gain: 0.4, pitch: 1.5 });
    fx.burst('star', p.x, p.y + 1, p.z, { n: 8, color: [0xffe28a, 0xffffff], size: 0.16, out: 1.3, up: 2, fall: 0.2, life: 0.9 });
    keep(p);
    is.events.emit('pet', { what: 'fed', id: p.id, who: w });
  };

  const shapes = Object.fromEntries(PETS.map((id) => [id, { pet: petShape(id), egg: eggShape(id) }])) as Record<PetId, { pet: ReturnType<typeof petShape>; egg: ReturnType<typeof eggShape> }>;
  const add = (id: PetId): void => {
    const k = kept[id], out = k !== undefined && !k.nest, spot = NEST.eggs[PETS.indexOf(id)]!;
    const act = {
      icon: () => (p.state === 'egg' ? 'egg' : 'cuddle'),
      can: (w: Who): boolean => !aboard[w] && (p.state === 'egg' ? hands.free(w, true) : p.state === 'nest' ? p.warm >= 0 : p.state === 'out'),
      run: (w: Who): void => { if (p.state === 'egg') lift(p, w); else if (p.state === 'nest') cuddle(p, w); else stroke(p, w); },
    };
    const p: Pet = {
      id, slot: pool.slot(800), state: out ? 'out' : 'egg', x: spot.x, y: ground.height(spot.x, spot.z), z: spot.z, yaw: 0, fed: Math.min(9, Math.max(0, Number(k?.fed) || 0)), warm: 0, wob: 0, joy: 0, hop: 0, look: 0, walk: false, whose: is.party.lead,
      thing: is.interact.add({ id: 'pet', x: spot.x, y: 0, z: spot.z, size: 0.75, reach: 2.6, rank: 1.3, acts: { truck: act, unicorn: act } }),
    };
    if (out) { p.x = NEST.x + (PETS.indexOf(id) - 2) * 0.9; p.z = NEST.z + 1.9; p.y = ground.height(p.x, p.z); }
    else if (k?.nest && !inNest()) rest(p);
    p.slot.wear(out ? shapes[id].pet : shapes[id].egg);
    p.slot.put(p.x, p.y, p.z, 0, out ? size(p) : 1);
    place(p);
    pets.push(p);
    hands.places.push({ id: 'pet:' + id, at: p, reach: 2.9, icon: 'heart', on: () => p.state === 'out', fits: (o) => FOOD.includes(o.kind), got: (o, w) => hands.fly(o, p.x, p.y + 0.7, p.z, 0.4, () => { hands.release(o); eat(p, w); }, 0.3) });
  };
  for (const id of PETS) { const from = FROM[id]; if (!from || is.grow.of(from) > 0 || kept[id]) add(id); }

  petsOf.set(is, {
    list: pets,
    egg: () => pets.find((p) => p.state === 'egg' || p.state === 'held' || p.state === 'nest') ?? null,
    lift: (p, w) => lift(p as Pet, w),
    cuddle: (p, w) => cuddle(p as Pet, w),
    get warmth() { const p = inNest(); return !p ? 0 : p.warm < 0 ? 1 : p.warm / 3; },
    get hatched() { return hatched; },
    get meals() { return meals; },
  });

  /** One step towards a place; true on the way. */
  const walk = (p: Pet, x: number, z: number, near: number, dt: number): boolean => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < near) return false;
    const v = Math.min(d, (d > 5 ? 11 : 3.2 + d * 1.3) * dt);
    p.x += (dx / d) * v;
    p.z += (dz / d) * v;
    p.yaw += turn(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
    return true;
  };

  return {
    id: 'pets',
    update(dt) {
      for (let k = 0; k < 2; k++) {
        const w = WHO[k]!, h = is.heroes[w].pos, T = trail[w], i = head[w];
        if (Math.hypot(T[i * 2]! - h.x, T[i * 2 + 1]! - h.z) < STEP || is.heroes[w].carried) continue;
        const n = (head[w] = (i + 1) % TRAIL);
        T[n * 2] = h.x;
        T[n * 2 + 1] = h.z;
      }
      const night = is.day.night > 0.6;
      let ball: { x: number; z: number } | null = null;
      for (let i = 0; i < is.physics.bodies.length; i++) { const b = is.physics.bodies[i]!; if (b.on && !b.held && !b.wet && b.id.startsWith('ball') && Math.hypot(b.vx, b.vz) > 1.6) ball = b; }
      let truck = 0, uni = 0;
      for (let i = 0; i < pets.length; i++) {
        const p = pets[i]!;
        p.wob = Math.max(0, p.wob - dt * 0.9);
        p.joy = Math.max(0, p.joy - dt);
        if (p.state === 'held') continue;
        if (p.state !== 'out') {
          // Now and then somebody inside moves.
          if (p.wob <= 0 && (wait -= dt) < 0) { wait = is.rng.range(4, 8); p.wob = 0.8; }
          // Every cuddle can be seen: it swells and rocks more and more, until somebody comes out.
          const near = p.state === 'nest' ? (p.warm < 0 ? 3 : p.warm) : 0, rock = 0.2 + near * 0.14;
          if (near && p.wob < 0.25) p.wob = 0.25 + near * 0.12;
          p.slot.put(p.x, p.y + Math.abs(Math.sin(p.wob * 9)) * near * 0.12, p.z, 0, 1 + near * 0.16, 1 + Math.sin(p.wob * 22) * p.wob * 0.05, 0, Math.sin(p.wob * 16) * p.wob * rock);
          continue;
        }
        if (p.hop > 1) { p.slot.put(p.x, p.y, p.z, p.yaw, size(p)); continue; }
        if (p.look > 0) {
          p.look -= dt;
          p.slot.put(p.x, p.y + Math.abs(Math.sin(p.look * 6)) * 0.35 * (is.reduced ? 0.4 : 1), p.z, p.yaw, size(p));
          place(p);
          p.thing.quiet = true;
          continue;
        }
        const w = is.party.count === 1 ? is.party.lead : p.whose, n = w === 'truck' ? truck++ : uni++, h = is.heroes[w].pos;
        let going = false;
        if (night) going = walk(p, NEST.x + Math.cos(i * 1.26) * 1.75, NEST.z + 0.5 + Math.sin(i * 1.26) * 1.2, 0.3, dt);
        else if (ball && i < 2 && Math.hypot(ball.x - p.x, ball.z - p.z) < 12) going = walk(p, ball.x, ball.z, 1.1, dt);
        else {
          const back = Math.min(TRAIL - 1, Math.round(((w === 'truck' ? 2.9 : 2.3) + n * 1.15) / STEP)), at = (head[w] - back + TRAIL) % TRAIL, T = trail[w];
          going = walk(p, T[at * 2]!, T[at * 2 + 1]!, 0.35, dt);
          if (!going) p.yaw += turn(p.yaw, Math.atan2(h.x - p.x, h.z - p.z)) * Math.min(1, dt * 4);
          // Left behind by a ferry or a bubble: it is simply there again.
          if (Math.hypot(h.x - p.x, h.z - p.z) > 26) { p.x = T[at * 2]!; p.z = T[at * 2 + 1]!; }
        }
        const calm = is.reduced ? 0.4 : 1, up = going ? Math.abs(Math.sin(is.time * 11 + i)) * 0.16 : p.joy > 0 ? Math.abs(Math.sin(p.joy * 7)) * 0.4 * calm : 0, br = Math.sin(is.time * 2.3 + i) * 0.02;
        const wet = ground.depth(p.x, p.z, 0) > 0.2;
        p.y = wet ? is.physics.water(p.x, p.z) - 0.15 : ground.height(p.x, p.z);
        p.slot.put(p.x, p.y + up * calm, p.z, p.yaw + (p.joy > 0 ? Math.sin(p.joy * 6) * 0.6 * calm : 0), size(p), night && !going ? 0.78 + br : 1 + br, 0, going ? Math.sin(is.time * 11 + i) * 0.1 * calm : 0);
        place(p);
        // Only a tap on it strokes it: always beside the heroes, it would keep the big button from everything else.
        p.thing.quiet = true;
      }
      if ((cheep -= dt) < 0 && pets.length) {
        cheep = is.rng.range(9, 16);
        const p = pets[is.rng.int(0, pets.length - 1)]!;
        if (p.state === 'out' && !night) sound.play('hum', { x: p.x, z: p.z, pitch: 2.1, gain: 0.35 });
        else if (p.state === 'out') fx.burst('star', p.x, p.y + 1.2, p.z, { n: 1, color: 0xc9b6ff, size: 0.18, out: 0.2, up: 0.8, fall: -0.02, life: 2.4 });
      }
    },
    state: () => ({ pets: pets.map((p) => [p.id, p.state, p.fed, +p.x.toFixed(1), +p.z.toFixed(1)]), hatched, stroked, meals }),
  };
};

export interface PetsApi {
  readonly list: readonly { id: PetId; state: string; x: number; z: number }[];
  /** An egg that still waits, wherever it is. */
  egg(): { id: PetId; state: string; x: number; y: number; z: number } | null;
  lift(p: unknown, w: Who): void;
  cuddle(p: unknown, w: Who): void;
  /** 0..1 how near the egg in the nest is to hatching. */
  readonly warmth: number;
  readonly hatched: number;
  readonly meals: number;
}
export const petsOf = new WeakMap<object, PetsApi>();
