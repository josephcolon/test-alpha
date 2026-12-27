/**
 * Mane and tail: soft locks along a few lines, in five styles. The triangles
 * are kept in order from root to tip, so a style can grow behind the hand
 * without building anything while it moves.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, SphereGeometry } from 'three';
import { clamp01, smoothstep } from '../../core/math.ts';
import { Builder } from '../../render/toy.ts';
import { curveAt, tubeAlong, type P4 } from '../shapes.ts';

export const STYLES = ['loose', 'waves', 'braid', 'curls', 'puffs'] as const;
export type StyleId = (typeof STYLES)[number];
export interface HairLook {
  style: StyleId;
  /** Three colours that take turns, and one for the tips (or null). */ hues: [number, number, number];
  tip: number | null;
}
/** A lock: its line, and which of the three colours it has. */
interface Lock {
  pts: readonly P4[];
  hue: number;
}
const L = (x: number, w: number, k: number, hue: number): Lock => ({
  hue,
  pts: [
    [x * 0.4, 0.84, 0.04, 0.1],
    [x, 0.74, -0.34, 0.2 * k],
    [x * 1.5, 0.34, -0.6, 0.23 * k],
    [x * 1.3 + w, -0.08, -0.6, 0.21 * k],
    [x * 1.7, -0.42, -0.66 - Math.abs(w), 0.13 * k],
    [x * 1.4 + w, -0.6, -0.8, 0.02],
  ],
});
/** In the space of the head. */
const MANE: readonly Lock[] = [
  {
    hue: 0,
    pts: [
      [0.02, 0.84, 0.16, 0.1],
      [0.16, 0.86, 0.34, 0.15],
      [0.3, 0.72, 0.5, 0.12],
      [0.36, 0.56, 0.54, 0.03],
    ],
  },
  {
    hue: 1,
    pts: [
      [-0.02, 0.86, 0.12, 0.1],
      [-0.14, 0.87, 0.3, 0.13],
      [-0.25, 0.75, 0.46, 0.09],
      [-0.29, 0.64, 0.5, 0.02],
    ],
  },
  L(0, 0.05, 1.12, 0),
  L(0.17, 0.05, 1, 1),
  L(-0.17, -0.05, 1, 2),
  L(0.31, 0.02, 0.85, 2),
  L(-0.31, -0.02, 0.85, 1),
];
/** In the space of the tail. */
const TAIL: readonly Lock[] = (
  [
    [0, 1, 0],
    [0.13, 0.92, 1],
    [-0.13, 0.92, 2],
    [0.07, 0.75, 2],
    [-0.07, 0.72, 1],
  ] as const
).map(([x, k, hue], i) => ({
  hue,
  pts: [
    [0, 0, 0, 0.09],
    [x * 0.8, 0.12 * k + (i > 2 ? 0.1 : 0), -0.24, 0.16 * k],
    [x * 1.7, -0.12, -0.52 * k, 0.19 * k],
    [x * 2, -0.46 * k, -0.6 * k, 0.16 * k],
    [x * 1.6, -0.72 * k, -0.74 * k, 0.02],
  ],
}));

const col = new Color(),
  tipC = new Color();
/** Lines of each lock as a function of u, for combs and hands. */
export const lockAt = (part: 'mane' | 'tail', i: number, u: number): readonly [number, number, number] => {
  const p = (part === 'mane' ? MANE : TAIL)[i]!.pts;
  return [curveAt(p, u, 0), curveAt(p, u, 1), curveAt(p, u, 2)];
};
export const locks = (part: 'mane' | 'tail'): number => (part === 'mane' ? MANE : TAIL).length;

