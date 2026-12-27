/**
 * The crane. A hero drives onto the yellow pad and works it: the magnet follows the finger, the big
 * button (or a tap) lets it down to take something, and down again to put it somewhere. What it
 * carries swings. It takes pieces from the pallets and off the houses, and anything else that is not
 * nailed down: balls, cones, barrels, and friends, who think it is a wonderful idea.
 */
import { Mesh, Object3D } from 'three';
import { clamp, damp, turn } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { PAL } from '../../render/palette.ts';
import type { Friend } from '../../life/friends.ts';
import type { Character } from '../../play/character.ts';
import type { Body } from '../../play/physics.ts';
import type { City, Part } from './city.ts';
import { num } from './city.ts';
import { LOT } from './land.ts';
import { BOOM, boom, magnet } from './models.ts';
import { KINDS, type Kind } from './pieces.ts';
import type { Post } from './posts.ts';
import { TINTS, plotAt, plotX } from './site.ts';

export const MAST = { x: LOT.x, z: 5.7 } as const;
/** Where a hero stands to work it. */
export const PAD = { x: 11.6, z: 13 } as const;
/** The four pallets: where, and what comes on each. */
const PALLETS: readonly { x: number; z: number; kinds: readonly Kind[] }[] = [
  { x: 10.4, z: 7, kinds: [1, 0, 0, 0] }, { x: 10.4, z: 10, kinds: [3, 2, 2] }, { x: 26.6, z: 7, kinds: [0, 0, 2, 0] }, { x: 26.6, z: 10, kinds: [4] },
];
const NEAR = 1.7, FAR = 9.4;
/** Height at which the magnet travels when nothing is in the way. */
const TRAVEL = 4.6;
/** Seconds after the last touch until the magnet glides on by itself. */
const GLIDE = 0.5;

type Load = { kind: Kind; tint: number; painted: boolean } | null;

export class Crane implements Part, Post {
  readonly id = 'crane';
  /** Treasures that were dug up and wait to be delivered. */
  readonly found: Kind[] = [];
  private readonly city: City;
  private readonly boom: Mesh;
  private readonly hook: Mesh;
  private readonly mark: Mesh;
  private readonly stock: { kind: Kind; tint: number; n: number; fall: number }[];
  // The magnet: where it is, where it should be, how it swings.
  x = LOT.x - 3; z = 8.6; y = TRAVEL;
  private tx = LOT.x - 3; private tz = 8.6;
  private sx = 0; private sz = 0; private vx = 0; private vz = 0;
  private load: Load = null;
  private body: Body | null = null;
  friend: Friend | null = null;
  /** 0 travelling, 1 going down, 2 coming up. */
  private phase: 0 | 1 | 2 = 0;
  private low = 0;
  private then: (() => void) | null = null;
  /** Pieces it still has to fetch by itself, for a wish that shows how it goes. */
  private jobs: { kind: Kind | null; plot: number }[] = [];
  /**
   * The next piece of the house that is wanted, while the way is shown: the magnet glides over it by itself, and only
   * going down is left to the child. A finger may lead it anywhere all the same.
   */
  plan: (() => { kind: Kind; plot: number } | null) | null = null;
  /** Somebody waits to be lifted: then the magnet glides over them. */
  guest: Friend | null = null;
  private rest = 0;
  private by: Who | null = null;
  private lifted = 0;
  private creak = 0;
  /** What a friend hangs on: it only needs to look like somebody's back. */
  private readonly seat = { who: 'unicorn', heading: 0, mate: null, part: {}, rig: { root: new Object3D() }, slot: { back: new Object3D() }, pos: { x: 0, y: 0, z: 0 }, jolt: () => {} };

