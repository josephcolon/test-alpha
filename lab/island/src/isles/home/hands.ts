/**
 * What the heroes carry about at home: strawberries in a basket, an egg, a cake for the lawn, a
 * garland for the house. Things are taken with take(); whoever stands near a place that wants one of
 * them gets a button for it, and food may always be nibbled. So everything that is grown or made
 * can go to everything that likes it.
 */
import { Vector3 } from 'three';
import { WHO, other, type Who } from '../../core/types.ts';
import type { Island, Toy } from '../../island.ts';
import { aboard } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { poolOf, type Shape, type Slot } from './pool.ts';

addIcon('nibble', '<path d="M32 58C15 58 7 45 9 32c2-12 13-15 23-10 10-5 21-2 23 10 2 13-6 26-23 26z" fill="#ff6f61"/><path d="M32 22c0-8 3-13 9-15" stroke="#6fcb70" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M62 20a9 9 0 0 0-9 8 8 8 0 0 0-7 9 8 8 0 0 0 4 11l14 2z" fill="#fffaf0"/>');
addIcon('gift', '<rect x="9" y="26" width="46" height="32" rx="6" fill="#ff9fc4"/><rect x="5" y="19" width="54" height="13" rx="5" fill="#ffb9d6"/><path d="M27 19h10v39H27z" fill="#ffc94d"/><path d="M32 19C19 18 14 5 23 5c6 0 9 8 9 14zM32 19c13-1 18-14 9-14-6 0-9 8-9 14z" fill="#ffc94d"/>');
addIcon('putdown', '<ellipse cx="32" cy="54" rx="24" ry="6" fill="#8fdcb4"/><path d="M32 6v32M20 28l12 13 12-13" stroke="#ffa652" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');

/** Something that is carried. `kind` says what it is, `tag` whatever its owner wants to know again. */
export interface Held {
  kind: string;
  tag: unknown;
  slot: Slot;
  /** Fills both arms: nothing else is carried with it. */
  big: boolean;
  /** Half its height while it is carried. */
  low: number;
  size: number;
  /** @internal */ t: number;
  /** @internal */ x0: number;
  /** @internal */ y0: number;
  /** @internal */ z0: number;
}
export interface Place {
  id: string;
  /** Read all the time, so a friend may be one. */
  at: { x: number; z: number; y?: number };
  reach: number;
  icon: string;
  rank?: number;
  on?: () => boolean;
  fits: (o: Held, w: Who) => boolean;
  /** It is yours now: move the slot, or give it back with hands.free(). */
  got: (o: Held, w: Who) => void;
  /** Everything that fits at one go, instead of one thing at a time. */
  all?: boolean;
}

export const FOOD = ['strawberry', 'carrot', 'pumpkin', 'corn'];
const ROOM = 5, SMALL = 10, CORNERS = 420;
const seat = new Vector3();

export class Hands {
  readonly held: Record<Who, Held[]> = { truck: [], unicorn: [] };
  readonly places: Place[] = [];
  /** Handles the button "put it down here" for big things. */
  onDrop: (o: Held, w: Who, x: number, z: number) => void = () => {};
  private readonly spare: Slot[] = [];
  private readonly near: Record<Who, Place | null> = { truck: null, unicorn: null };
  private readonly is: Island;

  constructor(is: Island) {
    this.is = is;
    const pool = poolOf(is), { interact } = is;
    for (let i = 0; i < SMALL; i++) this.spare.push(pool.slot(CORNERS));
    for (const w of WHO) {
      interact.addVerb({ id: 'give', who: w, rank: 1.75, icon: () => this.near[w]?.icon ?? 'gift', can: () => this.near[w] !== null && !this.is.heroes[w].carried, run: () => this.give(w) });
      interact.addVerb({ id: 'nibble', who: w, rank: 0.3, icon: 'nibble', can: () => !aboard[w] && this.food(w) !== null, run: () => this.nibble(w) });
      interact.addVerb({ id: 'drop', who: w, rank: 1.45, icon: 'putdown', can: () => !aboard[w] && this.held[w][0]?.big === true, run: () => this.drop(w) });
    }
  }

