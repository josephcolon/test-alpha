/**
 * Things that must reach each other. `pipes`: every touch gives a piece a quarter turn; right pieces
 * click and stay, and the water runs as far as the way is open. `wires`: a loose end is led to a
 * lamp, any lamp, and the lamp lights in the colour of its wire. There is no wrong wire.
 */
import { BufferAttribute, DynamicDrawUsage, Group, Mesh, Object3D, Vector3 } from 'three';
import { Spring, clamp, damp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import type { Bench } from '../bench.ts';
import { tubeThrough, type P4 } from '../shapes.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef, V3 } from '../types.ts';
import { mostWork } from './effort.ts';

const v = new Vector3(), w = new Vector3(), scr = { x: 0, y: 0 };
/** Directions on the board: right, up, left, down. */
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

/** A way over a board of `cols` x `rows`, from the left edge to the right one; drawn from the seed, never crossing itself. */
export function pipeWay(b: Bench, cols: number, rows: number): number[][] {
  const kept = b.store['~way'];
  if (Array.isArray(kept) && kept.length >= cols && kept.every((c) => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite))) return kept as number[][];
  const way: number[][] = [];
  let y = b.rng.int(0, rows - 1);
  for (let x = 0; x < cols; x++) {
    way.push([x, y]);
    // Up or down in this column, but not in the first and last ones: water comes in and goes out straight.
    if (x === cols - 1) break;
    let to = b.rng.int(0, rows - 1);
    if (to === y && b.rng.next() < 0.75) to = (y + 1) % rows;
    while (y !== to) { y += Math.sign(to - y); way.push([x, y]); }
  }
  b.store['~way'] = way;
  return way;
}
export interface PipeOpts {
  id: string;
  icon: string;
  shot: Shot;
  /** The board: pieces lie in its xy plane and look along +z. */
  on: Object3D;
  way: number[][];
  cols: number;
  rows: number;
  /** Size of a square. */
  size: number;
  color: number;
  water: number;
  /** The water is through: whatever it was wanted for. */
  through(instant: boolean): void;
  /** How far the water is, 0..1. */
  flow?(k: number): void;
  enter?(): void;
  exit?(instant: boolean): void;
}
interface Piece {
  mesh: Mesh;
  at: Vector3;
  bend: boolean;
  turns: number;
  right: number;
  angle: number;
  kick: Spring;
  ok: boolean;
  half: Half;
}
class PipeStep implements Step {
  readonly end = 'auto' as const;
  private readonly b: Bench;
  private readonly o: PipeOpts;
  private readonly board = new Group();
  private readonly pieces: Piece[] = [];
  private readonly water: Mesh;
  private readonly total: number;
  /** Pieces the water has filled. */
  private level = 0;
  private over = false;
  private drip = 0;
  private count = 0;
  private readonly tapHold: Holdable;
  private held: Piece | null = null;
  constructor(b: Bench, o: PipeOpts) {
    this.b = b;
    this.o = o;
    const { way, size, cols, rows } = o, s = size / 2;
    const px = (x: number): number => (x - (cols - 1) / 2) * size, py = (y: number): number => (y - (rows - 1) / 2) * size;
    o.on.add(this.board);
    const straight = pipe(o.color, [[-s, 0, 0, s * 0.42], [0, 0, 0, s * 0.42], [s, 0, 0, s * 0.42]], [[-1, 0], [1, 0]], s);
    const bent = pipe(o.color, [[-s, 0, 0, s * 0.42], [-s * 0.32, -s * 0.05, 0, s * 0.42], [-s * 0.05, -s * 0.32, 0, s * 0.42], [0, -s, 0, s * 0.42]], [[-1, 0], [0, -1]], s);
    // Little drops of glass in the pipes would cost too much: the water is one ribbon on top of all of them.
    const line: P4[] = [[px(way[0]![0]!) - size * 0.9, py(way[0]![1]!), s * 0.27, s * 0.27]];
    // Not more quarter turns in all than small hands like to make.
    const quota = mostWork(b) * b.halves - 1;
    let extra = quota - way.length;
    way.forEach(([x, y], i) => {
      const from = i ? way[i - 1]! : [x! - 1, y!], to = i < way.length - 1 ? way[i + 1]! : [x! + 1, y!];
      const a = side(from[0]! - x!, from[1]! - y!), c = side(to[0]! - x!, to[1]! - y!), bend = (a + 2) % 4 !== c;
      // The bend joins left (2) and down (3) when it is not turned; a straight piece left and right.
      const right = bend ? ((a + 1) % 4 === c ? (a + 2) % 4 : (c + 2) % 4) : a % 2;
      const mesh = bend ? bent.clone() : straight.clone();
      if (i) mesh.userData.shared = true;
      mesh.position.set(px(x!), py(y!), 0);
      mesh.castShadow = false;
      this.board.add(mesh);
      const saved = Number((b.store[o.id + ':t'] as number[] | undefined)?.[i]);
      let wrong = i < quota ? 1 : 0;
      if (bend && extra > 0 && b.rng.next() < 0.5) { wrong++; extra--; }
      const turns = Number.isFinite(saved) ? saved : right - wrong;
      this.pieces.push({ mesh, at: mesh.position, bend, turns, right, angle: (turns * Math.PI) / 2, kick: new Spring(0, 180, 11), ok: false, half: 0 });
      line.push([px(x!), py(y!), s * 0.27, s * 0.27]);
    });
    // Both shapes are freed once although many meshes share them.
    this.pieces.forEach((p) => { p.mesh.userData.shared = true; });
    for (const g of [straight, bent]) { g.visible = false; this.board.add(g); }
    const last = way[way.length - 1]!;
    line.push([px(last[0]!) + size * 0.9, py(last[1]!), s * 0.27, s * 0.27]);
    this.total = way.length + 1;
    const wet = new Builder().add(tubeThrough(line, way.length * 8 + 8, 6), o.water).mesh();
    wet.castShadow = false;
    wet.geometry.setDrawRange(0, 0);
    this.board.add(wet);
    this.water = wet;
    this.tapHold = { move: (f) => { if (f.path > 70) { f.path = 0; const p = this.near(f); if (p && p !== this.held) this.turn(p); } } };
    this.board.visible = false;
  }
  enter(): void {
    this.board.visible = true;
    this.o.enter?.();
    const { b, o } = this;
    for (const p of this.pieces) {
      o.on.updateWorldMatrix(true, false);
      this.board.localToWorld(v.copy(p.at));
      const c = Math.cos(o.shot.yaw), d = -Math.sin(o.shot.yaw);
      p.half = b.players === 2 && (v.x - o.shot.at[0]) * c + (v.z - o.shot.at[2]) * d > 0 ? 1 : 0;
      p.mesh.rotation.z = p.angle;
      p.ok = this.fits(p);
    }
  }
  exit(): void {
    this.o.exit?.(false);
  }
  private fits(p: Piece): boolean {
    const m = p.bend ? 4 : 2;
    return (((p.turns - p.right) % m) + m) % m === 0;
  }
  private open(): number {
    let n = 0;
    while (n < this.pieces.length && this.pieces[n]!.ok) n++;
    return n;
  }
  complete(): boolean {
    return this.over;
  }
  private near(f: Finger): Piece | null {
    let best: Piece | null = null, d = 1e9;
    const own = this.pieces.some((p) => !p.ok && p.half === f.half);
    for (const p of this.pieces) {
      this.board.localToWorld(v.copy(p.at));
      this.b.toScreen(v, scr);
      const reach = this.o.size * 0.62 * this.b.pxAt(v);
      let e = Math.hypot(scr.x - f.x, scr.y - f.y);
      // A finger on a piece means that one; beside the way it means the next that is still to be turned.
      if (e > reach) e += p.ok ? 500 : 120;
      if (own && p.half !== f.half && !p.ok) e += 300;
      if (e < d) { d = e; best = p; }
    }
    return best;
  }
  private turn(p: Piece): void {
    const { b } = this;
    this.held = p;
    p.kick.v += 5;
    if (p.ok) {
      b.sfx('clink', 0.5, 1.3);
      return;
    }
    p.turns++;
    b.sfx('ratchet', 1, 1.1);
    p.ok = this.fits(p);
    b.store[this.o.id + ':t'] = this.pieces.map((q) => q.turns);
    if (p.ok) {
      this.board.localToWorld(v.copy(p.at));
      b.sfx('seat', 0.8, 1.2);
      b.noteUp(this.count++);
      b.fx.star(v, { n: 5, size: 0.05, out: 0.8, up: 0.7 });
    }
  }
  grab(f: Finger): Holdable | null {
    const p = this.near(f);
    if (!p) return null;
    this.turn(p);
    return this.tapHold;
  }
  update(dt: number): void {
    const { b, o } = this;
    for (const p of this.pieces) {
      p.angle = damp(p.angle, (p.turns * Math.PI) / 2, 14, dt);
      const k = p.kick.step(0, dt);
      p.mesh.rotation.z = p.angle;
      p.mesh.scale.setScalar(1 + k * 0.1);
    }
    const open = this.open(), all = open === this.pieces.length, to = all ? this.total : open + 0.45;
    if (this.level < to) this.level = Math.min(to, this.level + dt * (all ? 8 : 4));
    this.wet();
    if (this.level >= this.total && !this.over) {
      this.over = true;
      b.sfx('drip');
      o.through(false);
    }
    // At the end of the open way it drips.
    this.drip -= dt;
    if (!all && this.drip < 0 && this.level > to - 0.1) {
      this.drip = 0.42;
      const p = this.pieces[open]!, q = open ? this.pieces[open - 1]! : null;
      if (q) v.copy(q.at).lerp(p.at, 0.5);
      else v.set(p.at.x - o.size * 0.5, p.at.y, 0);
      v.z += o.size * 0.2;
      this.board.localToWorld(v);
      b.fx.dot(v, { n: 2, color: o.water, size: 0.035, out: 0.16, up: 0.1, fall: 0.6, life: 0.7, spread: 0.03 });
    }
  }
  private wet(): void {
    const g = this.water.geometry, n = g.getIndex()!.count, k = clamp(this.level / this.total, 0, 1);
    g.setDrawRange(0, Math.floor((n * k) / 36) * 36);
    this.o.flow?.(k);
  }
  hint(half: Half, out: Hint): boolean {
    const p = this.pieces.find((q) => !q.ok && q.half === half) ?? this.pieces.find((q) => !q.ok);
    if (!p) return false;
    this.board.localToWorld(v.copy(p.at));
    this.b.toScreen(v, scr);
    out.motion = 'tap';
    out.x = scr.x;
    out.y = scr.y;
    out.gx = v.x;
    out.gy = v.y;
    out.gz = v.z;
    out.size = this.o.size * 0.62;
    out.tray = false;
    return true;
  }
  private wait = 0;
  help(half: Half, dt: number): void {
    this.wait += dt;
    if (this.wait < 0.7) return;
    this.wait = 0;
    const p = this.pieces.find((q) => !q.ok && q.half === half) ?? this.pieces.find((q) => !q.ok);
    if (p) this.turn(p);
  }
  settle(): void {
    this.o.enter?.();
    this.board.visible = true;
    for (const p of this.pieces) {
      p.turns = p.right;
      p.ok = true;
      p.mesh.rotation.z = p.angle = (p.right * Math.PI) / 2;
    }
    this.level = this.total;
    this.wet();
    this.over = true;
    this.o.through(true);
    this.o.exit?.(true);
  }
}
const side = (dx: number, dy: number): number => DX.findIndex((x, i) => x === Math.sign(dx) && DY[i] === Math.sign(dy));
/** A piece of pipe with a collar at each end. */
function pipe(color: number, pts: P4[], ends: number[][], s: number): Mesh {
  const b = new Builder().add(tubeThrough(pts, 10, 10), color);
  for (const [x, y] of ends)
    b.tube(s * 0.54, s * 0.54, s * 0.3, PAL.cream, { at: [x! * s * 0.83, y! * s * 0.83, 0], rot: [0, 0, x ? Math.PI / 2 : 0], seg: 12 });
  return b.mesh();
}
export const pipes = (b: Bench, o: PipeOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new PipeStep(b, o) });

