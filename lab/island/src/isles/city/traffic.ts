/**
 * What drives on the rails: the tram with two open wagons, and a small round car. All of them are
 * polite. They wait for whoever stands in the way, ring, and only then go on; a ball in the way is
 * nudged aside. Without a rider the tram makes its round by itself. A hero on a wagon makes it go: the
 * finger in front of it means faster, behind it means stop, and near a switch it chooses the way.
 */
import { Color, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { clamp, damp, turn } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import { DYES } from '../../render/palette.ts';
import { instances, toyMat, type Model } from '../../render/toy.ts';
import { ink } from '../../toys/build/shared.ts';
import type { Thing } from '../../play/interact.ts';
import { num, type City, type Part } from './city.ts';
import { car, tram, wagon } from './models.ts';
import { Pegs } from './pegs.ts';
import type { Post } from './posts.ts';
import { TRACKS, after, type Pose, type TrackId } from './rails.ts';

/** Something on the rails: where its front half is, and over which pieces it came. */
class Mover {
  id: TrackId;
  s: number;
  v = 0;
  held = 0;
  /** Pieces behind it, the last one first. */
  readonly was: TrackId[] = ['harb', 'east', 'high'];

  constructor(id: TrackId, s: number) {
    this.id = id;
    this.s = s;
  }

  /** The place `back` units behind (or, below 0, before) its middle. */
  pose(back: number, cut: boolean, out: Pose): Pose {
    let s = this.s - back, id = this.id;
    if (s > TRACKS[id].length) { s -= TRACKS[id].length; id = after(id, cut); }
    for (let i = 0; s < 0 && i < this.was.length; i++) { id = this.was[i]!; s += TRACKS[id].length; }
    return TRACKS[id].pose(Math.max(0, s), out);
  }
}

const LONG = [0, 4.75, 9.2] as const;
/** One is enough to be met now and then; two of them stood before a door too often. */
const CARS = 1;
/** Seconds a hero pushes against something on wheels until it moves on. */
const PUSHED = 0.45;
const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), one = new Vector3(1, 1, 1), up = new Vector3(0, 1, 0), c = new Color();
const at: Pose = { x: 0, z: 0, h: 0 }, to: Pose = { x: 0, z: 0, h: 0 };

export class Traffic implements Part, Post {
  readonly id = 'tram';
  /** Where the switches point: true sends the tram into the short cut. */
  readonly cut = { west: false, east: false };
  /** The short cut is laid. */
  middle = false;
  readonly pegs: Pegs;
  readonly poses: readonly Pose[] = LONG.map(() => ({ x: 0, z: 0, h: 0 }));
  private readonly city: City;
  private readonly train = new Mover('west', 14);
  private readonly cars = Array.from({ length: CARS }, (_, i) => ({ go: new Mover(i ? 'east' : 'high', i ? 12 : 2), at: { x: 0, z: 0, h: 0 } as Pose, tint: [0x8fdcb4, 0xffc06a][i]!, hop: 0, thing: null as Thing | null }));
  private readonly meshes: Mesh[];
  private readonly carMesh: InstancedMesh;
  private readonly things: Thing[] = [];
  /** What the riders want: faster 1, let it roll 0, stop -1. */
  private will = 0;
  /** Seconds it still hurries because somebody aboard has rung. */
  private eager = 0;
  /** Called to this place: it comes quickly, and stands there. */
  private called: { x: number; z: number; sec: number } | null = null;
  private stay = 0;
  private rang = 0;
  private rings = 0;
  private laps = 0;
  private waits = 0;
  /** Seconds it has lately stood still for heroes on their way across. */
  private gave = 0;
  /** How long somebody has pushed against the side of each wagon and car, and how long it still hurries out of the way. */
  private readonly pushed = new Float32Array(3 + CARS);
  private readonly hurry = new Float32Array(2);
  private readonly riding: Record<Who, number> = { truck: -1, unicorn: -1 };

