/**
 * The passengers. Each wears the colour and the hat of the stop it wants to go to: a ball, a cube, a
 * cone. They get in and out by themselves when the tram halts, are glad when they arrive, and go for
 * a walk before they want to go somewhere again. Nobody waits in vain and nobody is in a hurry.
 */
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { instances, toyMat } from '../../render/toy.ts';
import type { City } from './city.ts';
import { peg } from './models.ts';
import { TRACKS, after, type TrackId } from './rails.ts';
import type { Traffic } from './traffic.ts';

export interface Stop {
  x: number;
  z: number;
  shape: 0 | 1 | 2;
  color: number;
  /** The rails that pass it, and how far along the tram halts. */
  id: TrackId;
  s: number;
  on: boolean;
}

/** Waiting, riding, getting off, away for a walk. */
type Where = 'wait' | 'ride' | 'off' | 'away';
interface Peg { want: number; at: number; where: Where; seat: number; t: number; x: number; y: number; z: number; h: number; hop: number; size: number }

const SEATS = 4, PEGS = 7;
const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), c = new Color();

/** The three stops of the first day; `line` is the z of the rails beside them. */
export const STOPS = [
  { x: -20, z: -0.35, shape: 0, color: 0xff8a7a, id: 'west', line: 2.2 },
  { x: 11.4, z: -1.75, shape: 1, color: 0x7cc8ee, id: 'east', line: -4.2 },
  { x: 3.4, z: -0.35, shape: 2, color: 0xffc94d, id: 'west', line: 2.2 },
] as const;

export class Pegs {
  readonly stops: Stop[] = [];
  private readonly list: Peg[] = [];
  private readonly mesh: InstancedMesh;
  private readonly city: City;
  private readonly traffic: Traffic;
  /** The stop the tram stands at, and for how long still. */
  private here = -1;
  private rest = 0;
  private skip = -1;
  private arrived = 0;

  constructor(city: City, traffic: Traffic) {
    this.city = city;
    this.traffic = traffic;
    this.mesh = instances(peg(), PEGS, toyMat, false);
    city.is.scene.add(this.mesh);
    for (const o of STOPS) this.addStop(o.x, o.z, o.shape, o.color, o.id, o.line);
    for (let i = 0; i < 5; i++) this.list.push(this.fresh(i % 3, i));
  }

  addStop(x: number, z: number, shape: 0 | 1 | 2, color: number, id: TrackId, line: number): Stop {
    const { is } = this.city, o: Stop = { x, z, shape, color, id, s: TRACKS[id].near(x, line), on: true };
    this.stops.push(o);
    is.ground.addCollider({ id: 'stop', x: x + 0.8, z, r: 0.2, top: 2.6, onBump: () => { this.cheer(x, z); is.sound.play('chime', { x, z, gain: 0.4 }); } });
    return o;
  }

  private fresh(at: number, n = 0): Peg {
    const { rng } = this.city.is, o = this.stops[at]!;
    let want = rng.int(0, this.stops.length - 1);
    if (want === at) want = (want + 1) % this.stops.length;
    const a = n * 2.4 + 0.6;
    return { want, at, where: 'wait', seat: -1, t: rng.range(0, 3), x: o.x + Math.cos(a) * 0.5 - 0.1, y: 0, z: o.z + Math.sin(a) * 0.45, h: 0, hop: 0, size: 0 };
  }

  /** How far the tram may still roll before it has to stand; 99 when nobody wants on or off. */
  halt(t: { id: TrackId; s: number; v: number }, dt: number): number {
    if (this.here >= 0) {
      this.rest -= dt;
      if (this.rest > 0 || this.list.some((k) => (k.where === 'off' || k.where === 'ride') && k.t < 0.9 && k.t > 0)) return 0;
      this.skip = this.here;
      this.here = -1;
      return 99;
    }
    let far = 99;
    for (let i = 0; i < this.stops.length; i++) {
      const o = this.stops[i]!, d = o.s - t.s;
      if (o.id !== t.id || !o.on) continue;
      if (i === this.skip) { if (d < -3) this.skip = -1; continue; }
      if (d < -0.4 || d > 9 || !this.wants(i)) continue;
      far = Math.min(far, d);
      if (d < 0.35 && t.v < 1.2) this.open(i);
    }
    if (this.skip >= 0 && this.stops[this.skip]!.id !== t.id) this.skip = -1;
    return far;
  }

