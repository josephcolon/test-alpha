/**
 * The parade. Whoever beats the big drum leads it: the neighbours fall in behind in one long line, the
 * whole band plays along, and a float rolls with them that shows what the children have made: their
 * tallest house, small enough for a wagon, under a flag cut from their own painting. It goes wherever
 * the leader goes, and ends when the drum is beaten again.
 */
import { Mesh, PlaneGeometry } from 'three';
import { damp, turn } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import type { Friend } from '../../life/friends.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat, type V3 } from '../../render/toy.ts';
import type { City, Part } from './city.ts';
import { LOT } from './land.ts';
import { KINDS } from './pieces.ts';

export const DRUM = { x: -8.6, z: 15.4 } as const;
const TRAIL = 220, STEP = 0.3;

/** The big drum at the edge of the park. */
export function drum(b: Builder, [x, y, z]: V3): void {
  b.tube(1, 1, 0.8, PAL.coral, { at: [x, y + 1.15, z], rot: [Math.PI / 2 - 0.35, 0, 0], seg: 20 }).tube(0.92, 0.92, 0.86, PAL.cream, { at: [x, y + 1.15, z], rot: [Math.PI / 2 - 0.35, 0, 0], seg: 20 });
  for (const k of [-0.36, 0.36]) b.ring(1, 0.07, PAL.sun, { at: [x, y + 1.15 - Math.sin(0.35) * -k * 0.4, z + k], rot: [-0.35, 0, 0], seg: 20 });
  b.box(1.5, 0.3, 1, 0.1, PAL.lilac, { at: [x, y + 0.14, z] }).tube(0.06, 0.06, 3.4, PAL.cream, { at: [x + 1.2, y + 1.7, z + -0.2], seg: 6 }).ball(0.16, PAL.sun, { at: [x + 1.2, y + 3.5, z + -0.2], seg: 8 });
  for (let i = 0; i < 5; i++) b.cone(0.22, 0.42, [PAL.pink, PAL.sun, PAL.sky, PAL.mint, PAL.coral][i]!, { at: [x + 1.2 - (i + 0.5) * 0.46, y + 3.2 - Math.sin(((i + 0.5) / 5) * Math.PI) * 0.4, z + -0.2], rot: [Math.PI, 0, 0], seg: 6 });
}

export class Parade implements Part {
  private readonly city: City;
  private readonly float: Mesh;
  private readonly flag: Mesh;
  private readonly px = new Float32Array(TRAIL);
  private readonly pz = new Float32Array(TRAIL);
  private head = 0;
  private who: Who | null = null;
  private readonly line: Friend[] = [];
  private t = 0;
  private walked = 0;
  private count = 0;
  private fh = 0;
  private plot = 0;
  private readonly y: number;
  /** A story is about it: then it does not end by itself (ways.ts, lead). */
  led = false;

  constructor(city: City) {
    this.city = city;
    const { is } = city, y = (this.y = is.ground.height(DRUM.x, DRUM.z));
    is.ground.addCollider({ id: 'drum', x: DRUM.x, z: DRUM.z, r: 0.95, top: 2 });
    is.ground.collidersChanged();
    const act = { icon: 'parade', run: (w: Who) => (this.who ? this.stop() : this.start(w)) };
    is.interact.add({ id: 'parade', x: DRUM.x, y: y + 1.2, z: DRUM.z, size: 1.2, reach: 2.9, rank: 1.74, acts: { truck: act, unicorn: act } });

    const f = new Builder();
    f.box(2.2, 0.4, 3, 0.16, PAL.lilac, { at: [0, 0.6, 0], seg: 2 }).box(2.3, 0.2, 3.1, 0.08, PAL.cream, { at: [0, 0.76, 0] }).pill(0.06, 1.2, PAL.wood, { at: [0, 0.55, 2], rot: [Math.PI / 2, 0, 0], seg: 6 });
    for (const k of [-1, 1]) for (const d of [-0.95, 0.95]) f.tube(0.4, 0.4, 0.2, PAL.sun, { at: [k * 1.08, 0.4, d], rot: [0, 0, Math.PI / 2], seg: 14 }).ball(0.13, PAL.coral, { at: [k * 1.2, 0.4, d], seg: 7 });
    f.tube(0.06, 0.06, 3.4, PAL.cream, { at: [0, 2.4, -1.35], seg: 6 }).ball(0.15, PAL.sun, { at: [0, 4.15, -1.35], seg: 8 });
    this.float = f.mesh(toyMat, false);
    this.float.visible = false;
    this.flag = new Mesh(new PlaneGeometry(2.6, 1.15).translate(1.36, 0, 0.09), city.mural?.material ?? toyMat);
    this.flag.position.set(0, 3.45, -1.35);
    if (city.mural) this.float.add(this.flag);
    is.scene.add(this.float);
    for (const w of WHO) is.interact.addVerb({ id: 'paradeEnd', who: w, rank: 0.5, icon: 'parade', can: () => this.who === w && this.t > 4, run: () => this.confetti(3) });
  }

