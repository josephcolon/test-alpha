/**
 * The little railway. Hop on and it goes; push along the rails to go faster, against them to stop.
 * It halts at every stop by itself. Wagons that wait beside the rails are coupled on in passing,
 * whatever lies on the way is scooped up, and at each stop the cargo hops to whoever there can use
 * it. Rings of the bell call it from anywhere. Nobody can be run over: it waits, and they hop aside.
 */
import { Color, Group, Mesh, Object3D, type InstancedMesh } from 'three';
import { clamp, damp, easeInOut } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { instances, toyMat } from '../../render/toy.ts';
import { aboard, inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Cargo } from './goods.ts';
import { farmOf, type Taker } from './hub.ts';
import { rider, type Seat } from './riders.ts';
import { POINTS, STOPS, layRails, type Place, type Rail, type Rails, type StopId } from './track.ts';
import { bell, engine, lever, wagon } from './trainmodels.ts';

addIcon('train', '<path d="M6 40h40v10H6z" fill="#6c79b8"/><path d="M20 20h22a10 10 0 0 1 0 20H20z" fill="#ff8a7a"/><path d="M6 14h16v26H6z" fill="#ff8a7a"/><path d="M4 9h20v7H4z" fill="#ffc94d"/><path d="M34 8h9v12h-9z" fill="#6c79b8"/><circle cx="14" cy="52" r="7" fill="#5b5470"/><circle cx="31" cy="52" r="7" fill="#5b5470"/><circle cx="46" cy="52" r="7" fill="#5b5470"/><circle cx="43" cy="28" r="3" fill="#4a4060"/>');
addIcon('whistle', '<path d="M8 26h26a14 14 0 1 1-14 14V36H8z" fill="#ffc94d"/><circle cx="34" cy="40" r="6" fill="#fff6e4"/><path d="M40 6v9M52 10l-5 8M58 22l-9 3" stroke="#7cc8ee" stroke-width="5" stroke-linecap="round"/>');
addIcon('hopoff', '<path d="M4 34h28v12H4z" fill="#ff8a7a"/><circle cx="12" cy="49" r="6" fill="#5b5470"/><circle cx="25" cy="49" r="6" fill="#5b5470"/><path d="M22 26C28 8 48 10 50 36" stroke="#55b276" stroke-width="7" fill="none" stroke-linecap="round"/><path d="m40 33 10 14 9-14z" fill="#55b276"/><path d="M36 56h24" stroke="#8fcf72" stroke-width="7" stroke-linecap="round"/>');
addIcon('bell', '<path d="M32 8c13 0 14 14 15 24 0 6 4 8 7 12H10c3-4 7-6 7-12C18 22 19 8 32 8z" fill="#ffc94d"/><circle cx="32" cy="50" r="6" fill="#c4925f"/><path d="M8 16c-3 4-4 8-4 12M56 16c3 4 4 8 4 12" stroke="#ffb35e" stroke-width="5" fill="none" stroke-linecap="round"/>');
addIcon('points', '<path d="M32 60V36M32 36C32 22 18 22 14 8M32 36c0-14 14-14 18-28" stroke="#b9bfd2" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="32" cy="38" r="8" fill="#ff8a7a"/>');
addIcon('wagon', '<path d="M6 22h38v20H6z" fill="#7cc8ee"/><path d="M4 18h42v7H4z" fill="#fff6e4"/><circle cx="16" cy="46" r="7" fill="#5b5470"/><circle cx="35" cy="46" r="7" fill="#5b5470"/><path d="M46 38h8M58 30v16" stroke="#ffc94d" stroke-width="6" stroke-linecap="round"/>');

/** Distances behind the nose of the engine. */
const BEHIND = [0, 2.75, 5.25, 7.7, 10.15] as const, HUES = [PAL.sun, PAL.sky, PAL.mint, PAL.pink] as const;
const CRUISE = 4.7, AMBLE = 2.5, PAUSE = 3;
const o = new Object3D(), c = new Color(), q: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };

interface Car extends Place {
  /** In the train, or waiting beside the rails. */
  on: boolean;
  load: Cargo[];
  /** Which sheep sits in it, or -1. */
  sheep: number;
  /** 0..1 while it hops onto the rails. */
  hop: number; hx: number; hy: number; hz: number;
}

