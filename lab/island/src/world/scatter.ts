/**
 * Many of the same thing in one draw call: trees, flowers, lamps. Each can
 * shake when bumped, wake from grey and pop up. Only those near the camera are
 * sent to the graphics card.
 */
import { Color, InstancedMesh, Object3D, type MeshStandardMaterial } from 'three';
import { easeOutBack } from '../core/math.ts';
import { instances, type Model } from '../render/toy.ts';
const o = new Object3D(), c = new Color(), GREY = new Color(0xc9c9d3);
export class Scatter {
  readonly mesh: InstancedMesh; readonly x: number[] = []; readonly y: number[] = []; readonly z: number[] = []; readonly awake: boolean[] = [];
  private readonly yaw: number[] = []; private readonly size: number[] = []; private readonly tint: number[] = [];
  private readonly act: { i: number; t: number; ax: number; az: number; pop: boolean }[] = [];
  private readonly all: Float32Array; private readonly cols: Float32Array; private dirty = true; private vx = 1e9; private vz = 0; private vr = 0; private kept = -1;
  /** Share that is drawn, 0..1: small things thin out one by one when the camera goes far away. */
  keep = 1;
  constructor(model: Model, max: number, material?: MeshStandardMaterial, shadow = true) { this.mesh = instances(model, max, material, shadow); this.all = new Float32Array(max * 16); this.cols = new Float32Array(max * 3); this.mesh.setColorAt(0, c.set(0xffffff)); }
  /** Send what lies round the camera. Cheap when nothing changed. */
  cull(x: number, z: number, r: number): void {
    const n = Math.ceil(this.x.length * this.keep); if (n !== this.kept) { this.kept = n; this.dirty = true; } if (!this.dirty && Math.abs(x - this.vx) + Math.abs(z - this.vz) < 1.2 && Math.abs(r - this.vr) < 1) return;
    this.dirty = false; this.vx = x; this.vz = z; this.vr = r; const M = this.mesh.instanceMatrix.array as Float32Array, C = this.mesh.instanceColor!.array as Float32Array, A = this.all, K = this.cols; let w = 0;
    for (let i = 0; i < n; i++) { const dz = this.z[i]! - z; if (Math.abs(this.x[i]! - x) > r + 1.5 || dz < -r * 0.95 - 1 || dz > r * 0.55 + 1.5) continue; const a = w * 16, b = i * 16; for (let k = 0; k < 16; k++) M[a + k] = A[b + k]!; C[w * 3] = K[i * 3]!; C[w * 3 + 1] = K[i * 3 + 1]!; C[w * 3 + 2] = K[i * 3 + 2]!; w++; }
    this.mesh.count = w; this.mesh.visible = w > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
  get count(): number { return this.x.length; }
  /** Returns the number of the new one. `tint` multiplies the model's colours. */
  add(x: number, y: number, z: number, yaw = 0, size = 1, tint = 0xffffff, awake = true): number {
    const i = this.x.length; if (i >= this.cols.length / 3) throw new Error('scatter: full');
    this.x.push(x); this.y.push(y); this.z.push(z); this.yaw.push(yaw); this.size.push(size); this.tint.push(tint); this.awake.push(awake);
    this.put(i, 0, 0, 1); this.colour(i, awake ? c.set(tint) : GREY); return i;
  }
  private put(i: number, tx: number, tz: number, s: number): void {
    o.position.set(this.x[i]!, this.y[i]!, this.z[i]!); o.rotation.set(tx, this.yaw[i]!, tz, 'XZY'); o.scale.set(this.size[i]! * (2 - s), this.size[i]! * s, this.size[i]! * (2 - s)); o.updateMatrix();
    o.matrix.toArray(this.all as unknown as number[], i * 16); this.dirty = true;
  }
  /** Put one on a new floor. */
  settle(i: number, y: number): void { this.y[i] = y; this.put(i, 0, 0, 1); }
  /** Lean away from a push and spring back. */
  shake(i: number, dx: number, dz: number, force = 1): void { this.start(i, dz * force * 0.12, -dx * force * 0.12, false); }
  private start(i: number, ax: number, az: number, pop: boolean): void {
    for (let k = 0; k < this.act.length; k++) { const a = this.act[k]!; if (a.i === i) { a.t = 0; a.ax = ax; a.az = az; a.pop = a.pop || pop; return; } }
    this.act.push({ i, t: 0, ax, az, pop });
  }
  setTint(i: number, hex: number): void { this.tint[i] = hex; if (this.awake[i]) this.colour(i, c.set(hex)); }
  private colour(i: number, k: Color): void { this.cols[i * 3] = k.r; this.cols[i * 3 + 1] = k.g; this.cols[i * 3 + 2] = k.b; this.dirty = true; }
  /** From grey to its colour, with a little pop. */
  wake(i: number, tint?: number): boolean { if (tint !== undefined) this.tint[i] = tint; else if (this.awake[i]) return false; const was = this.awake[i]!; this.awake[i] = true; this.colour(i, c.set(this.tint[i]!)); this.start(i, 0, 0, true); return !was; }
  /** Calls fn for each one within r. */
  each(x: number, z: number, r: number, fn: (i: number) => void): void { for (let i = 0; i < this.x.length; i++) { const dx = this.x[i]! - x, dz = this.z[i]! - z; if (dx * dx + dz * dz < r * r) fn(i); } }
  update(dt: number): void {
    let w = 0;
    for (let k = 0; k < this.act.length; k++) {
      const a = this.act[k]!; a.t += dt; const e = Math.exp(-a.t * 3.2), s = Math.sin(a.t * 13) * e, end = a.t > 1.6;
      this.put(a.i, end ? 0 : a.ax * s, end ? 0 : a.az * s, end ? 1 : a.pop && a.t < 0.55 ? 0.35 + 0.65 * easeOutBack(Math.min(1, a.t / 0.55)) : 1 + s * 0.06);
      if (!end) this.act[w++] = a;
    }
    this.act.length = w;
  }
}