  /** Two hop on at once, and both want to go to the very next stop: whoever drives the tram sees soon what it is for. */
  hurry(t: { id: TrackId; s: number }): void {
    let to = -1, { id, s } = t;
    // Far enough ahead to be a ride, along the rails as they lie.
    for (let n = 0; n < 5 && to < 0; n++) { this.stops.forEach((o, i) => { if (to < 0 && o.on && o.id === id && o.s > s + 7) to = i; }); id = after(id, false); s = -9; }
    if (to < 0) return;
    const T = this.traffic.poses[0]!;
    let n = this.list.filter((o) => o.where === 'ride' && o.want === to).length;
    for (const o of this.list) {
      if (n > 1 || (o.where !== 'wait' && o.where !== 'away') || this.riders() >= SEATS) continue;
      const seat = [0, 1, 2, 3].find((k) => !this.list.some((u) => u.where === 'ride' && u.seat === k)) ?? 0;
      // From far away they come up beside the tram.
      if (o.where === 'away' || Math.hypot(o.x - T.x, o.z - T.z) > 6) { o.x = T.x; o.z = T.z + 1.6; o.size = 0; }
      Object.assign(o, { where: 'ride', want: to, seat, t: 0.01, hop: 1 });
      n++;
    }
    this.city.is.sound.play('pop', { x: T.x, z: T.z, pitch: 1.2 });
  }

  private wants(i: number): boolean {
    const room = this.riders() < SEATS;
    for (let k = 0; k < this.list.length; k++) { const o = this.list[k]!; if ((o.where === 'ride' && o.want === i) || (o.where === 'wait' && o.at === i && room)) return true; }
    return false;
  }

  private riders(): number {
    let n = 0;
    for (let k = 0; k < this.list.length; k++) if (this.list[k]!.where === 'ride') n++;
    return n;
  }

  /** The tram stands: out first, then in. */
  private open(i: number): void {
    const { is } = this.city, stop = this.stops[i]!;
    this.here = i;
    this.rest = 1.1;
    let k = 0;
    for (const o of this.list) {
      if (o.where !== 'ride' || (o.want !== i && o.t < 100)) continue;
      const wanted = o.want === i;
      is.tasks.after(0.25 + k * 0.3, () => {
        o.where = 'off';
        o.at = i;
        o.t = 0.01;
        o.hop = 1;
        is.sound.play('pop', { x: o.x, z: o.z, pitch: 1.4 });
        is.tasks.after(0.5, () => is.fx.burst('heart', stop.x, o.y + 1.5, stop.z, { n: 6, color: [stop.color, 0xff9fc4], size: 0.24, out: 1.2, up: 1.9, fall: 0.1, life: 1.2 }));
        if (wanted) { this.arrived++; is.events.emit('city:arrived', { stop: i }); }
      });
      this.rest += 0.45;
      k++;
    }
    for (const o of this.list) {
      if (o.where !== 'wait' || o.at !== i) continue;
      is.tasks.after(0.5 + k * 0.3, () => {
        if (o.where !== 'wait' || this.riders() >= SEATS) return;
        o.seat = [0, 1, 2, 3].find((n) => !this.list.some((u) => u.where === 'ride' && u.seat === n)) ?? 0;
        o.where = 'ride';
        o.t = 0.01;
        o.hop = 1;
        is.sound.play('pop', { x: o.x, z: o.z, pitch: 1.1 });
      });
      this.rest += 0.4;
      k++;
    }
  }

