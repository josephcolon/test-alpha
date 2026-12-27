/**
 * Hauling. Everything that grows, is shorn, ground or baked on the farm is a real loose thing. The
 * truck takes it into its bed, the unicorn lifts it with her magic and it floats after her like a
 * balloon. Whoever is near something that wants it (hopper, wagon, hungry animal) can hand it over.
 */
import { Vector3 } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import type { Body } from '../../play/physics.ts';
import { aboard } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { goodModels, type Good } from './goodsmodels.ts';
import { farmOf, type Taker } from './hub.ts';

export type { Good };
/** idle: in the box. free: lies about. held: in a bed or on magic. fly: in the air. kept: some taker owns it. */
type Where = 'idle' | 'free' | 'held' | 'fly' | 'kept';
export interface Cargo { kind: Good; body: Body; /** Colour of its own, or 0 for what is natural. */ hex: number; where: Where; by: Who | null; age: number; /** Counts its flights: only the last one lands. */ trip: number }

/** How it looks by nature, how many there may be, and how it rolls. `bulk` is the room it takes. */
const KINDS: Record<Good, { hex: number; max: number; r: number; shape: 'ball' | 'barrel' | 'wobble'; mass: number; bulk: number }> = {
  carrot: { hex: 0xff9d4d, max: 9, r: 0.36, shape: 'ball', mass: 0.5, bulk: 1 },
  pumpkin: { hex: 0xffa64a, max: 7, r: 0.46, shape: 'ball', mass: 0.9, bulk: 1 },
  corn: { hex: 0xffd95e, max: 8, r: 0.34, shape: 'ball', mass: 0.5, bulk: 1 },
  sunflower: { hex: 0xffcf3f, max: 7, r: 0.36, shape: 'wobble', mass: 0.4, bulk: 1 },
  wheat: { hex: 0xf3cf6a, max: 9, r: 0.4, shape: 'wobble', mass: 0.4, bulk: 1 },
  apple: { hex: 0xff7a6b, max: 8, r: 0.36, shape: 'ball', mass: 0.5, bulk: 1 },
  yarn: { hex: 0xfff6ea, max: 9, r: 0.43, shape: 'ball', mass: 0.4, bulk: 1 },
  sack: { hex: 0xfff3dc, max: 7, r: 0.42, shape: 'wobble', mass: 1.1, bulk: 1 },
  pie: { hex: 0xff9a7a, max: 5, r: 0.4, shape: 'wobble', mass: 0.6, bulk: 1 },
  hay: { hex: 0xffffff, max: 8, r: 0.64, shape: 'barrel', mass: 1.3, bulk: 2 },
  giant: { hex: 0xffa64a, max: 1, r: 1.3, shape: 'ball', mass: 3.2, bulk: 99 },
};
export const natural = (k: Good): number => KINDS[k].hex;
export const isGood = (k: unknown): k is Good => typeof k === 'string' && Object.prototype.hasOwnProperty.call(KINDS, k);

/** Room in the bed and on the magic. */
const ROOM: Record<Who, number> = { truck: 5, unicorn: 3 };
const REACH = 2.7;
/** Where things lie in the bed: across, up, along. */
const BED = [[-0.36, 0.3, 0.3], [0.36, 0.3, 0.3], [-0.36, 0.3, -0.42], [0.36, 0.3, -0.42], [0, 0.86, -0.06]] as const;
const v = new Vector3(), p = { x: 0, y: 0, z: 0 }, spot = { x: 0, z: 0 };