  constructor(city: City) {
    this.city = city;
    const { is } = city, y = is.ground.height(MAST.x, MAST.z);
    this.boom = new Mesh(boom(FAR).geometry, toyMat);
    this.boom.position.set(MAST.x, y + BOOM, MAST.z);
    this.hook = new Mesh(magnet().geometry, toyMat);
    // Where it would come down: a soft ring on whatever is underneath.
    this.mark = new Mesh(new Builder().ring(0.86, 0.07, PAL.sun, { rot: [Math.PI / 2, 0, 0], seg: 22 }).build().geometry, toyMat);
    is.scene.add(this.boom, this.hook, this.mark);
    this.seat.rig.root.add(this.seat.slot.back);
    const old = is.save.record<unknown>('crane'), n = Array.isArray(old.n) ? old.n as unknown[] : [];
    this.stock = PALLETS.map((p, i) => { const k = Math.max(0, Math.floor(num(n[i], 0))); return { kind: p.kinds[k % p.kinds.length]!, tint: TINTS[(i * 2 + k) % TINTS.length]!, n: k, fall: 0 }; });
    if (Array.isArray(old.found)) for (const k of old.found as unknown[]) if (k === 5 || k === 6 || k === 7) this.found.push(k);
    if (this.found.length) this.deliver(3);
    is.save.onWrite(() => is.save.set('crane', { n: this.stock.map((o) => o.n), found: this.found.concat(this.stock[3]!.kind > 4 && this.stock[3]!.fall >= 0 ? [this.stock[3]!.kind] : []) }));
    is.sound.define('winch', (k, t, o) => { k.tone(t, 180 * o.pitch, 0.34, 0.05 * o.gain, 'triangle', 260 * o.pitch); k.tone(t + 0.05, 362 * o.pitch, 0.24, 0.018 * o.gain, 'sine', 520 * o.pitch); });

    const act = { icon: 'crane', can: (w: Who) => !city.posts.on(this) && city.posts.free(w), run: (w: Who) => { this.enter(w); } };
    is.interact.add({ id: 'crane', x: PAD.x, y: is.ground.height(PAD.x, PAD.z) + 0.5, z: PAD.z, size: 1.8, reach: 3.5, rank: 1.8, acts: { truck: act, unicorn: act } });
  }

  enter(w: Who): boolean {
    if (this.city.posts.on(this) && this.city.posts.on(this) !== w) return false;
    if (!this.city.posts.take(w, this)) return false;
    this.by = w;
    this.city.is.sound.play('winch', { x: PAD.x, z: PAD.z });
    if (this.friend && this.phase === 0) this.press(w);
    return true;
  }

  // ---- Post ----

  lead(w: Who, dx: number, dz: number, stick: boolean): void {
    this.jobs.length = 0;
    if (this.phase !== 0) return;
    if (stick) { const l = Math.hypot(dx, dz) || 1; this.aim(this.tx + (dx / l) * 0.13, this.tz + (dz / l) * 0.13); return; }
    const h = this.city.is.heroes[w].pos;
    this.aim(h.x + dx, h.z + dz);
  }

  tap(_w: Who, x: number, z: number): boolean {
    // Within its reach the magnet goes there; a tap far away means that the child has had enough.
    if (Math.hypot(x - MAST.x, z - MAST.z) > FAR + 2.6 || z > 14.6) return false;
    this.jobs.length = 0;
    if (this.phase !== 0) return true;
    this.aim(x, z);
    this.fetch = 1;
    return true;
  }
  private fetch = 0;

  icon(): string {
    return this.busyHook ? 'drop' : 'grab';
  }

  /** The plan is done. One more press, as eager fingers do, would lift the roof off again: so the magnet swings away to a pallet, where a press only brings something new. */
  finished(): void {
    this.plan = null;
    this.fetch = 0;
    this.resting = 1.5;
    if (this.phase !== 1) this.aim(PALLETS[0]!.x, PALLETS[0]!.z);
  }
  private resting = 0;

