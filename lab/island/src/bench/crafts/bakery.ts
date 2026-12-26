/** Everything a cake is made of: shapes of tins, coloured layers, icing that lies in waves and runs down the side, fruit and sweets. */
import { BufferAttribute, BufferGeometry, Color, Mesh, Vector3 } from 'three';
import { clamp } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { shapeBadge } from '../shapes.ts';
import type { V3 } from '../types.ts';
import { shade } from '../rooms-craft.ts';

export const TINS = ['round', 'heart', 'flower', 'square', 'star'] as const;
export type Tin = (typeof TINS)[number];
export const SWEETS = ['berry', 'blue', 'cookie', 'leaf', 'choco', 'cherry', 'gum', 'lemon'] as const;
export type Sweet = (typeof SWEETS)[number];
export interface Topping { id: Sweet; x: number; z: number }
export interface CakeLook { tin: Tin; batter: number; fill: [number, number]; cream: number; pipe: number; piped: boolean; tops: Topping[]; candles: number }
export const CANDLES = [PAL.sky, PAL.pink, PAL.sun, PAL.mint, PAL.lilac, PAL.coral];

/** How far the edge is in direction `a` (0 looks at the child, then to the right), as part of the radius. */
export function rim(tin: Tin, a: number): number {
  const c = Math.cos(a), s = Math.sin(a), e = (x: number, w: number): number => Math.exp(-((x / w) ** 2)), t = Math.abs(Math.atan2(s, c));
  if (tin === 'heart') return 0.93 + 0.24 * e(t, 0.32) - 0.09 * e(t - 0.85, 0.5) + 0.16 * e(t - 2.45, 0.42) - 0.42 * e(Math.PI - t, 0.34);
  if (tin === 'flower') return 0.84 + 0.2 * Math.sqrt(Math.abs(Math.cos(a * 3)));
  if (tin === 'star') return 0.84 + 0.2 * Math.pow(0.5 + 0.5 * Math.cos((a - Math.PI) * 5), 1.6);
  if (tin === 'square') return 0.9 / Math.pow(Math.abs(c) ** 7 + Math.abs(s) ** 7, 1 / 7);
  return 1;
}
/** Total height of three layers for a radius of 1. */
export const TALL = 0.72;
const LAYERS = [0, 0.21, 0.255, 0.465, 0.51, TALL] as const;
const c1 = new Color(), c2 = new Color();
export const blend = (a: number, b: number, k: number): number => c1.setHex(a).lerp(c2.setHex(b), k).getHex();
/** From the bottom up: the inside gets lighter layer by layer. Nobody sees it before the cake is cut. */
const bands = (q: CakeLook): number[] => [shade(q.batter, 0.94), q.fill[0], blend(q.batter, 0xffffff, 0.28), q.fill[1], blend(q.batter, 0xffffff, 0.56)];
const crust = (q: CakeLook): number => blend(0xeab672, q.batter, 0.28);

/** A sheet over a grid of points; its front is where rows go away from the middle and columns to the right. */
function sheet(nu: number, nv: number, at: (u: number, v: number, o: Vector3) => void): BufferGeometry {
  const g = new BufferGeometry(), P = new Float32Array((nu + 1) * (nv + 1) * 3), idx: number[] = [], o = new Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { at(i / nu, j / nv, o); o.toArray(P, (j * (nu + 1) + i) * 3); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, d = a + nu + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); }
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const drip = (a: number): number => 0.16 + 0.13 * Math.sin(a * 7 + 0.6) + 0.07 * Math.sin(a * 11 + 2);
const TOPS = 9, SIDE = 5;
/** A point of the icing: row 0 is the middle, TOPS the edge, then down the side. `k`: how much lies there. */
function iced(tin: Tin, a: number, row: number, k: number, R: number, o: Vector3): Vector3 {
  const e = rim(tin, a), q = Math.min(1, row / TOPS), s = Math.sin(a), c = Math.cos(a);
  if (row <= TOPS) {
    const wave = 0.08 + 0.026 * Math.sin(q * e * 22 + Math.sin(a * 2) * 1.2), r = q * e * R * (1 + 0.01 * k);
    return o.set(s * r, (TALL + (k > 0.02 ? wave * k * (1 - 0.35 * q ** 8) : -0.03)) * R, c * r);
  }
  const t = (row - TOPS) / SIDE, r = (e + (t < 0.95 ? 0.07 * Math.sin(Math.min(1, 0.35 + t * 1.2) * Math.PI * 0.75) + 0.012 : -0.03) * k - (k > 0.02 ? 0 : 0.04)) * R;
  return o.set(s * r, (TALL + 0.05 * k * (1 - t) - Math.max(0.02, drip(a)) * k * t) * R, c * r);
}

