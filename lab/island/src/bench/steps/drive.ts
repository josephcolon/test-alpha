/**
 * Things that move WITH the finger: a crank that goes round under it, a lever that goes up and down,
 * a cord that stretches and jumps back. Where `effort` counts any movement as work, here the thing
 * itself is in the hand: it has weight, runs on when let go, and what hangs on it moves at once.
 * A tap still does it: the crank gets a push, the lever makes a stroke, the cord pulls itself.
 */
import { Vector3 } from 'three';
import type { Object3D } from 'three';
import { clamp, damp } from '../../core/math.ts';
import type { Bench } from '../bench.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef, V3 } from '../types.ts';
import { mostWork } from './effort.ts';

export type Mode = 'turn' | 'rock' | 'pull';
export interface DriveSpec {
  mode: Mode;
  on: Object3D;
  at: V3;
  /** World size of the handle's way: the radius of the crank, half the lever's way, the length of the cord. */
  r: number;
  /** How much of it: turns, strokes there and back, or pulls. */
  need: number;
  /** For a cord: where to, in the space of `on`. */
  dir?: V3;
  half?: Half;
  /** `pos`: the angle in radians, the lever from -1 (up) to 1 (down), the cord from 0 to 1. `p`: how much is done, 0..1. */
  show(pos: number, p: number, d: Drive): void;
  /** Every quarter turn, every stroke, every pull. */
  beat?(i: number, d: Drive): void;
  end?(instant: boolean): void;
}
const w = new Vector3(), scr = { x: 0, y: 0 };
const TURN = Math.PI * 2;

export class Drive implements Holdable {
  readonly spec: DriveSpec;
  readonly world = new Vector3();
  half: Half = 0;
  pos = 0;
  vel = 0;
  p = 0;
  /** How much further the work goes than the thing itself moves: 1 or more, so that nobody turns for ever. */
  ease = 1;
  done = false;
  hands = 0;
  /** How far it was when the finger came down. */
  private from = 0;
  private beats = 0;
  /** A stroke or pull that runs by itself after a tap: where it is going. */
  private auto = 0;
  private queue = 0;
  private stretch = 0;
  private bx = 0;
  private by = 0;
  private sx = 0;
  private sy = -1;
  private px = 100;
  private readonly step: DriveStep;
  constructor(step: DriveStep, spec: DriveSpec) {
    this.step = step;
    this.spec = spec;
    if (spec.mode === 'rock') this.pos = -1;
  }

  /** Where it is in the world and on the screen. */
  place(): void {
    const s = this.spec, { b } = this.step;
    s.on.updateWorldMatrix(true, false);
    s.on.localToWorld(this.world.set(s.at[0], s.at[1], s.at[2]));
    b.toScreen(this.world, scr);
    this.px = Math.max(24, s.r * b.pxAt(this.world));
  }

  /** The way of the finger that a pull wants, in screen px. */
  private aim(): void {
    const d = this.spec.dir ?? [0, -1, 0], x = scr.x, y = scr.y;
    w.set(d[0], d[1], d[2]).transformDirection(this.spec.on.matrixWorld).multiplyScalar(this.spec.r).add(this.world);
    this.step.b.toScreen(w, scr);
    const l = Math.hypot(scr.x - x, scr.y - y) || 1;
    this.sx = (scr.x - x) / l;
    this.sy = (scr.y - y) / l;
  }

  private gain(amount: number): void {
    if (this.done) return;
    this.p = Math.min(1, this.p + (Math.abs(amount) * this.ease) / this.spec.need);
    const n = Math.floor(this.p * this.spec.need * (this.spec.mode === 'turn' ? 4 : 1) + 1e-6);
    if (n > this.beats) {
      this.beats = n;
      this.spec.beat?.(n, this);
      this.step.beat(this);
    }
  }

  down(f: Finger): void {
    this.hands++;
    this.from = this.p;
    this.place();
    this.bx = f.x;
    this.by = f.y;
    this.stretch = 0;
    if (this.spec.mode === 'pull') this.aim();
    this.step.b.host.sound.play('tap', { gain: 0.35, pitch: 0.8 });
  }