  press(_w: Who): void {
    if (this.resting > 0) return;
    this.jobs.length = 0;
    // Just let go of a piece, and the plan already wants the next: aim first, or a quick press takes that piece off again.
    this.work();
    // Pressed on the way there: it goes down as soon as it has arrived, so a hurried press is never a wrong one.
    if ((this.plan || this.guest) && this.phase === 0 && Math.hypot(this.tx - this.x, this.tz - this.z) > 0.3) { this.fetch = 1; return; }
    this.fetch = 0;
    this.go();
  }

  hold(w: Who, dt: number): void {
    const h = this.city.is.heroes[w];
    h.pos.x = PAD.x;
    h.pos.z = PAD.z;
    h.pos.y = this.city.is.ground.height(PAD.x, PAD.z);
    h.face(this.x, this.z, dt, 6);
  }

  left(_w: Who, spot: { x: number; z: number }): void {
    spot.x = PAD.x - 1.6;
    spot.z = PAD.z + 1;
    this.jobs.length = 0;
    this.by = null;
  }

  // ---- Working ----

  get busyHook(): boolean {
    return !!this.load || !!this.body || !!this.friend;
  }

  /** Aim at a place on the ground. Over the houses the magnet keeps to their row, however high the finger is. */
  private aim(x: number, z: number): void {
    const half = (LOT.plots * LOT.step) / 2;
    if (Math.abs(x - LOT.x) < half + 0.4 && z < LOT.z + 2.6) z = LOT.z;
    // Beside the row it is drawn to the pallets.
    else for (const p of PALLETS) if (Math.abs(p.x - x) < 1.9 && Math.abs(p.z - z) < 1.6) { x = p.x; z = p.z; }
    const dx = x - MAST.x, dz = z - MAST.z, d = Math.hypot(dx, dz) || 1, k = clamp(d, NEAR, FAR) / d;
    this.tx = MAST.x + dx * k;
    this.tz = MAST.z + dz * k;
  }

  private overLot(x = this.x, z = this.z): boolean {
    return Math.abs(x - LOT.x) < (LOT.plots * LOT.step) / 2 + 0.3 && Math.abs(z - LOT.z) < 1.4;
  }

  /** What is under the magnet, and how high its top is. */
  private under(): { y: number; take: (() => void) | null } {
    const { is, site } = this.city, g = is.ground.height(this.x, this.z);
    for (let i = 0; i < PALLETS.length; i++) {
      const p = PALLETS[i]!, o = this.stock[i]!;
      if (o.fall < 0 || Math.hypot(p.x - this.x, p.z - this.z) > 1.3) continue;
      return { y: g + 0.2 + KINDS[o.kind]!.high, take: () => { this.load = { kind: o.kind, tint: o.tint, painted: false }; o.fall = -0.7; } };
    }
    if (this.overLot()) {
      const plot = clamp(plotAt(this.x), 0, LOT.plots - 1), o = site.loose(plot);
      if (o) return { y: site.y + o.y + KINDS[o.kind]!.high, take: () => { this.load = { kind: o.kind, tint: o.tint, painted: o.painted }; site.take(o, this.by); } };
      return { y: site.y + site.top(plot), take: null };
    }
    for (const b of is.physics.bodies) if (b.on && !b.held && !b.moored && Math.hypot(b.x - this.x, b.z - this.z) < 1.2) return { y: b.y + b.r, take: () => { b.held = true; this.body = b; } };
    for (const f of is.folk.friends) if (!f.on && Math.hypot(f.x - this.x, f.z - this.z) < 1.4) return { y: f.y + f.look.tall, take: () => this.hoist(f) };
    return { y: g, take: null };
  }

  private hoist(f: Friend): void {
    this.friend = f;
    this.lifted++;
    this.place();
    f.board(this.seat as unknown as Character);
    f.joy(2);
  }