  constructor(city: City) {
    this.city = city;
    const { is } = city, y = is.ground.height(0, 2.2);
    is.sound.define('tram', (k, t, o) => { k.bell(t, 1050 * o.pitch, 0.09 * o.gain, 0.8); k.bell(t + 0.16, 1400 * o.pitch, 0.08 * o.gain, 0.9); });
    is.sound.define('beep', (k, t, o) => { k.tone(t, 520 * o.pitch, 0.1, 0.07 * o.gain, 'triangle'); k.tone(t + 0.13, 660 * o.pitch, 0.13, 0.06 * o.gain, 'triangle'); });
    is.sound.define('roll', (k, t, o) => { k.hiss(t, 0.07, 0.02 * o.gain, 900 * o.pitch, 1); k.hiss(t + 0.11, 0.07, 0.016 * o.gain, 780 * o.pitch, 1); });

    const models: [string, Model][] = [['tram', tram()], ['wagon', wagon()], ['wagon2', wagon()]];
    this.meshes = models.map(([id, model]) => {
      const mesh = new Mesh(model.geometry, toyMat);
      mesh.receiveShadow = true;
      mesh.position.y = y;
      is.scene.add(mesh);
      is.paint.add({ id, mesh, model, parts: id === 'tram' ? ['body', 'roof', 'belt'] : ['body', 'belt'], reach: 3.4 });
      return mesh;
    });
    const old = is.save.record<unknown>('traffic');
    this.cut.west = old.west === true;
    this.cut.east = old.east === true;
    if (Array.isArray(old.cars)) this.cars.forEach((o, i) => { o.tint = clamp(Math.floor(num((old.cars as unknown[])[i], o.tint)), 0, 0xffffff); });
    is.save.onWrite(() => is.save.set('traffic', { west: this.cut.west, east: this.cut.east, cars: this.cars.map((o) => o.tint) }));

    for (let i = 1; i < 3; i++) {
      const ride = { icon: 'tram', can: (w: Who) => city.posts.free(w) && this.seatOf(i) === null, run: (w: Who) => { this.board(w, i); } };
      this.things.push(is.interact.add({ id: 'tram', x: 0, y: y + 1, z: 0, size: 1.7, reach: 3.5, rank: 1.7, acts: { truck: ride, unicorn: ride } }));
    }
    const ding = { icon: 'bell', run: () => this.bell() };
    this.things.push(is.interact.add({ id: 'trambell', x: 0, y: y + 1.6, z: 0, size: 1.6, reach: 3.4, rank: 1.2, acts: { truck: ding, unicorn: ding } }));

    this.carMesh = instances(car(), CARS, toyMat, false);
    is.scene.add(this.carMesh);
    this.cars.forEach((o, i) => {
      const hey = { icon: (w: Who) => (w === 'unicorn' || ink[w].left > 0 ? 'brush' : 'horn'), run: (w: Who) => this.greet(i, w) };
      o.thing = is.interact.add({ id: 'car', x: 0, y: y + 0.9, z: 0, size: 1.1, reach: 2.9, rank: 1.15, acts: { truck: hey, unicorn: hey } });
    });
    this.pegs = new Pegs(city, this);
    is.events.on('hello', (e) => { this.cars.forEach((o, i) => { if (Math.hypot(o.at.x - e.x, o.at.z - e.z) < 9) is.tasks.after(0.4 + i * 0.2, () => this.hoot(i)); }); });
    this.place();
  }

  // ---- Riding ----

  private seatOf(i: number): Who | null {
    return this.riding.truck === i ? 'truck' : this.riding.unicorn === i ? 'unicorn' : null;
  }

  get ridden(): boolean {
    return this.riding.truck > 0 || this.riding.unicorn > 0;
  }

  board(w: Who, i = this.seatOf(1) ? 2 : 1): boolean {
    const { is, posts } = this.city;
    if (this.seatOf(i) !== null || !posts.take(w, this)) return false;
    this.riding[w] = i;
    this.stay = Math.max(this.stay, 0.8);
    this.bell();
    // Alone with the friend: it hops onto the other wagon by itself.
    const o = other(w), h = is.heroes[o];
    if (is.party.count === 1 && !this.city.posts.at[o] && Math.hypot(h.pos.x - is.heroes[w].pos.x, h.pos.z - is.heroes[w].pos.z) < 16) is.tasks.after(0.6, () => { if (this.riding[w] > 0 && this.city.posts.at[o] !== this) this.board(o); });
    return true;
  }