export class Train {
  readonly rails: Rails;
  private seg: Rail; private last: Rail; d: number; speed = 0;
  /** Where the points lead. */
  way: 'west' | 'short' = 'west';
  /** 0 the coach that is always there, then three wagons. */
  readonly cars: Car[] = [];
  /** The coupled ones, in order. */
  readonly tail: number[] = [0];
  /** Called to this stop, or null. */
  goal: StopId | null = null;
  /** Standing at this stop. */
  here: StopId | null = null;
  private pause = 0; private passed: StopId | null = null; ridden = 0; private puff = 0; private wait = 0; private chug = 0; private unload = 0; private readonly bells: { x: number; y: number; z: number }[] = []; private readonly chimes = instances(bell().build(), 4, toyMat, false); private ring: number[] = [0, 0, 0, 0]; private lean = 0; rides = 0; private alone = 0;
  readonly nose: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  readonly root = new Group();
  private readonly mesh: InstancedMesh;
  private readonly arm: Mesh;
  private readonly is: Island;
  readonly seats: Record<Who, Seat>;
  private readonly stubs: readonly Place[];

  constructor(is: Island, rails: Rails) {
    this.is = is;
    this.rails = rails;
    this.seg = this.last = rails.east;
    this.d = rails.east.near(STOPS[0].x, STOPS[0].z);
    const m = new Mesh(engine().build().geometry, toyMat);
    m.receiveShadow = true;
    this.root.add(m);
    is.scene.add(this.root);
    is.props.stand(this.root, [0, 1, 0], [0.7, 0.9, 1.5]);
    this.mesh = instances(wagon().build(), 4, toyMat, false);
    this.mesh.name = 'wagons';
    is.scene.add(this.mesh);
    this.stubs = [this.stub('jetty', 1), this.stub('jetty', 1), this.stub('yard', -1), this.stub('mill', 1)];
    for (let i = 0; i < 4; i++) this.cars.push({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: i === 0, load: [], sheep: -1, hop: 1, hx: 0, hy: 0, hz: 0 });
    this.arm = new Mesh(lever().build().geometry, toyMat);
    this.arm.position.set(POINTS.x + 1.9, is.ground.height(POINTS.x + 1.9, POINTS.z), POINTS.z);
    is.scene.add(this.arm);
    this.seats = { truck: rider(is, this, 'truck'), unicorn: rider(is, this, 'unicorn') };
    this.things();
    this.place(true);
  }

  /** Where the n-th wagon waits: beside the rails at its stop. */
  private stub(id: StopId, side: number): Place {
    const s = STOPS.find((v) => v.id === id)!, r = this.lineOf(id), at = this.rails[r].at(this.rails[r].near(s.x, s.z) - 3.4, { ...q });
    at.x += Math.cos(at.yaw) * 2.5 * side;
    at.z -= Math.sin(at.yaw) * 2.5 * side;
    at.y = this.is.ground.height(at.x, at.z) + 0.05;
    at.pitch = 0;
    return at;
  }
  private lineOf(id: StopId): 'east' | 'west' { return id === 'yard' ? 'west' : 'east'; }
  stopAt(id: StopId): Place { const s = STOPS.find((v) => v.id === id)!, r = this.rails[this.lineOf(id)]; return r.at(r.near(s.x, s.z), { ...q }); }