  /** Down with it: to take, or to put down. */
  private go(): void {
    if (this.phase !== 0) return;
    const { is, site } = this.city;
    is.sound.play('winch', { x: this.x, z: this.z, pitch: 0.9 });
    this.phase = 1;
    if (!this.busyHook) {
      const u = this.under();
      this.low = u.y + 0.34;
      this.then = () => {
        const v = this.under();
        if (v.take) { v.take(); is.sound.play('boop', { x: this.x, z: this.z, pitch: 0.8 }); is.fx.burst('star', this.x, v.y + 0.2, this.z, { n: 5, color: [0xffe28a, 0xffffff], size: 0.16, out: 1.4, up: 0.8, fall: 0.3, life: 0.5 }); } else is.sound.play('knock', { x: this.x, z: this.z, gain: 0.5 });
      };
      return;
    }
    if (this.load) {
      const l = this.load, k = KINDS[l.kind]!, plot = this.overLot() ? site.room(l.kind, site.under(l.kind, this.x)) : -1;
      if (plot < 0) {
        // Not a place for a piece of a house: it goes back to its pallet with a puff.
        this.low = is.ground.height(this.x, this.z) + k.high + 0.5;
        this.then = () => { this.load = null; if (l.kind > 4) this.found.push(l.kind); is.fx.burst('dot', this.x, this.y - 0.6, this.z, { n: 14, color: [l.tint, 0xffffff], size: 0.34, out: 2, up: 1.4, fall: 0.1, life: 0.8 }); is.sound.play('whoosh', { x: this.x, z: this.z }); };
        return;
      }
      this.tx = plotX(plot) + ((k.wide - 1) * LOT.step) / 2;
      this.tz = LOT.z;
      this.low = site.y + site.top(plot, k.wide) + k.high + 0.34;
      this.then = () => { this.load = null; site.add(l.kind, plot, l.tint, this.by, l.painted); };
      return;
    }
    const g = is.ground.height(this.x, this.z), over = this.overLot() ? site.y + site.top(clamp(plotAt(this.x), 0, LOT.plots - 1)) : g;
    this.low = over + (this.body ? this.body.r * 2 : 1.7) + 0.4;
    this.then = () => this.letGo();
  }

  private letGo(): void {
    if (this.body) { this.body.held = false; this.body.vx = this.vx * 0.5; this.body.vz = this.vz * 0.5; this.body.vy = 0; this.body = null; }
    const f = this.friend;
    if (f) {
      this.friend = null;
      f.leave(this.x, this.z);
      f.home(f.x, f.z);
      f.joy(2);
      this.city.is.fx.burst('heart', f.x, f.y + 2, f.z, { n: 6, color: 0xff9fc4, size: 0.2, out: 1.2, up: 1.6, fall: 0.1, life: 1 });
    }
    this.city.is.sound.play('pop', { x: this.x, z: this.z });
  }

  // ---- By itself ----

  /** Fetch one piece (of a kind, or any) and put it on a plot: what a tap on a wish shows. */
  build(kind: Kind | null, plot: number): void {
    if (this.jobs.length < 3) this.jobs.push({ kind, plot });
  }

  /** The treasure on the last pallet, and up with it. */
  buildSpecial(plot: number): void {
    this.build(this.stock[3]!.kind > 4 ? this.stock[3]!.kind : this.found[0] ?? 5, plot);
  }

  get working(): boolean {
    return this.jobs.length > 0 || this.phase !== 0;
  }

  /** Lift this friend, wherever it stands within reach. */
  lift(f: Friend): boolean {
    if (this.busyHook || this.phase !== 0 || f.on) return false;
    this.jobs.length = 0;
    this.aim(f.x, f.z);
    this.fetch = 1;
    return true;
  }

