/**
 * Mixing: drops of red, yellow, blue and white fall into a bowl, and going round with the spoon makes
 * one new colour of them. While it is stirred the colours stand in it as swirls.
 */
import { BufferAttribute, BufferGeometry, Color, Mesh, Vector3, type Object3D } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import type { Bench } from '../bench.ts';
import type { TraySpec } from '../tray.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef, V3 } from '../types.ts';

export type Base = 'red' | 'yellow' | 'blue' | 'white';
export const BASES: Record<Base, number> = { red: 0xff6f6f, yellow: 0xffd23f, blue: 0x4a9df0, white: 0xffffff };
/** Corners of the painter's cube: none, r, y, ry, b, rb, yb, all. */
const CORNER = [0xffffff, 0xff6f6f, 0xffd23f, 0xff9a45, 0x4a9df0, 0xa877e6, 0x62c677, 0xb08a70];
/** What these drops make together, as with real paint: yellow and blue are green. */
export function mixed(d: readonly Base[]): number {
  let r = 0, y = 0, bl = 0, wh = 0;
  for (const q of d) { if (q === 'red') r++; else if (q === 'yellow') y++; else if (q === 'blue') bl++; else wh++; }
  const top = Math.max(r, y, bl);
  if (!top) return 0xfffaf0;
  const thin = (r + y + bl) / (r + y + bl + wh), k = [(r / top) * thin, (y / top) * thin, (bl / top) * thin] as const, out = [0, 0, 0];
  for (let i = 0; i < 8; i++) {
    const w = (i & 1 ? k[0] : 1 - k[0]) * (i & 2 ? k[1] : 1 - k[1]) * (i & 4 ? k[2] : 1 - k[2]), c = CORNER[i]!;
    out[0]! += (c >> 16) * w;
    out[1]! += ((c >> 8) & 255) * w;
    out[2]! += (c & 255) * w;
  }
  return (Math.round(out[0]!) << 16) | (Math.round(out[1]!) << 8) | Math.round(out[2]!);
}
/** A round surface that shows swirls of up to nine drops. */
const RINGS = 11, SEG = 40;
export class Swirl {
  readonly mesh: Mesh;
  private readonly col: BufferAttribute;
  private readonly tone = new Color();
  private readonly to = new Color();
  private readonly tints: Color[] = [];
  constructor(r: number) {
    const b = new Builder();
    b.lathe(Array.from({ length: RINGS + 1 }, (_, i) => [r * (1 - i / RINGS), 0.02 * Math.sin((i / RINGS) * 9)] as [number, number]), 0xffffff, { seg: SEG });
    const g = b.build().geometry as BufferGeometry;
    this.mesh = new Mesh(g, toyMat);
    this.mesh.receiveShadow = true;
    this.col = g.getAttribute('color') as BufferAttribute;
  }
  /** `base` is what was in the bowl, `k` how well it is stirred, `turn` how far round. */
  paint(base: number, drops: readonly Base[], k: number, turn: number, r: number): void {
    const P = this.mesh.geometry.getAttribute('position'), end = this.to.setHex(mixed(drops));
    while (this.tints.length < drops.length) this.tints.push(new Color());
    drops.forEach((d, i) => this.tints[i]!.setHex(BASES[d]));
    const soft = clamp(k, 0, 1);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), l = Math.hypot(x, z) / r, a = Math.atan2(x, z) - turn * (1.25 - l) * 1.1;
      this.tone.setHex(base);
      for (let j = 0; j < drops.length; j++) {
        const da = j * 2.4 + 0.5, dl = 0.42 + (j % 3) * 0.14, dx = Math.sin(a) * l - Math.sin(da) * dl, dz = Math.cos(a) * l - Math.cos(da) * dl;
        const w = clamp(1.35 - Math.hypot(dx, dz) / (0.26 + 0.1 * Math.min(3, turn * 0.2)), 0, 1);
        this.tone.lerp(this.tints[j]!, w * w * (3 - 2 * w));
      }
      this.tone.lerp(end, drops.length ? soft * soft : 0);
      this.col.setXYZ(i, this.tone.r, this.tone.g, this.tone.b);
    }
    this.col.needsUpdate = true;
  }
}
export interface MixOpts {
  id: string;
  icon: string;
  shot: Shot;
  on: Object3D;
  /** Middle of the surface and its radius. */
  at: V3;
  r: number;
  /** Colour before anything is dropped in. */
  base: number;
  /** The new colour: while it is stirred (`k` below 1) and when it is ready. */
  tone(hex: number, k: number, instant: boolean): void;
  enter?(): void;
  exit?(instant: boolean): void;
}
const v = new Vector3(), scr = { x: 0, y: 0 }, c = new Color(), c2 = new Color();
class MixStep implements Step {
  readonly end = 'tick' as const;
  private readonly b: Bench;
  private readonly o: MixOpts;
  private drops: Base[] = [];
  private k = 0;
  /** Which child has put something in. */
  private readonly gave = [false, false];
  private turn = 0;
  private speed = 0;
  private stale = true;
  private readonly swirl: Swirl;
  private readonly spoon: Mesh;
  private sound = 0;
  private help2 = 0;
  constructor(b: Bench, o: MixOpts) {
    this.b = b;
    this.o = o;
    this.swirl = new Swirl(o.r);
    this.swirl.mesh.position.set(...o.at);
    this.spoon = new Builder().pill(0.05, 1.0, PAL.wood, { at: [0, 0.55, 0], seg: 8 }).ball(0.17, PAL.wood, { at: [0, 0, 0], scale: [1, 1.25, 0.5], seg: 12 }).mesh();
    const s = b.store[o.id] as { drops?: unknown; k?: unknown } | undefined;
    if (s && Array.isArray(s.drops)) {
      this.drops = s.drops.filter((q): q is Base => typeof q === 'string' && q in BASES).slice(-9);
      this.k = clamp(Number(s.k) || 0, 0, 1);
    }
  }
  enter(): void {
    this.o.enter?.();
    this.o.on.add(this.swirl.mesh, this.spoon);
    this.b.tray.show((Object.keys(BASES) as Base[]).map((q): TraySpec => ({
      id: 'drop:' + q,
      size: 0.52,
      obj: () => new Builder().ball(0.42, BASES[q], { at: [0, -0.06, 0], seg: 22 }).cone(0.25, 0.36, BASES[q], { at: [0, 0.4, 0], seg: 18 }).ball(0.09, q === 'white' ? 0xdfe8f5 : 0xffffff, { at: [-0.15, 0.08, 0.36], seg: 8 }).mesh(),
    })));
    this.place(0);
  }
  private get hex(): number {
    return this.drops.length ? mixed(this.drops) : this.o.base;
  }
  exit(): void {
    this.keep();
    this.o.on.remove(this.spoon);
    this.k = 1;
    this.swirl.paint(this.o.base, this.drops, 1, this.turn, this.o.r);
    this.o.tone(this.hex, 1, false);
    this.o.exit?.(false);
  }
  settle(): void {
    this.o.on.add(this.swirl.mesh);
    this.swirl.paint(this.o.base, this.drops, 1, 6, this.o.r);
    this.o.tone(this.hex, 1, true);
    this.o.exit?.(true);
  }
  private keep(): void {
    this.b.store[this.o.id] = { drops: this.drops, k: Math.round(this.k * 100) / 100 };
  }
  complete(): boolean {
    return this.drops.length >= 1 && this.k > 0.85;
  }
  ready(): boolean {
    return this.complete();
  }
  pack(): unknown {
    this.keep();
    return this.drops.length;
  }
  private drop(q: Base, x: number, y: number, half: Half): void {
    this.gave[half] = true;
    if (this.drops.length >= 9) this.drops.shift();
    const { b, o } = this, ball = new Builder().ball(0.1, BASES[q], { seg: 12 }).mesh(), from = new Vector3(), to = new Vector3();
    v.set(...o.at);
    o.on.updateWorldMatrix(true, false);
    o.on.localToWorld(v);
    b.facing(x, y - 60, v, from);
    to.copy(v);
    b.scene.add(ball);
    b.tween(0.42, (k) => {
      ball.position.lerpVectors(from, to, k);
      ball.position.y += Math.sin(k * Math.PI) * 0.7;
    }, () => {
      b.scene.remove(ball);
      ball.geometry.dispose();
      b.fx.dot(to, { n: 9, color: BASES[q], size: 0.05, out: 0.9, up: 1.5, fall: 0.5, life: 0.6, spread: 0.16 });
      b.sfx('drip', 1, 0.9 + this.drops.length * 0.06);
      if (this.k > 0.5) { // what was one colour already stays, and the new drop swims in it
        this.k = 0.25;
      }
      this.drops.push(q);
      this.k = Math.min(this.k, 0.3);
      this.stale = true;
      this.keep();
    });
  }
  private stir(d: number): void {
    this.speed = Math.min(9, this.speed + d);
  }
  private readonly hand: Holdable = {
    down: () => this.stir(3),
    move: (_f, dx, dy) => this.stir(Math.hypot(dx, dy) * 0.045),
    stay: (f, dt) => { if (f.still > 0.2 && f.t > 0.3) this.speed = damp(this.speed, 5, 6, dt); },
  };
  grab(f: Finger): Holdable | null {
    const it = this.b.tray.hit(f);
    if (it) {
      it.pop = -0.12;
      this.drop(it.id.slice(5) as Base, it.hx, it.hy, f.half);
      return this.hand; // the same finger may go on and stir
    }
    return this.hand;
  }
  private place(lift: number): void {
    const { o } = this, r = o.r * 0.5;
    this.spoon.position.set(o.at[0] + Math.sin(this.turn) * r, o.at[1] + 0.05 + lift, o.at[2] + Math.cos(this.turn) * r);
    this.spoon.rotation.set(Math.cos(this.turn) * 0.25 - 0.1, 0, -Math.sin(this.turn) * 0.25 - 0.25);
  }
  update(dt: number): void {
    const go = this.speed;
    this.speed *= Math.exp(-2.1 * dt);
    if (go > 0.05) {
      this.turn += go * dt;
      this.place(0);
      if (this.drops.length && this.k < 1) this.k = Math.min(1, this.k + go * dt * 0.2);
      this.stale = true;
      this.sound += go * dt;
      if (this.sound > 2.4) { this.sound = 0; this.b.sfx('squish', 0.7, 0.85 + this.k * 0.35); }
    }
    if (this.stale) {
      this.stale = false;
      this.swirl.paint(this.o.base, this.drops, this.k, this.turn, this.o.r);
      if (this.drops.length) this.o.tone(c.setHex(this.o.base).lerp(c2.setHex(this.hex), this.k).getHex(), this.k, false);
    }
  }
  hint(half: Half, out: Hint): boolean {
    v.set(...this.o.at);
    this.o.on.updateWorldMatrix(true, false);
    this.o.on.localToWorld(v);
    this.b.toScreen(v, scr);
    out.gx = v.x; out.gy = v.y; out.gz = v.z;
    out.size = this.o.r;
    out.tray = false;
    const mine = this.b.tray.items.filter((i) => this.b.players === 1 || i.half === half);
    // First something goes in, from each child; then the spoon goes round; then it is ready. More drops are always welcome.
    if (!this.drops.length || this.idle(half)) {
      const it = mine[(this.drops.length * 2 + this.b.seed) % Math.max(1, mine.length)];
      if (!it) return false;
      out.motion = 'carry';
      out.x = it.hx;
      out.y = it.hy;
      out.tx = scr.x;
      out.ty = scr.y;
      out.tray = true;
      return true;
    }
    if (this.k > 0.85) return false;
    out.motion = 'turn';
    out.x = scr.x + (this.b.players === 2 ? (half ? 40 : -40) : 0);
    out.y = scr.y;
    return true;
  }
  idle(half: Half): boolean {
    return this.b.players === 2 && !this.gave[half] && this.drops.length < 2;
  }
  help(half: Half, dt: number): void {
    this.help2 += dt;
    if (!this.drops.length) {
      if (this.help2 < 1.4) return;
      this.help2 = 0;
      // Which colours go in is the child's own choice: the drops only ask to be taken.
      for (const i of this.b.tray.items) if (this.b.players === 1 || i.half === half) i.wobble = 1;
      return;
    }
    this.speed = Math.max(this.speed, 4);
  }
}
export const mix = (b: Bench, o: MixOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new MixStep(b, o) });