  private things(): void {
    const { is } = this;
    is.sound.define('toot', (k, t, g) => { for (const f of [392, 494, 587]) { k.tone(t, f * g.pitch, 0.18, 0.05 * g.gain, 'triangle'); k.tone(t + 0.24, f * g.pitch, 0.42, 0.055 * g.gain, 'triangle'); } });
    is.sound.define('chuff', (k, t, g) => k.hiss(t, 0.13, 0.06 * g.gain, 1700 * g.pitch, 0.7, 900));
    is.sound.define('ding', (k, t, g) => { k.bell(t, 880 * g.pitch, 0.11 * g.gain, 1.1); k.bell(t + 0.3, 880 * g.pitch, 0.08 * g.gain, 1.1); });
    // Hop on.
    const on = { icon: 'train', can: (w: Who): boolean => !aboard[w] && !is.heroes[w].carried && !is.heroes[w].mount, run: (w: Who): void => this.board(w) };
    this.thing = is.interact.add({ id: 'train', x: 0, y: 1, z: 0, size: 1.7, reach: 3.4, rank: 1.36, acts: { truck: on, unicorn: on } });
    // Bells at the stops.
    STOPS.forEach((s, i) => {
      const at = this.stopAt(s.id), side = s.id === 'yard' ? 1 : -1, x = at.x + Math.cos(at.yaw) * 2.2 * side, z = at.z - Math.sin(at.yaw) * 2.2 * side, y = is.ground.height(x, z);
      this.bells.push({ x, y: y + 1.86, z: z - 0.02 });
      const act = { icon: 'bell', can: (): boolean => this.here !== s.id && this.goal !== s.id, run: (): void => { this.ring[i] = 1; is.sound.play('ding', { x, z }); is.fx.burst('ring', x, y + 1.7, z, { n: 1, size: 1.2, life: 0.9, color: 0xffe28a }); this.call(s.id); } };
      is.interact.add({ id: 'stop-' + s.id, x, y: y + 1.4, z, size: 1, reach: 2.8, rank: 1.22, acts: { truck: act, unicorn: act } });
    });
    this.chimes.count = 4;
    is.scene.add(this.chimes);
    // The points.
    const flip = { icon: 'points', run: (w: Who): void => { this.way = this.way === 'west' ? 'short' : 'west'; is.heroes[w].jolt(1.2); is.sound.play('knock', { x: this.arm.position.x, z: this.arm.position.z }); is.fx.burst('star', this.arm.position.x, 1.8, this.arm.position.z, { n: 6, color: 0xffe28a, size: 0.16, out: 1, up: 1.4, life: 0.7 }); this.keep(); } };
    is.interact.add({ id: 'points', x: this.arm.position.x, y: this.arm.position.y + 1, z: this.arm.position.z, size: 0.9, reach: 2.4, rank: 1.18, acts: { truck: flip, unicorn: flip } });
    // Every wagon takes goods, and gives them back.
    for (let n = 1; n < 4; n++) {
      const car = this.cars[n]!;
      const t: Taker = {
        id: 'wagon' + n, x: 0, z: 0, reach: 3.3, icon: 'wagon',
        wants: (g) => (!car.on || this.speed < 0.4) && car.sheep < 0 && car.load.length < 3 && g.kind !== 'giant',
        mouth: (p) => { p.x = car.x; p.y = car.y + 1; p.z = car.z; },
        take: (g, w) => { if (car.load.length >= 3 || car.sheep >= 0) { farmOf(is).goods.free(g, 0, 2, 0); return; } farmOf(is).goods.keep(g); car.load.push(g); this.jolt(car); is.sound.play('boop', { x: car.x, z: car.z, pitch: 0.7 + car.load.length * 0.15 }); is.events.emit('farm', { what: 'loaded', kind: g.kind, who: w, hex: g.hex, x: car.x, z: car.z }); },
      };
      farmOf(is).takers.push(t);
      this.marks.push(t);
      const out = { icon: 'lift', can: (w: Who): boolean => !aboard[w] && this.speed < 0.4 && car.load.some((g) => farmOf(is).goods.fits(w, g.kind)), run: (w: Who): void => { for (const g of [...car.load].reverse()) if (farmOf(is).goods.pick(w, g)) car.load.splice(car.load.indexOf(g), 1); } };
      const thing = is.interact.add({ id: 'wagon' + n, x: 0, y: 1, z: 0, size: 1, reach: 2.9, rank: 0.95, acts: { truck: out, unicorn: out } });
      this.spots.push(thing);
      // Standing alone it may be hitched on by hand, and the last one of a resting train let go.
      const link = { icon: 'wagon', can: (w: Who): boolean => !aboard[w] && this.speed < 0.4 && (!car.on ? Math.hypot(car.x - this.nose.x, car.z - this.nose.z) < 13 : car.hop >= 1 && !car.load.length && car.sheep < 0 && this.tail[this.tail.length - 1] === n), run: (): void => { if (car.on) this.uncouple(n); else this.couple(n); } };
      this.links.push(is.interact.add({ id: 'link' + n, x: 0, y: 0.6, z: 0, size: 0.8, reach: 2.6, rank: 0.7, acts: { truck: link, unicorn: link } }));
    }
  }
  private thing!: import('../../play/interact.ts').Thing;
  private readonly marks: Taker[] = [];
  private readonly spots: import('../../play/interact.ts').Thing[] = [];
  private readonly links: import('../../play/interact.ts').Thing[] = [];
  private jolt(car: Car): void { car.hy = 0.12; }

  /** On it, or on the way up. */
  riding(w: Who): boolean { return aboard[w]; }
  nearestStop(x: number, z: number): { id: StopId; x: number; z: number } {
    let best = STOPS[0] as (typeof STOPS)[number];
    for (const s of STOPS) if (Math.hypot(s.x - x, s.z - z) < Math.hypot(best.x - x, best.z - z)) best = s;
    const b = this.bells[STOPS.indexOf(best)]!;
    return { id: best.id, x: b.x, z: b.z };
  }

  bellAt(id: StopId): { x: number; z: number } { return this.bells[STOPS.findIndex((s) => s.id === id)]!; }
  /** The first wagon of the train with nothing in it, or 0. */
  emptyWagon(): number { return this.tail.find((n) => n > 0 && this.cars[n]!.sheep < 0 && !this.cars[n]!.load.length) ?? 0; }

  /** Somebody has just got on. A quick second press toots, it does not put them out again before it has come to a stop (or stands about for long, because something is in the way). */
  get leaves(): boolean { return this.is.time - this.begins < 14; }
  private begins = -9;
  /** The ride of a story: slower, for the next stop is near, and a ride that is over before one has looked is none. */
  outing = false;

