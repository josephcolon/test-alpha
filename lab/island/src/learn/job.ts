/**
 * A few things to carry and places to bring them to: the workings behind every ready ask in asks.ts.
 * Things are picked up with the big button or a tap, ride in the truck's bed or on the unicorn's back
 * and hop to their place by themselves once their hero is there. A thing at the wrong place hops back
 * with a soft boing. Nothing can be lost, and it all goes away quietly when it is finished and nobody
 * looks any more.
 */
import { Vector3, type Mesh } from 'three';
import { easeInOut } from '../core/math.ts';
import { WHO, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Spot } from '../isles/types.ts';
import { leads } from '../life/stand.ts';
import type { Goal } from '../life/wishes.ts';
import type { Thing } from '../play/interact.ts';
import { toyMat, type Builder } from '../render/toy.ts';
import { addIcon } from '../ui/icons.ts';
import type { Collider } from '../world/ground.ts';
import { Pieces, type Form, type Piece } from './pieces.ts';

addIcon('lift', '<rect x="12" y="28" width="40" height="30" rx="7" fill="#ffc98a"/><path d="M28 28h8v30h-8z" fill="#ff9f8f"/><path d="M32 22V6M23 14l9-9 9 9" stroke="#6fcb70" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');
addIcon('unload', '<rect x="12" y="4" width="40" height="28" rx="7" fill="#ffc98a"/><path d="M28 4h8v28h-8z" fill="#ff9f8f"/><path d="M32 37v14M23 45l9 9 9-9" stroke="#6fcb70" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');

export interface Cargo {
  piece: Piece;
  /** Where it lies while nobody wants it. */
  x: number;
  z: number;
  /** Half its height, to stand on the ground. */
  low: number;
  height: number;
  state: 'lies' | 'rides' | 'flies' | 'home';
  by: Who | null;
  thing: Thing;
  /** Anything the ask wants to know again: a letter, a colour, a load. */
  tag: string;
}
export interface Goalpost {
  x: number;
  z: number;
  /** Does this belong here? */
  fits: (c: Cargo) => boolean;
  /** Where the next one goes: point and turn. */
  place: (c: Cargo, out: { x: number; y: number; z: number; yaw: number; tilt: number; size: number }) => void;
  /** It has arrived. */
  got: (c: Cargo) => void;
  /** It did not belong here. */
  wrong?: () => void;
  thing: Thing;
}
export interface CargoSpec { form: Form; cell: number; at: Spot; low: number; height: number; tag?: string }
/** Only looked at: signs, letters on a board. */
export interface SignSpec { form: Form; cell: number }

const ROOM: Record<Who, number> = { truck: 5, unicorn: 3 };
const seat = new Vector3(), to = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, size: 1 };
/** Seconds a finished thing stays, at least. */
const STAYS = 40;

export class Job {
  readonly pieces: Pieces;
  readonly signs: Piece[];
  readonly cargo: Cargo[] = [];
  readonly posts: Goalpost[] = [];
  /** Nothing went wrong and nobody needed help. */
  clean = true;
  done = false;
  /** The hero that did most of it. */
  by: Who;
  private readonly is: Island;
  private readonly model: Mesh | null;
  private readonly stones: Collider[] = [];
  private age = 0;
  gone = false;

  /** `model` is everything that only stands there; it rises from the ground at `at`. */
  constructor(is: Island, by: Who, at: Spot, model: Builder | null, cargo: readonly CargoSpec[], signs: readonly SignSpec[]) {
    this.is = is;
    this.by = by;
    this.pieces = new Pieces([...cargo, ...signs]);
    is.scene.add(this.pieces.mesh);
    this.signs = this.pieces.list.slice(cargo.length);
    this.model = model ? model.mesh(toyMat) : null;
    if (this.model) {
      const m = this.model;
      m.position.set(at.x, is.ground.height(at.x, at.z), at.z);
      m.scale.setScalar(0.01);
      is.scene.add(m);
      is.tasks.tween(0.6, (k) => m.scale.setScalar(0.01 + 0.99 * k));
      is.fx.burst('star', at.x, m.position.y + 0.8, at.z, { n: 8, color: [0xffe28a, 0xffffff], size: 0.2, out: 2, up: 2.4, fall: 0.2, life: 1 });
    }
    cargo.forEach((c, i) => this.lay(c, this.pieces.list[i]!, i));
    is.sound.play('pop');
  }

