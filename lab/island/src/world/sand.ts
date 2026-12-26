/**
 * Sand you can really dig, and the water that runs into it. Pure numbers (no
 * DOM, no three.js): `render/terrain.ts` draws the touched part.
 *
 * Heights are cells of 0.25. Digging lowers them, piling raises them, and
 * slopes that are too steep slide until they rest, so every pile can be driven
 * over. Water: every cell has a depth `w`. Cells of the sea are always full;
 * from there water runs into anything dug below sea level, and lonely holes
 * fill slowly from underneath, as on a real beach.
 */
import { clamp, smoothstep } from '../core/math.ts';
import { noise2 } from '../core/rng.ts';
import { SAND, STUFF, SX, SZ, baseGrass, baseH, baseStuff, sampleBase } from './land.ts';

const N = SX * SZ;
/** Digging never makes water too deep to wade. */
const FLOOR = -0.78;
const TOP = 2.6;

/** The field of the isle that is open (land.ts), whatever it is made of: sand, soil, snow or building ground. */
export class SandField {
  readonly h = new Float32Array(N);
  /** Depth of water standing in each cell. */
  readonly w = new Float32Array(N);
  /** How lively the water is in each cell, for foam. */
  readonly flow = new Float32Array(N);
  /** 0 at the rim and in the grass, 1 where it is free sand. */
  readonly loose = new Float32Array(N);
  /** Lowest a cell can be dug. */
  private readonly floor = new Float32Array(N);
  /** Steepest resting step between two neighbouring cells, straight and across. */
  private readonly rest = SAND.cell * STUFF.slope;
  private readonly restDiag = SAND.cell * STUFF.slope * 1.414;
  private readonly wet = STUFF.wet;
  private readonly start = new Float32Array(N);
  private readonly sea = new Uint8Array(N);
  /** Touched cells since the renderer last looked (inclusive), or x0 > x1 for none. */
  readonly dirty = { x0: SX, z0: SZ, x1: -1, z1: -1 };
  waterDirty = true;
  private slide = { x0: SX, z0: SZ, x1: -1, z1: -1 };
  private slideLeft = 0;
  private waterAwake = 1;