  /** Whether there is room for one more. */
  free(w: Who, big = false): boolean {
    const h = this.held[w];
    return !this.is.heroes[w].mount && (big ? h.length === 0 : h.length < ROOM && !h[0]?.big && this.spare.length > 0);
  }

  /** A small thing hops up from (x, y, z). Null when there is no room. */
  take(w: Who, kind: string, shape: Shape, tint: number, x: number, y: number, z: number, o: { tag?: unknown; size?: number; low?: number } = {}): Held | null {
    if (!this.free(w)) return null;
    const slot = this.spare.pop()!, size = o.size ?? 0.8;
    slot.wear(shape, tint);
    slot.put(x, y, z, this.is.heroes[w].heading, size, 1, 0, 0);
    return this.up(w, { kind, tag: o.tag ?? null, slot, big: false, low: o.low ?? 0.1, size, t: 0, x0: x, y0: y, z0: z });
  }

  /** A big thing with a slot of its own. */
  hug(w: Who, kind: string, tag: unknown, slot: Slot, low = 0.1, size = slot.size): Held | null {
    return this.free(w, true) ? this.up(w, { kind, tag, slot, big: true, low, size, t: 0, x0: slot.x, y0: slot.y, z0: slot.z }) : null;
  }

  /** Both arms free for something big: small things hop over to the friend, a big one is put down. */
  clear(w: Who): void {
    const mine = this.held[w], o = other(w);
    if (mine[0]?.big) { this.drop(w); return; }
    for (const h of mine.splice(0)) {
      if (!this.free(o)) { this.release(h); continue; }
      Object.assign(h, { t: 0, x0: h.slot.x, y0: h.slot.y, z0: h.slot.z });
      this.held[o].push(h);
    }
  }

  private up(w: Who, h: Held): Held {
    this.held[w].push(h);
    this.is.heroes[w].jolt(w === 'truck' ? 1.2 : -1.2, 0, 0.6);
    this.is.sound.play('pop', { x: h.x0, z: h.z0, pitch: 0.9 + this.held[w].length * 0.1 });
    return h;
  }

  /** The slot of a small thing goes back into the box. */
  release(o: Held): void {
    if (o.big) return;
    o.slot.wear(null);
    o.slot.put(0, -50, 0);
    this.spare.push(o.slot);
  }

  carries(w: Who, kind: string): boolean {
    return this.held[w].some((o) => o.kind === kind);
  }

  private give(w: Who): void {
    const p = this.near[w], h = this.held[w];
    if (!p) return;
    this.is.heroes[w].face(p.at.x, p.at.z, 1);
    this.is.heroes[w].jolt(w === 'truck' ? -1.2 : 1.2);
    let n = 0;
    for (let i = h.length - 1; i >= 0; i--) {
      const o = h[i]!;
      if (!p.fits(o, w)) continue;
      h.splice(i, 1);
      this.is.tasks.after(n++ * 0.22, () => p.got(o, w));
      if (!p.all) break;
    }
  }

  /** Give right away, for a tap on a wish. False when nothing fits or the place is too far. */
  giveTo(w: Who, id: string): boolean {
    const p = this.places.find((q) => q.id === id), pos = this.is.heroes[w].pos;
    if (!p || !this.held[w].some((o) => p.fits(o, w)) || Math.hypot(p.at.x - pos.x, p.at.z - pos.z) > p.reach + 1) return false;
    this.near[w] = p;
    this.give(w);
    return true;
  }

  private food(w: Who): Held | null {
    for (const o of this.held[w]) if (FOOD.includes(o.kind)) return o;
    return null;
  }

