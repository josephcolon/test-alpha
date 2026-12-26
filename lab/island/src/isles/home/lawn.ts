/**
 * Everything the children ever made, from every isle, comes home. Small things stand on the shelf,
 * big ones on the grass, and what the heroes wore stands there as little statues. All of it can be
 * picked up, carried about and put down anywhere: there it shows what it can do. A machine drives a
 * lap, a boat floats, a cake calls everybody who is near. A statue puts the old look on again.
 */
import { applyLook } from '../../bench/looks/index.ts';
import { projectIds, projectOf } from '../../bench/index.ts';
import type { HeroRig, ProjectDef } from '../../bench/types.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import type { Made } from '../../life/made.ts';
import type { Thing } from '../../play/interact.ts';
import { truckRig, unicornRig } from '../../play/models.ts';
import { addIcon } from '../../ui/icons.ts';
import { aboard } from '../../toys/build/shared.ts';
import { handsOf, type Held } from './hands.ts';
import { LAWN } from './land.ts';
import { poolOf, type Shape, type Slot } from './pool.ts';
import { simplify } from './simplify.ts';

addIcon('mirror', '<ellipse cx="32" cy="28" rx="19" ry="23" fill="#ffc94d"/><ellipse cx="32" cy="28" rx="14" ry="18" fill="#cfeefb"/><path d="M25 18c3-4 7-5 11-4" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M22 56h20l-4-8H26z" fill="#e0b583"/>');

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** A made thing was put down somewhere, by a hero. */
    placed: { kind: string; x: number; z: number; who: Who; water: boolean; shelf: boolean };
  }
}

interface Piece {
  made: Made;
  slot: Slot;
  thing: Thing;
  shape: Shape | null;
  /** Its place on the shelf, or -1. */
  board: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Seconds left of its show. */
  show: number;
  t: number;
  held: boolean;
  wet: boolean;
  statue: Who | null;
}
interface Kept { x?: number; z?: number; yaw?: number; board?: number }

const MOST = 10, CORNERS = 760, LAP = 4.2;
const DRIVES = /truck|tractor|cat|machine|train|crane|car|digger/, SWIMS = /boat|ship|raft/, EATS = /cake|bread|cookie|soup|pizza/;
const isBig = (kind: string): boolean => (DRIVES.test(kind) || SWIMS.test(kind) || kind === 'outfit');

/** The project that made it: the box only knows the word for its kind. */
function makerOf(kind: string): ProjectDef | null {
  for (const id of projectIds()) { const d = projectOf(id); if (d && (d.kind ?? d.id) === kind && (d.show || d.wears)) return d; }
  return null;
}

/** Small copy of a made thing; null when nobody knows it any more. */
function copy(m: Made): { shape: Shape; statue: Who | null } | null {
  const def = makerOf(m.kind);
  if (!def) return null;
  try {
    if (def.show) {
      const o = def.show(m.choices), shape = simplify(o, CORNERS, isBig(m.kind) ? 1.9 : 1.15);
      o.traverse((k) => (k as { geometry?: { dispose(): void } }).geometry?.dispose());
      return shape && { shape, statue: null };
    }
    const w = def.wears!, rig = w === 'truck' ? truckRig() : unicornRig(), look = applyLook(w, rig as HeroRig, m.choices);
    look?.update(1 / 60);
    const shape = simplify(rig.root, CORNERS, 1.55);
    look?.dispose();
    return shape && { shape, statue: w };
  } catch (e) {
    console.error('no copy of ' + m.kind, e);
    return null;
  }
}

