/**
 * Rings and wakes. A small wave equation on the world grid, stepped only in a
 * window around the camera. Characters, props and splashes poke it; the water
 * shader and everything that floats read it.
 */
import { clamp } from '../core/math.ts';
import { CELL, NX, NZ, WORLD, baseH } from './land.ts';
export class Ripples {
  h = new Float32Array(NX * NZ);
  private p = new Float32Array(NX * NZ);
  private readonly wet = new Uint8Array(NX * NZ);
  energy = 0;
  dirty = true;
  private ci = -99; private cj = -99;
  private i0 = 1; private i1 = NX - 2; private j0 = 1; private j1 = NZ - 2;
  constructor() { for (let n = 0; n < this.wet.length; n++) this.wet[n] = baseH[n]! < 0.02 ? 1 : 0; }
  focus(x: number, z: number): void {
    const ci = Math.round((x - WORLD.x0) / CELL / 8) * 8, cj = Math.round((z - WORLD.z0) / CELL / 8) * 8;
    if (ci === this.ci && cj === this.cj) return;
    this.ci = ci; this.cj = cj;
    this.i0 = clamp(ci - 54, 1, NX - 2); this.i1 = clamp(ci + 54, 1, NX - 2);
    this.j0 = clamp(cj - 46, 1, NZ - 2); this.j1 = clamp(cj + 32, 1, NZ - 2);
    // Outside the window the sea is still.
    for (let j = 0, n = 0; j < NZ; j++) for (let i = 0; i < NX; i++, n++) if (i < this.i0 || i > this.i1 || j < this.j0 || j > this.j1) { this.h[n] = 0; this.p[n] = 0; }
  }
  /** Push the surface down (negative) or up at a point. */
  poke(x: number, z: number, amount: number, radius = 0.9): void {
    const r = radius / CELL, cx = (x - WORLD.x0) / CELL, cz = (z - WORLD.z0) / CELL;
    const i0 = Math.max(1, Math.floor(cx - r)), i1 = Math.min(NX - 2, Math.ceil(cx + r)), j0 = Math.max(1, Math.floor(cz - r)), j1 = Math.min(NZ - 2, Math.ceil(cz + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const n = j * NX + i, d = 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (r * r);
      if (d > 0 && this.wet[n]) this.h[n] = clamp(this.h[n]! + amount * d * d, -0.35, 0.35);
    }
    this.energy = 1;
  }
  /** One fixed step of 1/60 s. */
  step(): void {
    if (this.energy < 0.004) return;
    const { h, p, wet } = this;
    let e = 0;
    for (let j = this.j0; j <= this.j1; j++) {
      let n = j * NX + this.i0;
      for (let i = this.i0; i <= this.i1; i++, n++) {
        if (!wet[n]) continue;
        const c = h[n]!;
        const l = wet[n - 1] ? h[n - 1]! : c, r = wet[n + 1] ? h[n + 1]! : c, u = wet[n - NX] ? h[n - NX]! : c, d = wet[n + NX] ? h[n + NX]! : c;
        const v = (c + (c - p[n]!) * 0.982 + (l + r + u + d - 4 * c) * 0.055) * 0.996;
        p[n] = v;
        const m = v < 0 ? -v : v; if (m > e) e = m;
      }
    }
    this.h = p; this.p = h;
    this.energy = e; this.dirty = true;
  }
  at(x: number, z: number): number {
    const fx = clamp((x - WORLD.x0) / CELL, 0, NX - 1.001), fz = clamp((z - WORLD.z0) / CELL, 0, NZ - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, n = j * NX + i, a = this.h;
    return (a[n]! * (1 - u) + a[n + 1]! * u) * (1 - v) + (a[n + NX]! * (1 - u) + a[n + NX + 1]! * u) * v;
  }
}