  get on(): boolean {
    return this.who !== null;
  }

  get walkedSoFar(): number {
    return this.walked;
  }

  start(w: Who): void {
    const { is, band, site } = this.city, h = is.heroes[w];
    this.who = w;
    this.t = 0;
    this.walked = 0;
    this.count++;
    this.fh = h.heading;
    for (let i = 0; i < TRAIL; i++) { this.px[i] = h.pos.x - h.fx * i * STEP; this.pz[i] = h.pos.z - h.fz * i * STEP; }
    this.head = 0;
    this.line.length = 0;
    const near = [...is.folk.friends].filter((f) => !f.on && f.swim === null).sort((a, b) => Math.hypot(a.x - h.pos.x, a.z - h.pos.z) - Math.hypot(b.x - h.pos.x, b.z - h.pos.z)).slice(0, 7);
    for (const f of near) { f.goTo(f.x, f.z); f.stay = true; this.line.push(f); f.joy(2); }
    this.plot = 0;
    for (let i = 0; i < LOT.plots; i++) if (site.top(i) > site.top(this.plot)) this.plot = i;
    this.float.visible = true;
    site.roam(true);
    this.float.position.set(h.pos.x - h.fx * 4, h.pos.y, h.pos.z - h.fz * 4);
    if (band) band.all = true;
    is.sound.play('chime', { x: DRUM.x, z: DRUM.z });
    is.sound.play('boop', { x: DRUM.x, z: DRUM.z, pitch: 0.7 });
    this.confetti(4);
    is.events.emit('city:parade', { on: true, walked: 0 });
  }

  stop(): void {
    const { is, band } = this.city;
    if (!this.who) return;
    this.confetti(5);
    this.who = null;
    this.float.visible = false;
    this.city.site.roam(false);
    for (const f of this.line) { f.stay = false; f.put(f.x, f.z); f.joy(3); is.tasks.after(3.4, () => { if (!f.on && !this.who) f.goTo(f.homeX, f.homeZ); }); }
    this.line.length = 0;
    if (band) { band.all = false; band.walk = null; }
    is.events.emit('city:parade', { on: false, walked: this.walked });
  }

  /** The other hero goes first now, and the line turns after it. */
  private pass(to: Who): void {
    const h = this.city.is.heroes[to];
    this.who = to;
    this.head = 0;
    for (let i = 0; i < TRAIL; i++) { this.px[i] = h.pos.x - h.fx * i * STEP; this.pz[i] = h.pos.z - h.fz * i * STEP; }
  }

  private confetti(n: number): void {
    const { is } = this.city, h = is.heroes[this.who ?? is.party.lead].pos;
    for (let i = 0; i < n; i++) is.tasks.after(i * 0.22, () => is.fx.burst('petal', h.x + is.rng.range(-2.5, 2.5), h.y + 3.4, h.z + is.rng.range(-2, 2), { n: 10, color: [PAL.pink, PAL.sun, PAL.sky, PAL.mint, PAL.coral], size: 0.2, out: 2.4, up: 2.2, fall: 0.2, life: 2 }));
  }

