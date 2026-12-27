/**
 * Work on a surface: every place the hand has been is done, and only there. `cover` is for planing,
 * waxing, spreading glue; `tint` gives whole parts a colour by touching them with a pot in hand.
 */
import { Vector3 } from 'three';
import type { Object3D } from 'three';

import type { Bench } from '../bench.ts';
import type { ToolSpec } from '../tools.ts';
import type { TraySpec } from '../tray.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef, V3 } from '../types.ts';
import { FreeStep, type Hit } from './free.ts';

const v = new Vector3(), scr = { x: 0, y: 0 };

export interface CoverOpts {
  id: string;
  icon: string;
  shot: Shot;
  on: Object3D;
  /** The little places, in the space of `on`. */
  cells(): V3[];
  /** World radius of the tool. */
  r: number;
  out: V3;
  tool: ToolSpec;
  sound: string;
  /** Draw place `i`: `k` goes softly from 0 to 1. */
  show(i: number, k: number): void;
  /** A place was reached for the first time. */
  hit?(i: number, at: Vector3): void;
  /** While the tool is moving: `along` px since the last call, signed to the right. */
  slide?(half: Half, at: Vector3, along: number): void;
  enter?(): void;
  exit?(instant: boolean): void;
  update?(dt: number): void;
}
/** Px of a stroke that misses everything for a second's worth of work. */
const BESIDE = 420;
class CoverHand implements Holdable {
  half: Half = 0;
  on = false;
  readonly pos = new Vector3();
  private x = 0;
  private y = 0;
  private readonly s: CoverStep;
  constructor(s: CoverStep) { this.s = s; }
  down(f: Finger): void {
    this.half = f.half;
    this.on = true;
    this.x = f.x;
    this.y = f.y;
    this.s.nearest(f.x, f.y, f.half, this.pos);
    this.s.work(f.x, f.y, f.half, 1.25);
  }
  move(f: Finger): void {
    const dx = f.x - this.x, dy = f.y - this.y, n = Math.min(14, Math.floor(Math.hypot(dx, dy) / 12));
    if (!n) return;
    const x0 = this.x, y0 = this.y;
    let met = false;
    for (let i = 1; i <= n; i++) met = this.s.work(x0 + (dx * i) / n, y0 + (dy * i) / n, f.half, 1) || met;
    // Beside it, or where it is done already: the stroke counts all the same, for whatever lies nearest.
    if (!met) this.s.creep(f.x, f.y, f.half, Math.min(200, Math.hypot(dx, dy)) / BESIDE);
    this.x = f.x;
    this.y = f.y;
    this.s.follow(f.x, f.y, this.pos);
    this.s.slide(this.half, this.pos, dx);
  }
  stay(f: Finger, dt: number): void {
    if (f.still > 0.25 && f.t > 0.35) this.s.creep(f.x, f.y, f.half, dt);
  }
  up(f: Finger): void {
    this.on = false;
    // A tap does one good stroke.
    if (f.path < 16) this.s.creep(f.x, f.y, f.half, 0.7);
  }
}
class CoverStep implements Step {
  readonly end = 'auto' as const;
  readonly b: Bench;
  readonly o: CoverOpts;
  private readonly cells: { world: Vector3; half: Half; on: boolean; k: number }[];
  private readonly hands: [CoverHand, CoverHand];
  private left: number;
  private owed = 0;
  private sound = 0;
  private notes = 0;
  constructor(b: Bench, o: CoverOpts) {
    this.b = b;
    this.o = o;
    const c = Math.cos(o.shot.yaw), d = -Math.sin(o.shot.yaw);
    // Asked first: it may put the thing in its place, and the places on it have to be where one sees them.
    const cells = o.cells();
    o.on.updateWorldMatrix(true, false);
    this.cells = cells.map((p) => {
      const world = o.on.localToWorld(new Vector3(p[0], p[1], p[2]));
      const side = (world.x - o.shot.at[0]) * c + (world.z - o.shot.at[2]) * d > 0 ? 1 : 0;
      return { world, half: b.players === 2 ? side : 0, on: false, k: 0 };
    });
    this.left = this.cells.length;
    this.hands = [new CoverHand(this), new CoverHand(this)];
  }
  enter(): void {
    this.o.enter?.();
    this.cells.forEach((c, i) => this.o.show(i, c.k));
    for (const h of [0, 1] as const) this.hands[h].pos.copy((this.cells.find((c) => c.half === h) ?? this.cells[0]!).world);
  }
  exit(): void {
    this.o.exit?.(false);
  }
  complete(): boolean {
    return this.left <= 0;
  }
  private reach(at: Vector3): number {
    return Math.max(30, this.o.r * this.b.pxAt(at));
  }
  /** Everything under the tool is done. */
  work(x: number, y: number, half: Half, k: number): boolean {
    const had = this.left;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i]!;
      if (c.on) continue;
      this.b.toScreen(c.world, scr);
      if (Math.hypot(scr.x - x, scr.y - y) < this.reach(c.world) * k) this.mark(i, half);
    }
    return this.left < had;
  }
  private mark(i: number, half: Half): void {
    const c = this.cells[i]!;
    if (c.on) return;
    c.on = true;
    this.left--;
    this.b.busy(half);
    this.o.hit?.(i, c.world);
    if (this.b.time - this.sound > 0.1) {
      this.sound = this.b.time;
      this.b.sfx(this.o.sound, 0.9, 0.9 + 0.3 * (1 - this.left / this.cells.length));
    }
    const n = Math.floor((1 - this.left / this.cells.length) * 4);
    if (n > this.notes) this.b.noteUp(this.notes = n, 0.5);
  }
  nearest(x: number, y: number, half: Half, out: Vector3 | null): number {
    let best = -1, d = 1e9;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i]!;
      if (c.on) continue;
      this.b.toScreen(c.world, scr);
      const e = Math.hypot(scr.x - x, scr.y - y) + (c.half === half ? 0 : 400);
      if (e < d) { d = e; best = i; }
    }
    if (best >= 0 && out) out.copy(this.cells[best]!.world);
    return best;
  }
  /** The tool under the finger, kept on the surface. */
  follow(x: number, y: number, out: Vector3): void {
    this.b.facing(x, y, out, v);
    let d = 1e9, at = this.cells[0]!.world;
    for (const c of this.cells) {
      const e = c.world.distanceToSquared(v);
      if (e < d) { d = e; at = c.world; }
    }
    if (d > this.o.r * this.o.r) v.sub(at).setLength(this.o.r).add(at);
    out.copy(v);
  }
  slide(half: Half, at: Vector3, along: number): void {
    this.o.slide?.(half, at, along);
  }
  /** A finger that rests, a tap or the friend: it goes on from here by itself. */
  creep(x: number, y: number, half: Half, dt: number): void {
    this.owed += dt * 9;
    const h = this.hands[half];
    while (this.owed >= 1) {
      this.owed--;
      const i = this.nearest(x, y, half, null);
      if (i < 0) return;
      const was = h.pos.x;
      h.pos.copy(this.cells[i]!.world);
      this.mark(i, half);
      this.o.slide?.(half, h.pos, (h.pos.x - was) * 60);
    }
  }
  grab(f: Finger): Holdable | null {
    if (this.left <= 0) return null;
    return this.hands[f.half];
  }
  update(dt: number): void {
    // The last crumbs go by themselves: nobody has to hunt for one spot.
    if (this.left > 0 && this.left <= this.cells.length * 0.08) for (let i = 0; i < this.cells.length; i++) this.mark(i, 0);
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i]!;
      if (c.on && c.k < 1) {
        c.k = Math.min(1, c.k + dt * 4);
        this.o.show(i, c.k);
      }
    }
    for (let h = 0; h < this.b.halves; h++) {
      const t = this.b.tools[h as Half], hand = this.hands[h]!;
      if (this.nearest(0, 0, h as Half, null) < 0 && !hand.on) { t.put(null); continue; }
      if (!t.inHand) t.put(this.o.tool);
      t.aim.pos.copy(hand.pos);
      t.aim.out.set(this.o.out[0], this.o.out[1], this.o.out[2]).transformDirection(this.o.on.matrixWorld);
      t.aim.press = hand.on ? 1 : 0;
      t.aim.roll = 0;
      t.aim.size = 1;
    }
    this.o.update?.(dt);
  }
  hint(half: Half, out: Hint): boolean {
    const i = this.nearest(this.b.w * (this.b.players === 2 ? (half ? 0.75 : 0.25) : 0.4), this.b.h / 2, half, null);
    if (i < 0) return false;
    const c = this.cells[i]!;
    this.b.toScreen(c.world, scr);
    out.motion = 'rub';
    out.x = scr.x;
    out.y = scr.y;
    out.gx = c.world.x;
    out.gy = c.world.y;
    out.gz = c.world.z;
    out.size = this.o.r * 1.2;
    out.tray = false;
    return true;
  }
  help(half: Half, dt: number): void {
    this.b.toScreen(this.hands[half].pos, scr);
    this.creep(scr.x, scr.y, half, dt * 0.8);
  }
  settle(): void {
    this.o.enter?.();
    this.cells.forEach((c, i) => { c.on = true; c.k = 1; this.o.show(i, 1); });
    this.left = 0;
    this.o.exit?.(true);
  }
  pack(): unknown {
    return this.cells.map((c) => (c.on ? '1' : '0')).join('');
  }
  unpack(d: unknown): void {
    if (typeof d !== 'string' || d.length !== this.cells.length) return;
    this.cells.forEach((c, i) => {
      if (d[i] !== '1' || c.on) return;
      c.on = true;
      c.k = 1;
      this.left--;
      this.o.show(i, 1);
    });
  }
}
export const cover = (b: Bench, o: CoverOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new CoverStep(b, o) });