  cheer(x: number, z: number): void {
    for (const o of this.list) if (Math.hypot(o.x - x, o.z - z) < 10) o.hop = Math.max(o.hop, 1);
  }

  /** More people come to town. */
  more(n: number): void {
    for (let i = 0; i < n && this.list.length < PEGS; i++) this.list.push(this.fresh(this.stops.length - 1, i));
  }

  update(dt: number, v: number): void {
    const { is } = this.city, T = this.traffic.poses[0]!, cx = Math.cos(T.h), sx = Math.sin(T.h), base = is.ground.height(0, 2.2);
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i]!, stop = this.stops[o.at]!;
      o.t += dt;
      o.hop = Math.max(0, o.hop - dt * 1.5);
      o.size = damp(o.size, o.where === 'away' ? 0 : 1, 5, dt);
      if (o.where === 'ride') {
        const lx = o.seat % 2 ? 0.42 : -0.42, lz = o.seat < 2 ? -0.2 : -1.35, k = clamp(o.t * 2, 0, 1), tx = T.x + cx * lx + sx * lz, tz = T.z - sx * lx + cx * lz;
        o.x += (tx - o.x) * (k >= 1 ? 1 : k * 0.3);
        o.z += (tz - o.z) * (k >= 1 ? 1 : k * 0.3);
        o.y = base + 1.6 * k + Math.sin(k * Math.PI) * 0.7 + Math.sin(is.time * 7 + i) * Math.min(1, v / 6) * 0.04;
        o.h = T.h;
        // Been round and round without getting there: any stop will do.
        if (o.t > 100 && o.t < 101) o.want = (o.want + 1) % this.stops.length;
        continue;
      }
      if (o.where === 'off') {
        const k = clamp(o.t * 2, 0, 1), a = i * 1.9;
        o.x = damp(o.x, stop.x + Math.cos(a) * 0.6, 5, dt);
        o.z = damp(o.z, stop.z + Math.sin(a) * 0.5, 5, dt);
        o.y = is.ground.height(stop.x, stop.z) + 0.2 + Math.sin(k * Math.PI) * 0.9;
        o.h = Math.sin(is.time * 6) * 0.5;
        if (o.t > 3.2) { o.where = 'away'; o.t = 0; }
        continue;
      }
      if (o.where === 'away') { if (o.t > 5 + i) { const at = o.at; Object.assign(o, this.fresh(at, i)); o.t = 0; } continue; }
      o.y = is.ground.height(stop.x, stop.z) + 0.2;
      o.h = damp(o.h, Math.atan2(T.x - o.x, T.z - o.z), 3, dt);
    }
  }

  draw(): void {
    const { is, balls, boxes } = this.city, t = is.time, mesh = this.mesh;
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i]!, w = this.stops[o.want]!, k = o.size;
      if (k < 0.03) continue;
      const hop = Math.abs(Math.sin(o.hop * Math.PI * 2)) * o.hop * 0.5, sq = 1 + Math.sin(t * 2.4 + i) * 0.025, y = o.y + hop + 1.2 * k * sq;
      mesh.setColorAt(n, c.set(w.color));
      mesh.setMatrixAt(n++, m.compose(p.set(o.x, o.y + hop, o.z), q.setFromAxisAngle(up, o.h), s.set(k * (2 - sq), k * sq, k * (2 - sq))));
      // The hat has the shape of the sign it wants to see: a ball, a cube, or a cube on its corner.
      if (w.shape === 0) balls.put(w.color, o.x, y, o.z, 0.25 * k, 0.25 * k, 0.25 * k);
      else boxes.put(w.color, o.x, y + (w.shape === 2 ? 0.08 * k : 0), o.z, 0.42 * k, 0.42 * k, 0.42 * k, o.h, w.shape === 2 ? Math.PI / 4 : 0);
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
  }

  state(): unknown {
    return { arrived: this.arrived, here: this.here, who: this.list.map((o) => o.where[0]).join('') };
  }
}