export function sweet(k: Builder, id: string, at: V3, s: number, seg = 9): void {
  const [x, y, z] = at;
  if (id === 'berry') {
    k.ball(0.5 * s, 0xf0475c, { at: [x, y + 0.42 * s, z], scale: [0.85, 1, 0.85], seg }).cone(0.42 * s, 0.24 * s, 0x5fbf6a, { at: [x, y + 0.92 * s, z], rot: [Math.PI, 0, 0], seg: 5 });
    if (seg > 9) for (let i = 0; i < 6; i++) k.ball(0.045 * s, 0xffe08a, { at: [x + Math.sin(i * 1.05) * 0.4 * s, y + (0.4 + (i % 2) * 0.22) * s, z + Math.cos(i * 1.05) * 0.4 * s], seg: 5 });
  } else if (id === 'blue') for (let i = 0; i < 3; i++) k.ball(0.27 * s, i ? 0x5b74d8 : 0x7a90ee, { at: [x + Math.sin(i * 2.1) * 0.28 * s, y + 0.22 * s, z + Math.cos(i * 2.1) * 0.28 * s], seg: seg - 1 });
  else if (id === 'cookie') { k.tube(0.46 * s, 0.46 * s, 0.17 * s, 0xd99a55, { at: [x, y + 0.3 * s, z], rot: [0.5, 0, 0], seg: seg + 3 }); for (let i = 0; i < 4; i++) k.ball(0.09 * s, 0x6f4630, { at: [x + Math.sin(i * 1.6) * 0.23 * s, y + (0.4 - Math.cos(i * 1.6) * 0.12) * s, z + Math.cos(i * 1.6) * 0.2 * s + 0.03 * s], seg: 5 }); }
  else if (id === 'leaf') for (const q of [-1, 1]) k.ball(0.3 * s, q < 0 ? 0x62c677 : 0x8fdca0, { at: [x + q * 0.24 * s, y + 0.16 * s, z], scale: [1.15, 0.3, 0.62], rot: [0, q * 0.5, q * 0.45], seg });
  else if (id === 'choco') k.box(0.62 * s, 0.24 * s, 0.62 * s, 0.05 * s, 0x8a5a3c, { at: [x, y + 0.16 * s, z], rot: [0, 0.4, 0] }).box(0.36 * s, 0.1 * s, 0.36 * s, 0.03 * s, 0xa8714c, { at: [x, y + 0.3 * s, z], rot: [0, 0.4, 0] });
  else if (id === 'cherry') k.ball(0.38 * s, 0xe0384f, { at: [x, y + 0.34 * s, z], seg }).tube(0.03 * s, 0.03 * s, 0.6 * s, 0x5a9a50, { at: [x + 0.1 * s, y + 0.92 * s, z], rot: [0, 0, -0.35], seg: 4 }).ball(0.08 * s, 0xffffff, { at: [x - 0.14 * s, y + 0.52 * s, z + 0.24 * s], seg: 5 });
  else if (id === 'lemon') k.add(shapeBadge('flower', 0.74 * s, 0.14 * s, seg > 9 ? 30 : 16), 0xffe066, { at: [x, y + 0.36 * s, z], rot: [-1.0, 0, 0] }).ball(0.16 * s, 0xfff6c8, { at: [x, y + 0.42 * s, z + 0.08 * s], seg: 6 });
  else k.add(shapeBadge('star', 0.8 * s, 0.24 * s, seg > 9 ? 30 : 16), PAL.lilac, { at: [x, y + 0.38 * s, z], rot: [-0.8, 0.3, 0.2] });
}
export function candle(k: Builder, i: number, at: V3, s = 1): void {
  k.tube(0.05 * s, 0.05 * s, 0.27 * s, CANDLES[i % 6]!, { at: [at[0], at[1] + 0.13 * s, at[2]], seg: 9 }).ball(0.045 * s, 0xffe9a8, { at: [at[0], at[1] + 0.33 * s, at[2]], scale: [0.8, 1.35, 0.8], seg: 8, pat: 'glow', color2: 0xffd98a });
}
export const DOTS = 26, dotAngle = (i: number): number => ((i + 0.5) / DOTS - 0.5) * Math.PI * 2;
export const candleAngle = (i: number, n: number): number => (i / n) * Math.PI * 2 + 0.4;