  private work(): void {
    // Only shown the way: it stops over the place and waits for the button.
    const { guest } = this, waits = this.by && this.city.posts.led[this.by] > GLIDE;
    if (guest && waits && this.phase === 0 && !this.busyHook && !guest.on && !this.jobs.length) { this.aim(guest.x, guest.z); return; }
    const shown = !this.jobs.length;
    if (this.phase !== 0 || (shown && !(this.plan && waits))) return;
    const j = this.jobs[0] ?? this.plan?.();
    if (!j) return;
    const { site } = this.city, there = Math.hypot(this.tx - this.x, this.tz - this.z) < 0.16;
    if (!this.busyHook) {
      let best = -1;
      this.stock.forEach((o, i) => { if (o.fall >= 0 && (j.kind === null || o.kind === j.kind) && (best < 0 || Math.abs(PALLETS[i]!.x - plotX(j.plot)) < Math.abs(PALLETS[best]!.x - plotX(j.plot)))) best = i; });
      // None of that kind on a pallet now: change one that comes from the right place.
      if (best < 0) {
        const i = PALLETS.findIndex((p) => p.kinds.includes(j.kind ?? 0)), o = this.stock[Math.max(0, i)]!;
        if (o.fall >= 0 && j.kind !== null && j.kind < 5) { o.kind = j.kind; o.fall = -0.3; }
        return;
      }
      this.aim(PALLETS[best]!.x, PALLETS[best]!.z);
      if (!shown && there && Math.hypot(PALLETS[best]!.x - this.x, PALLETS[best]!.z - this.z) < 0.4) this.go();
      return;
    }
    if (!this.load) { if (!shown) this.go(); return; }
    const at = site.room(this.load.kind, clamp(j.plot, 0, LOT.plots - KINDS[this.load.kind]!.wide));
    const x = at < 0 ? LOT.x : plotX(at) + ((KINDS[this.load.kind]!.wide - 1) * LOT.step) / 2;
    this.aim(x, LOT.z);
    if (!shown && there && Math.abs(x - this.x) < 0.3) { this.go(); this.jobs.shift(); }
  }

  /** Where the magnet goes next by its plan: to the pallet, or over the plot. */
  wanted(out: { x: number; y: number; z: number }): void {
    out.x = this.tx;
    out.z = this.tz;
    out.y = this.overLot(this.tx, this.tz) ? this.city.site.y + this.city.site.top(clamp(plotAt(this.tx), 0, LOT.plots - 1)) : 2;
  }

  /** Which treasure is the next to go up. */
  get special(): Kind {
    const { load } = this;
    return load && load.kind > 4 ? load.kind : this.stock[3]!.kind > 4 ? this.stock[3]!.kind : this.found[0] ?? 5;
  }

  /** What lies ready on the last pallet, or is on its way there. */
  get treasures(): number {
    return this.found.length + (this.stock[3]!.kind > 4 ? 1 : 0) + (this.load && this.load.kind > 4 ? 1 : 0);
  }

  /** A treasure out of the soil goes to the last pallet. */
  treasure(kind: Kind): void {
    this.found.push(kind);
    this.city.is.save.touch();
    if (this.stock[3]!.fall >= 0 && this.stock[3]!.kind < 5) this.stock[3]!.fall = -1.4;
  }

  private deliver(i: number): void {
    const o = this.stock[i]!, p = PALLETS[i]!;
    o.n++;
    o.kind = (i === 3 ? this.found.shift() : undefined) ?? p.kinds[o.n % p.kinds.length]!;
    o.tint = TINTS[(i * 2 + o.n * 3) % TINTS.length]!;
    o.fall = 1;
  }

  // ---- Every step, every picture ----

  private place(): void {
    const g = this.seat, { x, y, z } = this;
    g.rig.root.position.set(x + this.sx * 0.5, y - 2.05, z + this.sz * 0.5);
    g.pos.x = x;
    g.pos.z = z;
    g.heading = this.boom.rotation.y;
  }