  private lay(spec: CargoSpec, piece: Piece, i: number): void {
    const { is } = this, { x, z } = spec.at, y = is.ground.height(x, z) + spec.low;
    const act = {
      icon: 'lift',
      can: (w: Who): boolean => c.state === 'lies' && !is.heroes[w].carried && !is.heroes[w].mount && this.load(w) < ROOM[w],
      run: (w: Who): void => this.pick(c, w),
    };
    const c: Cargo = {
      piece, x, z, low: spec.low, height: spec.height, state: 'flies', by: null, tag: spec.tag ?? '',
      thing: is.interact.add({ id: 'cargo', x, y, z, size: Math.max(0.75, spec.height * 0.8), reach: 2.7, rank: 1.5, acts: { truck: act, unicorn: act } }),
    };
    this.cargo.push(c);
    piece.put(x, y, z, 0.3 - (i % 3) * 0.3, 0, 0.01);
    is.tasks.tween(0.5, (k) => piece.put(x, y + Math.sin(k * Math.PI) * 0.6, z, piece.yaw, 0, 0.01 + 0.99 * k), () => { c.state = 'lies'; });
  }

  /** A place to bring things to. */
  post(p: Omit<Goalpost, 'thing'>, o: { size?: number; y?: number; reach?: number; r?: number } = {}): Goalpost {
    const { is } = this, act = { icon: 'unload', can: (w: Who): boolean => !this.done && this.load(w) > 0, run: (w: Who): void => this.unload(w, g) };
    const g: Goalpost = { ...p, thing: is.interact.add({ id: 'post', x: p.x, y: is.ground.height(p.x, p.z) + (o.y ?? 0.8), z: p.z, size: o.size ?? 1.2, reach: o.reach ?? 3.1, rank: 1.6, acts: { truck: act, unicorn: act } }) };
    this.posts.push(g);
    if (o.r) {
      this.stones.push(is.ground.addCollider({ id: 'post', x: p.x, z: p.z, r: o.r, top: 1.5 }));
      is.ground.collidersChanged();
    }
    return g;
  }

  /** How many this hero carries. */
  load(w: Who): number {
    let n = 0;
    for (let i = 0; i < this.cargo.length; i++) if (this.cargo[i]!.state === 'rides' && this.cargo[i]!.by === w) n++;
    return n;
  }

  /** Up it goes. */
  pick(c: Cargo, w: Who): void {
    const { is } = this, { piece } = c, h = is.heroes[w], x0 = piece.x, y0 = piece.y, z0 = piece.z, high = this.load(w);
    if (c.state !== 'lies') return;
    this.by = w;
    c.state = 'flies';
    c.by = w;
    c.thing.on = false;
    h.face(c.x, c.z, 1);
    h.jolt(w === 'truck' ? 1.4 : -1.4, 0, 0.8);
    is.sound.play('pop', { x: x0, z: z0, pitch: 0.9 + high * 0.12 });
    is.tasks.tween(0.5, (k) => {
      this.seatOf(w, high, c.height);
      piece.put(x0 + (seat.x - x0) * k, y0 + (seat.y - y0) * k + Math.sin(k * Math.PI) * 1.3, z0 + (seat.z - z0) * k, h.heading, 0, 1 - 0.18 * k);
    }, () => {
      c.state = 'rides';
      h.jolt(0, 0, 1.2);
      is.sound.play('knock', { x: seat.x, z: seat.z, pitch: 1.1 });
    });
  }

  /** The place of the n-th thing on this hero, in `seat`. */
  private seatOf(w: Who, n: number, height: number): void {
    const h = this.is.heroes[w], s = w === 'truck' ? h.slot.bed! : h.slot.back!;
    h.rig.root.updateWorldMatrix(false, true);
    s.getWorldPosition(seat);
    // Two side by side in the bed, then the next layer; a tower on her back.
    const side = w === 'truck' ? (n % 2 ? 0.36 : -0.36) : 0, up = w === 'truck' ? n >> 1 : n;
    seat.x += h.fz * side;
    seat.z -= h.fx * side;
    seat.y += height * 0.82 * (up + 0.5) + (h.part.load?.visible ? 0.4 : 0);
  }

  /** Whatever belongs here hops to its place, one after the other; the rest goes back where it lay. */
  unload(w: Who, g: Goalpost): void {
    let n = 0;
    for (const c of this.cargo) if (c.state === 'rides' && c.by === w) this.deliver(c, g, n++ * 0.28);
    this.is.heroes[w].face(g.x, g.z, 1);
    this.is.heroes[w].jolt(w === 'truck' ? -1.6 : 1.4);
  }