export interface CakeOpts {
  /** The part from one angle to another; all of it when left out. */ from?: number; to?: number;
  iced?: boolean; bare?: boolean; seg?: number; at?: V3; gap?: number;
}
/** The cake, or one slice of it with its coloured inside. */
export function buildCake(k: Builder, q: CakeLook, R: number, o: CakeOpts = {}): void {
  const whole = o.from === undefined || o.to === undefined, a0 = o.from ?? -Math.PI, a1 = o.to ?? Math.PI, full = o.seg ?? 72, seg = Math.max(4, Math.round((full * (a1 - a0)) / (Math.PI * 2)));
  const [X, Y, Z] = o.at ?? [0, 0, 0], at: V3 = [X, Y, Z], ang = (u: number): number => a0 + (a1 - a0) * u, hues = bands(q), gap = (o.gap ?? 0) * R;
  hues.forEach((hex, i) => {
    const lift = i * gap * 0.5, y0 = LAYERS[i]! * R + lift, y1 = LAYERS[i + 1]! * R + lift, cake = i % 2 === 0, e = cake ? 0 : -0.012;
    k.add(sheet(seg, 1, (u, v, p) => { const a = ang(u), r = (rim(q.tin, a) + e) * R; p.set(Math.sin(a) * r, y1 + (y0 - y1) * v, Math.cos(a) * r); }), cake ? crust(q) : hex, { at });
    // With gaps between the layers their tops are in sight.
    if (i === 4 || gap > 0) k.add(sheet(seg, 1, (u, v, p) => { const a = ang(u), r = Math.max(0.001, (rim(q.tin, a) + e) * R * v); p.set(Math.sin(a) * r, y1, Math.cos(a) * r); }), cake ? blend(crust(q), 0xffffff, 0.2) : hex, { at });
    if (whole) return;
    for (const s of [0, 1]) {
      const a = s ? a1 : a0;
      k.add(sheet(1, 1, (u, v, p) => { const r = rim(q.tin, a) * R * (s ? 1 - u : u) * 0.995; p.set(Math.sin(a) * r, y1 + (y0 - y1) * v, Math.cos(a) * r); }), hex, { at });
    }
  });
  if (o.iced === false) return;
  k.add(sheet(seg, TOPS + SIDE, (u, v, p) => iced(q.tin, ang(u), v * (TOPS + SIDE), 1, R, p)), q.cream, { at });
  if (!whole) for (const s of [0, 1]) k.add(sheet(1, 1, (u, v, p) => { const a = s ? a1 : a0, r = rim(q.tin, a) * R * (s ? 1 - u : u); p.set(Math.sin(a) * r, (TALL + 0.065 * (1 - v)) * R, Math.cos(a) * r); }), q.cream, { at });
  if (o.bare) return;
  const mine = (a: number): boolean => { if (whole) return true; const t = ((a - a0) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2); return t < a1 - a0; }, top = Y + (TALL + 0.07) * R;
  if (q.piped) for (let i = 0; i < DOTS; i++) {
    const a = dotAngle(i), r = (rim(q.tin, a) - 0.07) * R;
    if (mine(a)) k.ball(0.085 * R / 0.62, i % 2 ? q.pipe : 0xfff6e4, { at: [X + Math.sin(a) * r, top + 0.03, Z + Math.cos(a) * r], seg: full > 50 ? 9 : 6 });
  }
  for (const t of q.tops) if (mine(Math.atan2(t.x, t.z))) sweet(k, t.id, [X + t.x * R, top, Z + t.z * R], 0.27 * R / 0.62 * 0.62, full > 50 ? 9 : 6);
  for (let i = 0; i < q.candles; i++) { const a = candleAngle(i, q.candles), r = q.candles > 1 ? 0.42 * R : 0; if (mine(a)) candle(k, i, [X + Math.sin(a) * r, top, Z + Math.cos(a) * r], R / 0.62); }
}