  update(dt: number): void {
    this.resting -= dt;
    const { is, site, posts } = this.city, who = posts.on(this);
    for (let i = 0; i < this.stock.length; i++) {
      const o = this.stock[i]!;
      if (o.fall < 0 && (o.fall += dt) >= 0) this.deliver(i);
      else if (o.fall > 0) { o.fall = Math.max(0, o.fall - dt * 1.7); if (o.fall === 0) is.sound.play('knock', { x: PALLETS[i]!.x, z: PALLETS[i]!.z, gain: 0.5, pitch: 0.8 }); }
    }
    this.work();
    // Nobody works it: a friend is let down again, and with time everything else too.
    this.rest = who || this.jobs.length ? 0 : this.rest + dt;
    if (this.busyHook && this.phase === 0 && this.rest > (this.friend ? 5 : 40)) { this.rest = 0; this.go(); }

    // Swing round the mast and along the boom rather than through the air in a straight line.
    const ax = this.x - MAST.x, az = this.z - MAST.z, bx = this.tx - MAST.x, bz = this.tz - MAST.z;
    const ra = Math.hypot(ax, az), rb = Math.hypot(bx, bz), a = Math.atan2(ax, az), da = clamp(turn(a, Math.atan2(bx, bz)) * 5, -1.15, 1.15) * dt, r = ra + clamp((rb - ra) * 5, -6, 6) * dt;
    const nx = MAST.x + Math.sin(a + da) * r, nz = MAST.z + Math.cos(a + da) * r, vx = (nx - this.x) / dt, vz = (nz - this.z) / dt;
    this.vx += ((-this.sx * 26 - this.vx * 2.2) - (vx - this.lx) / dt * 0.12) * dt;
    this.vz += ((-this.sz * 26 - this.vz * 2.2) - (vz - this.lz) / dt * 0.12) * dt;
    this.lx = vx; this.lz = vz;
    this.sx = clamp(this.sx + this.vx * dt, -1.1, 1.1);
    this.sz = clamp(this.sz + this.vz * dt, -1.1, 1.1);
    this.x = nx;
    this.z = nz;
    if (Math.hypot(vx, vz) > 1.5 && (this.creak -= dt) < 0) { this.creak = 0.34; is.sound.play('winch', { x: nx, z: nz, gain: 0.35, pitch: 1.2 }); }

    // High enough for whatever stands below and hangs from it.
    const below = this.overLot(nx, nz) ? site.y + site.top(clamp(plotAt(nx), 0, LOT.plots - 1)) : is.ground.height(nx, nz), hang = this.load ? KINDS[this.load.kind]!.high : this.friend ? 2 : this.body ? this.body.r * 2 : 0;
    const up = Math.min(BOOM - 1 + site.y, Math.max(TRAVEL, below + hang + 1.5));
    if (this.phase === 1) {
      const near = Math.hypot(this.tx - nx, this.tz - nz) < 0.12;
      if (near || this.y > this.low + 1) this.y = Math.max(this.low, this.y - 9 * dt);
      if (near && this.y <= this.low + 0.01) { this.phase = 2; this.then?.(); this.then = null; }
    } else {
      this.y = damp(this.y, up, 5, dt);
      if (this.phase === 2 && Math.abs(this.y - up) < 0.5) this.phase = 0;
    }
    if (this.fetch && this.phase === 0 && Math.hypot(this.tx - nx, this.tz - nz) < 0.14) { this.fetch = 0; this.go(); }
    if (this.body) { const b = this.body; b.x = nx + this.sx * 0.7; b.z = nz + this.sz * 0.7; b.y = this.y - 0.3 - b.r; b.vx = b.vy = b.vz = 0; }
    this.place();
    this.frame(who);
  }
  private lx = 0; private lz = 0;
  private framed = false;

  /** The other child is at the building ground too: then the picture with hook and load is good for both. */
  private beside(who: Who): boolean {
    const p = this.city.is.heroes[who === 'truck' ? 'unicorn' : 'truck'].pos, k = this.framed ? 1.5 : 0;
    return p.x > 7 - k && p.x < 28 + k && p.z > 3 - k && p.z < 16 + k;
  }

