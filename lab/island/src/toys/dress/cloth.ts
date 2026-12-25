/** A cape that really flies: a small sheet of springs in the world, held at the shoulders. One draw call, nothing allocated while it moves. */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, Vector3, type Object3D } from 'three';
import { clamp } from '../../core/math.ts';
import type { Character } from '../../play/character.ts';
import type { Ground } from '../../world/ground.ts';
import { toyMat } from '../../render/toy.ts';
import type { Cape } from './hats.ts';
const C = 6, R = 6, NX = C + 1, NY = R + 1, N = NX * NY, V = C * R * 4, a = new Vector3(), col = new Color();
export interface Fit { body: Object3D; /** Shoulder line in the body's space: half width, height, depth, and how it bends round the neck. */ w: number; y: number; z: number; bend: number; /** Width at the hem and length. */ hem: number; len: number }
export class Cloth {
  readonly mesh: Mesh; private readonly p = new Float32Array(N * 3); private readonly q = new Float32Array(N * 3); private readonly n = new Float32Array(N * 3); private readonly rest = new Float32Array(NY * 1); private readonly drop: number; private fresh = true;
  private readonly pos: BufferAttribute; private readonly nor: BufferAttribute; private readonly hue: BufferAttribute; private readonly h: Character; private readonly fit: Fit; private readonly ground: Ground;
  constructor(h: Character, fit: Fit, ground: Ground) {
    this.h = h; this.fit = fit; this.ground = ground; this.drop = fit.len / R; for (let r = 0; r < NY; r++) this.rest[r] = ((fit.w + (fit.hem - fit.w) * Math.pow(r / R, 0.8)) * 2) / C;
    const g = new BufferGeometry(), idx: number[] = []; const arr = (k: number): BufferAttribute => { const b = new BufferAttribute(new Float32Array(V * 2 * k), k); b.setUsage(DynamicDrawUsage); return b; };
    this.pos = arr(3); this.nor = arr(3); this.hue = arr(3); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('color', this.hue); g.setAttribute('pat', new BufferAttribute(new Float32Array(V * 2 * 4), 4));
    for (let i = 0; i < C * R; i++) { const o = i * 4, e = V + o; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3, e, e + 1, e + 2, e + 1, e + 3, e + 2); } g.setIndex(idx);
    this.mesh = new Mesh(g, toyMat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.receiveShadow = true;
  }
  wear(c: Cape | null): void {
    this.mesh.visible = c !== null; this.fresh = true; if (!c) return; const A = this.hue.array as Float32Array;
    for (let r = 0; r < R; r++) for (let i = 0; i < C; i++) { col.set(c.cell(i, r, C, R)); for (let k = 0; k < 4; k++) { col.toArray(A, ((r * C + i) * 4 + k) * 3); A[(V + (r * C + i) * 4 + k) * 3] = col.r * 0.82; A[(V + (r * C + i) * 4 + k) * 3 + 1] = col.g * 0.8; A[(V + (r * C + i) * 4 + k) * 3 + 2] = col.b * 0.88; } } this.hue.needsUpdate = true;
  }
  step(dt: number, time: number, wind: number): void {
    if (!this.mesh.visible) return; const { p, q, fit: f, h } = this, horse = h.who === 'unicorn'; f.body.updateWorldMatrix(true, false);
    const ox = p[0]!, oy = p[1]!, oz = p[2]!;
    for (let i = 0; i < NX; i++) { const u = (i / C) * 2 - 1; a.set(u * f.w, f.y - u * u * f.bend * 0.6, f.z + u * u * f.bend).applyMatrix4(f.body.matrixWorld); p[i * 3] = q[i * 3] = a.x; p[i * 3 + 1] = q[i * 3 + 1] = a.y; p[i * 3 + 2] = q[i * 3 + 2] = a.z; }
    if (this.fresh || Math.abs(p[0]! - ox) + Math.abs(p[1]! - oy) + Math.abs(p[2]! - oz) > 1.6) { // put somewhere new: hang down at once
      this.fresh = false; for (let r = 1; r < NY; r++) for (let i = 0; i < NX; i++) { const n = (r * NX + i) * 3; p[n] = q[n] = p[i * 3]! - h.fx * 0.14 * r; p[n + 1] = q[n + 1] = p[i * 3 + 1]! - r * this.drop * 0.5; p[n + 2] = q[n + 2] = p[i * 3 + 2]! - h.fz * 0.14 * r; }
    }
    const keep = Math.exp(-2.6 * dt), g = -8.5 * dt * dt, gust = (0.7 + 0.6 * Math.sin(time * 1.3) + Math.sin(time * 3.1) * 0.35) * wind;
    for (let n = NX; n < N; n++) {
      const i = n * 3, fl = Math.sin(time * 6 + n * 0.9 + h.speed) * (0.35 + h.speed * 0.35) * dt * dt, x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
      p[i] = x + (x - q[i]!) * keep + (gust * 0.8 - h.fx * 1.6 + h.fz * fl * 4) * dt * dt; p[i + 1] = y + (y - q[i + 1]!) * keep + g + fl * 6 + Math.min(1, h.speed / 7) * 3.4 * dt * dt; p[i + 2] = z + (z - q[i + 2]!) * keep + (gust * 0.4 - h.fz * 1.6 - h.fx * fl * 4) * dt * dt; q[i] = x; q[i + 1] = y; q[i + 2] = z;
    }
    for (let it = 0; it < 4; it++) { for (let r = 0; r < NY; r++) for (let i = 0; i < NX; i++) { const n = r * NX + i; if (r) this.pull(n - NX, n, this.drop, r === 1); if (i && r) this.pull(n - 1, n, this.rest[r]!, false); } this.keepOut(horse); }
  }
  private pull(m: number, n: number, len: number, pinned: boolean): void {
    const p = this.p, i = m * 3, j = n * 3, x = p[j]! - p[i]!, y = p[j + 1]! - p[i + 1]!, z = p[j + 2]! - p[i + 2]!, d = Math.hypot(x, y, z) || 0.001, k = (d - len) / d, a1 = pinned ? 0 : 0.5, b1 = pinned ? 1 : 0.5;
    p[i] = p[i]! + x * k * a1; p[i + 1] = p[i + 1]! + y * k * a1; p[i + 2] = p[i + 2]! + z * k * a1; p[j] = p[j]! - x * k * b1; p[j + 1] = p[j + 1]! - y * k * b1; p[j + 2] = p[j + 2]! - z * k * b1;
  }
  /** Out of the wearer's body and off the ground. */
  private keepOut(horse: boolean): void {
    const p = this.p, h = this.h, s = h.fx, c = h.fz, by = this.fit.body.position.y + h.pos.y, floor = this.ground.height(h.pos.x, h.pos.z, h.pos.y + 0.4) + 0.12;
    for (let n = NX; n < N; n++) {
      const i = n * 3, dx = p[i]! - h.pos.x, dz = p[i + 2]! - h.pos.z; let x = dx * c - dz * s, z = dx * s + dz * c, y = p[i + 1]! - by;
      if (horse) { const ex = x / 0.66, ey = (y - 1.0) / 0.68, ez = (z + 0.06) / 0.98, l = ex * ex + ey * ey + ez * ez; if (l < 1) { const k = 1 / Math.sqrt(l || 0.01); this.q[i] = this.q[i]! + (p[i]! - this.q[i]!) * 0.35; this.q[i + 1] = this.q[i + 1]! + (p[i + 1]! - this.q[i + 1]!) * 0.35; this.q[i + 2] = this.q[i + 2]! + (p[i + 2]! - this.q[i + 2]!) * 0.35; x *= k; y = 1.0 + (y - 1.0) * k; z = -0.06 + (z + 0.06) * k; } }
      else { if (z > -0.12 && y < 2.2) z = -0.12; if (y < 1.52 && z > -1.62 && Math.abs(x) < 0.9) y = 1.52; }
      p[i] = h.pos.x + x * c + z * s; p[i + 2] = h.pos.z - x * s + z * c; p[i + 1] = Math.max(y + by, floor);
    }
  }
  draw(): void {
    if (!this.mesh.visible) return; const { p, n } = this, P = this.pos.array as Float32Array, Q = this.nor.array as Float32Array;
    for (let r = 0; r < NY; r++) for (let i = 0; i < NX; i++) {
      const k = (r * NX + i) * 3, l = (r * NX + Math.max(0, i - 1)) * 3, e = (r * NX + Math.min(C, i + 1)) * 3, u = (Math.max(0, r - 1) * NX + i) * 3, d = (Math.min(R, r + 1) * NX + i) * 3;
      const ax = p[e]! - p[l]!, ay = p[e + 1]! - p[l + 1]!, az = p[e + 2]! - p[l + 2]!, bx = p[d]! - p[u]!, by = p[d + 1]! - p[u + 1]!, bz = p[d + 2]! - p[u + 2]!; const x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, q = 1 / (Math.hypot(x, y, z) || 1); n[k] = x * q; n[k + 1] = y * q; n[k + 2] = z * q;
    }
    for (let r = 0; r < R; r++) for (let i = 0; i < C; i++) for (let k = 0; k < 4; k++) {
      const s = ((r + (k >> 1)) * NX + i + (k & 1)) * 3, o = ((r * C + i) * 4 + k) * 3, e = o + V * 3, sx = clamp(n[s]!, -1, 1), sy = n[s + 1]!, sz = n[s + 2]!;
      P[o] = p[s]! + sx * 0.012; P[o + 1] = p[s + 1]! + sy * 0.012; P[o + 2] = p[s + 2]! + sz * 0.012; P[e] = p[s]! - sx * 0.012; P[e + 1] = p[s + 1]! - sy * 0.012; P[e + 2] = p[s + 2]! - sz * 0.012; Q[o] = sx; Q[o + 1] = sy; Q[o + 2] = sz; Q[e] = -sx; Q[e + 1] = -sy; Q[e + 2] = -sz;
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