  lead(_w: Who, dx: number, dz: number): void {
    const l = Math.hypot(dx, dz);
    if (l < 1.2) return;
    this.train.pose(-1, this.cut.west, at);
    const a = Math.cos(turn(at.h, Math.atan2(dx, dz)));
    this.will = a > -0.35 ? 1 : -1;
    // Coming up to a switch, the finger shows which way.
    const id = this.train.id, west = id === 'west';
    if (!this.middle || (id !== 'west' && id !== 'east') || TRACKS[id].length - this.train.s > 7) return;
    const straight = Math.abs(dx) > Math.abs(dz) * 1.1;
    this.point(west, !straight);
  }

  tap(w: Who, x: number, z: number): boolean {
    const h = this.city.is.heroes[w].pos;
    if (Math.hypot(x - h.x, z - h.z) > 3) return false;
    this.bell();
    return true;
  }

  icon(): string {
    return 'bell';
  }

  /** Ring, and off it goes: quick enough to feel it, and on to the next stop. */
  press(): void {
    this.bell();
    this.eager = 2.6;
    this.stay = 0;
  }

  /** Passengers who want to go to the next stop. */
  crowd(): void {
    this.pegs.hurry(this.train);
  }

  /** Come to this place and wait there. Said again and again while somebody is on the way to it. */
  come(x: number, z: number): void {
    if (this.called) { this.called.x = x; this.called.z = z; this.called.sec = 1; } else this.called = { x, z, sec: 1 };
  }

  hold(w: Who, dt: number): void {
    const h = this.city.is.heroes[w], o = this.poses[Math.max(1, this.riding[w])]!;
    const far = Math.hypot(o.x - h.pos.x, o.z - h.pos.z), k = far > 1 ? Math.min(1, dt * 8) : 1;
    h.pos.x += (o.x - h.pos.x) * k;
    h.pos.z += (o.z - h.pos.z) * k;
    h.pos.y += (this.meshes[1]!.position.y + 1.02 - h.pos.y) * Math.min(1, dt * 10);
    h.face(o.x + Math.sin(o.h) * 4, o.z + Math.cos(o.h) * 4, dt, 9);
  }

  left(w: Who, spot: { x: number; z: number }): void {
    const o = this.poses[Math.max(1, this.riding[w])]!, { is } = this.city;
    this.riding[w] = -1;
    // To the left, where the pavement of the inner side is; or to the other side when there is no room.
    for (const k of [2.9, -2.9]) {
      spot.x = o.x + Math.cos(o.h) * k;
      spot.z = o.z - Math.sin(o.h) * k;
      if (is.ground.open(spot.x, spot.z, is.ground.height(spot.x, spot.z), 1)) break;
    }
    const f = other(w);
    if (is.party.count === 1 && w === is.party.lead && this.riding[f] > 0) this.city.posts.leave(f);
  }

  // ---- Bell, switches, cars ----

  bell(): void {
    const { is } = this.city, o = this.poses[0]!;
    if (is.time - this.rang < 0.35) return;
    this.rang = is.time;
    this.rings++;
    is.sound.play('tram', { x: o.x, z: o.z });
    is.fx.burst('ring', o.x, this.meshes[0]!.position.y + 3.4, o.z, { n: 1, size: 1.4, life: 0.7, color: 0xffd86e });
    is.fx.burst('star', o.x, this.meshes[0]!.position.y + 3.4, o.z, { n: 5, color: [0xffe28a, 0xffffff], size: 0.2, out: 1.8, up: 1.8, fall: 0.3, life: 0.8 });
    this.pegs.cheer(o.x, o.z);
    for (const f of is.folk.friends) if (!f.on && Math.hypot(f.x - o.x, f.z - o.z) < 9) f.hop(2);
    this.cars.forEach((k, i) => { if (Math.hypot(k.at.x - o.x, k.at.z - o.z) < 12) is.tasks.after(0.35 + i * 0.25, () => this.hoot(i)); });
    is.events.emit('city:bell', { x: o.x, z: o.z });
  }

  /** Set a switch. */
  point(west: boolean, cut: boolean): void {
    const k = west ? 'west' : 'east';
    if (!this.middle || this.cut[k] === cut) return;
    this.cut[k] = cut;
    this.city.is.sound.play('knock', { x: west ? 6 : 12, z: west ? -4.2 : 2.2, pitch: 1.3 });
    this.city.is.save.touch();
  }