  /** The picture shows the whole site while the crane works; with two children only while both are there. */
  private frame(who: Who | null): void {
    const { camera, party } = this.city.is, want = who !== null && (party.count === 1 ? who === party.lead : this.beside(who));
    if (want && !this.framed && !camera.shot) { camera.shot = this.shot; this.framed = true; }
    if (!want && this.framed) { if (camera.shot === this.shot) camera.shot = null; this.framed = false; }
    this.shot.y = 3 + Math.max(0, this.city.site.highest - 3) * 0.5;
    this.shot.dist = 30 + Math.max(0, this.city.site.highest - 3) * 0.9;
  }
  private readonly shot = { x: 18.2, y: 3, z: 9.8, dist: 30, pitch: 0.6, yaw: 0 };

  /** The boom hangs as high as the camera flies: whenever it would fill the picture it is left out. */
  private clear(a: number): void {
    const cam = this.city.is.camera.cam.position, dx = cam.x - MAST.x, dz = cam.z - MAST.z, k = clamp(dx * Math.sin(a) + dz * Math.cos(a), -2, FAR);
    const far = Math.hypot(dx - Math.sin(a) * k, dz - Math.cos(a) * k, cam.y - this.boom.position.y);
    this.boom.visible = far > (this.boom.visible ? 8.5 : 9.5);
  }

  draw(): void {
    const { is, site } = this.city, top = this.boom.position.y + 0.55, a = Math.atan2(this.x - MAST.x, this.z - MAST.z);
    this.boom.rotation.y = a;
    this.clear(a);
    this.city.casters.put(0, MAST.x + Math.sin(a) * (FAR / 2 - 1), top + 0.3, MAST.z + Math.cos(a) * (FAR / 2 - 1), 0.5, 0.9, FAR + 1.8, a);
    this.city.casters.put(0, this.x, this.y + 0.2, this.z, 1.1, 0.9, 0.5, a);
    const long = Math.max(0.1, top - this.y - 0.8);
    this.city.boxes.put(0x6b6280, this.x, this.y + 0.8 + long / 2, this.z, 0.09, long, 0.09, a);
    this.hook.position.set(this.x, this.y, this.z);
    this.hook.rotation.set(this.sz * 0.35, a, -this.sx * 0.35);
    const on = this.city.posts.on(this) !== null && this.phase === 0;
    this.mark.visible = on;
    if (on) {
      const wide = this.load && this.overLot() ? KINDS[this.load.kind]!.wide : 1, plot = this.load && this.overLot() ? site.under(this.load.kind, this.x) : clamp(plotAt(this.x), 0, LOT.plots - 1);
      const lot = this.overLot(), y = lot ? site.y + site.top(plot, wide) : is.ground.height(this.x, this.z), k = 1 + Math.sin(is.time * 4) * 0.05;
      this.mark.position.set(lot ? plotX(plot) + ((wide - 1) * LOT.step) / 2 : this.x, y + 0.12, this.z);
      this.mark.scale.set(k * (wide > 1 ? 3 : 1), 1, k);
    }
    for (let i = 0; i < this.stock.length; i++) {
      const o = this.stock[i]!, p = PALLETS[i]!;
      if (o.fall >= 0) site.stamp(o.kind, o.tint, p.x, is.ground.height(p.x, p.z) + 0.2 + o.fall * o.fall * 6, p.z, 0, o.kind === 3 ? 1.57 : i < 2 ? 0.25 : -0.25, 0);
    }
    if (this.load) site.stamp(this.load.kind, this.load.tint, this.x + this.sx * 0.5, this.y - 0.32 - KINDS[this.load.kind]!.high, this.z + this.sz * 0.5, -this.sz * 0.4, 0, this.sx * 0.4);
  }

  state(): unknown {
    return { x: +this.x.toFixed(2), z: +this.z.toFixed(2), y: +this.y.toFixed(2), phase: this.phase, load: this.load?.kind ?? null, body: this.body?.id ?? null, friend: this.friend?.kind ?? null, by: this.city.posts.on(this), stock: this.stock.map((o) => (o.fall >= 0 ? o.kind : null)), jobs: this.jobs.length, found: this.found.length, lifted: this.lifted };
  }
}

export const PALLET_SPOTS = PALLETS.map((p) => ({ x: p.x, z: p.z }));