  private deliver(c: Cargo, g: Goalpost, wait: number): void {
    const { is } = this, ok = g.fits(c), { piece } = c;
    c.state = 'flies';
    is.tasks.after(wait, () => {
      if (ok) g.place(c, to);
      const x0 = piece.x, y0 = piece.y, z0 = piece.z, t = ok ? { ...to } : { x: g.x, y: g.thing.y + 0.5, z: g.z, yaw: 0, tilt: 0, size: 0.9 };
      is.sound.play('whoosh', { x: x0, z: z0, gain: 0.4, pitch: 1.4 });
      this.fly(piece, x0, y0, z0, t, 0.55, () => {
        c.by = null;
        if (ok) {
          c.state = 'home';
          is.sound.play('knock', { x: t.x, z: t.z, pitch: 1.2 });
          is.fx.burst('star', t.x, t.y + 0.3, t.z, { n: 5, color: [0xffe28a, 0xffffff], size: 0.18, out: 1.4, up: 1.6, fall: 0.2, life: 0.8 });
          g.got(c);
          return;
        }
        // Not here: a boing, and it hops back to where it lay.
        this.clean = false;
        g.wrong?.();
        is.sound.play('boing', { x: g.x, z: g.z, gain: 0.6 });
        this.fly(piece, piece.x, piece.y, piece.z, { x: c.x, y: is.ground.height(c.x, c.z) + c.low, z: c.z, yaw: 0, tilt: 0, size: 1 }, 0.7, () => { c.state = 'lies'; c.thing.on = true; });
      });
    });
  }

  private fly(o: Piece, x0: number, y0: number, z0: number, t: { x: number; y: number; z: number; yaw: number; tilt: number; size: number }, sec: number, then: () => void): void {
    const yaw0 = o.yaw, size0 = o.size;
    this.is.tasks.tween(sec, (k) => o.put(x0 + (t.x - x0) * k, y0 + (t.y - y0) * k + Math.sin(k * Math.PI) * 1.4, z0 + (t.z - z0) * k, yaw0 + (t.yaw - yaw0) * k, t.tilt * k, size0 + (t.size - size0) * k), then, easeInOut);
  }

  /** What helps now: fetch the nearest thing that is still wanted and bring it. One tap for one thing, so that hauling three is three times the same. */
  goal(w: Who, o: Goal, want: (c: Cargo) => boolean): void {
    const { is } = this, h = is.heroes[w];
    const near = this.load(w) > 0 ? null : this.nearest(w, want);
    if (near) {
      is.folk.to(o, near.x, near.z, 2.3, near.thing.y);
      is.folk.face(o, near.x, near.z);
      o.then = (v) => {
        if (near.state !== 'lies' || is.heroes[v].mount) return;
        this.pick(near, v);
        is.folk.stay(v, 2.4);
        // And on to its place, unless the child leads somewhere else.
        is.tasks.after(0.7, () => {
          if (this.done || h.going || h.busy || !is.folk.onErrand(v) || is.input.active(v)) return;
          this.goal(v, o, want);
          const g = { ...o };
          is.heroes[v].goTo(g.x, g.z, { stop: g.stop, then: () => { is.heroes[v].face(g.lx, g.lz, 1, 9); g.then?.(v); } });
        });
      };
      return;
    }
    const mine = this.cargo.find((c) => c.state === 'rides' && c.by === w), g = (mine && this.posts.find((p) => p.fits(mine))) ?? this.posts[0];
    if (!g) return;
    // Being led past the other places is help, too.
    if (this.posts.length > 1) this.clean = false;
    is.folk.to(o, g.x, g.z, 2.6, g.thing.y);
    is.folk.face(o, g.x, g.z);
    o.then = (v) => { if (this.load(v) > 0) this.unload(v, g); };
  }