  private hoot(i: number): void {
    const o = this.cars[i]!;
    if (o.hop > 0) return;
    o.hop = 1;
    this.city.is.sound.play('beep', { x: o.at.x, z: o.at.z, pitch: i ? 1.25 : 1 });
  }

  private greet(i: number, w: Who): void {
    const o = this.cars[i]!, { is } = this.city;
    is.heroes[w].face(o.at.x, o.at.z, 1 / 60, 30);
    this.hoot(i);
    if (w !== 'unicorn' && ink[w].left <= 0) return;
    o.tint = ink[w].left > 0 ? ink[w].hex : DYES[is.rng.int(0, DYES.length - 1)]!.hex;
    is.fx.burst('dot', o.at.x, 1.8, o.at.z, { n: 10, color: o.tint, size: 0.22, out: 1.8, up: 2, fall: 0.8, life: 0.7 });
    is.sound.play('squelch', { x: o.at.x, z: o.at.z, pitch: 1.3 });
    is.save.touch();
  }

  /** Something on wheels is over this point. */
  over(x: number, z: number): boolean {
    for (let i = 0; i < 3; i++) if (Math.hypot(this.poses[i]!.x - x, this.poses[i]!.z - z) < 1) return true;
    for (let i = 0; i < CARS; i++) if (Math.hypot(this.cars[i]!.at.x - x, this.cars[i]!.at.z - z) < 0.8) return true;
    return false;
  }

  // ---- Driving ----