export const installLawn: InstallToy = (is) => {
  const pool = poolOf(is), hands = handsOf(is), pieces: Piece[] = [], { sound, fx } = is, saved = is.save.record<Kept>('lawn');
  const slots: Slot[] = Array.from({ length: MOST }, () => pool.slot(CORNERS)), waiting: Made[] = [];
  let seen = is.save.get<number>('lawn:seen', 0), arrive = 0.6, placed = 0, looked = 0;
  if (!Number.isFinite(seen)) seen = 0;

  const boardAt = (i: number, o: { x: number; y: number; z: number }): void => {
    o.x = LAWN.shelf.x - 1.25 + (i % 3) * 1.25;
    o.y = is.ground.land(LAWN.shelf.x, LAWN.shelf.z) + (i < 3 ? 1.28 : 0.43);
    o.z = LAWN.shelf.z + (i < 3 ? 0.08 : 0.92);
  };
  const freeBoard = (): number => { for (let i = 0; i < 6; i++) if (!pieces.some((p) => p.board === i)) return i; return -1; };
  const freeSpot = (o: { x: number; z: number }): void => {
    const s = LAWN.spots.find((q) => !pieces.some((p) => p.board < 0 && !p.held && Math.hypot(p.x - q.x, p.z - q.z) < 1.8)) ?? LAWN.spots[pieces.length % LAWN.spots.length]!;
    is.ground.nearestOpen(s.x, s.z, 0.6, o);
  };
  const keep = (p: Piece): void => { saved[p.made.id] = p.board >= 0 ? { board: p.board } : { x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(2) }; is.save.set('lawn', saved); };

  /** Where it belongs now, in the picture and for a hand. */
  const settle = (p: Piece): void => {
    if (p.board >= 0) { boardAt(p.board, p); p.yaw = 0; } else p.y = p.wet ? is.physics.water(p.x, p.z) - 0.12 : is.ground.land(p.x, p.z);
    p.slot.put(p.x, p.y, p.z, p.yaw, 1, 1, 0, 0);
    p.thing.x = p.x;
    p.thing.y = p.y + 0.6;
    p.thing.z = p.z;
    p.thing.on = true;
    p.held = false;
  };

  const lift = (p: Piece, w: Who): void => {
    if (p.held || !hands.free(w, true)) return;
    p.held = true;
    p.show = 0;
    p.board = -1;
    p.wet = false;
    p.thing.on = false;
    is.heroes[w].face(p.x, p.z, 1);
    hands.hug(w, 'made', p, p.slot, w === 'truck' ? 0.05 : 0.1, 1);
  };

  const add = (m: Made, now: boolean): void => {
    const c = copy(m);
    if (!c) return;
    // The oldest makes room; it stays in the box of made things.
    if (pieces.length >= MOST) remove(pieces.find((p) => !p.held) ?? pieces[0]!);
    const slot = slots.pop();
    if (!slot) return;
    const k = saved[m.id], act = {
      icon: 'lift',
      can: (w: Who): boolean => !p.held && !aboard[w] && hands.free(w, true),
      run: (w: Who): void => lift(p, w),
    }, wear = {
      icon: () => 'mirror',
      can: (w: Who): boolean => !p.held && !aboard[w] && !is.heroes[w].busy,
      run: (w: Who): void => { is.looks.set(w, p.made.choices, true); is.heroes[w].cheer(); looked++; p.show = 1.2; sound.play('sparkle', { x: p.x, z: p.z }); fx.burst('star', is.heroes[w].pos.x, is.heroes[w].pos.y + 1.6, is.heroes[w].pos.z, { n: 16, color: [0xffe28a, 0xffffff, 0xffb9d6], size: 0.2, out: 2, up: 2.6, fall: 0.2, life: 1.1 }); },
    };
    const p: Piece = {
      made: m, slot, shape: c.shape, statue: c.statue, board: -1, x: 0, y: 0, z: 0, yaw: 0, show: 0, t: 0, held: false, wet: false,
      thing: is.interact.add({ id: 'made', x: 0, y: 0, z: 0, size: 0.8, reach: 2.5, rank: 1.2, acts: { truck: c.statue === 'truck' ? wear : act, unicorn: c.statue === 'unicorn' ? wear : act } }),
    };
    const place = k && typeof k === 'object' ? k : null;
    if (place && Number.isInteger(place.board) && place.board! >= 0 && place.board! < 6 && !pieces.some((q) => q.board === place.board)) p.board = place.board!;
    else if (place && Number.isFinite(place.x) && Number.isFinite(place.z)) { p.x = place.x!; p.z = place.z!; p.yaw = Number(place.yaw) || 0; p.wet = is.ground.depth(p.x, p.z, 0) > 0.4; }
    else if (!isBig(m.kind) && !c.statue && freeBoard() >= 0) p.board = freeBoard();
    else { freeSpot(p); p.yaw = 0.5; }
    slot.wear(c.shape);
    pieces.push(p);
    settle(p);
    if (now) return;
    keep(p);
    // It has come home: a little welcome.
    const { x, y, z } = p;
    slot.put(x, y + 3, z, p.yaw, 0.2);
    is.tasks.tween(0.7, (q) => { if (!p.held) slot.put(x, y + 3 * (1 - q) * (1 - q), z, p.yaw + (1 - q) * 4, 0.2 + 0.8 * q); }, () => { if (!p.held) { settle(p); p.show = 2; } });
    sound.play('sparkle', { x, z });
    fx.burst('star', x, y + 1.6, z, { n: 14, color: [0xffe28a, 0xffffff, 0x9fd6ff], size: 0.2, out: 1.8, up: 2.4, fall: 0.25, life: 1.1 });
  };
  const remove = (p: Piece): void => {
    pieces.splice(pieces.indexOf(p), 1);
    is.interact.remove(p.thing);
    p.slot.wear(null);
    p.slot.put(0, -50, 0);
    slots.push(p.slot);
  };

  // What stood here before stands here again; what is new waits until somebody comes to look.
  for (const m of is.made.list.slice(-MOST)) if (m.id <= seen) add(m, true); else waiting.push(m);
  is.events.on('made', ({ thing }) => { waiting.push(thing); });

  // ---- Putting down ----
  const perform = (p: Piece): void => {
    p.show = DRIVES.test(p.made.kind) && !p.statue ? LAP : 2.4;
    p.t = 0;
    if (DRIVES.test(p.made.kind) && !p.statue) sound.play('honk', { x: p.x, z: p.z, pitch: 1.6, gain: 0.5 });
    else sound.play('chime', { x: p.x, z: p.z, gain: 0.5, pitch: 1.2 });
    fx.burst(EATS.test(p.made.kind) ? 'heart' : 'star', p.x, p.y + 1.4, p.z, { n: 8, color: [0xffe28a, 0xff9fc4, 0xffffff], size: 0.18, out: 1.4, up: 2, fall: 0.2, life: 1.1 });
    // Whoever is near has a look; a cake calls from further away.
    let n = 0;
    for (const f of is.folk.friends) {
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (f.on || f.swim !== null || d > (EATS.test(p.made.kind) ? 24 : 9) || n >= 3) continue;
      const a = Math.atan2(f.x - p.x, f.z - p.z) + (n++ - 1) * 0.3;
      f.goTo(p.x + Math.sin(a) * 1.9, p.z + Math.cos(a) * 1.9, () => { f.heading = Math.atan2(p.x - f.x, p.z - f.z); f.joy(2.4); });
    }
  };
  const down = (o: Held, w: Who, x: number, z: number, board: number): void => {
    const p = o.tag as Piece;
    p.wet = board < 0 && is.ground.depth(x, z, 0) > 0.4;
    p.board = board;
    if (board >= 0) boardAt(board, p); else { p.x = x; p.z = z; p.y = p.wet ? is.physics.water(x, z) - 0.12 : is.ground.land(x, z); }
    p.yaw = board >= 0 ? 0 : is.heroes[w].heading;
    placed++;
    hands.fly(o, p.x, p.y, p.z, 0.45, () => {
      settle(p);
      keep(p);
      sound.play(p.wet ? 'splash' : 'boop', { x: p.x, z: p.z, gain: 0.6 });
      perform(p);
      is.events.emit('placed', { kind: p.made.kind, x: p.x, z: p.z, who: w, water: p.wet, shelf: board >= 0 });
    }, 1, p.yaw);
  };
  hands.onDrop = (o, w, x, z) => { if (o.kind === 'made') down(o, w, x, z, -1); };
  hands.places.push({
    id: 'shelf', at: LAWN.shelf, reach: 3.4, icon: 'gift', rank: 1,
    on: () => freeBoard() >= 0,
    fits: (o) => o.kind === 'made' && !isBig((o.tag as Piece).made.kind) && (o.tag as Piece).statue === null,
    got: (o, w) => { const i = freeBoard(); if (i >= 0) down(o, w, 0, 0, i); else hands.onDrop(o, w, LAWN.shelf.x, LAWN.shelf.z + 2.2); },
  });

  lawns.set(is, {
    list: pieces,
    get placed() { return placed; },
    nearest: (w) => {
      const h = is.heroes[w].pos;
      let best: Piece | null = null, bd = 1e9;
      for (const p of pieces) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (!p.held && p.statue !== w && d < bd) { bd = d; best = p; } }
      return best;
    },
    lift: (p, w) => lift(p as Piece, w),
    showOff: (p) => perform(p as Piece),
  });

  return {
    id: 'lawn',
    update(dt) {
      if (waiting.length && is.party.on && (arrive -= dt) < 0) {
        let near = false;
        for (let k = 0; k < 2; k++) { const h = is.heroes[WHO[k]!].pos; if (Math.hypot(h.x - LAWN.shelf.x, h.z - LAWN.shelf.z) < 13) near = true; }
        if (near) {
          const m = waiting.shift()!;
          add(m, false);
          seen = Math.max(seen, m.id);
          is.save.set('lawn:seen', seen);
          arrive = 0.7;
        }
      }
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i]!;
        if (p.held) continue;
        if (p.wet) {
          p.slot.put(p.x, is.physics.water(p.x, p.z) - 0.12, p.z, p.yaw + Math.sin(is.time * 0.5 + i) * 0.3, 1, 1, Math.sin(is.time * 1.3 + i) * 0.05, Math.sin(is.time * 1.1 + i) * 0.07);
          continue;
        }
        if (p.show <= 0) continue;
        p.show -= dt;
        p.t += dt;
        const calm = is.reduced ? 0.4 : 1;
        if (p.show <= 0) { p.slot.put(p.x, p.y, p.z, p.yaw, 1, 1, 0, 0); continue; }
        if (DRIVES.test(p.made.kind) && !p.statue && p.board < 0) {
          // A lap of honour round the place where it stands, back to where it began.
          const k = p.t / LAP, a = k * k * (3 - 2 * k) * Math.PI * 2, r = 1.1, x = p.x + (Math.cos(p.yaw) * (1 - Math.cos(a)) + Math.sin(p.yaw) * Math.sin(a)) * r, z = p.z + (-Math.sin(p.yaw) * (1 - Math.cos(a)) + Math.cos(p.yaw) * Math.sin(a)) * r;
          p.slot.put(x, is.ground.land(x, z) + Math.abs(Math.sin(p.t * 11)) * 0.03, z, p.yaw + a, 1, 1, 0, -0.06 * Math.sin(a / 2));
        } else {
          const e = Math.min(1, p.show), b = Math.abs(Math.sin(p.t * 5)) * 0.28 * e * calm;
          p.slot.put(p.x, p.y + b, p.z, p.yaw + Math.sin(p.t * 3) * 0.35 * e * calm, 1, 1 + Math.sin(p.t * 10) * 0.06 * e * calm, 0, 0);
        }
      }
    },
    state: () => ({ pieces: pieces.map((p) => [p.made.kind, +p.x.toFixed(1), +p.z.toFixed(1), p.board, p.wet]), waiting: waiting.length, placed, looked }),
  };
};

export interface LawnApi {
  readonly list: readonly { made: Made; x: number; z: number; statue: Who | null }[];
  readonly placed: number;
  nearest(w: Who): { x: number; z: number; y: number } | null;
  lift(p: unknown, w: Who): void;
  showOff(p: unknown): void;
}
const lawns = new WeakMap<Island, LawnApi>();
export const lawnOf = (is: Island): LawnApi => lawns.get(is)!;