  // ---- Riding ----

  board(w: Who): void {
    const { is } = this, farm = farmOf(is);
    if (aboard[w]) return;
    // What they carry rides in the wagons.
    for (const g of [...farm.goods.carried[w]]) { const n = this.tail.find((i) => i > 0 && this.cars[i]!.load.length < 3 && this.cars[i]!.sheep < 0); if (n) farm.goods.send(g, this.marks[n - 1]!, w); }
    this.holdAt = -1;
    this.seats[w].on();
    this.rides++;
    this.pause = 1.2;
    this.begins = is.time;
    is.sound.play('ding', { x: this.nose.x, z: this.nose.z });
    this.invite();
    if (is.party.count === 1 && !aboard[other(w)]) is.tasks.after(0.35, () => { if (aboard[w]) this.seats[other(w)].on(); });
  }

  /** The whistle: animals answer, sheep near by jump into the empty wagons. */
  toot(): void {
    const { is } = this;
    is.sound.play('toot', { x: this.nose.x, z: this.nose.z });
    is.fx.burst('dot', this.nose.x + Math.sin(this.nose.yaw) * 0.9, this.nose.y + 2.6, this.nose.z + Math.cos(this.nose.yaw) * 0.9, { n: 6, color: 0xffffff, size: 0.42, out: 0.8, up: 2, fall: -0.05, life: 1.2 });
    const flock = farmOf(is).flock;
    flock.all.forEach((s, i) => { if (Math.hypot(s.x - this.nose.x, s.z - this.nose.z) < 14) is.tasks.after(0.4 + i * 0.16, () => { s.hop = 1; flock.say(s, 0.9 + (s.wagon >= 0 ? s.wagon * 0.15 : 0)); }); });
    for (const f of is.folk.friends) if (Math.hypot(f.x - this.nose.x, f.z - this.nose.z) < 14) is.tasks.after(0.5, () => { f.hop(2); f.say(); });
    if (this.speed < 1) this.invite();
    // Whoever sits on it says go.
    if (this.ridden && !this.here) this.pause = 0;
  }

  private invite(): void {
    const flock = farmOf(this.is).flock;
    for (const n of this.tail) {
      const car = this.cars[n]!;
      if (n === 0 || car.sheep >= 0 || car.load.length) continue;
      const s = flock.nearest(car.x, car.z, (k) => k.wagon < 0);
      if (s && Math.hypot(s.x - car.x, s.z - car.z) < 9) this.seatSheep(n, flock.all.indexOf(s));
    }
  }
  seatSheep(n: number, i: number): void {
    const { is } = this, s = farmOf(is).flock.all[i]!, car = this.cars[n]!, x = s.x, y = s.y, z = s.z;
    if (car.sheep >= 0 || s.wagon >= 0) return;
    car.sheep = i;
    s.wagon = n;
    s.follow = null;
    farmOf(is).flock.say(s, 1.2);
    s.jump = 0;
    this.hopping[n] = 1;
    is.tasks.tween(0.6, (k) => { if (s.wagon !== n) return; s.x = x + (car.x - x) * k; s.z = z + (car.z - z) * k; s.y = y + (car.y + 0.6 - y) * k + Math.sin(k * Math.PI) * 1.4; }, () => { this.hopping[n] = 0; is.sound.play('boop', { x: car.x, z: car.z }); is.events.emit('farm', { what: 'loaded', kind: 'sheep', who: null, hex: s.hex, x: car.x, z: car.z }); });
  }
  private readonly hopping: number[] = [0, 0, 0, 0];
  private freeSheep(n: number): void {
    const { is } = this, car = this.cars[n]!, s = farmOf(is).flock.all[car.sheep];
    car.sheep = -1;
    if (!s) return;
    s.wagon = -1;
    const at = { x: 0, z: 0 };
    is.ground.nearestOpen(car.x + Math.cos(car.yaw) * 2.4, car.z - Math.sin(car.yaw) * 2.4, 0.6, at);
    s.x = s.tx = at.x;
    s.z = s.tz = at.z;
    s.hop = 2;
    s.wait = 3;
    farmOf(is).flock.say(s);
  }

  call(id: StopId): void {
    if (this.here === id || this.ridden > 0) return;
    this.goal = id;
    this.here = null;
    // Far away and out of sight nobody has to wait for the whole round.
    const s = this.stopAt(id), line = this.lineOf(id), at = this.rails[line].near(s.x, s.z);
    if (Math.hypot(this.nose.x - s.x, this.nose.z - s.z) > 26 && !inView(this.is, this.nose.x, this.nose.z, 6)) {
      this.last = line === 'east' ? this.rails[this.way] : this.rails.east;
      this.seg = this.rails[line];
      this.d = at - 24;
      if (this.d < 0) { this.seg = this.last; this.last = this.rails.east; this.d += this.seg.long; if (line === 'east') this.last = this.rails.east; }
      this.place(true);
    }
    this.is.tasks.after(0.5, () => this.is.sound.play('toot', { x: this.nose.x, z: this.nose.z, gain: 0.6 }));
  }