/** Icing under the knife: it lies where the hand has been, in waves, and runs over the edge. */
export class Icing {
  readonly mesh: Mesh;
  /** The places to be reached, on a cake of this radius. */
  readonly cells: V3[] = [];
  private readonly k: Float32Array;
  private readonly near: Uint16Array;
  private readonly part: Float32Array;
  private readonly n = 72;
  private stale = true;
  private readonly tin: Tin;
  private readonly R: number;
  constructor(tin: Tin, hex: number, R: number) {
    this.tin = tin;
    this.R = R;
    this.mesh = new Builder().add(sheet(this.n, TOPS + SIDE, (u, v, p) => iced(tin, (u - 0.5) * Math.PI * 2, v * (TOPS + SIDE), 0, R, p)), hex).mesh();
    this.mesh.frustumCulled = false;
    for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) { const l = Math.hypot(x, z) * 0.21; if (l < rim(tin, Math.atan2(x, z)) - 0.04) this.cells.push([x * 0.21 * R, (TALL + 0.05) * R, z * 0.21 * R]); }
    this.k = new Float32Array(this.cells.length);
    const P = this.mesh.geometry.getAttribute('position'), uv = new Float32Array(P.count * 2);
    this.near = new Uint16Array(P.count * 3);
    this.part = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), d = this.cells.map((q, j) => [Math.hypot(q[0] - x, q[2] - z), j] as const).sort((a, b) => a[0] - b[0]).slice(0, 3);
      let sum = 0;
      d.forEach(([l, j], m) => { const w = 1 / (l + 0.02) ** 2; this.near[i * 3 + m] = j; this.part[i * 3 + m] = w; sum += w; });
      for (let m = 0; m < 3; m++) this.part[i * 3 + m]! /= sum;
      uv[i * 2] = 0.5 + x / R / 3;
      uv[i * 2 + 1] = 0.5 + z / R / 3;
    }
    this.mesh.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  }
  set(i: number, k: number): void {
    if (this.k[i] === k) return;
    this.k[i] = k;
    this.stale = true;
  }
  update(): void {
    if (!this.stale) return;
    this.stale = false;
    const P = this.mesh.geometry.getAttribute('position') as BufferAttribute, N = this.mesh.geometry.getAttribute('normal') as BufferAttribute, w = this.n + 1, h = TOPS + SIDE + 1;
    for (let j = 0, i = 0; j < h; j++) for (let q = 0; q < w; q++, i++) {
      let k = 0;
      for (let m = 0; m < 3; m++) k += this.k[this.near[i * 3 + m]!]! * this.part[i * 3 + m]!;
      iced(this.tin, (q / this.n - 0.5) * Math.PI * 2, j, clamp(k * 1.05, 0, 1), this.R, p0);
      P.setXYZ(i, p0.x, p0.y, p0.z);
    }
    for (let j = 0, i = 0; j < h; j++) for (let q = 0; q < w; q++, i++) {
      if (j === 0) { N.setXYZ(i, 0, 1, 0); continue; }
      p0.fromBufferAttribute(P, q === this.n ? j * w + 1 : i + 1).sub(p1.fromBufferAttribute(P, q === 0 ? j * w + this.n - 1 : i - 1));
      p2.fromBufferAttribute(P, j === h - 1 ? i : i + w).sub(p1.fromBufferAttribute(P, i - w));
      p2.cross(p0).normalize();
      N.setXYZ(i, p2.x, p2.y, p2.z);
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}
const p0 = new Vector3(), p1 = new Vector3(), p2 = new Vector3();

export function readCake(d: unknown): CakeLook {
  const x = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>, num = (q: unknown, e: number): number => (typeof q === 'number' && Number.isFinite(q) ? q : e), f = Array.isArray(x.fill) ? x.fill : [];
  const tops = Array.isArray(x.tops) ? (x.tops as Partial<Topping>[]).filter((t) => t && (SWEETS as readonly unknown[]).includes(t.id)).slice(0, 18).map((t) => ({ id: t.id!, x: clamp(num(t.x, 0), -1, 1), z: clamp(num(t.z, 0), -1, 1) })) : (['berry', 'blue', 'berry', 'leaf'] as const).map((id, i) => ({ id, x: Math.sin(i * 1.7) * 0.5, z: Math.cos(i * 1.7) * 0.5 }));
  return { tin: (TINS as readonly unknown[]).includes(x.tin) ? (x.tin as Tin) : 'round', batter: num(x.batter, 0xffc46a), fill: [num(f[0], 0xff7f98), num(f[1], 0xfff6e4)], cream: num(x.cream, 0xffc3dc), pipe: num(x.pipe, PAL.sky), piped: x.piped !== false, tops, candles: clamp(Math.floor(num(x.candles, 0)), 0, 6) };
}