  private nearest(w: Who, want: (c: Cargo) => boolean): Cargo | null {
    const h = this.is.heroes[w].pos;
    let best: Cargo | null = null, bd = 1e9;
    for (const c of this.cargo) {
      if (c.state !== 'lies' || !want(c)) continue;
      const d = Math.hypot(c.x - h.x, c.z - h.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  /** Bring everything that is still missing home by itself. */
  help(want: (c: Cargo) => boolean): void {
    this.clean = false;
    let n = 0;
    for (const c of this.cargo) {
      if (c.state === 'home' || c.state === 'flies' || !want(c)) continue;
      const g = this.posts.find((p) => p.fits(c));
      if (!g) continue;
      c.thing.on = false;
      this.deliver(c, g, n++ * 0.35);
    }
  }

  update(dt: number): void {
    if (this.gone) return;
    const { is } = this;
    for (let k = 0; k < 2; k++) {
      const w = WHO[k]!;
      let n = 0;
      for (let i = 0; i < this.cargo.length; i++) {
        const c = this.cargo[i]!;
        if (c.state !== 'rides' || c.by !== w) continue;
        this.seatOf(w, n++, c.height);
        c.piece.put(seat.x, seat.y, seat.z, is.heroes[w].heading, 0, 0.82);
      }
    }
    if (!this.done) return;
    this.age += dt;
    // Away when it is out of the picture, or after a good while in plain sight.
    const f = is.camera.focus, p = this.posts[0]!;
    if (this.age > STAYS && (Math.hypot(f.x - p.x, f.z - p.z) > 26 || this.age > STAYS * 3)) this.leave();
  }

  /** It is finished: nothing here can be used any more, but it still stands. */
  finish(): void {
    if (this.done) return;
    this.done = true;
    for (const c of this.cargo) this.is.interact.remove(c.thing);
    for (const p of this.posts) this.is.interact.remove(p.thing);
  }

  /** Down it goes, softly. */
  leave(): void {
    if (this.gone) return;
    this.gone = true;
    const { is, model, pieces } = this;
    this.finish();
    for (const s of this.stones) s.on = false;
    is.ground.collidersChanged();
    const y = pieces.list.map((o) => o.y);
    is.tasks.tween(0.7, (k) => {
      if (model) model.scale.setScalar(1.001 - k);
      pieces.list.forEach((o, i) => o.put(o.x, y[i]! - k * 0.5, o.z, o.yaw, o.tilt, Math.max(0.001, o.size * (1 - k))));
    }, () => {
      pieces.dispose();
      if (model) { model.removeFromParent(); model.geometry.dispose(); }
    });
  }
}

/**
 * Open places round a point where both heroes can get to: dry, level enough, off the soft field and
 * away from doors. Returns fewer than `n` when there is not enough room.
 */
export function clearing(is: Island, x: number, z: number, n: number, o: { near?: number; far?: number; gap?: number; r?: number; keep?: readonly Spot[] } = {}): Spot[] {
  const out: Spot[] = [], h = is.heroes[is.party.lead], start = is.rng.range(0, Math.PI * 2), gap = o.gap ?? 2.4, keep = o.keep ?? [];
  for (let r = o.near ?? 3; r <= (o.far ?? 14) && out.length < n; r += 1.1) {
    for (let k = 0; k < 14 && out.length < n; k++) {
      const a = start + r * 0.7 + (k / 14) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r * 0.8;
      if (!free(is, px, pz, o.r ?? 1.1)) continue;
      if (out.some((s) => Math.hypot(s.x - px, s.z - pz) < gap) || keep.some((s) => Math.hypot(s.x - px, s.z - pz) < 3)) continue;
      if (leads(is, h.pos.x, h.pos.z, px, pz)) out.push({ x: px, z: pz });
    }
  }
  return out;
}

export function free(is: Island, x: number, z: number, r: number): boolean {
  const { ground } = is, y = ground.height(x, z);
  if (ground.deckAt(x, z) || ground.depth(x, z) > 0 || y < 0.25 || is.sand.diggable(x, z) || !ground.open(x, z, y, r)) return false;
  const door = is.doors.nearest(x, z);
  if (door && Math.hypot(door.x - x, door.z - z) < 4.6) return false;
  // Stones in front of the spring or the stack shut everybody out for as long as the letters stood there.
  for (const k in is.def.places) { const p = is.def.places[k]!; if (Math.hypot(p.x - x, p.z - z) < 4.4) return false; }
  for (const o of is.physics.bodies) if (o.on && Math.hypot(o.x - x, o.z - z) < o.r + 0.9) return false;
  for (const t of is.interact.things) if (t.on && t.size > 0 && Math.hypot(t.x - x, t.z - z) < 1.9) return false;
  return Math.abs(ground.height(x + 0.8, z) - ground.height(x - 0.8, z)) < 0.5;
}

/** Room for `n` places side by side, facing the camera, with a strip in front of them; or null. */
export function row(is: Island, x: number, z: number, n: number, step: number): Spot[] | null {
  const h = is.heroes[is.party.lead], start = is.rng.range(0, Math.PI * 2);
  for (let r = 3.6; r <= 19; r += 1.1) {
    for (let k = 0; k < 16; k++) {
      const a = start + r * 0.7 + (k / 16) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r * 0.85, all: Spot[] = [];
      for (let i = 0; i < n; i++) {
        const q = { x: px + (i - (n - 1) / 2) * step, z: pz };
        if (!free(is, q.x, q.z, 0.8) || !is.ground.open(q.x, q.z + 1.7, is.ground.height(q.x, q.z + 1.7), 0.7)) break;
        all.push(q);
      }
      // The way there is looked for last: it is the dear part.
      if (all.length === n && leads(is, h.pos.x, h.pos.z, px, pz + 1.7)) return all;
    }
  }
  return null;
}