  move(f: Finger, dx: number, dy: number): void {
    const { spec } = this;
    if (spec.mode === 'turn') {
      // The angle about the hub; a finger in the very middle turns it too, just slower.
      this.place();
      const rx = f.x - scr.x, ry = f.y - scr.y, l = Math.max(this.px * 0.45, Math.hypot(rx, ry));
      let a = (rx * dy - ry * dx) / (l * l);
      const way = Math.hypot(dx, dy) / Math.max(l, this.px);
      if (Math.abs(a) < way * 0.55) a = way * 0.55 * (a < 0 || (a === 0 && this.vel < 0) ? -1 : 1);
      a = clamp(a, -1.2, 1.2);
      this.pos += a;
      this.vel = damp(this.vel, a * 60, 14, 1 / 60);
      this.gain(a / TURN);
    } else if (spec.mode === 'rock') {
      const was = this.pos;
      this.pos = clamp(this.pos + (dy + Math.abs(dx) * 0.4 * (this.auto || 1)) / this.px, -1, 1);
      if (this.pos === was && Math.abs(dx) + Math.abs(dy) > 0) this.gain(0.0008 * Math.hypot(dx, dy)); // pressed against the end: still honest
      this.gain((this.pos - was) / 4 + 0.0001);
    } else {
      const x = f.x - this.bx, y = f.y - this.by, l = Math.hypot(x, y);
      // Scribbling to and fro near the grip is honest work too: it only takes longer.
      this.gain((Math.hypot(dx, dy) / this.px) * 0.12);
      this.stretch = Math.max(x * this.sx + y * this.sy, l * 0.75) / this.px;
      if (this.stretch >= 1) {
        // All the way out: it counts, jumps back, and may be pulled again without letting go.
        this.bx = f.x;
        this.by = f.y;
        this.stretch = 0;
        this.snap();
      }
    }
  }

  private snap(): void {
    this.gain(1);
    this.pos = 1;
    this.vel = -9;
  }

  stay(f: Finger, dt: number): void {
    if (f.still < 0.25 || f.t < 0.35) return;
    if (this.spec.mode === 'turn') this.vel = damp(this.vel, this.vel < 0 ? -3 : 3, 5, dt);
    else if (!this.auto) this.go();
  }

  up(f: Finger): void {
    this.hands = Math.max(0, this.hands - 1);
    if (f.path < 14 && f.t < 0.6) this.tap();
    else if (this.spec.mode === 'pull' && this.stretch > 0.2) {
      this.gain(this.stretch * 0.6);
      this.vel = -6;
    }
    // Any honest stroke is worth a touch: what it lacks the thing does by itself.
    const lack = f.path < 14 ? 0 : Math.min(1, f.path / 45) - ((this.p - this.from) * this.spec.need) / this.ease;
    if (lack > 0.25) {
      if (this.spec.mode === 'turn') this.vel = clamp(this.vel + (this.vel < 0 ? -9 : 9) * lack, -18, 18);
      else if (!this.auto) this.go();
    }
    this.stretch = 0;
  }

  tap(): void {
    if (this.spec.mode === 'turn') this.vel = clamp(this.vel + (this.vel < 0 ? -9 : 9), -18, 18);
    else if (this.auto) this.queue = Math.min(2, this.queue + 1);
    else this.go();
  }

  /** One stroke or pull that nobody has to finish. */
  go(): void {
    this.auto = this.spec.mode === 'rock' && this.pos > 0 ? -1 : 1;
  }

  update(dt: number): void {
    const { spec } = this, was = this.pos;
    if (spec.mode === 'turn') {
      const held = this.hands > 0;
      if (!held || Math.abs(this.vel) < 3.2) {
        const a = this.vel * dt;
        this.pos += a;
        this.gain(a / TURN);
      }
      this.vel *= Math.exp(-(held ? 6 : 1.7) * dt);
    } else if (spec.mode === 'rock') {
      if (this.auto) {
        this.pos = clamp(this.pos + this.auto * dt * 7, -1, 1);
        this.gain((this.pos - was) / 4);
        if (this.pos === this.auto) {
          if (this.auto > 0) this.auto = -1;
          else {
            this.auto = this.queue > 0 ? 1 : 0;
            if (this.queue > 0) this.queue--;
          }
        }
      } else if (!this.hands) this.pos = damp(this.pos, -1, 3, dt);
    } else if (this.auto) {
      this.pos = Math.min(1, this.pos + dt * 4.5);
      if (this.pos >= 1) {
        this.auto = 0;
        this.snap();
        if (this.queue > 0) { this.queue--; this.auto = 1; }
      }
    } else if (this.hands && this.vel === 0) this.pos = damp(this.pos, this.stretch, 24, dt);
    else {
      this.pos += this.vel * dt;
      this.vel = this.pos > 0 ? this.vel - 60 * dt : 0;
      if (this.pos <= 0) { this.pos = 0; this.vel = 0; }
    }
    spec.show(this.pos, this.p, this);
    if (this.p >= 1 && !this.done) {
      this.done = true;
      this.step.over(this);
    }
  }

  settle(): void {
    this.done = true;
    this.p = 1;
    this.spec.show(this.spec.mode === 'turn' ? this.spec.need * TURN : this.spec.mode === 'rock' ? -1 : 0, 1, this);
    this.spec.end?.(true);
  }
  /** Taken up again from a draft. */
  resume(p: number): void {
    if (p >= 1) { this.settle(); return; }
    this.p = p;
    this.beats = Math.floor(p * this.spec.need * (this.spec.mode === 'turn' ? 4 : 1));
    if (this.spec.mode === 'turn') this.pos = p * this.spec.need * TURN;
    this.spec.show(this.pos, p, this);
  }
}