  constructor() {
    for (let j = 0; j < SZ; j++) for (let i = 0; i < SX; i++) {
      const n = j * SX + i, x = SAND.x0 + i * SAND.cell, z = SAND.z0 + j * SAND.cell;
      const edge = Math.min(i, j, SX - 1 - i, SZ - 1 - j);
      const m = smoothstep(1, 6, edge) * (1 - smoothstep(0.15, 0.6, sampleBase(baseGrass, x, z)));
      this.loose[n] = m;
      const b = sampleBase(baseH, x, z);
      const relief = STUFF.relief ? STUFF.relief(x, z) : (noise2(x * 0.55, z * 0.9) - 0.5) * 0.16;
      this.start[n] = this.h[n] = b + m * relief * smoothstep(0, 0.4, b) * sampleBase(baseStuff, x, z);
      this.floor[n] = Math.max(FLOOR, this.start[n]! - STUFF.depth);
      this.sea[n] = this.wet && b < -0.1 ? 1 : 0;
      this.w[n] = this.wet ? Math.max(0, -this.h[n]!) : 0;
    }
  }
  static inside(x: number, z: number): boolean { return x > SAND.x0 && x < SAND.x1 && z > SAND.z0 && z < SAND.z1; }
  /** Whether a scoop here would find sand. */
  diggable(x: number, z: number): boolean {
    if (!SandField.inside(x, z)) return false;
    return this.sample(this.loose, x, z) > 0.5 && this.sample(this.h, x, z) > this.sample(this.floor, x, z) + 0.12;
  }
  /** How much deeper it can still be dug here. */
  room(x: number, z: number): number { return SandField.inside(x, z) ? this.sample(this.h, x, z) - this.sample(this.floor, x, z) : 0; }
  sample(a: Float32Array, x: number, z: number): number {
    const fx = clamp((x - SAND.x0) / SAND.cell, 0, SX - 1.001), fz = clamp((z - SAND.z0) / SAND.cell, 0, SZ - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, n = j * SX + i;
    return (a[n]! * (1 - u) + a[n + 1]! * u) * (1 - v) + (a[n + SX]! * (1 - u) + a[n + SX + 1]! * u) * v;
  }
  /** Lower the sand in a round bowl. Returns the volume that came out (world units cubed). */
  dig(x: number, z: number, radius: number, depth: number): number { return -this.brush(x, z, radius, -Math.abs(depth)); }
  /** Raise the sand in a round heap `height` tall. Returns the volume that was added. */
  pile(x: number, z: number, radius: number, height: number): number { return this.brush(x, z, radius, Math.abs(height)); }
  /** Pour a known volume (for example what was dug), as a heap of the given radius. */
  pour(x: number, z: number, radius: number, volume: number): number {
    // The brush's bowl, 1.12 * (1 - d^2)^2, holds 1.12 / 3 of its cylinder.
    return this.pile(x, z, radius, volume / (Math.PI * radius * radius * 0.3733));
  }
  private brush(x: number, z: number, radius: number, amount: number): number {
    const c = SAND.cell, cx = (x - SAND.x0) / c, cz = (z - SAND.z0) / c, rr = radius / c;
    const i0 = Math.max(1, Math.floor(cx - rr)), i1 = Math.min(SX - 2, Math.ceil(cx + rr));
    const j0 = Math.max(1, Math.floor(cz - rr)), j1 = Math.min(SZ - 2, Math.ceil(cz + rr));
    if (i0 > i1 || j0 > j1) return 0;
    let moved = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i - cx, j - cz) / rr;
      if (d >= 1) continue;
      const n = j * SX + i, k = 1 - d * d, was = this.h[n]!;
      let to = was + amount * k * k * 1.12 * this.loose[n]!;
      to = amount < 0 ? Math.max(to, Math.min(was, this.floor[n]!)) : Math.min(to, Math.max(was, TOP));
      this.h[n] = to; moved += to - was;
    }
    this.mark(i0, j0, i1, j1);
    this.wake(i0 - 2, j0 - 2, i1 + 2, j1 + 2);
    return moved * c * c;
  }
  private mark(i0: number, j0: number, i1: number, j1: number): void {
    const d = this.dirty;
    if (i0 < d.x0) d.x0 = i0; if (j0 < d.z0) d.z0 = j0; if (i1 > d.x1) d.x1 = i1; if (j1 > d.z1) d.z1 = j1;
  }
  private wake(i0: number, j0: number, i1: number, j1: number): void {
    const s = this.slide;
    s.x0 = Math.max(1, Math.min(s.x0, i0)); s.z0 = Math.max(1, Math.min(s.z0, j0));
    s.x1 = Math.min(SX - 2, Math.max(s.x1, i1)); s.z1 = Math.min(SZ - 2, Math.max(s.z1, j1));
    this.slideLeft = 40; this.waterAwake = 1.5; this.waterDirty = true;
  }
  private settle(): void {
    const s = this.slide, h = this.h;
    let any = false, x0 = SX, z0 = SZ, x1 = -1, z1 = -1;
    for (let j = s.z0; j <= s.z1; j++) for (let i = s.x0; i <= s.x1; i++) {
      const n = j * SX + i, loose = this.loose[n]!;
      if (loose < 0.02) continue;
      for (let e = 0; e < 4; e++) {
        const di = e === 0 ? 1 : e === 1 ? 0 : e === 2 ? 1 : -1, dj = e === 0 ? 0 : 1;
        const m = n + dj * SX + di, rest = e < 2 ? this.rest : this.restDiag;
        const diff = h[n]! - h[m]!, over = Math.abs(diff) - rest;
        if (over <= 0.004 || this.loose[m]! < 0.02) continue;
        const move = over * 0.22 * (diff > 0 ? 1 : -1);
        h[n] = h[n]! - move; h[m] = h[m]! + move; any = true;
        if (i - 1 < x0) x0 = i - 1; if (j < z0) z0 = j; if (i + 1 > x1) x1 = i + 1; if (j + 1 > z1) z1 = j + 1;
      }
    }
    if (any) {
      this.mark(Math.max(0, x0), z0, Math.min(SX - 1, x1), Math.min(SZ - 1, z1));
      s.x0 = Math.max(1, x0 - 1); s.z0 = Math.max(1, z0 - 1); s.x1 = Math.min(SX - 2, x1 + 1); s.z1 = Math.min(SZ - 2, z1 + 1);
      this.waterAwake = 1.5;
    } else { s.x0 = SX; s.z0 = SZ; s.x1 = -1; s.z1 = -1; this.slideLeft = 0; }
  }
  private water(dt: number): void {
    const { h, w, flow, sea } = this;
    let busy = 0;
    const fade = Math.exp(-2.4 * dt);
    for (let n = 0; n < N; n++) {
      flow[n] = flow[n]! * fade;
      const hole = -h[n]!;
      if (sea[n]) { w[n] = hole > 0 ? hole : 0; continue; }
      if (hole <= 0) { if (w[n]! > 0) w[n] = Math.max(0, w[n]! - dt * 0.8); continue; }
      if (w[n]! > hole) w[n] = Math.max(hole, w[n]! - dt * 0.8);
      else if (w[n]! < hole) { w[n] = Math.min(hole, w[n]! + dt * 0.022); if (hole - w[n]! > 0.01) busy++; }
    }
    for (let it = 0; it < 3; it++) for (let j = 0; j < SZ - 1; j++) for (let i = 0; i < SX - 1; i++) {
      const n = j * SX + i;
      for (let e = 0; e < 2; e++) {
        const m = e === 0 ? n + 1 : n + SX;
        if (sea[n] && sea[m]) continue;
        const wn = w[n]!, wm = w[m]!;
        if (wn <= 0 && wm <= 0) continue;
        let d = (h[n]! + wn - h[m]! - wm) * 0.24;
        if (d > 0) { if (h[m]! >= 0) continue; d = Math.min(d, wn * 0.25); } else { if (h[n]! >= 0) continue; d = Math.max(d, -wm * 0.25); }
        if (d < 0.0004 && d > -0.0004) continue;
        if (!sea[n]) w[n] = wn - d;
        if (!sea[m]) w[m] = wm + d;
        const a = Math.abs(d) * 14; flow[n] = Math.min(1, flow[n]! + a); flow[m] = Math.min(1, flow[m]! + a);
        if (a > 0.02) busy++;
      }
    }
    this.waterDirty = true;
    if (busy > 0) this.waterAwake = 1.2; else this.waterAwake -= dt;
  }
  update(dt: number): void {
    if (this.slideLeft > 0 && this.slide.x1 >= this.slide.x0) { this.slideLeft--; this.settle(); this.settle(); if (this.slideLeft === 0 && this.slide.x1 >= 0) this.slideLeft = 1; }
    if (this.wet && this.waterAwake > 0) this.water(dt);
  }
  /** Change from the untouched beach, one byte a cell, for saving. */
  save(): Uint8Array {
    const out = new Uint8Array(N);
    for (let n = 0; n < N; n++) out[n] = clamp(Math.round((this.h[n]! - this.start[n]!) * 40) + 128, 0, 255);
    return out;
  }
  load(b: Uint8Array): void {
    for (let n = 0; n < N; n++) { this.h[n] = this.start[n]! + (b[n]! - 128) / 40; this.w[n] = this.wet ? Math.max(0, -this.h[n]!) : 0; }
    this.mark(0, 0, SX - 1, SZ - 1);
    this.waterDirty = true;
  }
  /** Total sand, for tests. */
  volume(): number { let s = 0; for (let n = 0; n < N; n++) s += this.h[n]!; return s * SAND.cell * SAND.cell; }
}
