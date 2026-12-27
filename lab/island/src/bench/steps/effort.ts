/**
 * Work that takes a little effort at a spot: turning, hammering, pumping,
 * rubbing, following a line. One rule for all of them: ANY honest movement
 * counts. A tap is one notch, a finger on the move earns notches by the length
 * of its way whatever its shape, a resting finger earns them by time, and two
 * fingers add up. The thing itself moves with weight behind the finger.
 */
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Object3D,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Color,
  type Material,
} from 'three';
import { Spring, clamp, damp } from '../../core/math.ts';
import type { Bench } from '../bench.ts';
import type { ToolAim, ToolSpec } from '../tools.ts';
import type { Finger, Half, Hint, Holdable, Motion, Shot, Step, StepDef, V3 } from '../types.ts';

/**
 * A step is over before it is dull: at the low levels about four touches for each child, later nine,
 * however many places there are. What a project asks for beyond that only counts for more.
 */
export const mostWork = (b: Bench): number => (b.level < 3 ? 4 : 9);
/** Px of finger way that make one notch, and notches a resting finger earns in a second. */
const WAY = 58,
  REST = 2.6;
const n3 = new Vector3(),
  w3 = new Vector3(),
  scr = { x: 0, y: 0 };

export interface SpotSpec {
  /** The thing it sits on, and where (in that thing's own space). */
  on: Object3D;
  at?: V3;
  /** Which way is out of the surface, in the same space. */
  out?: V3;
  /** For work along a line: where the hand is when `t` of it is done. */
  path?: (t: number, at: Vector3) => void;
  /** Radius in the world: how big it glows and how near a finger must be. */
  r?: number;
  /** Notches until it is done: three taps by default. */
  need?: number;
  half?: Half;
  /** Draw it: `p` runs 0..1 softly behind the hand, `kick` is a little spring after each touch (about -1..1). */
  show(p: number, kick: number, s: Spot): void;
  /** Each notch, with its number. */
  notch?(i: number, s: Spot): void;
  /** Done. `instant` when a draft is shown: no sounds, no sparks. */
  end?(instant: boolean, s: Spot): void;
}
export class Spot implements Holdable {
  readonly spec: SpotSpec;
  need: number;
  readonly world = new Vector3();
  readonly out = new Vector3(1, 0, 0);
  half: Half = 0;
  got = 0;
  p = 0;
  done = false;
  ticks = 0;
  hands = 0;
  finger: Finger | null = null;
  readonly kick = new Spring(0, 210, 13);
  private since = 0;
  private readonly step: EffortStep;
  constructor(step: EffortStep, spec: SpotSpec, need: number) {
    this.step = step;
    this.spec = spec;
    this.need = need;
  }
  place(): void {
    const s = this.spec;
    if (s.path) s.path(this.p, this.world);
    else if (s.at) this.world.set(s.at[0], s.at[1], s.at[2]);
    else this.world.set(0, 0, 0);
    s.on.updateWorldMatrix(true, false);
    s.on.localToWorld(this.world);
    const o = s.out;
    if (o) this.out.set(o[0], o[1], o[2]).transformDirection(s.on.matrixWorld);
    else this.step.b.cam.getWorldDirection(this.out).negate();
  }
  add(e: number): void {
    if (this.done) return;
    const was = Math.floor(this.got + 1e-6);
    this.got = Math.min(this.need, this.got + e);
    const now = Math.floor(this.got + 1e-6);
    if (now > was) {
      this.kick.v += 5;
      this.step.notch(this, now);
    }
  }
  down(f: Finger): void {
    this.finger = f;
    this.hands++;
    this.since = 0;
    this.kick.v += 3;
    this.step.b.host.sound.play('tap', { gain: 0.35, pitch: 0.8 });
    this.add(1);
  }
  move(f: Finger, dx: number, dy: number): void {
    const d = Math.min(60, Math.hypot(dx, dy));
    this.add(d / this.step.way);
    if (this.done) {
      this.since += d;
      if (this.since > 70) this.pass(f);
    }
  }
  stay(f: Finger, dt: number): void {
    if (f.still > 0.2 && f.t > 0.28) {
      this.add(dt * REST);
      if (this.done) {
        this.since += dt * 110;
        if (this.since > 60) this.pass(f);
      }
    }
  }
  up(f: Finger): void {
    this.hands = Math.max(0, this.hands - 1);
    if (this.finger === f || this.hands === 0) this.finger = null;
  }
  /** Finished here while the finger is still down: it goes on with the next one. */
  private pass(f: Finger): void {
    this.since = 0;
    const n = this.step.nearest(f, 1e9);
    if (n) {
      this.up(f);
      f.hold = n;
      n.finger = f;
      n.hands++;
    }
  }
}
export interface EffortOpts {
  id: string;
  icon: string;
  shot: Shot;
  spots(): SpotSpec[];
  motion: Motion;
  tool?: ToolSpec;
  sound: string;
  /** Sounds for each notch of progress as seen. */ fine?: number;
  need?: number;
  way?: number;
  /** Moves the tool in its own manner. */ handle?(aim: ToolAim, s: Spot, time: number): void;
  sparks?(b: Bench, s: Spot): void;
  enter?(): void;
  exit?(instant: boolean): void;
  update?(dt: number): void;
}
export class EffortStep implements Step {
  readonly end = 'auto' as const;
  readonly b: Bench;
  readonly o: EffortOpts;
  readonly spots: Spot[];
  readonly way: number;
  private count = 0;
  constructor(b: Bench, o: EffortOpts) {
    this.b = b;
    this.o = o;
    this.way = o.way ?? WAY;
    this.spots = o.spots().map((s) => new Spot(this, s, s.need ?? o.need ?? 3));
    const c = Math.cos(o.shot.yaw),
      d = -Math.sin(o.shot.yaw);
    for (const s of this.spots) {
      s.place();
      s.half =
        b.players === 2
          ? (s.spec.half ?? ((s.world.x - o.shot.at[0]) * c + (s.world.z - o.shot.at[2]) * d > 0 ? 1 : 0))
          : 0;
    }
    for (let h = 0; h < b.halves; h++) {
      const mine = this.spots.filter((s) => s.half === h), all = mine.reduce((n, s) => n + s.need, 0), k = mostWork(b) / all;
      if (k < 1) for (const s of mine) s.need = Math.max(1, Math.floor(s.need * k));
    }
  }
  enter(): void {
    this.o.enter?.();
    for (const s of this.spots) s.spec.show(s.p, 0, s);
  }
  exit(): void {
    this.o.exit?.(false);
  }
  complete(): boolean {
    for (const s of this.spots) if (!s.done) return false;
    return true;
  }
  /** The next spot of a side; when a side has nothing left it may lend a hand on the other. */
  next(half: Half): Spot | null {
    let far: Spot | null = null;
    for (const s of this.spots)
      if (!s.done && s.got < s.need) {
        if (s.half === half) return s;
        far ??= s;
      }
    return far;
  }
  nearest(f: Finger, reach: number): Spot | null {
    let best: Spot | null = null,
      d = reach,
      own = false;
    for (const s of this.spots) if (!s.done && s.half === f.half && s.got < s.need) own = true;
    for (const s of this.spots) {
      if (s.done || s.got >= s.need || (own && s.half !== f.half)) continue;
      s.place();
      this.b.toScreen(s.world, scr);
      const e = Math.hypot(scr.x - f.x, scr.y - f.y) - (s.spec.r ?? 0.2) * this.b.pxAt(s.world);
      if (e < d) {
        d = e;
        best = s;
      }
    }
    return best;
  }
  grab(f: Finger): Holdable | null {
    return this.nearest(f, 170);
  }
  notch(s: Spot, i: number): void {
    s.spec.notch?.(i, s);
    if (this.o.tool?.grip === 'swing') {
      this.b.tools[s.half].aim.beat++;
      this.b.sfx(this.o.sound, 1, 0.92 + 0.16 * (i / s.need));
      this.o.sparks?.(this.b, s);
    }
  }
  update(dt: number): void {
    const o = this.o,
      b = this.b,
      fine = o.fine ?? 2,
      swing = o.tool?.grip === 'swing';
    for (const s of this.spots) {
      const k = s.kick.step(0, dt);
      if (s.done) {
        if (Math.abs(k) > 0.002) s.spec.show(1, k, s);
        continue;
      }
      const goal = s.got / s.need,
        was = s.p;
      s.p = damp(s.p, goal, swing ? 20 : 9, dt);
      if (goal - s.p < 0.004) s.p = goal;
      if (s.p !== was || Math.abs(k) > 0.002) s.spec.show(s.p, k, s);
      const t = Math.floor(s.p * s.need * fine);
      if (t > s.ticks) {
        s.ticks = t;
        if (!swing) {
          b.sfx(o.sound, 0.9, 0.9 + s.p * 0.3);
          if (o.sparks) {
            s.place();
            o.sparks(b, s);
          }
        }
      }
      if (s.got >= s.need && s.p > 0.975) {
        s.done = true;
        s.p = 1;
        s.spec.show(1, k, s);
        s.kick.v += 4;
        b.noteUp(this.count++);
        s.place();
        b.fx.star(s.world, { n: 6, size: 0.05, out: 0.7, up: 0.9 });
        s.spec.end?.(false, s);
      }
    }
    if (o.tool) for (let h = 0; h < b.halves; h++) this.hold(h as Half);
    o.update?.(dt);
  }
  private hold(h: Half): void {
    const t = this.b.tools[h],
      o = this.o;
    let s: Spot | null = null;
    for (const q of this.spots) if (q.half === h && q.hands > 0 && !q.done) s = q;
    for (const q of this.spots) if (!s && q.finger && q.finger.half === h && !q.done) s = q;
    s ??= this.busySpot(h) ?? this.next(h);
    // Two hands never want the same spot's tool twice.
    if (!s || (this.b.players === 2 && s.half !== h && !(s.finger && s.finger.half === h))) {
      t.put(null);
      return;
    }
    if (!t.inHand) t.put(o.tool!);
    s.place();
    const a = t.aim;
    a.pos.copy(s.world);
    a.out.copy(s.out);
    a.roll = 0;
    a.size = 1;
    a.press = s.hands > 0 || s.got / s.need - s.p > 0.01 ? 1 : 0;
    if (o.tool!.grip === 'follow' && s.finger) {
      this.b.facing(s.finger.x, s.finger.y, s.world, w3);
      n3.copy(w3).sub(s.world);
      const r = (s.spec.r ?? 0.3) * 0.9;
      if (n3.length() > r) n3.setLength(r);
      a.pos.add(n3);
    }
    // Between two blows the hammer waits beside the thing: what the last one has done must be seen.
    if (o.tool!.grip === 'swing' && !a.press) {
      const c = this.o.shot.yaw, r = (s.spec.r ?? 0.2) * 1.5;
      a.pos.x += Math.cos(c) * r;
      a.pos.z -= Math.sin(c) * r;
      a.pos.y += r * 0.8;
    }
    o.handle?.(a, s, this.b.time);
  }
  private busySpot(h: Half): Spot | null {
    for (const s of this.spots) if (!s.done && s.half === h && s.got / s.need - s.p > 0.02) return s;
    return null;
  }
  hint(half: Half, out: Hint): boolean {
    const s = this.next(half);
    if (!s) return false;
    s.place();
    this.b.toScreen(s.world, scr);
    out.motion = this.o.motion;
    out.x = scr.x;
    out.y = scr.y;
    out.gx = s.world.x;
    out.gy = s.world.y;
    out.gz = s.world.z;
    out.size = Math.max(0.16, (s.spec.r ?? 0.2) * 1.15);
    out.tray = false;
    out.tx = scr.x + 60;
    out.ty = scr.y;
    if (s.spec.path) {
      s.spec.path(Math.min(1, s.p + 0.4), w3);
      s.spec.on.localToWorld(w3);
      this.b.toScreen(w3, scr);
      out.tx = scr.x;
      out.ty = scr.y;
    }
    return true;
  }
  help(half: Half, dt: number): void {
    this.next(half)?.add(dt * 1.6);
  }
  settle(): void {
    for (const s of this.spots) {
      s.got = s.need;
      s.p = 1;
      s.done = true;
      s.spec.show(1, 0, s);
      s.spec.end?.(true, s);
    }
    this.o.exit?.(true);
  }
  pack(): unknown {
    return this.spots.map((s) => (s.done ? 1 : Math.round((s.got / s.need) * 100) / 100));
  }
  unpack(d: unknown): void {
    if (!Array.isArray(d) || d.length !== this.spots.length) return;
    this.spots.forEach((s, i) => {
      const v = clamp(Number(d[i]) || 0, 0, 1);
      s.got = v * s.need;
      s.p = v;
      s.ticks = Math.floor(v * s.need * (this.o.fine ?? 2));
      if (v >= 1) {
        s.done = true;
        s.spec.show(1, 0, s);
        s.spec.end?.(true, s);
      } else s.spec.show(v, 0, s);
    });
  }
}
export const effort = (b: Bench, o: EffortOpts): StepDef => ({
  id: o.id,
  icon: o.icon,
  shot: o.shot,
  make: () => new EffortStep(b, o),
});