export interface DriveOpts {
  id: string;
  icon: string;
  shot: Shot;
  drives(): DriveSpec[];
  /** Bench sound for every beat; it climbs a little on the way. */
  sound: string;
  enter?(): void;
  exit?(instant: boolean): void;
  update?(dt: number): void;
}
export class DriveStep implements Step {
  readonly end = 'auto' as const;
  readonly b: Bench;
  readonly o: DriveOpts;
  readonly drives: Drive[];
  private count = 0;
  constructor(b: Bench, o: DriveOpts) {
    this.b = b;
    this.o = o;
    this.drives = o.drives().map((s) => new Drive(this, s));
    const c = Math.cos(o.shot.yaw), d = -Math.sin(o.shot.yaw);
    for (const q of this.drives) {
      q.place();
      q.half = b.players === 2 ? (q.spec.half ?? ((q.world.x - o.shot.at[0]) * c + (q.world.z - o.shot.at[2]) * d > 0 ? 1 : 0)) : 0;
    }
    // A turn is about one touch and a bit, a stroke or a pull is one.
    for (let h = 0; h < b.halves; h++) {
      const mine = this.drives.filter((q) => q.half === h), all = mine.reduce((n, q) => n + q.spec.need * (q.spec.mode === 'turn' ? 1.2 : 1), 0);
      for (const q of mine) q.ease = Math.max(1, all / (mostWork(b) - 1));
    }
  }
  enter(): void {
    this.o.enter?.();
  }
  exit(): void {
    this.o.exit?.(false);
  }
  complete(): boolean {
    for (const d of this.drives) if (!d.done) return false;
    return true;
  }
  beat(d: Drive): void {
    this.b.sfx(this.o.sound, 0.9, 0.9 + d.p * 0.35);
  }
  over(d: Drive): void {
    this.b.noteUp(this.count++);
    d.place();
    this.b.fx.star(d.world, { n: 8, size: 0.06, out: 1, up: 1 });
    d.spec.end?.(false);
  }
  /** What a side may work at: its own first, then whatever is left. */
  private next(half: Half): Drive | null {
    let any: Drive | null = null;
    for (const d of this.drives)
      if (!d.done) {
        if (d.half === half) return d;
        any ??= d;
      }
    return any;
  }
  grab(f: Finger): Holdable | null {
    let best: Drive | null = null, near = 1e9;
    const own = this.next(f.half)?.half === f.half;
    for (const d of this.drives) {
      if (d.done || (own && d.half !== f.half)) continue;
      d.place();
      const e = Math.hypot(scr.x - f.x, scr.y - f.y);
      if (e < near) { near = e; best = d; }
    }
    return near < Math.max(240, this.b.h * 0.6) ? best : null;
  }
  update(dt: number): void {
    for (const d of this.drives) d.update(dt);
    this.o.update?.(dt);
  }
  hint(half: Half, out: Hint): boolean {
    const d = this.next(half);
    if (!d) return false;
    d.place();
    out.motion = d.spec.mode === 'turn' ? 'turn' : d.spec.mode === 'rock' ? 'pump' : 'line';
    out.x = scr.x;
    out.y = scr.y;
    out.gx = d.world.x;
    out.gy = d.world.y;
    out.gz = d.world.z;
    out.size = Math.max(0.2, d.spec.r * (d.spec.mode === 'turn' ? 1.05 : 0.6));
    out.tray = false;
    if (d.spec.mode === 'pull') {
      const dir = d.spec.dir ?? [0, -1, 0], x = scr.x, y = scr.y;
      w.set(dir[0], dir[1], dir[2]).transformDirection(d.spec.on.matrixWorld).multiplyScalar(d.spec.r).add(d.world);
      this.b.toScreen(w, scr);
      out.tx = scr.x;
      out.ty = scr.y;
      out.x = x;
      out.y = y;
    }
    return true;
  }
  help(half: Half, _dt: number): void {
    const d = this.next(half);
    if (!d) return;
    if (d.spec.mode === 'turn') d.vel = Math.max(d.vel, 5);
    else if (d.pos <= 0.001 || d.pos === -1) d.go();
  }
  settle(): void {
    for (const d of this.drives) d.settle();
    this.o.exit?.(true);
  }
  pack(): unknown {
    return this.drives.map((d) => Math.round(d.p * 100) / 100);
  }
  unpack(data: unknown): void {
    if (Array.isArray(data) && data.length === this.drives.length) this.drives.forEach((d, i) => d.resume(clamp(Number(data[i]) || 0, 0, 1)));
  }
}
export const drive = (b: Bench, o: DriveOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new DriveStep(b, o) });