export class Hair {
  readonly geometry: BufferGeometry;
  private readonly u: Float32Array;
  private readonly hue: Uint8Array;
  private readonly table: Uint32Array;
  readonly count: number;
  constructor(part: 'mane' | 'tail', style: StyleId, slim = 1, fine = 1) {
    const b = new Builder(),
      us: number[] = [],
      hs: number[] = [],
      pieces: BufferGeometry[] = [];
    const add = (g: BufferGeometry, hue: number, u: (i: number, g: BufferGeometry) => number): void => {
      const n = g.getAttribute('position').count;
      for (let i = 0; i < n; i++) {
        us.push(u(i, g));
        hs.push(hue);
      }
      pieces.push(g);
    };
    for (const [i, l] of (part === 'mane' ? MANE : TAIL).entries()) {
      const at = (u: number, k: number): number => curveAt(l.pts, u, k),
        front = part === 'mane' && i < 2,
        st = front && style !== 'curls' ? 'loose' : style;
      const tube = (f: (u: number) => P4, whole: number, seg: number, hue = l.hue, steps = Math.round(whole * fine)): void =>
        add(tubeAlong(f, steps, seg), hue, (n) => Math.floor(n / seg) / steps);
      if (st === 'loose') tube((u) => [at(u, 0), at(u, 1), at(u, 2), at(u, 3) * slim], 12, 7);
      else if (st === 'waves') {
        for (const s of [-1, 1])
          tube(
            (u) => {
              const w = Math.sin(u * 15) * 0.085 * smoothstep(0, 0.35, u);
              return [
                at(u, 0) + w + s * at(u, 3) * 0.42,
                at(u, 1),
                at(u, 2) + Math.cos(u * 15) * 0.04,
                at(u, 3) * 0.66,
              ];
            },
            18,
            6,
          );
      } else if (st === 'curls') {
        tube((u) => [at(u, 0), at(u, 1), at(u, 2), at(u, 3) * 0.62], 10, 7);
        tube(
          (u) => {
            const a = u * 27,
              r = at(u, 3) * 0.5 * smoothstep(0, 0.2, u);
            return [
              at(u, 0) + Math.cos(a) * r,
              at(u, 1) + Math.sin(a) * r * 0.45,
              at(u, 2) + Math.sin(a) * r,
              Math.max(0.02, at(u, 3) * 0.44),
            ];
          },
          36,
          5,
        );
      } else if (st === 'braid') {
        // three strands that cross: fat beads, left, middle, right in turn
        const n = 15;
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) / n,
            r = Math.max(0.03, at(u, 3)),
            s = k % 2 ? 1 : -1,
            g = new SphereGeometry(1, 8, 6),
            tilt = s * 0.62;
          g.applyMatrix4(new Matrix4().makeScale(r * 0.78, r * 0.62, r * 0.7));
          g.applyMatrix4(new Matrix4().makeRotationZ(tilt));
          g.translate(at(u, 0) + s * r * 0.42, at(u, 1), at(u, 2));
          add(g, (l.hue + (k % 3)) % 3, () => u);
        }
        const e = l.pts[l.pts.length - 1]!;
        const g = new SphereGeometry(0.075, 10, 8);
        g.translate(e[0], e[1] + 0.07, e[2] + 0.05);
        add(g, 3, () => 0.98);
      } else {
        const n = 5;
        for (let k = 0; k < n; k++) {
          const u = (k + 0.4) / n,
            r = Math.max(0.07, at(u, 3) * 1.08),
            g = new SphereGeometry(r, 10, 7);
          g.translate(at(u, 0), at(u, 1), at(u, 2));
          add(g, (l.hue + k) % 3, () => u);
        }
      }
    }
    for (const g of pieces) b.add(g, 0xffffff);
    const g = b.build().geometry;
    this.u = new Float32Array(us);
    this.hue = new Uint8Array(hs);
    this.geometry = g;
    // Root first, tip last.
    const I = g.getIndex()!,
      n = I.count / 3,
      order = Array.from({ length: n }, (_, k) => k),
      low = (k: number): number => Math.min(us[I.getX(k * 3)]!, us[I.getX(k * 3 + 1)]!, us[I.getX(k * 3 + 2)]!),
      key = order.map(low);
    order.sort((x, y) => key[x]! - key[y]!);
    const idx = new Uint16Array(n * 3);
    order.forEach((k, j) => {
      for (let c = 0; c < 3; c++) idx[j * 3 + c] = I.getX(k * 3 + c);
    });
    g.setIndex(new BufferAttribute(idx, 1));
    this.count = n * 3;
    this.table = new Uint32Array(65);
    let j = 0;
    for (let s = 0; s <= 64; s++) {
      while (j < n && key[order[j]!]! < s / 64) j++;
      this.table[s] = j * 3;
    }
    this.table[64] = n * 3;
  }
  /** Only from `a` to `b` of its length is shown. */
  show(a: number, b: number): void {
    const x = this.table[Math.round(clamp01(a) * 64)]!,
      y = this.table[Math.round(clamp01(b) * 64)]!;
    this.geometry.setDrawRange(x, Math.max(0, y - x));
  }
  /** Colours: three that take turns; the tips dipped up to `front` (0 none, 1 half way up). */
  color(h: readonly number[], tip: number | null, front = 1): void {
    const C = this.geometry.getAttribute('color') as BufferAttribute,
      A = C.array as Float32Array;
    if (tip !== null) tipC.setHex(tip);
    for (let i = 0; i < this.u.length; i++) {
      const k = this.hue[i]!;
      col.setHex(k > 2 ? 0xfff6e4 : h[k]!);
      if (tip !== null) {
        const e = smoothstep(1.02 - front * 0.62, 1.12 - front * 0.42, this.u[i]!);
        col.lerp(tipC, e);
      }
      const s = 0.94 + 0.1 * this.u[i]!;
      A[i * 3] = col.r * s;
      A[i * 3 + 1] = col.g * s;
      A[i * 3 + 2] = col.b * s;
    }
    C.needsUpdate = true;
  }
  /** Colours climbing from the tips to the roots: below `front` the new ones, above it the old. */
  change(from: readonly number[], to: readonly number[], front: number): void {
    const C = this.geometry.getAttribute('color') as BufferAttribute,
      A = C.array as Float32Array;
    for (let i = 0; i < this.u.length; i++) {
      const k = this.hue[i]!,
        e = smoothstep(1 - front * 1.25, 1.15 - front * 1.15, this.u[i]!);
      col.setHex(k > 2 ? 0xfff6e4 : from[k]!);
      tipC.setHex(k > 2 ? 0xfff6e4 : to[k]!);
      col.lerp(tipC, front >= 1 ? 1 : e);
      A[i * 3] = col.r;
      A[i * 3 + 1] = col.g;
      A[i * 3 + 2] = col.b;
    }
    C.needsUpdate = true;
  }
}