export interface TintPart {
  id: string;
  on: Object3D;
  at: V3;
  r: number;
}
export interface TintOpts {
  id: string;
  icon: string;
  shot: Shot;
  parts(): TintPart[];
  /** Pots (`hue:mint`) and whatever else, `pat:dots` for instance. */
  items(): TraySpec[];
  /** Give this part this colour or pattern. */
  tint(part: string, item: string, instant: boolean): void;
  exit?(instant: boolean): void;
}
/** Colour by touch: a pot is picked, and whatever is touched wears it. What was chosen is in `b.store[id]` as `{ 'hood hue': 'hue:mint' }`. */
class TintStep extends FreeStep {
  readonly enough: number;
  private readonly o: TintOpts;
  private readonly parts: TintPart[];
  private readonly color = ['', ''];
  private readonly done: Record<string, string>;
  private turn = 0;
  /** Two children: which parts belong to whom. An odd one is for whoever comes first. */
  private readonly whose = new Map<string, Half>();
  constructor(b: Bench, o: TintOpts) {
    super(b, o.items);
    this.o = o;
    this.parts = o.parts();
    this.enough = Math.min(2, this.parts.length);
    const s = b.store[o.id];
    this.done = s && typeof s === 'object' && !Array.isArray(s) ? { ...(s as Record<string, string>) } : {};
    this.made = Object.keys(this.done).length;
  }
  override enter(): void {
    super.enter();
    if (this.b.players === 2) {
      const row = this.parts.map((p) => { this.where(p, v); this.b.toScreen(v, scr); return { id: p.id, x: scr.x }; }).sort((a, c) => a.x - c.x), n = Math.floor(row.length / 2);
      row.forEach((p, i) => { if (i < n) this.whose.set(p.id, 0); else if (i >= row.length - n) this.whose.set(p.id, 1); });
    }
    for (const [k, id] of Object.entries(this.done)) this.o.tint(k.split(' ')[0]!, id, true);
  }
  protected override chose(h: Half, id: string): void {
    for (const k of this.b.players === 1 ? [0, 1] : [h]) this.color[k] = id;
  }
  private where(p: TintPart, out: Vector3): void {
    p.on.updateWorldMatrix(true, false);
    p.on.localToWorld(out.set(p.at[0], p.at[1], p.at[2]));
  }
  surface(f: { x: number; y: number }, out: Hit, half: Half): boolean {
    // Two children: a brush finds a part of its own from anywhere, and never paints over the other's.
    let d = this.b.players === 2 ? 1e9 : 90;
    let found = false;
    for (const p of this.parts) {
      if ((this.whose.get(p.id) ?? half) !== half) continue;
      this.where(p, v);
      this.b.toScreen(v, scr);
      const e = Math.hypot(scr.x - f.x, scr.y - f.y) - p.r * this.b.pxAt(v);
      if (e < d) {
        d = e;
        found = true;
        out.pos.copy(v);
        out.part = p.id;
      }
    }
    return found;
  }
  middle(out: Vector3): Vector3 {
    this.where(this.parts[0]!, out);
    return out;
  }
  override next(out: Vector3, half: Half = 0): Vector3 {
    const mine = this.parts.filter((q) => (this.whose.get(q.id) ?? half) === half);
    const p = mine.find((q) => this.whose.has(q.id) && !this.done[q.id + ' hue']) ?? mine.find((q) => !this.done[q.id + ' hue']) ?? mine[this.turn % mine.length] ?? this.parts[0]!;
    this.where(p, out);
    return out;
  }
  use(h: Hit, half: Half): void {
    const item = this.color[half]!, key = `${h.part} ${item.split(':')[0]}`;
    if (!item || this.done[key] === item) return;
    if (this.b.players === 2) this.whose.set(h.part, half);
    this.done[key] = item;
    this.b.store[this.o.id] = this.done;
    this.made++;
    this.turn++;
    this.o.tint(h.part, item, false);
    this.b.sfx('squish', 1, 0.9 + (this.turn % 6) * 0.08);
    this.b.fx.dot(h.pos, { n: 8, color: 0xffffff, size: 0.05, out: 0.9, up: 0.6, fall: 0.1, life: 0.5, spread: 0.2 });
  }
  override hint(half: Half, out: Hint): boolean {
    super.hint(half, out);
    out.motion = 'tap';
    return true;
  }
  override exit(): void {
    this.o.exit?.(false);
  }
  settle(): void {
    for (const [k, id] of Object.entries(this.done)) this.o.tint(k.split(' ')[0]!, id, true);
    this.o.exit?.(true);
  }
  pack(): unknown {
    return this.made;
  }
}
export const tint = (b: Bench, o: TintOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new TintStep(b, o) });