/** Soft cables that hang between two points: all of them are one mesh, rewritten in place. */
export class Cables {
  readonly mesh: Mesh;
  private static readonly RINGS = 14;
  private static readonly SEG = 6;
  private readonly pos: BufferAttribute;
  private readonly nor: BufferAttribute;
  constructor(colors: readonly number[], private readonly r = 0.035) {
    const { RINGS, SEG } = Cables, b = new Builder();
    for (const c of colors) b.add(tubeThrough([[0, 0, 0, r], [1, 0, 0, r]], RINGS - 1, SEG), c);
    this.mesh = b.mesh();
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.pos = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    this.nor = this.mesh.geometry.getAttribute('normal') as BufferAttribute;
    this.pos.setUsage(DynamicDrawUsage);
    this.nor.setUsage(DynamicDrawUsage);
  }
  /** Cable `i` from a to c, hanging by `sag`; all in the mesh's own space. */
  set(i: number, ax: number, ay: number, az: number, cx: number, cy: number, cz: number, sag: number): void {
    const { RINGS, SEG } = Cables, base = i * RINGS * SEG, { r } = this;
    for (let k = 0; k < RINGS; k++) {
      const t = k / (RINGS - 1), x = ax + (cx - ax) * t, y = ay + (cy - ay) * t - Math.sin(t * Math.PI) * sag, z = az + (cz - az) * t + Math.sin(t * Math.PI) * 0.06;
      // The side of the cable that is seen: across its way on the board, and towards the viewer.
      let tx = cx - ax, ty = cy - ay - Math.cos(t * Math.PI) * Math.PI * sag;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      for (let j = 0; j < SEG; j++) {
        const a = (j / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = base + k * SEG + j;
        this.pos.setXYZ(n, x - ty * c * r, y + tx * c * r, z + s * r);
        this.nor.setXYZ(n, -ty * c, tx * c, s);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
export interface WireOpts {
  id: string;
  icon: string;
  shot: Shot;
  on: Object3D;
  /** Where the wires begin, their colours, and where their loose ends lie at first. */
  plugs: { color: number; from: V3; at: V3 }[];
  lamps: V3[];
  /** Lamp `i` lights up in this colour (or is dark: null). */
  light(i: number, color: number | null, instant: boolean): void;
  enter?(): void;
  exit?(instant: boolean): void;
}
class WireStep implements Step, Holdable {
  readonly end = 'auto' as const;
  private readonly b: Bench;
  private readonly o: WireOpts;
  private readonly cables: Cables;
  private readonly group = new Group();
  private readonly plugs: { mesh: Mesh; pos: Vector3; lamp: number; finger: Finger | null; k: number; from: Vector3; half: Half }[];
  private readonly used: number[];
  private count = 0;
  constructor(b: Bench, o: WireOpts) {
    this.b = b;
    this.o = o;
    o.on.add(this.group);
    this.cables = new Cables(o.plugs.map((p) => p.color));
    this.group.add(this.cables.mesh);
    this.used = o.lamps.map(() => -1);
    this.plugs = o.plugs.map((p, i) => {
      const mesh = new Builder().tube(0.075, 0.095, 0.16, p.color, { seg: 12 }).tube(0.1, 0.1, 0.04, PAL.cream, { at: [0, -0.07, 0], seg: 12 })
        .tube(0.018, 0.018, 0.09, PAL.metal, { at: [-0.035, 0.11, 0], seg: 6 }).tube(0.018, 0.018, 0.09, PAL.metal, { at: [0.035, 0.11, 0], seg: 6 }).mesh();
      mesh.castShadow = false;
      this.group.add(mesh);
      return { mesh, pos: new Vector3(p.at[0], p.at[1], p.at[2]), lamp: -1, finger: null, k: 1, from: new Vector3(), half: (b.players === 2 ? i % 2 : 0) as Half };
    });
    if (b.players === 2) {
      // Each child has the wires that lie on its side.
      const mid = o.plugs.map((p, i) => ({ i, x: o.on.localToWorld(v.set(p.at[0], p.at[1], p.at[2])).x * Math.cos(o.shot.yaw) - v.z * Math.sin(o.shot.yaw) })).sort((a, c) => a.x - c.x);
      mid.forEach((m, k) => { this.plugs[m.i]!.half = k >= mid.length / 2 ? 1 : 0; });
    }
    this.group.visible = false;
  }
  enter(): void {
    this.group.visible = true;
    this.o.enter?.();
    const s = this.b.store[this.o.id];
    if (Array.isArray(s)) s.forEach((lamp, i) => {
      const p = this.plugs[i];
      if (p && Number.isInteger(lamp) && lamp >= 0 && lamp < this.used.length && this.used[lamp] === -1) { this.used[lamp] = i; p.lamp = lamp; p.k = 1; this.o.light(lamp, this.o.plugs[i]!.color, true); }
    });
    this.o.lamps.forEach((_, i) => { if (this.used[i] === -1) this.o.light(i, null, true); });
  }
  exit(): void {
    this.o.exit?.(false);
  }
  complete(): boolean {
    for (const p of this.plugs) if (p.lamp < 0 || p.k < 1) return false;
    return true;
  }
  private end3(i: number, out: Vector3): Vector3 {
    const p = this.plugs[i]!;
    if (p.lamp >= 0) {
      const l = this.o.lamps[p.lamp]!;
      return out.copy(p.from).lerp(w.set(l[0], l[1], l[2]), easeInOut(p.k));
    }
    return out.copy(p.pos);
  }
  /** The free lamp nearest to a point of the picture. */
  private lampAt(x: number, y: number): number {
    let best = -1, d = 1e9;
    this.o.lamps.forEach((l, i) => {
      if (this.used[i] !== -1) return;
      this.group.localToWorld(v.set(l[0], l[1], l[2]));
      this.b.toScreen(v, scr);
      const e = Math.hypot(scr.x - x, scr.y - y);
      if (e < d) { d = e; best = i; }
    });
    return best;
  }
  private connect(i: number, lamp: number): void {
    const p = this.plugs[i]!;
    if (lamp < 0 || p.lamp >= 0) return;
    this.end3(i, p.from);
    p.lamp = lamp;
    p.k = 0;
    p.finger = null;
    this.used[lamp] = i;
    this.b.store[this.o.id] = this.plugs.map((q) => q.lamp);
  }
  grab(f: Finger): Holdable | null {
    let best = -1, d = 1e9;
    const own = this.plugs.some((p) => p.lamp < 0 && p.half === f.half && !p.finger);
    this.plugs.forEach((p, i) => {
      if (p.lamp >= 0 || p.finger || (own && p.half !== f.half)) return;
      this.group.localToWorld(v.copy(p.pos));
      this.b.toScreen(v, scr);
      const e = Math.hypot(scr.x - f.x, scr.y - f.y);
      if (e < d) { d = e; best = i; }
    });
    if (best < 0) return null;
    // A touch on a dark lamp calls the nearest wire; a touch near a wire takes it in hand.
    const lamp = this.lampAt(f.x, f.y);
    if (d > 110 && lamp >= 0) {
      this.b.sfx('pick');
      this.connect(best, lamp);
      return {};
    }
    this.plugs[best]!.finger = f;
    this.b.sfx('pick');
    return this;
  }
  move(f: Finger): void {
    const i = this.plugs.findIndex((p) => p.finger === f);
    if (i < 0) return;
    const lamp = this.lampAt(f.x, f.y);
    if (lamp < 0) return;
    const l = this.o.lamps[lamp]!;
    this.group.localToWorld(v.set(l[0], l[1], l[2]));
    this.b.toScreen(v, scr);
    if (f.path > 40 && Math.hypot(scr.x - f.x, scr.y - f.y) < Math.max(26, 0.16 * this.b.pxAt(v))) this.connect(i, lamp); // near enough: it jumps in
  }
  up(f: Finger): void {
    const i = this.plugs.findIndex((p) => p.finger === f);
    if (i >= 0) this.connect(i, this.lampAt(f.x, f.y));
  }
  update(dt: number): void {
    const { o, b } = this;
    this.plugs.forEach((p, i) => {
      if (p.finger) {
        this.group.localToWorld(v.copy(p.pos));
        b.facing(p.finger.x, p.finger.y - 26, v, w);
        this.group.worldToLocal(w);
        p.pos.lerp(w, 1 - Math.exp(-22 * dt));
      }
      if (p.lamp >= 0 && p.k < 1) {
        p.k = Math.min(1, p.k + dt * 3.4);
        if (p.k >= 1) {
          const l = o.lamps[p.lamp]!;
          o.light(p.lamp, o.plugs[i]!.color, false);
          this.group.localToWorld(v.set(l[0], l[1], l[2]));
          b.sfx('seat', 0.8, 1.4);
          b.noteUp(this.count++);
          b.fx.star(v, { n: 7, color: [o.plugs[i]!.color, 0xfff6d8], size: 0.06, out: 1, up: 0.8 });
        }
      }
      const e = this.end3(i, v), a = o.plugs[i]!.from, l = Math.hypot(e.x - a[0], e.y - a[1]);
      p.mesh.position.copy(e);
      const up = Math.atan2(e.x - a[0], (e.y - a[1]) || 0.001);
      p.mesh.rotation.z = p.lamp >= 0 ? damp(p.mesh.rotation.z, 0, 8, dt) : -clamp(up, -1.2, 1.2);
      this.cables.set(i, a[0], a[1], a[2], e.x, e.y - 0.08, e.z, Math.max(0.06, 0.5 - l * 0.22) + Math.sin(b.time * 2 + i) * 0.012);
    });
  }
  hint(half: Half, out: Hint): boolean {
    const i = this.plugs.findIndex((p) => p.lamp < 0 && !p.finger && p.half === half), n = i >= 0 ? i : this.plugs.findIndex((p) => p.lamp < 0 && !p.finger);
    if (n < 0) return false;
    this.group.localToWorld(v.copy(this.plugs[n]!.pos));
    this.b.toScreen(v, scr);
    out.motion = 'carry';
    out.x = scr.x;
    out.y = scr.y;
    out.gx = v.x;
    out.gy = v.y;
    out.gz = v.z;
    out.size = 0.2;
    out.tray = false;
    const l = this.o.lamps[this.lampAt(scr.x, scr.y)];
    if (l) {
      this.group.localToWorld(v.set(l[0], l[1], l[2]));
      this.b.toScreen(v, scr);
    }
    out.tx = scr.x;
    out.ty = scr.y;
    return true;
  }
  private wait = 0;
  help(half: Half, dt: number): void {
    this.wait += dt;
    if (this.wait < 0.9) return;
    this.wait = 0;
    let i = this.plugs.findIndex((p) => p.lamp < 0 && !p.finger && p.half === half);
    if (i < 0) i = this.plugs.findIndex((p) => p.lamp < 0 && !p.finger);
    if (i >= 0) this.connect(i, this.used.indexOf(-1));
  }
  settle(): void {
    this.enter();
    this.plugs.forEach((p, i) => {
      if (p.lamp >= 0) return;
      const l = this.used.indexOf(-1);
      if (l < 0) return;
      p.lamp = l;
      p.k = 1;
      this.used[l] = i;
      this.o.light(l, this.o.plugs[i]!.color, true);
    });
    this.b.store[this.o.id] = this.plugs.map((q) => q.lamp);
    this.update(0.016);
    this.o.exit?.(true);
  }
}
export const wires = (b: Bench, o: WireOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new WireStep(b, o) });
