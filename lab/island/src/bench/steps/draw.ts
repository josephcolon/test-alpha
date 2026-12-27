/**
 * Drawing that becomes a thing. `profile`: a line that is pulled up and down with the finger (a hem,
 * a wire). `scribe`: strokes that repeat in a circle, so every scribble turns into a flower.
 */
import { Vector3, type Object3D } from 'three';
import { clamp, damp } from '../../core/math.ts';
import type { Bench } from '../bench.ts';
import type { TraySpec } from '../tray.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef } from '../types.ts';
import { Palette, nothingMore } from './palette.ts';

const v = new Vector3(), scr = { x: 0, y: 0 };

export interface ProfileOpts {
  id: string;
  icon: string;
  shot: Shot;
  on: Object3D;
  /** How many points the line has, and between which values they move. */
  n: number;
  min: number;
  max: number;
  /** Where point `i` is when it has this value, in the space of `on`. */
  at(i: number, value: number, out: Vector3): void;
  /** Point `j` that moves together with `i` (the other half of a crown). */
  twin?(i: number): number;
  first(): number[];
  /** Draw it; called while anything still moves. */
  show(line: readonly number[], instant: boolean): void;
  sound: string;
  items?(): TraySpec[];
  picked?(half: Half, group: string, value: string): void;
  enter?(): void;
  exit?(instant: boolean): void;
  update?(dt: number): void;
}
class ProfileStep implements Step {
  readonly end = 'tick' as const;
  private readonly b: Bench;
  private readonly o: ProfileOpts;
  private readonly palette: Palette;
  /** Where the line is, and where it wants to be. */
  readonly now: number[];
  private readonly want: number[];
  private pulled = 0;
  private readonly did = [false, false];
  /** Two children: on which side of the picture each point lies. Each pulls at its own side only. */
  private sides: Half[] | null = null;
  private hiss = 0;
  private helped = 0;
  constructor(b: Bench, o: ProfileOpts) {
    this.b = b;
    this.o = o;
    this.palette = new Palette(b);
    const s = b.store[o.id];
    this.want = Array.isArray(s) && s.length === o.n ? s.map((q) => clamp(Number(q) || 0, o.min, o.max)) : o.first();
    this.now = [...this.want];
  }
  enter(): void {
    this.o.enter?.();
    if (this.o.items) {
      this.palette.changed = (h, g, x) => this.o.picked?.(h, g, x);
      this.palette.show(this.o.items());
    }
    this.o.show(this.now, true);
  }
  idle(half: Half): boolean {
    return !this.did[half];
  }
  private side(i: number): Half {
    if (!this.sides) {
      const { min, max, n } = this.o;
      this.sides = Array.from({ length: n }, (_, j) => { this.world(j, (min + max) / 2); return this.b.halfOf(scr.x); });
      if (!this.sides.includes(0) || !this.sides.includes(1)) this.sides = this.sides.map((_, j) => (j < n / 2 ? 0 : 1));
    }
    return this.sides[i]!;
  }
  exit(): void {
    this.keep();
    this.o.show(this.want, false);
    this.o.exit?.(false);
  }
  settle(): void {
    this.o.show(this.want, true);
    this.o.exit?.(true);
  }
  private keep(): void {
    // What is kept is what is shown: the line itself takes the rounded values.
    for (let i = 0; i < this.want.length; i++) this.want[i] = Math.round(this.want[i]! * 100) / 100;
    this.b.store[this.o.id] = [...this.want];
  }
  complete(): boolean {
    return this.pulled > 0.7;
  }
  ready(): boolean {
    return this.complete();
  }
  pack(): unknown {
    this.keep();
    return Math.round(this.pulled * 10) / 10;
  }
  unpack(d: unknown): void {
    this.pulled = Number(d) || 0;
  }
  private world(i: number, value: number): void {
    this.o.at(i, value, v);
    this.o.on.updateWorldMatrix(true, false);
    this.o.on.localToWorld(v);
    this.b.toScreen(v, scr);
  }
  /** The nearest point of the line goes to the finger and takes its neighbours along. */
  private pull(x: number, y: number, k: number, half: Half): void {
    const { o } = this, two = this.b.players === 2;
    if (two) this.side(0);
    let best = 0, d = 1e9, value = 0;
    for (let i = 0; i < o.n; i++) {
      if (two && this.sides![i] !== half) continue;
      this.world(i, o.min);
      const ax = scr.x, ay = scr.y;
      this.world(i, o.max);
      const dx = scr.x - ax, dy = scr.y - ay, l2 = dx * dx + dy * dy || 1, t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), e = Math.hypot(ax + dx * t - x, ay + dy * t - y);
      if (e < d) { d = e; best = i; value = o.min + (o.max - o.min) * t; }
    }
    // The other half of a crown follows by itself, unless another child is bending it.
    for (const c of o.twin && !two ? [best, o.twin(best)] : [best])
      for (let j = -3; j <= 3; j++) {
        const i = c + j;
        if (i < 0 || i >= o.n || (two && this.sides![i] !== half)) continue;
        const w = [1, 0.62, 0.2, 0.04][Math.abs(j)]! * k, was = this.want[i]!;
        this.want[i] = was + (value - was) * w;
        this.pulled += Math.abs(this.want[i]! - was) * 0.4;
      }
    this.world(best, value);
    if (this.b.time - this.hiss > 0.12) {
      this.hiss = this.b.time;
      this.b.sfx(o.sound, 0.8, 0.85 + ((value - o.min) / (o.max - o.min)) * 0.5);
      this.b.fx.dot(v, { n: 2, color: 0xffffff, size: 0.022, out: 0.35, up: 0.3, fall: 0.15, life: 0.5 });
    }
  }
  private readonly hand: Holdable = {
    down: (f) => { this.did[f.half] = true; this.pull(f.x, f.y, 0.8, f.half); this.pulled += 0.25; },
    move: (f, dx, dy) => {
      const n = Math.min(10, Math.ceil(Math.hypot(dx, dy) / 14));
      for (let i = 1; i <= n; i++) this.pull(f.x - dx + (dx * i) / n, f.y - dy + (dy * i) / n, 0.55, f.half);
    },
  };
  grab(f: Finger): Holdable | null {
    if (this.o.items && this.palette.take(f)) return nothingMore;
    return this.hand;
  }
  update(dt: number): void {
    let moved = false;
    for (let i = 0; i < this.now.length; i++) {
      const was = this.now[i]!;
      if (Math.abs(was - this.want[i]!) < 0.002) continue;
      this.now[i] = damp(was, this.want[i]!, 14, dt);
      moved = true;
    }
    if (moved) this.o.show(this.now, false);
    this.o.update?.(dt);
  }
  /** Another place each time, so that taps alone make a lively line too. */
  private place(half: Half): number {
    const { n } = this.o, k = Math.floor(this.pulled * 3), f = this.b.players === 2 ? (half ? 0.62 : 0.2) + (k % 3) * 0.09 : 0.2 + ((k * 7) % 11) * 0.06;
    return clamp(Math.round(f * (n - 1)), 1, n - 2);
  }
  hint(half: Half, out: Hint): boolean {
    let i = this.place(half);
    const mid = (this.o.min + this.o.max) / 2;
    // Points may run round the back or from right to left: take the one that really lies on this side.
    if (this.b.players === 2) {
      this.world(i, mid);
      if (this.b.halfOf(scr.x) !== half) i = this.o.n - 1 - i;
    }
    this.world(i, this.now[i]!);
    out.motion = 'line';
    out.x = clamp(scr.x, 50, this.b.w - 50);
    out.y = clamp(scr.y, 60, this.b.h - 90);
    out.gx = v.x; out.gy = v.y; out.gz = v.z;
    this.world(i, this.now[i]! > mid ? this.o.min : this.o.max);
    out.tx = clamp(scr.x, 50, this.b.w - 50);
    out.ty = scr.y;
    // A tap already pulls it a little the right way.
    out.y += (out.ty - out.y) * 0.4;
    out.size = 0.2;
    out.tray = false;
    return true;
  }
  help(half: Half, dt: number): void {
    this.helped += dt;
    if (this.helped < 0.5) return;
    this.helped = 0;
    const i = this.place(half);
    this.world(i, this.now[i]! > (this.o.min + this.o.max) / 2 ? this.o.min : this.o.max);
    this.pull(scr.x, scr.y, 0.7, half);
    this.pulled += 0.1;
  }
}
export const profile = (b: Bench, o: ProfileOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new ProfileStep(b, o) });