  private place(back: number, out: { x: number; z: number; h: number }): void {
    const i = Math.min(TRAIL - 2, Math.floor(back / STEP)), a = (this.head + i) % TRAIL, b = (a + 1) % TRAIL, k = back / STEP - i;
    out.x = this.px[a]! + (this.px[b]! - this.px[a]!) * k;
    out.z = this.pz[a]! + (this.pz[b]! - this.pz[a]!) * k;
    out.h = Math.atan2(this.px[a]! - this.px[b]!, this.pz[a]! - this.pz[b]!);
  }
  private readonly spot = { x: 0, z: 0, h: 0 };

  update(dt: number): void {
    const { is, band } = this.city;
    if (!this.who) return;
    // Two children: it follows the one who walks.
    const mate = other(this.who);
    if (is.party.count === 2 && is.heroes[this.who].idle > 1.5 && is.heroes[this.who].speed < 0.5 && is.heroes[mate].speed > 1.5 && !this.city.posts.at[mate]) this.pass(mate);
    const w = this.who, h = is.heroes[w], d = Math.hypot(h.pos.x - this.px[this.head]!, h.pos.z - this.pz[this.head]!);
    this.t += dt;
    if (d > STEP) {
      // A jump (off the tram, out of the bubble) begins the line anew.
      this.head = (this.head + TRAIL - 1) % TRAIL;
      this.px[this.head] = h.pos.x;
      this.pz[this.head] = h.pos.z;
      this.walked += Math.min(d, 1);
    }
    if (band) { band.walk ??= { x: 0, z: 0 }; band.walk.x = h.pos.x; band.walk.z = h.pos.z; }
    const o = this.spot, moving = h.speed > 0.8;
    this.place(4.4, o);
    const F = this.float.position;
    F.set(damp(F.x, o.x, 8, dt), is.ground.height(F.x, F.z), damp(F.z, o.z, 8, dt));
    this.fh += turn(this.fh, o.h) * Math.min(1, dt * 6);
    this.float.rotation.y = this.fh;
    for (let i = 0; i < this.line.length; i++) {
      const f = this.line[i]!;
      if (f.on) continue;
      this.place(7.2 + i * 1.9, o);
      f.x = damp(f.x, o.x, 5, dt);
      f.z = damp(f.z, o.z, 5, dt);
      f.spot.on = false;
      f.heading += turn(f.heading, o.h) * Math.min(1, dt * 7);
      if (moving) f.hop(1);
    }
    // Long enough, or the leader does something else: it ends by itself, merrily.
    if (!this.led && (this.t > 110 || (this.t > 12 && h.idle > 9) || this.city.posts.at[w])) this.stop();
  }

  draw(): void {
    const { site, is, casters } = this.city, F = this.float.position, k = 0.5;
    casters.put(0, DRUM.x, this.y + 1.1, DRUM.z, 1.7, 1.7, 0.8);
    if (!this.who) return;
    casters.put(0, F.x, F.y + 0.6, F.z, 2.1, 0.6, 2.9, this.fh);
    // It swings round its pole, so the children always see their picture from the front.
    this.flag.rotation.y = Math.sin(is.time * 2.4) * 0.12 - this.fh;
    for (let i = 0; i < site.pieces.length; i++) {
      const o = site.pieces[i]!, wide = KINDS[o.kind]!.wide;
      if (o.plot > this.plot || o.plot + wide <= this.plot || o.y > 5.8) continue;
      site.stamp(o.kind, o.tint, F.x, F.y + 0.86 + o.y * k, F.z, 0, this.fh, 0, k * (wide > 1 ? 0.6 : 1), k);
    }
  }

  state(): unknown {
    return { on: this.on, line: this.line.length, walked: Math.round(this.walked), count: this.count };
  }
}

declare module '../../core/events.ts' {
  interface IslandEvents {
    'city:parade': { on: boolean; walked: number };
  }
}