  /** Who is in the way within `far` units before the nose at `nose`: a hero, a friend, or something on wheels. 0 nobody, 1 traffic, 2 a hero, 3 a neighbour. */
  /** A hero on the way to the rails crosses first: the tram stops short instead of driving across its path. */
  private crossing(o: Mover, cut: boolean): boolean {
    const { is } = this.city;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = is.heroes[w];
      if (h.carried || h.speed < 1.5 || this.riding[w] >= 0 || this.city.posts.at[w]) continue;
      for (let d = 3.6; d < 9; d += 1.1) {
        o.pose(-d, cut, at);
        for (let s = 1; s <= 3; s++) {
          const k = h.speed * 0.4 * s;
          if (Math.hypot(h.pos.x + h.fx * k - at.x, h.pos.z + h.fz * k - at.z) < 1.5) return true;
        }
      }
    }
    return false;
  }

  private inWay(o: Mover, nose: number, far: number, cut: boolean, self: number, wide = 2): number {
    const { is } = this.city;
    for (let d = nose; d < nose + far; d += 1.1) {
      o.pose(-d, cut, at);
      for (let i = 0; i < 2; i++) { const h = is.heroes[WHO[i]!]; if (!h.carried && this.riding[WHO[i]!] < 0 && !this.city.posts.at[WHO[i]!] && Math.hypot(h.pos.x - at.x, h.pos.z - at.z) < wide) return 2; }
      for (let i = 0; i < is.folk.friends.length; i++) { const f = is.folk.friends[i]!; if (!f.on && Math.hypot(f.x - at.x, f.z - at.z) < 1.4) return 3; }
      // The tram goes first at a junction; cars wait for it and for the car with the lower number.
      if (self >= 0) for (let i = 0; i < 3; i++) if (Math.hypot(this.poses[i]!.x - at.x, this.poses[i]!.z - at.z) < 2.6) return 1;
      for (let i = 0; i < CARS; i++) {
        const k = this.cars[i]!;
        if (i === self || Math.hypot(k.at.x - at.x, k.at.z - at.z) > 1.7) continue;
        if (k.go.id === o.id || i < self) return 1;
      }
    }
    return 0;
  }

  /** Loose things before the nose roll out of the way. */
  private nudge(x: number, z: number, h: number, v: number): void {
    const { bodies } = this.city.is.physics;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]!, dx = b.x - x, dz = b.z - z;
      if (!b.on || b.held || b.moored || Math.hypot(dx, dz) > 1.5 + b.r || b.y > 4) continue;
      const side = dx * Math.cos(h) - dz * Math.sin(h) >= 0 ? 1 : -1;
      b.vx = Math.cos(h) * side * 3 + Math.sin(h) * v * 0.7;
      b.vz = -Math.sin(h) * side * 3 + Math.cos(h) * v * 0.7;
      b.vy = Math.max(b.vy, 1.6);
    }
  }

  private step(o: Mover, cut: boolean, dt: number): void {
    o.s += o.v * dt;
    if (o.s < TRACKS[o.id].length) return;
    o.s -= TRACKS[o.id].length;
    o.was[2] = o.was[1]!;
    o.was[1] = o.was[0]!;
    o.was[0] = o.id;
    o.id = after(o.id, cut);
  }

  private goes(o: Mover): boolean {
    return this.middle && (o.id === 'west' ? this.cut.west : this.cut.east);
  }

  private hum = 0;
  private shoo = 0;
  update(dt: number): void {
    const { is } = this.city, t = this.train, led = this.ridden;
    const near = Math.min(this.city.posts.still.truck + (this.riding.truck > 0 ? 0 : 99), this.city.posts.still.unicorn + (this.riding.unicorn > 0 ? 0 : 99));
    if (near > 0.25) this.will = 0;
    let want = led ? (this.will > 0 || this.eager > 0 ? 7.6 : this.will < 0 ? 0 : 4.6) : 3;
    this.eager -= dt;
    this.stay -= dt;
    const cut = this.goes(t), halt = this.pegs.halt(t, dt);
    const flees = !led && this.hurry[0]! > 0;
    if (flees) { this.hurry[0]! -= dt; want = 5; }
    else if (halt < 99) want = Math.min(want, Math.max(0, halt * 1.9));
    if (this.stay > 0 && !flees) want = 0;
    want = this.answer(want, dt);
    // Neighbours are asked to step aside, and after that the tram rolls on slowly and shoos them along:
    // somebody whose favourite place is on the rails must never stop it for good.
    let way = this.inWay(t, 2.7, 2.6 + t.v * 0.5, cut, -1);
    this.shoo -= dt;
    // Its own way is free as long as nobody stands right before its nose.
    if (flees && way > 1 && this.inWay(t, 2.7, 0.9, cut, -1, 1.2) < 2) way = 0;
    if (way === 3 && this.shoo > 0) { way = 0; want = Math.min(want, 2.4); this.askAside(dt); }
    if (way) {
      want = 0;
      this.waits += dt;
      if (way > 1 && this.waits > 0.3 && is.time - this.rang > 3.5) this.bell();
      // A friend who only tags along steps off the rails by itself.
      if (way > 1 && this.waits > 1) this.askAside(dt);
      if (way === 3 && this.waits > 1.8) this.shoo = 5;
    } else this.waits = 0;
    // Not for ever: somebody who rides along beside the rails must not hold it up all afternoon.
    if (!way && !led && !flees && this.crossing(t, cut) && this.gave < 4) { this.gave += dt; want = 0; } else if (this.gave > 0) this.gave -= dt * 0.5;
    t.v = damp(t.v, want, want < t.v ? 4.5 : 1.6, dt);
    if (want === 0 && t.v < 0.08) t.v = 0;
    const id = t.id;
    this.step(t, cut, dt);
    if (id !== t.id) {
      if (t.id === 'west') this.laps++;
      if (t.id === 'down' || t.id === 'up') is.events.emit('city:cut', { ridden: led });
    }
    if (t.v > 1 && (this.hum -= dt * t.v) < 0) { this.hum = 2.4; is.sound.play('roll', { x: this.poses[0]!.x, z: this.poses[0]!.z }); }

    for (let i = 0; i < CARS; i++) {
      const o = this.cars[i]!, found = this.inWay(o.go, 1.5, 2 + o.go.v * 0.5, false, i), flees = this.hurry[1]! > 0 && found > 1, blocked = flees || (found === 3 && o.go.held < 0) ? 0 : found;
      if (this.hurry[1]! > 0) this.hurry[1]! -= dt;
      o.go.held = found > 1 || o.go.held < 0 ? o.go.held + dt : 0;
      if (o.go.held > 2.4) { o.go.held = -3; this.hoot(i); }
      o.go.v = damp(o.go.v, blocked ? 0 : flees ? 4.5 : 2.5 + i * 0.3, blocked ? 6 : 1.4, dt);
      this.step(o.go, false, dt);
      o.go.pose(0, false, o.at);
      o.hop = Math.max(0, o.hop - dt * 1.8);
      if (o.go.v > 0.5) this.nudge(o.at.x, o.at.z, o.at.h, o.go.v);
      o.thing!.x = o.at.x;
      o.thing!.z = o.at.z;
    }
    this.place();
    if (t.v > 0.3) this.nudge(this.poses[0]!.x + Math.sin(this.poses[0]!.h) * 1.6, this.poses[0]!.z + Math.cos(this.poses[0]!.h) * 1.6, this.poses[0]!.h, t.v);
    this.fend(dt);
    this.pegs.update(dt, t.v);
  }

  /** Nobody drives into the side of a wagon or a car: they are soft, and push back. */
  private fend(dt: number): void {
    const { is } = this.city;
    for (let k = 0; k < this.pushed.length; k++) this.pushed[k] = Math.max(0, this.pushed[k]! - dt * 0.5);
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = is.heroes[w];
      if (h.carried || this.city.posts.at[w] || h.mount) continue;
      for (let k = 0; k < 3 + CARS; k++) {
        const o = k < 3 ? this.poses[k]! : this.cars[k - 3]!.at, long = k < 3 ? 2.3 : 1.2, wide = (k < 3 ? 1.1 : 0.8) + h.feel.r * 0.9;
        const dx = h.pos.x - o.x, dz = h.pos.z - o.z, a = dx * Math.sin(o.h) + dz * Math.cos(o.h), b = dx * Math.cos(o.h) - dz * Math.sin(o.h);
        if (Math.abs(a) > long + 0.3 || Math.abs(b) >= wide) continue;
        // A child who wants to go through here is worth more than the timetable.
        if (h.wish.age < 0.1 && (this.pushed[k]! += dt * 1.5) > PUSHED) { this.pushed[k] = 0; this.hurry[k < 3 ? 0 : 1] = k < 3 ? 3 : 1.8; if (k < 3) this.bell(); else this.hoot(k - 3); }
        const side = b >= 0 ? 1 : -1, push = Math.min(wide - Math.abs(b), 9 * dt), x = h.pos.x + Math.cos(o.h) * side * push, z = h.pos.z - Math.sin(o.h) * side * push;
        if (!is.ground.open(x, z, h.pos.y, h.feel.r * 0.8)) continue;
        h.pos.x = x;
        h.pos.z = z;
      }
    }
  }

  /** Somebody has called: past every stop as quickly as it can, and then it stands. */
  private answer(want: number, dt: number): number {
    const k = this.called;
    if (!k || this.ridden || (k.sec -= dt) < 0) { this.called = null; return want; }
    const o = this.poses[1]!, d = Math.hypot(o.x - k.x, o.z - k.z);
    return d < 3.4 ? 0 : Math.max(3, Math.min(11, d * 1.4));
  }

  private askAside(dt: number): void {
    const { is } = this.city;
    this.train.pose(-4, this.goes(this.train), at);
    for (let i = 0; i < is.folk.friends.length; i++) {
      const f = is.folk.friends[i]!, dx = f.x - at.x, dz = f.z - at.z;
      if (f.on || Math.hypot(dx, dz) > 3.4) continue;
      // Neighbours skip off the rails, to the side they are nearer to.
      const side = dx * Math.cos(at.h) - dz * Math.sin(at.h) >= 0 ? 1 : -1, x = f.x + Math.cos(at.h) * side * 2.4 * dt, z = f.z - Math.sin(at.h) * side * 2.4 * dt;
      f.x = f.spot.x = x;
      f.z = f.spot.z = z;
      f.hop(1);
      f.home(x + Math.cos(at.h) * side, z - Math.sin(at.h) * side);
    }
    for (const w of WHO) {
      const h = is.heroes[w];
      if (is.party.steered(w) || h.busy || h.going || h.mount || this.city.posts.at[w]) continue;
      const o = this.poses[0]!, side = (h.pos.x - o.x) * Math.cos(o.h) - (h.pos.z - o.z) * Math.sin(o.h) >= 0 ? 3 : -3;
      if (Math.hypot(h.pos.x - o.x, h.pos.z - o.z) < 9) h.goTo(h.pos.x + Math.cos(o.h) * side, h.pos.z - Math.sin(o.h) * side, { stop: 0.4 });
    }
  }

  private place(): void {
    const cut = this.goes(this.train);
    for (let i = 0; i < 3; i++) {
      // Both ends sit on the rails, so that a wagon cuts the bend like a real one.
      const back = LONG[i]!, o = this.poses[i]!;
      this.train.pose(back - 1.4, cut, to);
      this.train.pose(back + 1.4, cut, at);
      o.x = (to.x + at.x) / 2;
      o.z = (to.z + at.z) / 2;
      o.h = Math.atan2(to.x - at.x, to.z - at.z);
      const k = this.things[i === 0 ? 2 : i - 1];
      if (k) { k.x = o.x; k.z = o.z; }
    }
  }

  draw(): void {
    const t = this.city.is.time;
    for (let i = 0; i < 3; i++) {
      const o = this.poses[i]!, k = this.meshes[i]!;
      const y = k.position.y;
      this.city.casters.put(0, o.x, y + 0.75, o.z, 2, 0.9, 4.2, o.h);
      if (i === 0) this.city.casters.put(0, o.x, y + 3, o.z, 2, 0.24, 4.4, o.h);
      k.position.x = o.x;
      k.position.z = o.z;
      k.rotation.set(0, o.h, Math.sin(t * 6 + i) * Math.min(1, this.train.v / 6) * 0.02);
    }
    for (let i = 0; i < CARS; i++) {
      const o = this.cars[i]!;
      this.city.casters.put(0, o.at.x, this.meshes[0]!.position.y + 0.9, o.at.z, 1.4, 1.1, 2.2, o.at.h);
      this.carMesh.setColorAt(i, c.set(o.tint));
      this.carMesh.setMatrixAt(i, m.compose(p.set(o.at.x, this.meshes[0]!.position.y + Math.abs(Math.sin(o.hop * Math.PI * 2)) * o.hop * 0.4, o.at.z), q.setFromAxisAngle(up, o.at.h), one));
    }
    this.carMesh.count = CARS;
    this.carMesh.instanceMatrix.needsUpdate = this.carMesh.instanceColor!.needsUpdate = true;
    this.pegs.draw();
  }

  get speed(): number {
    return this.train.v;
  }

  /** Does the tram stand (or roll) between these two places? */
  between(x0: number, z0: number, x1: number, z1: number): boolean {
    const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1;
    for (const o of this.poses) { const k = clamp(((o.x - x0) * dx + (o.z - z0) * dz) / l, 0, 1); if (Math.hypot(x0 + dx * k - o.x, z0 + dz * k - o.z) < 3.4) return true; }
    return false;
  }

  /** Stand still for a while: somebody is coming. */
  wait(sec: number): void {
    this.stay = Math.max(this.stay, sec);
  }

  /** For wishes: get this hero onto the tram, wherever it is now. */
  catch(w: Who): void {
    const { is } = this.city, o = this.poses[this.seatOf(1) ? 2 : 1]!, h = is.heroes[w];
    if (this.riding[w] > 0) return;
    if (Math.hypot(o.x - h.pos.x, o.z - h.pos.z) < 5) { this.board(w); return; }
    // Not here just now: it is called with a bell, and waits where it is.
    this.stay = 7;
    is.folk.stay(w, 9);
    h.goTo(o.x, o.z, { stop: 3.4, then: () => { this.board(w); } });
  }

  state(): unknown {
    const o = this.poses[0]!;
    return { x: +o.x.toFixed(1), z: +o.z.toFixed(1), v: +this.train.v.toFixed(2), on: this.train.id, riding: { ...this.riding }, rings: this.rings, laps: this.laps, cut: { ...this.cut }, middle: this.middle, cars: this.cars.map((k) => [+k.at.x.toFixed(1), +k.at.z.toFixed(1), +k.go.v.toFixed(1)]), pegs: this.pegs.state() };
  }
}

declare module '../../core/events.ts' {
  interface IslandEvents {
    'city:bell': { x: number; z: number };
  }
}