export interface ScribeOpts {
  id: string;
  icon: string;
  shot: Shot;
  /** The round plate; its face looks along +z, `r` is its radius. */
  on: Object3D;
  z: number;
  r: number;
  turns: number;
  /** Most strokes; the oldest make room. */
  max?: number;
  /** x0 y0 x1 y1 in hundredths of the radius. Called after every stroke. */
  show(lines: readonly number[], instant: boolean): void;
  items(): TraySpec[];
  picked(half: Half, group: string, value: string): void;
  enter?(): void;
  exit?(instant: boolean): void;
  update?(dt: number): void;
}
class ScribeStep implements Step {
  readonly end = 'tick' as const;
  private readonly b: Bench;
  private readonly o: ScribeOpts;
  private readonly palette: Palette;
  readonly lines: number[];
  private readonly last = [new Vector3(), new Vector3()];
  private sound = 0;
  private wait = 0;
  private flowers = 0;
  private readonly did = [false, false];
  /** Who drew each stroke: when the plate is full, only one's own oldest strokes make room. */
  private readonly by: (Half | -1)[];
  constructor(b: Bench, o: ScribeOpts) {
    this.b = b;
    this.o = o;
    this.palette = new Palette(b);
    const s = b.store[o.id];
    this.lines = Array.isArray(s) && s.length % 4 === 0 && s.every((q) => typeof q === 'number') ? s.map((q: number) => clamp(q, -100, 100)) : [];
    this.by = Array.from({ length: this.lines.length / 4 }, () => -1 as const);
  }
  idle(half: Half): boolean {
    return !this.did[half];
  }
  enter(): void {
    this.o.enter?.();
    this.palette.changed = (h, g, x) => this.o.picked(h, g, x);
    this.palette.show(this.o.items());
    this.o.show(this.lines, true);
  }
  exit(): void {
    this.b.store[this.o.id] = this.lines;
    this.o.exit?.(false);
  }
  settle(): void {
    this.o.show(this.lines, true);
    this.o.exit?.(true);
  }
  complete(): boolean {
    return this.lines.length >= 16;
  }
  ready(): boolean {
    return this.complete();
  }
  pack(): unknown {
    this.b.store[this.o.id] = this.lines;
    return this.lines.length;
  }
  /** The finger on the plate, in hundredths; beyond the rim it runs along the rim. */
  private on(x: number, y: number, out: Vector3): void {
    v.set(0, 0, this.o.z);
    this.o.on.updateWorldMatrix(true, false);
    this.o.on.localToWorld(v);
    this.b.facing(x, y, v, out);
    this.o.on.worldToLocal(out);
    out.z = 0;
    out.multiplyScalar(100 / this.o.r);
    if (out.length() > 96) out.setLength(96);
  }
  private line(x0: number, y0: number, x1: number, y1: number, half: Half): void {
    const { by } = this, max = this.o.max ?? 120, two = this.b.players === 2;
    this.did[half] = true;
    if (two ? by.filter((h) => h !== (half ? 0 : 1)).length >= max / 2 : by.length >= max) {
      const i = two ? by.findIndex((h) => h !== (half ? 0 : 1)) : 0;
      by.splice(i, 1);
      this.lines.splice(i * 4, 4);
    }
    by.push(half);
    this.lines.push(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1));
  }
  private stroke(half: Half, to: Vector3): void {
    const a = this.last[half]!;
    if (a.distanceTo(to) < 5) return;
    this.line(a.x, a.y, to.x, to.y, half);
    a.copy(to);
    this.o.show(this.lines, false);
    this.scratch(to);
  }
  private scratch(at: Vector3): void {
    if (this.b.time - this.sound < 0.09) return;
    this.sound = this.b.time;
    this.b.sfx('scrub', 0.45, 1.5 + at.length() * 0.006);
    v.set((at.x * this.o.r) / 100, (at.y * this.o.r) / 100, this.o.z + 0.03);
    this.o.on.localToWorld(v);
    this.b.fx.dot(v, { n: 3, color: [0xffe28a, 0xffffff], size: 0.02, out: 0.5, up: 0.4, fall: 0.3, life: 0.5 });
  }
  /** A touch draws a petal there. */
  private petal(x: number, y: number, half: Half): void {
    const l = Math.max(18, Math.hypot(x, y)), ux = x / l, uy = y / l, r = 13;
    let px = x + ux * r, py = y + uy * r;
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r * 0.62, qx = x + ux * c - uy * s, qy = y + uy * c + ux * s;
      this.line(px, py, qx, qy, half);
      px = qx;
      py = qy;
    }
    this.flowers++;
    this.o.show(this.lines, false);
    this.b.sfx('bead', 0.8, 1 + (this.flowers % 5) * 0.12);
    this.scratch(v.set(x, y, 0).clone());
  }
  private readonly hand: Holdable = {
    down: (f) => this.on(f.x, f.y, this.last[f.half]!),
    move: (f) => { this.on(f.x, f.y, w); this.stroke(f.half, w); },
    stay: (f, dt) => {
      if (f.still < 0.35 || f.t < 0.5) return;
      this.wait += dt;
      if (this.wait > 0.45) { this.wait = 0; this.spin(f.half); }
    },
    up: (f) => { if (f.path < 12) { this.on(f.x, f.y, w); this.petal(w.x, w.y, f.half); } },
  };
  /** Resting on it (or the friend): petals further and further out. */
  private spin(half: Half): void {
    const a = this.flowers * 2.4, r = 22 + ((this.flowers * 17) % 62);
    this.petal(Math.sin(a) * r, Math.cos(a) * r, half);
  }
  grab(f: Finger): Holdable | null {
    return this.palette.take(f) ? nothingMore : this.hand;
  }
  update(dt: number): void {
    this.o.update?.(dt);
  }
  hint(half: Half, out: Hint): boolean {
    const r = (0.3 + ((this.flowers * 3) % 5) * 0.13) * this.o.r;
    v.set((this.b.players === 2 && !half ? -1 : 1) * r, r * 0.4 * (this.flowers % 2 ? 1 : -1), this.o.z);
    this.o.on.updateWorldMatrix(true, false);
    this.o.on.localToWorld(v);
    this.b.toScreen(v, scr);
    out.motion = 'rub';
    out.x = scr.x;
    out.y = scr.y;
    out.gx = v.x; out.gy = v.y; out.gz = v.z;
    out.tx = scr.x + 40;
    out.ty = scr.y;
    out.size = this.o.r * 0.35;
    out.tray = false;
    return true;
  }
  help(half: Half, dt: number): void {
    this.wait += dt;
    if (this.wait > 0.8) { this.wait = 0; this.spin(half); }
  }
}
const w = new Vector3();
export const scribe = (b: Bench, o: ScribeOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new ScribeStep(b, o) });
