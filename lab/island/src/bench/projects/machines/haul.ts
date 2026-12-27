/**
 * The crane in a child's hand: the grabber hangs on its rope and goes where the finger goes. It takes
 * what it comes near, and sets it down on the pile. Each side of the crane is a hand of its own.
 * A tap on a load, or letting go on the way, and the crane does the rest by itself.
 */
import { Party } from '../../steps/party.ts';
import { Group, Vector3, type Mesh } from 'three';
import { Spring, clamp, damp } from '../../../core/math.ts';
import { PAL } from '../../../render/palette.ts';
import { Builder } from '../../../render/toy.ts';
import type { Bench } from '../../bench.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef } from '../../types.ts';
import { FRAME } from './common.ts';
import { HEAD, TOP, type Head } from './crane.ts';

const v = new Vector3(), scr = { x: 0, y: 0 };
const PILE = 0.98, H = 0.46, UP = TOP - 0.62, GRAB = 0.3;
interface Load { mesh: Mesh; home: number; x: number; y: number; vy: number; state: 'lies' | 'hangs' | 'falls' | 'built'; on: number }
class Side implements Holdable {
  x: number;
  y = UP;
  tx: number;
  ty = UP;
  finger: Finger | null = null;
  load: Load | null = null;
  /** The crane works by itself: 0 no, 1 to the load, 2 up, 3 over the pile. */
  auto = 0;
  goal: Load | null = null;
  readonly swing = new Spring(0, 26, 2.2);
  readonly squash = new Spring(0, 160, 9);
  readonly trolley: Group;
  readonly rope: Mesh;
  readonly head = new Group();
  readonly loads: Load[] = [];
  built = 0;
  private readonly s: HaulStep;
  constructor(s: HaulStep, readonly sign: -1 | 1, head: Head) {
    this.s = s;
    this.x = this.tx = sign * 1.35;
    this.trolley = new Group();
    this.trolley.add(new Builder().box(0.36, 0.14, 0.32, 0.06, FRAME, { at: [0, 0.2, 0], seg: 2 }).box(0.36, 0.5, 0.05, 0.03, PAL.cream, { at: [0, 0.42, 0.17] }).tube(0.07, 0.07, 0.4, PAL.sun, { at: [0, 0.62, 0], rot: [Math.PI / 2, 0, 0], seg: 12 }).mesh());
    this.rope = new Builder().tube(0.02, 0.02, 1, 0x8f86ab, { at: [0, -0.5, 0], seg: 6 }).mesh(undefined, false);
    const h = new Builder();
    HEAD[head](h);
    this.head.add(h.mesh());
    s.group.add(this.trolley, this.rope, this.head);
  }
  /** Where the finger wants the grabber: a little above it, so that it is seen. */
  private follow(f: Finger): void {
    const r = this.s.b.rayAt(f.x, f.y).ray, k = -r.origin.z / (r.direction.z || -0.001);
    r.at(k, v);
    this.tx = this.sign * clamp(this.sign * v.x, 0.78, 2.2);
    this.ty = clamp(v.y + 0.15, 0.3, UP);
  }
  down(f: Finger): void {
    this.finger = f;
    this.auto = 0;
    this.follow(f);
    this.s.b.host.sound.play('tap', { gain: 0.35, pitch: 0.8 });
  }
  move(f: Finger): void {
    this.follow(f);
  }
  up(f: Finger): void {
    if (this.finger === f) this.finger = null;
    // The crane goes on by itself. Also after a quick swipe that caught nothing: any movement counts, nobody gets stuck.
    this.fetch(this.nearest(this.tx, this.ty));
  }
  nearest(x: number, y: number): Load | null {
    let best: Load | null = null, d = 1e9;
    for (const l of this.loads) {
      if (l.state !== 'lies') continue;
      const e = Math.hypot(l.x - x, l.y + H - y) + (this.covered(l) ? 50 : 0);
      if (e < d) { d = e; best = l; }
    }
    return best;
  }
  /** Something lies on top of it. */
  covered(l: Load): boolean {
    for (const o of this.loads) if (o !== l && o.state === 'lies' && Math.abs(o.x - l.x) < 0.3 && o.y > l.y + 0.1) return true;
    return false;
  }
  fetch(l: Load | null): void {
    if (this.load) { this.auto = 2; return; }
    this.goal = l;
    this.auto = l ? 1 : 0;
  }
  update(dt: number): void {
    const { b } = this.s, pileTop = this.built * H, was = this.x;
    if (this.auto === 1 && this.goal) {
      this.tx = this.goal.x;
      this.ty = Math.abs(this.x - this.tx) < 0.16 ? this.goal.y + H + 0.3 : Math.max(this.ty, this.goal.y + H + 0.75);
    } else if (this.auto === 2) {
      this.ty = Math.max(pileTop + H + 0.62, 1.2);
      if (this.y > this.ty - 0.12) this.auto = 3;
    } else if (this.auto === 3) {
      this.tx = this.sign * PILE;
      if (Math.abs(this.x - this.tx) < 0.07) this.ty = pileTop + H + 0.3;
    }
    const fast = this.finger ? 8 : 4;
    this.x = damp(this.x, this.tx, fast, dt);
    let to = this.ty;
    // What hangs there cannot go through the pile or the floor.
    if (this.load) to = Math.max(to, (Math.abs(this.x - this.sign * PILE) < 0.5 ? pileTop : 0) + H + GRAB);
    this.y = damp(this.y, to, fast, dt);
    const speed = (this.x - was) / Math.max(dt, 0.001);
    this.swing.step(clamp(-speed * 0.12, -0.4, 0.4), dt);
    this.squash.step(0, dt);
    if (!this.load) {
      const l = this.auto === 1 ? this.goal : this.nearest(this.x, this.y - GRAB);
      if (l && l.state === 'lies' && !this.covered(l) && Math.abs(l.x - this.x) < 0.27 && Math.abs(l.y + H + GRAB - this.y) < 0.2) this.take(l);
    } else if (Math.abs(this.x - this.sign * PILE) < 0.2 && this.y < pileTop + H + GRAB + 0.1) this.set();
    for (const l of this.loads) this.fall(l, dt);
    // Draw: the trolley on the arm, the rope a little aslant, the grabber at its end.
    const a = this.swing.x, len = TOP - 0.05 - this.y, hx = this.x + Math.sin(a) * len, hy = TOP - 0.05 - Math.cos(a) * len;
    this.trolley.position.set(this.x, TOP - 0.42, 0);
    this.rope.position.set(this.x, TOP - 0.25, 0);
    this.rope.scale.y = Math.max(0.05, len - 0.2);
    this.rope.rotation.z = a;
    this.head.position.set(hx, hy, 0);
    this.head.rotation.z = a;
    this.head.scale.setScalar(1.15 + clamp(this.squash.x, -0.5, 0.5) * 0.25);
    if (this.load) {
      const l = this.load;
      l.mesh.position.set(hx + Math.sin(a) * (GRAB + H), hy - Math.cos(a) * (GRAB + H), 0);
      l.mesh.rotation.z = a;
      l.x = l.mesh.position.x;
      l.y = l.mesh.position.y;
    }
    if (b.reduced) this.swing.v *= 0.9;
  }
  private take(l: Load): void {
    const { b } = this.s;
    l.state = 'hangs';
    this.load = l;
    this.squash.v = 5;
    b.sfx('clink');
    b.sfx('squish', 0.6);
    b.fx.star(this.head.getWorldPosition(v), { n: 5, size: 0.05, out: 0.8, up: 0.6 });
    if (!this.finger) this.auto = 2;
  }
  private set(): void {
    const l = this.load!;
    this.load = null;
    l.state = 'falls';
    l.on = this.built++;
    l.vy = 0;
    this.auto = 0;
    this.squash.v = -4;
    this.ty = Math.min(UP, l.on * H + H + 1.0);
    if (!this.finger) this.tx = this.sign * 1.5;
    this.s.set(this, l);
  }
  private fall(l: Load, dt: number): void {
    if (l.state !== 'falls') return;
    const to = l.on * H, x = this.sign * PILE;
    l.vy -= 9 * dt;
    l.y += l.vy * dt;
    l.x = damp(l.x, x, 12, dt);
    l.mesh.rotation.z = damp(l.mesh.rotation.z, 0, 12, dt);
    if (l.y <= to) {
      l.y = to;
      if (Math.abs(l.vy) > 0.7) { l.vy *= -0.28; this.s.b.sfx('bonk', 0.7, 0.8 + l.on * 0.15); }
      else { l.state = 'built'; l.mesh.rotation.z = 0; l.x = x; this.s.landed(this, l); }
    }
    l.mesh.position.set(l.x, l.y, 0);
  }
}
export interface HaulOpts {
  id: string;
  icon: string;
  shot: Shot;
  heads: () => [Head, Head];
  /** How many on each side. */
  n: number;
  enter?(): void;
  exit?(): void;
  /** Which side works now: the face looks there. */
  look?(x: number): void;
}
class HaulStep implements Step {
  readonly end = 'tick' as const;
  readonly b: Bench;
  readonly group = new Group();
  private readonly o: HaulOpts;
  private sides: Side[] = [];
  private notes = 0;
  private readonly party: Party;
  constructor(b: Bench, o: HaulOpts) {
    this.party = new Party(b, { ...o.shot, at: [0, 1.5, 0] }, undefined, (i) => { b.friend?.joy(); b.host.sound.play('honk', { gain: 0.45, pitch: 1.1 + i * 0.1 }); });
    this.b = b;
    this.o = o;
    this.group.visible = false;
    b.table.add(this.group);
  }
  enter(): void {
    const { o, b } = this, heads = o.heads(), hues = b.order('haul', ['ff8a7a', 'ffc94d', '8fdcb4', '7cc8ee', 'b99aee', 'ff9fc4']).map((h) => parseInt(h, 16)), kinds = b.order('house', ['door', 'window', 'stripe', 'dots']);
    this.group.visible = true;
    o.enter?.();
    const pads = new Builder();
    for (const s of [-1, 1]) pads.box(0.85, 0.07, 0.75, 0.03, PAL.cream, { at: [s * PILE, -0.01, 0], seg: 2 }).box(0.7, 0.06, 0.6, 0.03, 0xf6c9b8, { at: [s * PILE, 0.0, 0], seg: 2 });
    this.group.add(pads.mesh());
    this.sides = ([-1, 1] as const).map((sign, i) => new Side(this, sign, heads[i]!));
    this.sides.forEach((s, i) => {
      for (let k = 0; k < o.n; k++) {
        const roof = k === o.n - 1, m = new Builder();
        block(m, roof ? 'roof' : kinds[(k + i * 2) % kinds.length]!, hues[(k + i * 3) % hues.length]!);
        // The third one lies on the second.
        const x = s.sign * (k === 0 ? 1.62 : 2.18), y = k === 2 ? H : 0, l: Load = { mesh: m.mesh(), home: x, x, y: k === 2 ? H : y, vy: 0, state: 'lies', on: 0 };
        l.mesh.position.set(l.x, l.y, 0);
        this.group.add(l.mesh);
        s.loads.push(l);
      }
    });
  }
  exit(): void {
    this.party.end();
    this.o.exit?.();
  }
  set(s: Side, l: Load): void {
    this.b.noteUp(this.notes++);
    this.o.look?.(s.x);
    void l;
  }
  landed(s: Side, l: Load): void {
    const { b } = this;
    b.fx.dot(v.set(l.x, l.y + 0.05, 0.3), { n: 7, color: [0xffffff, 0xf3ecff], size: 0.06, out: 1, up: 0.4, life: 0.7, spread: 0.3 });
    if (s.built === this.o.n) {
      b.friend?.joy();
      b.fx.star(v.set(l.x, l.y + 0.6, 0.2), { n: 14, size: 0.08, out: 1.6, up: 1.2 });
      b.sfx('done', 0.6);
      if (this.complete() || b.players === 1) { this.party.end(); this.party.start(); }
    }
  }
  private get built(): number {
    let n = 0;
    for (const s of this.sides) n += s.built;
    return n;
  }
  complete(): boolean {
    return this.sides.length > 0 && this.built === this.o.n * 2;
  }
  ready(): boolean {
    // A whole house for one child, for two a piece from each and the rest as they like.
    return this.b.players === 2 ? this.built >= 2 : this.sides.some((s) => s.built === this.o.n);
  }
  idle(half: Half): boolean {
    return this.sides[half]?.built === 0;
  }
  /** In a game of two each child has the side it sits on. */
  private side(f: Finger): Side {
    if (this.b.players === 2) return this.sides[f.half]!;
    const r = this.b.rayAt(f.x, f.y).ray;
    r.at(-r.origin.z / (r.direction.z || -0.001), v);
    return this.sides[v.x > 0 ? 1 : 0]!;
  }
  grab(f: Finger): Holdable | null {
    const s = this.side(f);
    // A second finger on the same side: the first one keeps it.
    return s.finger?.live ? null : s;
  }
  update(dt: number): void {
    this.party.update(dt);
    for (const s of this.sides) { s.update(dt); if (s.finger) this.o.look?.(s.x); }
  }
  private open(half: Half): Side | null {
    const free = (s: Side | undefined): boolean => !!s && s.built < this.o.n && !s.auto;
    if (this.b.players === 2) return free(this.sides[half]) ? this.sides[half]! : null;
    for (const s of this.sides) if (free(s)) return s;
    return null;
  }
  hint(half: Half, out: Hint): boolean {
    const s = this.open(half);
    if (!s) return false;
    const l = s.load ?? s.nearest(s.x, s.y);
    if (!l) return false;
    v.set(l.x, l.y + H * 0.6, 0.2);
    out.gx = v.x;
    out.gy = v.y;
    out.gz = v.z;
    this.b.toScreen(v, scr);
    out.motion = 'carry';
    out.x = scr.x;
    out.y = scr.y;
    this.b.toScreen(v.set(s.sign * PILE, s.built * H + 0.5, 0), scr);
    out.tx = scr.x;
    out.ty = scr.y;
    out.size = 0.32;
    out.tray = false;
    return true;
  }
  help(half: Half): void {
    const s = this.open(half);
    if (s && !s.finger) s.fetch(s.nearest(s.x, s.y));
  }
  settle(): void {
    this.o.exit?.();
  }
}
/** Pieces of funny houses: any order makes one. The origin is at the bottom. */
function block(b: Builder, kind: string, hue: number): void {
  if (kind === 'roof') {
    b.box(0.72, 0.1, 0.62, 0.05, PAL.cream, { at: [0, 0.05, 0], seg: 2 }).cone(0.44, 0.36, hue, { at: [0, 0.26, 0], seg: 4 }).box(0.12, 0.24, 0.12, 0.03, PAL.cream, { at: [0.2, 0.3, 0.05] });
    return;
  }
  b.box(0.62, H, 0.52, 0.07, hue, { at: [0, H / 2, 0], seg: 2, pat: kind === 'stripe' ? 'stripes' : kind === 'dots' ? 'dots' : 'plain', color2: PAL.cream });
  if (kind === 'door') b.box(0.2, 0.32, 0.05, 0.05, PAL.cream, { at: [0, 0.17, 0.26], seg: 2 }).ball(0.025, PAL.coral, { at: [0.05, 0.17, 0.295], seg: 6 });
  else for (const x of [-0.15, 0.15]) b.box(0.17, 0.19, 0.04, 0.04, PAL.cream, { at: [x, 0.24, 0.26], seg: 2 }).box(0.11, 0.13, 0.05, 0.03, 0xbfe8fb, { at: [x, 0.24, 0.265] });
}
export const haul = (b: Bench, o: HaulOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new HaulStep(b, o) });
