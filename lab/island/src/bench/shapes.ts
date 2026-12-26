/** Geometry helpers: tubes along a path, badges, hexagons, coils. All of them are only used while something is built. */
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Shape } from 'three';

export type P4 = readonly [number, number, number, number];
const fromLists = (pos: number[], idx: number[]): BufferGeometry => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

/** Smooth curve through points of any size (Catmull-Rom), u from 0 to 1. */
export function curveAt(pts: readonly (readonly number[])[], u: number, k: number): number {
  const n = pts.length - 1,
    f = Math.min(n - 1e-6, Math.max(0, u * n)),
    i = Math.floor(f),
    t = f - i;
  const a = pts[Math.max(0, i - 1)]![k]!,
    b = pts[i]![k]!,
    c = pts[i + 1]![k]!,
    d = pts[Math.min(n, i + 2)]![k]!;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

/** A soft tube: `at(u)` gives [x, y, z, radius]. Rings run from u = 0 to 1, so a draw range shows it growing. */
export function tubeAlong(at: (u: number) => P4, steps: number, seg = 7): BufferGeometry {
  const pos: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps,
      p = at(u),
      a = at(Math.min(1, u + 0.004)),
      b = at(Math.max(0, u - 0.004));
    let tx = a[0] - b[0],
      ty = a[1] - b[1],
      tz = a[2] - b[2];
    const l = Math.hypot(tx, ty, tz) || 1;
    tx /= l;
    ty /= l;
    tz /= l;
    // A side vector near the x axis (or z, when the tube itself runs along x).
    const alongX = Math.abs(tx) > 0.9,
      hx = alongX ? 0 : 1,
      hz = alongX ? 1 : 0,
      d = tx * hx + tz * hz;
    let sx = hx - tx * d,
      sy = -ty * d,
      sz = hz - tz * d;
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl;
    sy /= sl;
    sz /= sl;
    const nx = ty * sz - tz * sy,
      ny = tz * sx - tx * sz,
      nz = tx * sy - ty * sx,
      r = Math.max(0.002, p[3]);
    for (let j = 0; j < seg; j++) {
      const w = (j / seg) * Math.PI * 2,
        c = Math.cos(w) * r,
        s = Math.sin(w) * r;
      pos.push(p[0] + sx * c + nx * s, p[1] + sy * c + ny * s, p[2] + sz * c + nz * s);
    }
    if (i)
      for (let j = 0; j < seg; j++) {
        const p0 = (i - 1) * seg + j,
          p1 = (i - 1) * seg + ((j + 1) % seg);
        idx.push(p0, p1, p0 + seg, p1, p1 + seg, p0 + seg);
      }
  }
  return fromLists(pos, idx);
}
export const tubeThrough = (pts: readonly P4[], steps = 10, seg = 7): BufferGeometry =>
  tubeAlong((u) => [curveAt(pts, u, 0), curveAt(pts, u, 1), curveAt(pts, u, 2), curveAt(pts, u, 3)], steps, seg);

/** A raised flat badge facing +z; `rad(angle)` is its outline. */
export function badge(r: number, thick: number, n: number, rad: (a: number) => number): BufferGeometry {
  const pos: number[] = [0, 0, thick],
    idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      q = rad(a) * r;
    pos.push(Math.sin(a) * q, Math.cos(a) * q, thick * 0.75, Math.sin(a) * q * 1.08, Math.cos(a) * q * 1.08, 0);
  }
  for (let i = 0; i < n; i++) {
    const a = 1 + i * 2,
      b = 1 + ((i + 1) % n) * 2;
    idx.push(0, b, a, a, b, a + 1, b, b + 1, a + 1);
  }
  return fromLists(pos, idx);
}
const wrap = (a: number): number => (a > Math.PI ? a - Math.PI * 2 : a);
/** The shapes of stamps, buttons and stickers. */
export const SHAPES = {
  star: (a: number) => 0.8 + 0.24 * Math.cos(a * 5),
  heart: (a: number) => {
    const k = Math.abs(wrap(a)) / Math.PI;
    return (
      0.62 + 0.62 * Math.sin(Math.min(1, k * 1.9) * Math.PI * 0.62) * (1 - k * 0.55) + (k > 0.8 ? (k - 0.8) * 1.6 : 0)
    );
  },
  flower: (a: number) => 0.78 + 0.22 * Math.abs(Math.cos(a * 2.5)),
  dot: () => 0.85,
  moon: (a: number) => {
    const w = wrap(a);
    return w > 0.3 && w < 2.84 ? 0.95 - 0.72 * Math.sin(((w - 0.3) / 2.54) * Math.PI) : 0.95;
  },
  drop: (a: number) => {
    const k = Math.abs(wrap(a)) / Math.PI;
    return k < 0.35 ? 1.1 - k * 1.3 : 0.65 + (k - 0.35) * 0.15;
  },
} as const;
export type ShapeId = keyof typeof SHAPES;
export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
export const shapeBadge = (id: ShapeId, r: number, thick: number, n = 20): BufferGeometry =>
  badge(r, thick, n, SHAPES[id]);

/** A rounded prism along z with a hole: nuts, gears and washers. `teeth` 0 makes a plain polygon of `sides`. */
export function prism(
  outer: number,
  inner: number,
  depth: number,
  sides: number,
  teeth = 0,
  tooth = 0.12,
): BufferGeometry {
  const s = new Shape(),
    n = teeth ? teeth * 4 : sides;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2,
      r = teeth ? outer * (i % 4 === 1 || i % 4 === 2 ? 1 : 1 - tooth) : outer;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  if (inner > 0) {
    const h = new Shape();
    h.absarc(0, 0, inner, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  const bevel = Math.min(depth * 0.22, outer * 0.12),
    g = new ExtrudeGeometry(s, {
      depth: depth - bevel * 2,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      curveSegments: 10,
    });
  g.translate(0, 0, bevel - depth / 2);
  g.deleteAttribute('uv');
  return g;
}
/** A coil along y. */
export const coil = (r: number, thick: number, height: number, turns: number, steps = turns * 12): BufferGeometry =>
  tubeAlong((u) => [Math.cos(u * turns * 6.2832) * r, u * height, Math.sin(u * turns * 6.2832) * r, thick], steps, 6);