  private nibble(w: Who): void {
    const o = this.food(w), { is } = this, h = is.heroes[w];
    if (!o) return;
    this.held[w].splice(this.held[w].indexOf(o), 1);
    const y = h.pos.y + 1.6, x = h.pos.x + h.fx * 1.5, z = h.pos.z + h.fz * 1.5;
    this.fly(o, x, y, z, 0.35, () => {
      for (let i = 0; i < 3; i++) is.tasks.after(i * 0.2, () => {
        is.sound.play('knock', { x, z, gain: 0.5, pitch: 1.5 + i * 0.2 });
        is.fx.burst('dot', x, y, z, { n: 5, color: [0xff8a7a, 0xffe28a], size: 0.12, out: 1, up: 1.2, fall: 0.8, life: 0.5 });
        o.slot.put(x, y, z, o.slot.yaw, o.size * (0.7 - i * 0.25));
      });
      is.tasks.after(0.6, () => { this.release(o); h.cheer(); });
    });
  }

  private drop(w: Who): void {
    const { is } = this, h = is.heroes[w], o = this.held[w][0];
    if (!o?.big) return;
    const spot = { x: 0, z: 0 };
    // In front of the hero, or as near to that as there is room.
    is.ground.nearestOpen(h.pos.x + h.fx * 2.7, h.pos.z + h.fz * 2.7, 0.6, spot);
    this.held[w].length = 0;
    this.onDrop(o, w, spot.x, spot.z);
  }

  /** In a little arc to a place, then something happens. */
  fly(o: { slot: Slot }, x: number, y: number, z: number, sec: number, then: (() => void) | null = null, size = o.slot.size, yaw = o.slot.yaw): void {
    const { slot } = o, x0 = slot.x, y0 = slot.y, z0 = slot.z, s0 = slot.size, w0 = slot.yaw;
    this.is.tasks.tween(sec, (k) => slot.put(x0 + (x - x0) * k, y0 + (y - y0) * k + Math.sin(k * Math.PI) * 1.1, z0 + (z - z0) * k, w0 + (yaw - w0) * k, s0 + (size - s0) * k, 1, 0, 0), then);
  }

  update(dt: number): void {
    const { is } = this;
    for (let k = 0; k < 2; k++) {
      const w = WHO[k]!, h = is.heroes[w], list = this.held[w];
      this.near[w] = null;
      if (!list.length) continue;
      let best = 1e9;
      for (let i = 0; i < this.places.length; i++) {
        const p = this.places[i]!, d = Math.hypot(p.at.x - h.pos.x, p.at.z - h.pos.z) - (p.rank ?? 0);
        if (d + (p.rank ?? 0) > p.reach || d >= best || (p.on && !p.on())) continue;
        for (let j = 0; j < list.length; j++) if (p.fits(list[j]!, w)) { best = d; this.near[w] = p; break; }
      }
      const s = w === 'truck' ? h.slot.bed! : h.slot.back!;
      h.rig.root.updateWorldMatrix(false, true);
      s.getWorldPosition(seat);
      const up = h.part.load?.visible ? 0.4 : 0;
      for (let i = 0; i < list.length; i++) {
        const o = list[i]!;
        o.t = Math.min(1, o.t + dt * 2.2);
        // Two rows in the bed; a little heap on her back.
        const row = i % 2 ? 1 : -1, side = list.length === 1 ? 0 : row * (w === 'truck' ? 0.34 : 0.26), along = o.big || w === 'unicorn' ? 0 : 0.4 - (i >> 1) * 0.42, high = w === 'truck' ? 0 : (i >> 1) * 0.3;
        const x = seat.x + h.fz * side + h.fx * along, y = seat.y + o.low + high + up, z = seat.z - h.fx * side + h.fz * along, e = o.t * o.t * (3 - 2 * o.t);
        o.slot.put(o.x0 + (x - o.x0) * e, o.y0 + (y - o.y0) * e + Math.sin(e * Math.PI) * 1.1, o.z0 + (z - o.z0) * e, h.heading, o.size * (1 - 0.15 * e), 1, 0, 0);
      }
    }
  }
}

const all = new WeakMap<Island, Hands>();
export function handsOf(is: Island): Hands {
  let h = all.get(is);
  if (!h) all.set(is, (h = new Hands(is)));
  return h;
}
export const installHands = (is: Island): Toy => {
  const h = handsOf(is);
  return { id: 'hands', update: (dt) => h.update(dt), state: () => ({ truck: h.held.truck.map((o) => o.kind), unicorn: h.held.unicorn.map((o) => o.kind) }) };
};
