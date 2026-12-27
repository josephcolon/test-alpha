/**
 * Where things can stand, wade and go: land + sand + decks (bridges, piers),
 * the water depth over it, round obstacles, and a path finder. No three.js.
 */
import { clamp } from '../core/math.ts';
import { PLACES, WORLD, baseGrass, baseH, basePath, sampleBase } from './land.ts';
import { SandField } from './sand.ts';

/** A level or sloping wooden floor above the land, from a to b. */
export interface Deck { id: string; ax: number; az: number; bx: number; bz: number; ya: number; yb: number; half: number; /** How far below it somebody may stand and still climb up; 0.75 when left out. Higher than that it is a bridge overhead. */ step?: number; on: boolean }
/** A round thing that nobody can pass. */
export interface Collider { id: string; x: number; z: number; r: number; /** false lets everybody through. */ on: boolean; /** top above the ground; props can fly over */ top: number; onBump: ((who: string, dx: number, dz: number, force: number) => void) | null; cool: number }
export type Surface = 'grass' | 'sand' | 'path' | 'wood';

/** Deeper than this and a character is gently steered back. */
export const WADE = 0.92;
const GW = WORLD.w, GD = WORLD.d, GN = GW * GD;

export class Ground {
  readonly sand: SandField;
  readonly decks: Deck[] = [];
  readonly colliders: Collider[] = [];
  /** Houses one can go into: middle of the doorway, sine and cosine of where it looks, and how far out its mat begins. */
  private readonly porches: { x: number; z: number; sx: number; cx: number; mat: number }[] = [];
  private readonly solid = new Uint8Array(GN);
  private solidDirty = true;
  constructor(sand: SandField) { this.sand = sand; }

  /** Land or sand height, decks ignored. */
  land(x: number, z: number): number { return SandField.inside(x, z) ? this.sand.sample(this.sand.h, x, z) : sampleBase(baseH, x, z); }
  /** The deck over this point that somebody at height y would stand on, or null. */
  deckAt(x: number, z: number, y = 99): Deck | null {
    for (let i = 0; i < this.decks.length; i++) {
      const d = this.decks[i]!;
      if (!d.on) continue;
      const lx = d.bx - d.ax, lz = d.bz - d.az, len2 = lx * lx + lz * lz;
      const t = ((x - d.ax) * lx + (z - d.az) * lz) / len2;
      if (t < 0 || t > 1) continue;
      const off = Math.abs((x - d.ax) * lz - (z - d.az) * lx) / Math.sqrt(len2);
      if (off <= d.half && y > d.ya + (d.yb - d.ya) * t - (d.step ?? 0.75)) return d;
    }
    return null;
  }
  static deckY(d: Deck, x: number, z: number): number {
    const lx = d.bx - d.ax, lz = d.bz - d.az;
    return d.ya + (d.yb - d.ya) * clamp(((x - d.ax) * lx + (z - d.az) * lz) / (lx * lx + lz * lz), 0, 1);
  }
  /** Height to stand on. Pass your own y so that a deck overhead is not a floor. */
  height(x: number, z: number, y = 99): number {
    const l = this.land(x, z), d = this.deckAt(x, z, y);
    return d ? Math.max(l, Ground.deckY(d, x, z)) : l;
  }
  /** Depth of still water here: 0 on land and on decks. */
  depth(x: number, z: number, y = 99): number {
    if (this.deckAt(x, z, y)) return 0;
    if (SandField.inside(x, z)) return this.sand.sample(this.sand.w, x, z);
    return Math.max(0, -sampleBase(baseH, x, z));
  }
  surface(x: number, z: number, y = 99): Surface {
    if (this.deckAt(x, z, y)) return 'wood';
    if (sampleBase(basePath, x, z) > 0.5) return 'path';
    return sampleBase(baseGrass, x, z) > 0.5 ? 'grass' : 'sand';
  }
  /** Upward slope at a point, written to out. */
  slope(x: number, z: number, y: number, out: { x: number; z: number }): void {
    const e = 0.4, d = this.deckAt(x, z, y);
    if (d && Ground.deckY(d, x, z) >= this.land(x, z)) {
      // On planks only the planks count: beside them it goes down, but nobody tips over the edge.
      const lx = d.bx - d.ax, lz = d.bz - d.az, k = (d.yb - d.ya) / (lx * lx + lz * lz);
      out.x = lx * k;
      out.z = lz * k;
      return;
    }
    out.x = (this.height(x + e, z, y) - this.height(x - e, z, y)) / (2 * e);
    out.z = (this.height(x, z + e, y) - this.height(x, z - e, y)) / (2 * e);
  }

  addDeck(d: Deck): Deck { this.decks.push(d); return d; }
  addCollider(c: { id: string; x: number; z: number; r: number; top?: number; onBump?: Collider['onBump'] }): Collider {
    const o: Collider = { id: c.id, x: c.x, z: c.z, r: c.r, on: true, top: c.top ?? 3, onBump: c.onBump ?? null, cool: 0 };
    this.colliders.push(o); this.solidDirty = true;
    return o;
  }
  /** A way that ends in this house ends before its door, not at the wall that happens to be nearest. */
  addPorch(x: number, z: number, facing: number, mat: number): void { this.porches.push({ x, z, sx: Math.sin(facing), cx: Math.cos(facing), mat }); }
  /** Call after moving a collider or switching one on or off. */
  collidersChanged(): void { this.solidDirty = true; }