/** Many equal little things along a line (stitches, sparks of a seam, rosettes): one draw call; they pop up behind the hand. */
export class Seam {
  readonly mesh: InstancedMesh;
  readonly n: number;
  private readonly at: Matrix4[] = [];
  private readonly grown: Float32Array;
  private a = 0;
  private z = 0;
  constructor(
    geometry: BufferGeometry,
    material: Material,
    n: number,
    put: (t: number, i: number, o: Object3D) => void,
    tint?: (i: number) => Color,
  ) {
    this.n = n;
    this.mesh = new InstancedMesh(geometry, material, n);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.grown = new Float32Array(n);
    const o = new Object3D();
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1);
      put(n > 1 ? i / (n - 1) : 0, i, o);
      o.updateMatrix();
      this.at.push(o.matrix.clone());
      this.mesh.setMatrixAt(i, zero);
      if (tint) this.mesh.setColorAt(i, tint(i));
    }
  }
  /** Shown from the start up to `a`, and from the end back to 1 - `z`. */
  cover(a: number, z: number): void {
    this.a = a;
    this.z = z;
  }
  update(dt: number): void {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const t = this.n > 1 ? i / (this.n - 1) : 0,
        on = t <= this.a - 0.0001 || t >= 1 - this.z + 0.0001 || (this.a >= 1 && t >= 1);
      const g = this.grown[i]!;
      if (on ? g < 1 : g > 0) {
        any = true;
        this.grown[i] = on ? Math.min(1, g + dt * 5) : Math.max(0, g - dt * 5);
        this.set(i);
      }
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
  now(): void {
    for (let i = 0; i < this.n; i++) {
      const t = this.n > 1 ? i / (this.n - 1) : 0;
      this.grown[i] = t <= this.a || t >= 1 - this.z ? 1 : 0;
      this.set(i);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  private set(i: number): void {
    const g = this.grown[i]!,
      k = g <= 0 ? 0 : 1 + Math.sin(g * Math.PI) * 0.45 * (1 - g * 0.3) - (1 - g);
    this.mesh.setMatrixAt(i, k <= 0 ? zero : m4.copy(this.at[i]!).scale(w3.setScalar(k)));
  }
}
const m4 = new Matrix4(),
  zero = new Matrix4().makeScale(0, 0, 0);
export const quatTo = (from: Vector3, to: Vector3): Quaternion => new Quaternion().setFromUnitVectors(from, to);

export interface LineOpts {
  id: string;
  icon: string;
  shot: Shot;
  on: Object3D;
  /** The line, drawn from t = 0 to 1 in the space of `on`. Two children start at its two ends and meet in the middle. */
  path(t: number, at: Vector3): void;
  out?: V3;
  tool: ToolSpec;
  sound: string;
  motion?: Motion;
  need?: number;
  /** `a` is done from the start, `z` from the end: together 1 when finished. */
  cover(a: number, z: number): void;
  update?(dt: number): void;
  enter?(): void;
  end?(instant: boolean): void;
  handle?(aim: ToolAim, s: Spot, time: number): void;
  sparks?(b: Bench, s: Spot): void;
}
/** One hand along the whole line, or two hands from both ends. */
export function line(b: Bench, o: LineOpts): StepDef {
  let a = 0,
    z = 0,
    left = 0;
  const two = b.players === 2,
    need = o.need ?? 7;
  return effort(b, {
    id: o.id,
    icon: o.icon,
    shot: o.shot,
    motion: o.motion ?? 'line',
    tool: o.tool,
    sound: o.sound,
    fine: 2,
    way: 46,
    handle: o.handle,
    sparks: o.sparks,
    update: o.update,
    enter: o.enter,
    spots: () => {
      const p0 = new Vector3(),
        p1 = new Vector3();
      o.path(0, p0);
      o.path(1, p1);
      o.on.updateWorldMatrix(true, false);
      o.on.localToWorld(p0);
      o.on.localToWorld(p1);
      p1.sub(p0);
      const flip = p1.x * Math.cos(o.shot.yaw) - p1.z * Math.sin(o.shot.yaw) < 0,
        end = (instant: boolean): void => {
          if (--left === 0) o.end?.(instant);
        };
      a = z = 0;
      left = two ? 2 : 1;
      const from = (start: boolean, part: number, half: Half): SpotSpec => ({
        on: o.on,
        out: o.out,
        r: 0.16,
        half,
        need: Math.max(2, Math.ceil(need * part)),
        path: (t, at) => o.path(start ? t * part : 1 - t * part, at),
        show: (p) => {
          if (start) a = p * part;
          else z = p * part;
          o.cover(a, z);
        },
        end,
      });
      return two ? [from(!flip, 0.5, 0), from(flip, 0.5, 1)] : [from(!flip, 1, 0)];
    },
  });
}