addIcon('lift', '<path d="M10 40h44l-5 16H15z" fill="#7cc8ee"/><path d="M8 36h48a3 3 0 0 1 0 7H8a3 3 0 0 1 0-7z" fill="#5fa9d6"/><circle cx="32" cy="26" r="10" fill="#ffa64a"/><path d="M32 17c-1-5 2-8 6-9" stroke="#7cc46a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="m14 20 6-8 6 8M38 20" stroke="#55b276" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
addIcon('putdown', '<path d="M6 52h52" stroke="#b98a5c" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="38" r="11" fill="#ffa64a"/><path d="M32 6v13M25 14l7 8 7-8" stroke="#55b276" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');

export class Goods {
  readonly all: Cargo[] = [];
  readonly carried: Record<Who, Cargo[]> = { truck: [], unicorn: [] };
  /** Just put something down: do not offer to pick it up again at once. */
  private readonly rest: Record<Who, number> = { truck: 0, unicorn: 0 };
  private readonly is: Island;
  private thread = 0;

  constructor(is: Island) {
    this.is = is;
    for (const kind of Object.keys(KINDS) as Good[]) {
      const k = KINDS[kind];
      is.props.define('good-' + kind, goodModels[kind](), { r: k.r, shape: k.shape, mass: k.mass, bounce: 0.35, sink: 0.4 }, k.max);
      for (let i = 0; i < k.max; i++) {
        const body = is.props.spawn('good-' + kind, { id: `${kind}-${i}`, x: 0, z: 0 });
        body.on = false;
        this.all.push({ kind, body, hex: 0, where: 'idle', by: null, age: 0, trip: 0 });
      }
    }
    for (const w of WHO) this.verbs(w);
  }

  // ---- Making and taking away ----

  /** A new thing in the world, lying at (x, z). When all of its kind are out, the oldest forgotten one comes instead. */
  make(kind: Good, x: number, z: number, hex = 0, y: number | null = null): Cargo | null {
    let c: Cargo | null = null;
    for (const o of this.all) if (o.kind === kind && o.where === 'idle') { c = o; break; }
    if (!c) for (const o of this.all) if (o.kind === kind && o.where === 'free' && (!c || o.age > c.age)) c = o;
    if (!c) return null;
    const b = c.body;
    c.hex = hex;
    c.where = 'free';
    c.by = null;
    c.age = 0;
    b.on = true;
    b.held = false;
    b.x = x;
    b.z = z;
    b.y = y ?? this.is.ground.height(x, z) + b.r + 0.05;
    b.vx = b.vy = b.vz = 0;
    this.tint(c, hex);
    this.is.save.touch();
    return c;
  }

  tint(c: Cargo, hex: number): void {
    c.hex = hex;
    this.is.props.tint(c.body, hex || KINDS[c.kind].hex);
  }

  colour(c: Cargo): number {
    return c.hex || KINDS[c.kind].hex;
  }

  /** Used up: back into the box. */
  gone(c: Cargo): void {
    this.loose(c);
    c.where = 'idle';
    c.body.on = false;
    c.body.held = false;
    this.is.save.touch();
  }

  /** A taker owns it from now on and moves it itself. */
  keep(c: Cargo): void {
    this.loose(c);
    c.where = 'kept';
    c.body.held = true;
  }

  /** It is a free loose thing again, with a little push. */
  free(c: Cargo, vx = 0, vy = 0, vz = 0): void {
    this.loose(c);
    c.where = 'free';
    c.age = 0;
    const b = c.body;
    b.held = false;
    b.vx = vx;
    b.vy = vy;
    b.vz = vz;
  }

  private loose(c: Cargo): void {
    if (!c.by) return;
    const l = this.carried[c.by], i = l.indexOf(c);
    if (i >= 0) l.splice(i, 1);
    c.by = null;
  }

  /** Through the air in an arc to wherever `to` says, also when that moves. */
  fly(c: Cargo, to: (o: typeof p) => void, then: () => void, sec = 0.55): void {
    this.loose(c);
    const b = c.body, x = b.x, y = b.y, z = b.z, trip = ++c.trip;
    c.where = 'fly';
    b.held = true;
    b.vx = b.vy = b.vz = 0;
    this.is.tasks.tween(sec, (k) => {
      if (c.trip !== trip) return;
      to(p);
      const high = 1.1 + Math.hypot(p.x - x, p.z - z) * 0.14;
      b.x = x + (p.x - x) * k;
      b.z = z + (p.z - z) * k;
      b.y = y + (p.y - y) * k + Math.sin(k * Math.PI) * high;
    }, () => { if (c.trip === trip) then(); });
  }

  // ---- Finding ----

  /** The nearest thing that lies about and fits. */
  nearest(x: number, z: number, r: number, fits: ((c: Cargo) => boolean) | null = null): Cargo | null {
    let best: Cargo | null = null, bd = r;
    for (let i = 0; i < this.all.length; i++) {
      const c = this.all[i]!;
      if (c.where !== 'free' || (fits && !fits(c))) continue;
      const d = Math.hypot(c.body.x - x, c.body.z - z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  /** A story is on its way to somebody with what they carry: a quick second press does not drop it. */
  holds = false;
  count(kind: Good): number {
    let n = 0;
    for (const c of this.all) if (c.kind === kind && c.where !== 'idle') n++;
    return n;
  }

  bulk(w: Who): number {
    let n = 0;
    for (let i = 0; i < this.carried[w].length; i++) n += KINDS[this.carried[w][i]!.kind].bulk;
    return n;
  }

  fits(w: Who, kind: Good): boolean {
    return this.bulk(w) + KINDS[kind].bulk <= ROOM[w] && !(w === 'truck' && this.is.heroes.truck.part.load?.visible);
  }

  // ---- Up and down ----

  /** One thing goes into the bed or rises on her magic. */
  pick(w: Who, c: Cargo): boolean {
    if (!this.fits(w, c.kind) || (c.where !== 'free' && c.where !== 'kept')) return false;
    const { is } = this, h = is.heroes[w], list = this.carried[w];
    const n = list.length;
    this.fly(c, (o) => this.seat(w, n, o), () => {
      if (c.where !== 'fly') return;
      c.where = 'held';
      h.jolt(0, 0, 1.1);
      is.sound.play(w === 'truck' ? 'boop' : 'plip', { x: h.pos.x, z: h.pos.z, pitch: 0.9 + n * 0.15 });
    }, 0.45);
    c.by = w;
    list.push(c);
    is.sound.play('pop', { x: c.body.x, z: c.body.z, pitch: 0.9 + n * 0.12, gain: 0.7 });
    is.fx.burst('star', c.body.x, c.body.y, c.body.z, { n: 4, color: w === 'truck' ? 0xffd86e : 0xff9fc4, size: 0.16, out: 1, up: 1.4, fall: 0.2, life: 0.7 });
    return true;
  }

  /** Everything near by, one after the other. */
  private gather(w: Who): void {
    const h = this.is.heroes[w];
    for (let i = 0; i < ROOM[w]; i++) this.is.tasks.after(i * 0.14, () => {
      const c = this.nearest(h.pos.x, h.pos.z, REACH + 0.8, (q) => this.fits(w, q.kind));
      if (c) this.pick(w, c);
    });
  }

  /** The load goes down in front of the unicorn, or slides off behind the truck. */
  drop(w: Who): void {
    const { is } = this, h = is.heroes[w], back = w === 'truck' ? -1 : 1, list = [...this.carried[w]];
    this.rest[w] = 1.6;
    list.forEach((c, i) => is.tasks.after(i * 0.1, () => {
      if (c.by !== w) return;
      const side = (i % 2 ? 1 : -1) * 0.45 * Math.ceil(i / 2), d = back * (2.4 + (i > 2 ? 0.9 : 0));
      is.ground.nearestOpen(h.pos.x + h.fx * d + h.fz * side * 1.6, h.pos.z + h.fz * d - h.fx * side * 1.6, c.body.r, spot);
      const x = spot.x, z = spot.z;
      this.fly(c, (o) => { o.x = x; o.z = z; o.y = is.ground.height(x, z) + c.body.r; }, () => { this.free(c); is.sound.play('boop', { x, z, pitch: 1.1, gain: 0.5 }); }, 0.42);
    }));
    is.save.touch();
  }

  /** Who near this hero would like something of what it carries? */
  taker(w: Who): Taker | null {
    const h = this.is.heroes[w], list = this.carried[w];
    if (!list.length) return null;
    let best: Taker | null = null, bd = 1e9;
    for (const t of farmOf(this.is).takers) {
      const d = Math.hypot(t.x - h.pos.x, t.z - h.pos.z);
      if (d > t.reach || d > bd) continue;
      for (let i = 0; i < list.length; i++) if (t.wants(list[i]!)) { best = t; bd = d; break; }
    }
    return best;
  }

  /** Hand over whatever it wants, one after the other. */
  give(w: Who, t: Taker): void {
    const { is } = this, h = is.heroes[w];
    h.gaze(t.x, t.z, 1.5);
    let n = 0;
    for (const c of [...this.carried[w]]) {
      if (!t.wants(c)) continue;
      is.tasks.after(n++ * 0.28, () => { if (c.by === w && t.wants(c)) this.send(c, t, w); });
    }
    is.save.touch();
  }

  /** From wherever it is into the mouth of a taker. */
  send(c: Cargo, t: Taker, w: Who | null): void {
    this.is.sound.play('whoosh', { x: t.x, z: t.z, gain: 0.35, pitch: 1.5 });
    this.fly(c, (o) => t.mouth(o), () => t.take(c, w));
  }

  /** Never more than one button; which one, is decided by the ranks. */
  private verbs(w: Who): void {
    const { is } = this, { interact } = is, h = is.heroes[w];
    let to: Taker | null = null;
    interact.addVerb({ id: 'give', who: w, rank: 2.2, icon: () => to?.icon ?? 'putdown', can: () => !aboard[w] && (to = this.taker(w)) !== null, run: () => { if (to) this.give(w, to); } });
    interact.addVerb({
      id: 'lift', who: w, rank: 1.3, icon: 'lift',
      can: () => !aboard[w] && this.rest[w] <= 0 && this.nearest(h.pos.x, h.pos.z, REACH, (c) => this.fits(w, c.kind)) !== null,
      run: () => this.gather(w),
    });
    interact.addVerb({ id: 'putdown', who: w, rank: 0.75, icon: 'putdown', can: () => !aboard[w] && !this.holds && this.carried[w].length > 0, run: () => this.drop(w) });
  }

  // ---- Every step ----

  /** Where the n-th thing of a hero belongs. */
  private seat(w: Who, n: number, o: typeof p): void {
    const h = this.is.heroes[w];
    if (w === 'truck') {
      const s = BED[Math.min(n, 4)]!, b = h.slot.bed!;
      h.rig.root.updateWorldMatrix(false, true);
      v.set(s[0], s[1], s[2]);
      b.localToWorld(v);
      o.x = v.x;
      o.y = v.y;
      o.z = v.z;
      return;
    }
    const t = this.is.time, back = 1.9 + n * 0.95, sway = Math.sin(t * 1.3 + n * 1.7) * 0.35;
    o.x = h.pos.x - h.fx * back + h.fz * sway;
    o.z = h.pos.z - h.fz * back - h.fx * sway;
    o.y = h.pos.y + 1.7 + n * 0.12 + Math.sin(t * 2 + n) * 0.14;
  }

  update(dt: number): void {
    const { is } = this;
    for (let k = 0; k < 2; k++) {
      const w = WHO[k]!, h = is.heroes[w], list = this.carried[w];
      this.rest[w] = Math.max(0, this.rest[w] - dt);
      for (let i = 0; i < list.length; i++) {
        const c = list[i]!, b = c.body;
        if (c.where !== 'held') continue;
        this.seat(w, i, p);
        if (w === 'truck') { b.x = p.x; b.y = p.y; b.z = p.z; } else {
          b.x = damp(b.x, p.x, 6 - i, dt);
          b.y = damp(b.y, p.y, 5, dt);
          b.z = damp(b.z, p.z, 6 - i, dt);
        }
      }
      // A tap on something that lies about means: take it. She goes there, and up it comes.
      if (h.going && !h.busy && !aboard[w] && !is.folk.onErrand(w) && is.party.steered(w)) {
        const c = this.nearest(h.goalX, h.goalZ, 0.6);
        if (c && Math.hypot(h.pos.x - c.body.x, h.pos.z - c.body.z) < 2.3 && this.fits(w, c.kind)) { h.halt(); this.pick(w, c); }
      }
    }
    this.thread += dt;
    const draw = this.thread > 0.07;
    if (draw) this.thread = 0;
    for (let i = 0; i < this.all.length; i++) {
      const c = this.all[i]!, b = c.body;
      if (c.where !== 'free') continue;
      c.age += dt;
      // A rolling ball of yarn leaves its thread behind.
      if (draw && c.kind === 'yarn' && b.grounded && !b.wet && Math.hypot(b.vx, b.vz) > 0.5) is.dye.dab(b.x, b.z, 0.3, this.colour(c), 0.9);
    }
  }

  // ---- Kept for the next visit ----

  save(): unknown {
    const out: unknown[] = [];
    for (const c of this.all) {
      if (c.where === 'idle' || c.where === 'kept') continue;
      const h = c.by ? this.is.heroes[c.by].pos : c.body;
      out.push([c.kind, +clamp(h.x, -46, 46).toFixed(1), +clamp(h.z, -34, 34).toFixed(1), c.hex]);
    }
    return out;
  }

  load(raw: unknown): boolean {
    if (!Array.isArray(raw)) return false;
    for (const r of raw.slice(0, 90)) {
      if (!Array.isArray(r) || !isGood(r[0]) || !Number.isFinite(r[1]) || !Number.isFinite(r[2])) continue;
      this.is.ground.nearestOpen(r[1] as number, r[2] as number, 0.6, spot);
      if (this.count(r[0]) < KINDS[r[0]].max) this.make(r[0], spot.x, spot.z, Number.isInteger(r[3]) ? (r[3] as number) & 0xffffff : 0);
    }
    return true;
  }

  state(): unknown {
    const out: Record<string, number> = {};
    for (const c of this.all) if (c.where !== 'idle') out[c.kind] = (out[c.kind] ?? 0) + 1;
    return { out, truck: this.carried.truck.map((c) => c.kind), unicorn: this.carried.unicorn.map((c) => c.kind) };
  }
}

export const installGoods: InstallToy = (is) => {
  const farm = farmOf(is), g = (farm.goods = new Goods(is));
  if (!g.load(is.save.get<unknown>('goods', null))) {
    // The first visit: a few things to stumble over.
    for (const [x, z] of [[-21.6, -5.8], [-22.4, -7.6], [16.6, 6], [21.8, 3.8]] as const) g.make('hay', x, z);
    g.make('pumpkin', 0.2, 2.6);
    g.make('apple', 0.2, 3.4);
  }
  is.save.onWrite(() => is.save.set('goods', g.save()));
  return { id: 'goods', update: (dt) => g.update(dt), state: () => g.state() };
};