  // ---- Wagons ----

  couple(n: number): void {
    const car = this.cars[n]!, { is } = this;
    if (car.on) return;
    car.on = true;
    car.hop = 0;
    car.hx = car.x;
    car.hz = car.z;
    this.tail.push(n);
    is.sound.play('knock', { x: car.x, z: car.z, pitch: 0.8 });
    is.tasks.after(0.8, () => { is.sound.play('knock', { x: car.x, z: car.z, pitch: 1.2 }); is.fx.burst('star', car.x, car.y + 1, car.z, { n: 9, color: [0xffe28a, 0xffffff], size: 0.18, out: 1.7, up: 1.8, life: 0.8 }); is.events.emit('farm', { what: 'coupled', kind: 'wagon', who: null, hex: 0, x: car.x, z: car.z }); });
    this.keep();
  }
  private uncouple(n: number): void {
    const car = this.cars[n]!, s = this.stubs[n]!, x = car.x, z = car.z, y = car.y;
    this.tail.pop();
    car.on = false;
    this.is.sound.play('pop', { x, z, pitch: 0.7 });
    this.is.tasks.tween(0.9, (k) => { if (car.on) return; const e = easeInOut(k); car.x = x + (s.x - x) * e; car.z = z + (s.z - z) * e; car.y = y + (s.y - y) * e + Math.sin(k * Math.PI) * 1.6; car.yaw = s.yaw; }, () => this.keep());
  }

  // ---- Every step ----