  /** Whether a character of radius r at height y may stand here. Colliders no taller than `over` do not count (jumping). */
  open(x: number, z: number, y: number, r: number, over = 0): boolean {
    if (x < WORLD.x0 + 1 || x > WORLD.x1 - 1 || z < WORLD.z0 + 1 || z > WORLD.z1 - 1) return false;
    if (this.depth(x, z, y) > WADE) return false;
    // A deck above your head has posts and rails: go round to its end.
    for (let i = 0; i < this.decks.length; i++) {
      const d = this.decks[i]!;
      if (d.on && this.deckAt(x, z) === d && Ground.deckY(d, x, z) - y > (d.step ?? 0.75)) return false;
    }
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i]!, dx = x - c.x, dz = z - c.z, rr = c.r + r;
      if (c.on && c.top > over && dx * dx + dz * dz < rr * rr) return false;
    }
    return true;
  }

  // ---- Paths: A* over one-unit cells, all in fixed arrays. ----
  private g = new Float32Array(GN);
  private came = new Int32Array(GN);
  private stamp = new Int32Array(GN);
  private closed = new Int32Array(GN);
  private run = 0;
  private heap = new Int32Array(GN * 4);
  private heapF = new Float32Array(GN * 4);
  private heapN = 0;
  private cellY = new Float32Array(GN);
  private cellOk = new Uint8Array(GN);
  private cellSeen = new Int32Array(GN);

  private rasterise(): void {
    this.solid.fill(0);
    for (const c of this.colliders) {
      if (!c.on) continue;
      const rr = c.r + 0.85, tight = c.r + 0.62;
      for (let j = Math.floor(c.z - rr - WORLD.z0); j <= c.z + rr - WORLD.z0; j++) for (let i = Math.floor(c.x - rr - WORLD.x0); i <= c.x + rr - WORLD.x0; i++) {
        if (i < 0 || j < 0 || i >= GW || j >= GD) continue;
        const d = Math.hypot(i + 0.5 + WORLD.x0 - c.x, j + 0.5 + WORLD.z0 - c.z), n = j * GW + i;
        if (d < rr) this.solid[n] = Math.max(this.solid[n]!, d < tight ? 2 : 1);
      }
    }
    this.solidDirty = false;
  }
  private look(n: number): boolean {
    if (this.cellSeen[n] !== this.run) {
      const x = (n % GW) + 0.5 + WORLD.x0, z = ((n / GW) | 0) + 0.5 + WORLD.z0;
      this.cellSeen[n] = this.run;
      this.cellY[n] = this.height(x, z);
      const d = this.deckAt(x, z);
      let ok = this.solid[n]! < this.room && this.depth(x, z) < WADE - 0.06;
      // Only the middle of a deck counts as a way.
      if (ok && d) { const lx = d.bx - d.ax, lz = d.bz - d.az; ok = Math.abs((x - d.ax) * lz - (z - d.az) * lx) / Math.hypot(lx, lz) < d.half - 0.3; }
      this.cellOk[n] = ok ? 1 : 0;
    }
    return this.cellOk[n] === 1;
  }
  private push(n: number, f: number): void {
    let i = this.heapN;
    if (i >= this.heap.length) return;
    this.heapN++;
    while (i > 0) { const p = (i - 1) >> 1; if (this.heapF[p]! <= f) break; this.heap[i] = this.heap[p]!; this.heapF[i] = this.heapF[p]!; i = p; }
    this.heap[i] = n; this.heapF[i] = f;
  }
  private pop(): number {
    const top = this.heap[0]!, last = --this.heapN, n = this.heap[last]!, f = this.heapF[last]!;
    let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= last) break; if (c + 1 < last && this.heapF[c + 1]! < this.heapF[c]!) c++; if (this.heapF[c]! >= f) break; this.heap[i] = this.heap[c]!; this.heapF[i] = this.heapF[c]!; i = c; }
    this.heap[i] = n; this.heapF[i] = f;
    return top;
  }
  /**
   * A way from one point to another, as x,z pairs in `out`. Returns how many
   * points were written. When the goal cannot be reached it leads to the
   * nearest place that can (then `reached` is false).
   */
  reached = true;
  /** 1 keeps a comfortable distance from everything; 2 squeezes through narrow gaps. */
  private room = 1;
  /** The first step may be higher or deeper than one can climb: only when there is no way at all else. */
  private freely = false;
  path(x0: number, z0: number, x1: number, z1: number, out: Float32Array): number {
    for (let i = 0; i < this.porches.length; i++) {
      const p = this.porches[i]!, dx = x1 - p.x, dz = z1 - p.z, to = dx * p.sx + dz * p.cx;
      if (Math.abs(dx * p.cx - dz * p.sx) < 2.4 && to > -3.4 && to < p.mat) { x1 = p.x + p.sx * (p.mat + 1.2); z1 = p.z + p.cx * (p.mat + 1.2); break; }
    }
    let n = this.search(x0, z0, x1, z1, out);
    // Caught in a corner that is too narrow for the comfortable way: look again, slimmer.
    if (!this.reached && n < 4) {
      this.room = 2;
      n = this.search(x0, z0, x1, z1, out);
      this.room = 1;
    }
    // On the edge of a bridge the middle of its cell lies under water, far below every cell around it: no way at all, and
    // no tap would ever lead away from there. So the first step may go to any cell beside it.
    if (n < 2 && Math.hypot(x1 - x0, z1 - z0) > 1.5) {
      this.freely = true;
      n = this.search(x0, z0, x1, z1, out);
      this.freely = false;
    }
    return n;
  }
  private search(x0: number, z0: number, x1: number, z1: number, out: Float32Array): number {
    if (this.solidDirty) this.rasterise();
    this.run++; this.heapN = 0;
    const cell = (x: number, z: number): number => clamp(Math.floor(z - WORLD.z0), 0, GD - 1) * GW + clamp(Math.floor(x - WORLD.x0), 0, GW - 1);
    const from = cell(x0, z0), goal = cell(x1, z1), gi = goal % GW, gj = (goal / GW) | 0;
    const est = (n: number): number => { const a = Math.abs((n % GW) - gi), b = Math.abs(((n / GW) | 0) - gj); return a > b ? a + b * 0.414 : b + a * 0.414; };
    this.look(from); this.g[from] = 0; this.stamp[from] = this.run; this.came[from] = -1; this.push(from, est(from));
    let best = from, bestE = est(from), found = false;
    while (this.heapN > 0) {
      const n = this.pop();
      if (this.closed[n] === this.run) continue;
      this.closed[n] = this.run;
      const e = est(n);
      if (e < bestE) { bestE = e; best = n; }
      if (n === goal) { found = true; break; }
      const i = n % GW, j = (n / GW) | 0;
      for (let k = 0; k < 8; k++) {
        const di = k < 3 ? k - 1 : k === 3 ? -1 : k === 4 ? 1 : k - 6, dj = k < 3 ? -1 : k < 5 ? 0 : 1;
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= GW || b >= GD) continue;
        const m = b * GW + a;
        if (this.closed[m] === this.run || !this.look(m)) continue;
        if (Math.abs(this.cellY[m]! - this.cellY[n]!) > 0.95 && !(this.freely && n === from)) continue;
        if (di !== 0 && dj !== 0 && (!this.look(j * GW + a) || !this.look(b * GW + i))) continue;
        const wetCost = this.cellY[m]! < -0.3 ? 1.5 : 1;
        const g = this.g[n]! + (di !== 0 && dj !== 0 ? 1.414 : 1) * wetCost;
        if (this.stamp[m] === this.run && this.g[m]! <= g) continue;
        this.stamp[m] = this.run; this.g[m] = g; this.came[m] = n; this.push(m, g + est(m));
      }
    }
    this.reached = found;
    let end = found ? goal : best, count = 0;
    for (let n = end; n >= 0; n = this.came[n]!) count++;
    const max = out.length >> 1, skip = Math.max(0, count - max);
    let w = Math.min(count, max);
    const total = w;
    for (let n = end, c = 0; n >= 0; n = this.came[n]!, c++) {
      if (c < skip) continue;
      w--; out[w * 2] = (n % GW) + 0.5 + WORLD.x0; out[w * 2 + 1] = ((n / GW) | 0) + 0.5 + WORLD.z0;
      end = n;
    }
    if (found && total > 0 && this.open(x1, z1, this.height(x1, z1), 0.8)) { out[(total - 1) * 2] = x1; out[(total - 1) * 2 + 1] = z1; }
    return total;
  }
  /** True when a character can go straight from one point to the other. */
  clear(x0: number, z0: number, x1: number, z1: number, y: number, r: number): boolean {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.6);
    let yy = y;
    for (let i = 1; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      if (!this.open(x, z, yy, r)) return false;
      const h = this.height(x, z, yy);
      if (Math.abs(h - yy) > 0.9) return false;
      yy = h;
    }
    return true;
  }
  /** The nearest open spot to a point, for putting somebody down safely. */
  nearestOpen(x: number, z: number, r: number, out: { x: number; z: number }): void {
    for (let ring = 0; ring < 60; ring++) for (let k = 0; k < (ring === 0 ? 1 : 12); k++) {
      const a = (k / 12) * Math.PI * 2 + ring * 0.3, px = x + Math.cos(a) * ring * 0.6, pz = z + Math.sin(a) * ring * 0.6;
      if (this.open(px, pz, this.height(px, pz), r)) { out.x = px; out.z = pz; return; }
    }
    out.x = PLACES.start.x; out.z = PLACES.start.z;
  }
}