  private place(all = false): void {
    this.seg.at(this.d, this.nose);
    for (let i = 0; i < this.tail.length; i++) {
      const car = this.cars[this.tail[i]!]!, back = this.d - BEHIND[i + 1]!;
      if (back >= 0) this.seg.at(back, q); else this.last.at(this.last.long + back, q);
      if (all || car.hop >= 1) { car.x = q.x; car.y = q.y; car.z = q.z; } else {
        const k = easeInOut(car.hop);
        car.x = car.hx + (q.x - car.hx) * k;
        car.z = car.hz + (q.z - car.hz) * k;
        car.y = q.y + Math.sin(k * Math.PI) * 1.2;
      }
      car.yaw = q.yaw;
      car.pitch = q.pitch;
    }
    for (let n = 1; n < 4; n++) if (all && !this.cars[n]!.on) { const s = this.stubs[n]!; Object.assign(this.cars[n]!, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: 0 }); }
  }

  /** Somebody stands on the rails: the train waits and rings, and they hop aside. */
  private clear(dt: number): boolean {
    const { is } = this, ax = this.nose.x + Math.sin(this.nose.yaw) * 2.6, az = this.nose.z + Math.cos(this.nose.yaw) * 2.6, sx = Math.cos(this.nose.yaw), sz = -Math.sin(this.nose.yaw);
    let free = true;
    for (let k = 0; k < 2; k++) {
      const h = is.heroes[WHO[k]!];
      if (aboard[h.who] || h.carried || h.mount || Math.hypot(h.pos.x - ax, h.pos.z - az) > 1.9) continue;
      free = false;
      const side = (h.pos.x - ax) * sx + (h.pos.z - az) * sz >= 0 ? 1 : -1;
      if (this.wait > 0.5) { h.shove(sx * side * dt * 30, sz * side * dt * 30); if (!h.air && this.wait < 0.56) { h.hop(3); is.sound.play('ding', { x: ax, z: az }); } }
    }
    for (const f of is.folk.friends) if (!f.on && !f.going && Math.hypot(f.x - ax, f.z - az) < 1.7) { const side = (f.x - ax) * sx + (f.z - az) * sz >= 0 ? 1 : -1; f.goTo(f.x + sx * side * 2.6, f.z + sz * side * 2.6); f.hop(1); }
    for (const s of farmOf(is).flock.all) if (s.wagon < 0 && Math.hypot(s.x - ax, s.z - az) < 1.8) { const side = (s.x - ax) * sx + (s.z - az) * sz >= 0 ? 1 : -1; s.x += sx * side * dt * 5; s.z += sz * side * dt * 5; s.hop = Math.max(s.hop, 0.5); }
    // What lies on the rails is scooped up into a wagon.
    const g = this.speed > 1 ? farmOf(is).goods.nearest(ax, az, 1.3, (v) => v.kind !== 'giant') : null;
    if (g) {
      const n = this.tail.find((i) => i > 0 && this.cars[i]!.load.length < 3 && this.cars[i]!.sheep < 0);
      if (n) farmOf(is).goods.send(g, this.marks[n - 1]!, null); else farmOf(is).goods.free(g, sx * 3, 3, sz * 3);
    }
    this.wait = free ? Math.max(0, this.wait - dt * 2) : this.wait + dt;
    return free;
  }

  update(dt: number): void {
    const { is } = this;
    this.ridden = (this.seats.truck.sits() ? 1 : 0) + (this.seats.unicorn.sits() ? 1 : 0);
    // What the riders' fingers say: along the rails faster, against them slower.
    const push = Math.max(this.seats.truck.push(this.nose.yaw), this.seats.unicorn.push(this.nose.yaw)), pull = Math.min(this.seats.truck.push(this.nose.yaw), this.seats.unicorn.push(this.nose.yaw));
    let want = 0;
    this.pause = Math.max(0, this.pause - dt);
    if (this.ridden) {
      this.alone = 0;
      this.goal = null;
      want = pull < -0.35 ? 0 : (this.outing ? AMBLE : CRUISE) + Math.max(0, push) * 3.4;
      if (this.pause > 0) want = 0;
    } else if (this.goal) want = 7.5;
    else if (!this.here) want = 3.4;
    if (this.pause <= 0 && want > 0 && this.here) { this.passed = this.here; this.here = null; }
    // The next stop: brake softly in front of it.
    for (const s of STOPS) {
      if (this.seg !== this.rails[this.lineOf(s.id)] || this.passed === s.id) continue;
      if ((this.goal && this.goal !== s.id) || this.holdAt >= 0) continue;
      const left = this.seg.near(s.x, s.z) - this.d;
      if (left < -1 || left > 9) continue;
      if (this.ridden && push > 0.55) continue;
      want = Math.min(want, 0.35 + Math.max(0, left) * 0.95);
      if (left < 0.25 && want > 0) { want = 0; this.speed = 0; this.arrive(s.id); }
    }
    if (this.holdAt >= 0) {
      const left = this.seg === this.rails.east ? this.seg.long - this.d + this.holdAt : this.holdAt - this.d;
      want = this.goal || this.ridden ? want : Math.min(3.8, 0.35 + Math.max(0, left) * 0.95);
      if (left < 0.1 || this.ridden || this.goal) { this.holdAt = -1; if (!this.ridden && !this.goal) { this.speed = 0; this.pause = 75; is.sound.play('ding', { x: this.nose.x, z: this.nose.z }); } }
    }
    if (this.pause > 0 && !this.goal && !this.ridden) want = 0;
    if (!this.clear(dt)) want = 0;
    this.speed = damp(this.speed, want, want < this.speed ? 3.2 : 1.1, dt);
    if (this.speed < 0.03) this.speed = 0;
    this.d += this.speed * dt;
    if (this.passed && this.speed > 0.5) { const s = this.stopAtNear(this.passed); if (s) this.passed = null; }
    while (this.d > this.seg.long) {
      this.d -= this.seg.long;
      this.last = this.seg;
      this.seg = this.seg === this.rails.east ? this.rails[this.way] : this.rails.east;
    }
    for (const n of this.tail) { const car = this.cars[n]!; if (car.hop < 1) car.hop = Math.min(1, car.hop + dt / 0.9); }
    this.place();
    // Wagons waiting beside the rails come along.
    if (this.speed > 0.4 && this.ridden) for (let n = 1; n < 4; n++) if (!this.cars[n]!.on && Math.hypot(this.cars[n]!.x - this.nose.x, this.cars[n]!.z - this.nose.z) < 3.4) this.couple(n);
    this.cargo(dt);
    this.smoke(dt);
    if (this.here && !this.ridden) { this.alone += dt; if (this.alone > 25) { this.alone = 0; for (const n of this.tail) if (this.cars[n]!.sheep >= 0) { this.freeSheep(n); break; } } }
    this.thing.x = this.nose.x;
    this.thing.z = this.nose.z;
    this.thing.y = this.nose.y + 1.1;
    for (let n = 1; n < 4; n++) {
      const car = this.cars[n]!, m = this.marks[n - 1]!, s = this.spots[n - 1]!, l = this.links[n - 1]!;
      m.x = s.x = l.x = car.x;
      m.z = s.z = l.z = car.z;
      s.y = car.y + 1;
    }
  }

  /** The stop just left is far enough behind to count again next time. */
  private stopAtNear(id: StopId): boolean {
    const s = STOPS.find((v) => v.id === id)!;
    return Math.hypot(this.nose.x - s.x, this.nose.z - s.z) > 12;
  }

  private arrive(id: StopId): void {
    const { is } = this;
    this.here = id;
    this.goal = null;
    this.begins = -99;
    this.pause = PAUSE;
    this.unload = 0.5;
    this.ring[STOPS.findIndex((s) => s.id === id)] = 1;
    is.sound.play('ding', { x: this.nose.x, z: this.nose.z, gain: 0.8 });
    for (const s of [-1, 1]) is.fx.burst('dot', this.nose.x + Math.cos(this.nose.yaw) * s, this.nose.y + 0.3, this.nose.z - Math.sin(this.nose.yaw) * s, { n: 4, color: 0xffffff, size: 0.36, out: 1.4, up: 0.5, fall: 0, life: 0.8 });
    is.events.emit('farm', { what: 'arrived', kind: id, who: this.seats.truck.sits() ? 'truck' : this.seats.unicorn.sits() ? 'unicorn' : null, hex: this.ridden, x: this.nose.x, z: this.nose.z });
    this.keep();
  }

  /** Things and sheep sit in the wagons; at a stop they go to whoever wants them. */
  private cargo(dt: number): void {
    const farm = farmOf(this.is);
    for (let n = 1; n < 4; n++) {
      const car = this.cars[n]!, sx = Math.sin(car.yaw), sz = Math.cos(car.yaw);
      for (let i = 0; i < car.load.length; i++) { const b = car.load[i]!.body, a = (i - 1) * 0.58 * (b.r > 0.6 ? 1.15 : 1); b.x = car.x + sx * a; b.z = car.z + sz * a; b.y = car.y + 0.62 + b.r * 0.85 + (i === 1 && b.r > 0.6 ? 0.75 : 0); }
      const s = car.sheep >= 0 ? farm.flock.all[car.sheep] : null;
      if (s && !this.hopping[n]) { s.x = car.x; s.z = car.z; s.y = car.y + 0.58; s.heading = car.yaw; s.speed = 0; }
    }
    if (!this.here || (this.unload -= dt) > 0) return;
    this.unload = 0.45;
    for (const n of this.tail) {
      const car = this.cars[n]!;
      for (const g of car.load) for (const t of farm.takers) {
        if (t.id.startsWith('wagon') || Math.hypot(t.x - car.x, t.z - car.z) > 9 || !t.wants(g)) continue;
        car.load.splice(car.load.indexOf(g), 1);
        farm.goods.send(g, t, null);
        this.pause = Math.max(this.pause, 1.4);
        return;
      }
    }
  }

  private smoke(dt: number): void {
    const { is } = this;
    this.chug += this.speed * dt;
    if (this.chug > 1.15) { this.chug = 0; is.sound.play('chuff', { x: this.nose.x, z: this.nose.z, gain: this.ridden ? 0.8 : 0.4 }); }
    this.puff -= dt * (0.4 + this.speed * 0.45);
    if (this.puff > 0 || !inView(is, this.nose.x, this.nose.z, 2)) return;
    this.puff = 0.6;
    is.fx.burst('dot', this.nose.x + Math.sin(this.nose.yaw) * 0.92, this.nose.y + 2.35, this.nose.z + Math.cos(this.nose.yaw) * 0.92, { n: 1, color: 0xffffff, size: 0.46, out: 0.15, up: 1.3, fall: -0.04, life: 1.7, spread: 0.1 });
  }

  /** Everybody has left: the sheep get out as well, and the train rolls on to its next stop. */
  left(): void {
    if (aboard.truck || aboard.unicorn) return;
    for (const n of [...this.tail]) if (this.cars[n]!.sheep >= 0) this.freeSheep(n);
  }

  draw(): void {
    const { is } = this, shake = Math.sin(is.time * 21) * 0.012 * Math.min(1, this.speed / 3);
    this.root.visible = inView(is, this.nose.x, this.nose.z, 2);
    this.root.position.set(this.nose.x, this.nose.y + 0.1 + shake, this.nose.z);
    this.root.rotation.set(this.nose.pitch, this.nose.yaw, shake * 1.4, 'YXZ');
    let w = 0;
    for (let n = 0; n < 4; n++) {
      const car = this.cars[n]!;
      car.hy = Math.max(0, car.hy - 0.01);
      if (!inView(is, car.x, car.z, 2)) continue;
      o.position.set(car.x, car.y + 0.1 - Math.sin(car.hy * 26) * car.hy * 0.5, car.z);
      o.rotation.set(car.pitch, car.yaw, Math.sin(is.time * 17 + n) * 0.01 * Math.min(1, this.speed / 3), 'YXZ');
      o.updateMatrix();
      this.mesh.setMatrixAt(w, o.matrix);
      this.mesh.setColorAt(w++, c.setHex(HUES[n]!));
    }
    this.mesh.count = w;
    this.mesh.visible = w > 0;
    if (w) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
    this.lean = damp(this.lean, this.way === 'west' ? 0.5 : -0.5, 8, 1 / 60);
    this.arm.rotation.z = this.lean;
    let near = false;
    for (let i = 0; i < 4; i++) {
      const b = this.bells[i]!;
      near ||= inView(is, b.x, b.z, 1);
      this.ring[i] = Math.max(0, this.ring[i]! - 0.008);
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(0, 0, Math.sin(is.time * 11) * this.ring[i]! * 0.7);
      o.updateMatrix();
      this.chimes.setMatrixAt(i, o.matrix);
    }
    this.chimes.visible = near;
    this.chimes.instanceMatrix.needsUpdate = true;
  }

  // ---- Kept for the next visit ----

  keep(): void { this.is.save.set('rail', { way: this.way, here: this.here ?? 'jetty', wagons: this.tail.slice(1) }); }
  restore(): boolean {
    const r = this.is.save.record<unknown>('rail'), stop = STOPS.find((s) => s.id === r.here);
    if (!stop) return false;
    this.way = r.way === 'short' ? 'short' : 'west';
    const line = this.lineOf(stop.id);
    this.seg = this.rails[line];
    this.last = line === 'east' ? this.rails[this.way] : this.rails.east;
    this.d = this.seg.near(stop.x, stop.z);
    this.here = stop.id;
    for (const n of Array.isArray(r.wagons) ? r.wagons : []) if ((n === 1 || n === 2 || n === 3) && !this.cars[n]!.on) { this.cars[n]!.on = true; this.tail.push(n); }
    this.place(true);
    return true;
  }
  /** The first time it stands beside the children, a sheep in its wagon: here is a train, and it waits for you. */
  welcome(): void {
    this.cars[1]!.on = true;
    this.tail.push(1);
    this.seg = this.rails.west;
    this.last = this.rails.east;
    this.d = 8;
    this.place(true);
    this.seatSheep(1, 0);
    this.pause = 1e9;
    this.roll = () => { if (this.is.party.on && !this.is.ui.choosing) { this.roll = null; this.pause = 90; this.toot(); } };
  }
  /** The children begin by the points, far from every stop: called there, it comes up from the creek and stands right beside them. */
  private drawUp(): void {
    this.seg = this.rails.east;
    this.last = this.rails[this.way];
    this.d = this.seg.long - 3.6;
    this.holdAt = 8;
    this.place(true);
  }
  /** Come to the place beside the points and wait there: the ride that an adventure begins with. The next stop from there is the hay yard. */
  fetch(): void {
    this.way = 'west';
    if (this.ridden || this.holdAt >= 0 || this.roll || this.waits) return;
    this.goal = this.here = null;
    this.pause = 0;
    // Wherever it is just now: nobody sees it leave, and it comes puffing up from the creek.
    if (inView(this.is, this.nose.x, this.nose.z, 4)) this.call('field'); else this.drawUp();
  }
  /** Standing ready beside the points; asked again and again, it stays there. */
  private get waits(): boolean { return this.seg === this.rails.west && Math.abs(this.d - 8) < 0.5 && this.speed === 0; }
  /** Where one gets on: at the engine when it stands, else where it is going to stand. */
  platform(out: { x: number; z: number }): void {
    if (this.waits && this.pause > 0) this.pause = Math.max(this.pause, 20);
    const at = this.ready ? this.nose : this.goal === 'field' ? this.stopAt('field') : this.rails.west.at(8, q);
    out.x = at.x;
    out.z = at.z;
  }
  /** Where on the west or short line it draws up once, outside the stops; below 0: nowhere. */
  private holdAt = -1;
  /** Resting there, ready to be boarded. */
  get ready(): boolean { return !!this.here || (this.pause > 2 && this.speed === 0); }
  roll: (() => void) | null = null;

  state(): unknown {
    return { x: +this.nose.x.toFixed(1), z: +this.nose.z.toFixed(1), speed: +this.speed.toFixed(2), here: this.here, goal: this.goal, way: this.way, line: this.seg === this.rails.east ? 'east' : this.seg === this.rails.west ? 'west' : 'short', wagons: this.tail.slice(1), loads: this.cars.map((k) => k.load.map((g) => g.kind)), sheep: this.cars.map((k) => k.sheep), ridden: this.ridden, rides: this.rides };
  }
}

export const installTrain: InstallToy = (is) => {
  const farm = farmOf(is), t = (farm.train = new Train(is, layRails((x, z) => is.ground.land(x, z))));
  if (!t.restore()) t.welcome();
  is.save.onWrite(() => t.keep());
  return { id: 'train', update: (dt) => { t.roll?.(); t.update(dt); }, draw: () => t.draw(), state: () => t.state() };
};
