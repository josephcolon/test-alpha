/**
 * Small made things that either hero can wear on top of a look: a knitted cap, a tiara of bent wire,
 * a string of beads with a pendant, a woven flag. Plain JSON in the field `craft` of a TruckLook or
 * a UnicornLook, and functions that build them from rounded pieces.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { clamp } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { curveAt, shapeBadge, tubeThrough, type P4, type ShapeId, SHAPE_IDS } from '../shapes.ts';
import { ownAt, readOwn, type Own } from './own.ts';
import { gem } from './hats.ts';

export interface Cap { own: Own; pom: number | null; /** Buttons on the brim. */ dots?: number | null; /** The middle one, when it has a colour of its own. */ mid?: number | null }
/** `wire`: heights 0..1 from the middle outwards, the same on both sides. */
export interface Tiara { metal: number; wire: number[]; gems: (number | null)[] }
export interface Pendant { shape: ShapeId; metal: number; enamel: number; gem: number | null; /** Engraved lines, x0 y0 x1 y1 in hundredths. */ lines: number[]; turns: number; /** Little stones round the edge, and the colour of the lines: the second child's part. */ rim?: number; ink?: number }
export interface Beads { /** 'round-<hex>', 'shell-<hex>', 'star-<hex>' ... */ beads: string[]; pendant: Pendant | null }
export interface Crafts { cap?: Cap | null; tiara?: Tiara | null; neck?: Beads | null; flag?: Own | null }

const num = (x: unknown, d: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const obj = (x: unknown): Record<string, unknown> | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
export function readPendant(d: unknown): Pendant | null {
  const p = obj(d);
  if (!p) return null;
  return {
    shape: SHAPE_IDS.includes(p.shape as ShapeId) ? (p.shape as ShapeId) : 'dot',
    metal: num(p.metal, PAL.sun), enamel: num(p.enamel, PAL.sky), gem: typeof p.gem === 'number' ? p.gem : null,
    lines: list(p.lines).map((v) => clamp(num(v, 0), -100, 100)).slice(0, 480), turns: clamp(Math.round(num(p.turns, 5)), 1, 8),
    ...(typeof p.rim === 'number' ? { rim: p.rim } : {}), ...(typeof p.ink === 'number' ? { ink: p.ink } : {}),
  };
}
export function readTiara(d: unknown): Tiara | null {
  const t = obj(d);
  if (!t) return null;
  const wire = list(t.wire).map((v) => clamp(num(v, 0.4), 0, 1)).slice(0, 9);
  while (wire.length < 9) wire.push(0.3);
  return { metal: num(t.metal, PAL.sun), wire, gems: list(t.gems).slice(0, 7).map((g) => (typeof g === 'number' ? g : null)) };
}
export function readBeads(d: unknown): Beads | null {
  const n = obj(d);
  return n ? { beads: list(n.beads).filter((s): s is string => typeof s === 'string').slice(0, 16), pendant: readPendant(n.pendant) } : null;
}
export function readCrafts(d: unknown): Crafts | null {
  const c = obj(d);
  if (!c) return null;
  const cap = obj(c.cap), own = readOwn(cap?.own), out: Crafts = {};
  if (own) out.cap = { own, pom: typeof cap!.pom === 'number' ? cap!.pom : null, dots: typeof cap!.dots === 'number' ? cap!.dots : null, ...(typeof cap!.mid === 'number' ? { mid: cap!.mid } : {}) };
  const tiara = readTiara(c.tiara), neck = readBeads(c.neck), flag = readOwn(c.flag);
  if (tiara) out.tiara = tiara;
  if (neck) out.neck = neck;
  if (flag) out.flag = flag;
  return Object.keys(out).length ? out : null;
}

const p = new Vector3(), n = new Vector3(), m = new Vector3();
/** A sheet of little squares, each in the colour of its stitch: own cloth for the plain toy material. One geometry for each colour. */
export function stitched(b: Builder, own: Own, nu: number, nv: number, at: (u: number, v: number, o: Vector3) => void, repU: number, repV: number): void {
  const by = new Map<number, { pos: number[]; nor: number[]; idx: number[] }>(), e = 0.01;
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const hex = ownAt(own, ((i + 0.5) / nu) * repU, ((j + 0.5) / nv) * repV);
      let g = by.get(hex);
      if (!g) by.set(hex, (g = { pos: [], nor: [], idx: [] }));
      const base = g.pos.length / 3;
      for (const [du, dv] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        // Smooth normals from the surface itself, so that the squares do not show as facets.
        const u = (i + du) / nu, w = (j + dv) / nv, a = clamp(u - e, 0, 1 - e * 2), c = clamp(w - e, 0, 1 - e * 2);
        at(a + e * 2, c, n);
        at(a, c + e * 2, m);
        at(a, c, p);
        n.sub(p).cross(m.sub(p)).normalize();
        at(u, w, p);
        g.pos.push(p.x, p.y, p.z);
        g.nor.push(n.x, n.y, n.z);
      }
      g.idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  for (const [hex, g] of by) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(g.pos), 3));
    geo.setIndex(g.idx);
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(g.nor), 3));
    b.add(geo, hex);
  }
}
/** A knitted cap with its brim at (0, y, z), k times as wide as a head. */
export function buildCap(b: Builder, c: Cap, y: number, z: number, k: number, x = 0): void {
  const brim = ownAt(c.own, 0.02, 0.02);
  // The pictures of the needles come twice in a row: a quarter turn brings one to the front.
  stitched(b, c.own, 32, Math.min(16, c.own.h), (u, v, o) => {
    const a = (u - 0.25) * Math.PI * 2, w = v * 1.5, r = 0.43 * Math.cos(w) + 0.015;
    o.set(x + Math.sin(a) * r * k, y + (0.06 + Math.sin(w) * 0.5) * k, z + Math.cos(a) * r * k);
  }, 1, 1);
  b.ring(0.41 * k, 0.085 * k, brim, { at: [x, y + 0.07 * k, z], rot: [Math.PI / 2, 0, 0], seg: 16 });
  if (typeof c.dots === 'number') for (const s of [-0.5, 0, 0.5]) b.ball(0.06 * k, s === 0 ? c.mid ?? c.dots : c.dots, { at: [x + Math.sin(s) * 0.49 * k, y + 0.08 * k, z + Math.cos(s) * 0.49 * k], seg: 7 });
  if (c.pom !== null)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, h = i / 5 - 0.5;
      b.ball(0.13 * k, i % 3 ? c.pom : 0xfff6e4, { at: [x + Math.sin(a) * 0.07 * k, y + (0.66 + h * 0.12) * k, z + Math.cos(a) * 0.07 * k], seg: 6 });
    }
}
/** Point of the tiara's wire: t from -1 to 1 round the front. */
export function wireAt(t: Tiara, s: number, r: number, out: Vector3): Vector3 {
  const u = Math.abs(s) * (t.wire.length - 1), i = Math.min(t.wire.length - 2, Math.floor(u)), e = u - i, f = e * e * (3 - 2 * e), end = clamp((1 - Math.abs(s)) / 0.14, 0, 1), h = (t.wire[i]! * (1 - f) + t.wire[i + 1]! * f) * end, a = s * 1.45;
  // Its ends come down to the band and hold it.
  return out.set(Math.sin(a) * r, 0.05 + (0.06 * end + h * 0.62), Math.cos(a) * r);
}
export const TIARA_GEMS: readonly number[] = [0, -0.27, 0.27, -0.54, 0.54, -0.8, 0.8];
export function buildTiara(b: Builder, t: Tiara, y: number, z: number, k: number): void {
  const r = 0.42, pts: P4[] = [];
  for (let i = -16; i <= 16; i++) {
    wireAt(t, i / 16, r, p);
    pts.push([p.x * k, y + p.y * k, z + p.z * k, 0.028 * k]);
  }
  b.ring(r * k, 0.034 * k, t.metal, { at: [0, y + 0.05 * k, z], rot: [Math.PI / 2, 0, 0], seg: 20 }).add(tubeThrough(pts, 40, 5), t.metal);
  TIARA_GEMS.forEach((s, i) => {
    const hex = t.gems[i];
    wireAt(t, s, r, p);
    b.tube(0.013 * k, 0.018 * k, (p.y - 0.05) * k, t.metal, { at: [p.x * k, y + (0.05 + (p.y - 0.05) / 2) * k, z + p.z * k], seg: 4 });
    wireAt(t, s, r + 0.02, p);
    if (typeof hex === 'number') gem(b, hex, [p.x * k, y + p.y * k, z + p.z * k], s * 1.45, 0.08 * k);
    else b.ball(0.035 * k, 0xfff6e4, { at: [p.x * k, y + p.y * k, z + p.z * k], seg: 5 });
  });
}

// ---- Beads and pendants ----
export const BEADS = ['round', 'shell', 'star', 'heart', 'tube', 'flower'] as const;
export type BeadId = (typeof BEADS)[number];
/** A bead with its hole along x, about 1 wide. `cap` drops the fine parts for the world outside. */
export function buildBead(b: Builder, id: string, at: readonly [number, number, number], k: number, seg = 10): void {
  const [kind, hx] = id.split('-') as [string, string | undefined], hex = Number.parseInt(hx ?? '', 16), c = Number.isFinite(hex) ? hex : PAL.pink;
  if (kind === 'shell') {
    b.ball(0.5 * k, c, { at, scale: [1, 0.86, 0.5], seg });
    for (let i = -1; i <= 1; i++) b.ball(0.13 * k, 0xfff6e4, { at: [at[0] + i * 0.24 * k, at[1] + 0.05 * k, at[2] + 0.2 * k], scale: [0.5, 2.4, 0.6], rot: [0, 0, -i * 0.4], seg: 5 });
  } else if (kind === 'star' || kind === 'heart' || kind === 'flower') b.add(shapeBadge(kind, 0.52 * k, 0.26 * k, seg * 2), c, { at: [at[0], at[1], at[2] - 0.06 * k] });
  else if (kind === 'tube') b.tube(0.32 * k, 0.32 * k, 0.8 * k, c, { at, rot: [0, 0, Math.PI / 2], seg }).tube(0.36 * k, 0.36 * k, 0.16 * k, 0xfff6e4, { at, rot: [0, 0, Math.PI / 2], seg });
  else b.ball(0.46 * k, c, { at, seg }).ball(0.12 * k, 0xffffff, { at: [at[0] - 0.14 * k, at[1] + 0.2 * k, at[2] + 0.34 * k], seg: 5 });
}
/** One flat stroke for each engraved line and each of its turns. */
export function engraved(lines: readonly number[], turns: number, r: number, wide: number, most = 999): BufferGeometry | null {
  const pos: number[] = [], idx: number[] = [];
  let n = 0;
  for (let i = 0; i + 3 < lines.length && n < most; i += 4)
    for (let t = 0; t < turns && n < most; t++, n++) {
      const a = (t / turns) * Math.PI * 2, c = Math.cos(a) * r * 0.01, s = Math.sin(a) * r * 0.01, L = lines;
      const x0 = L[i]! * c - L[i + 1]! * s, y0 = L[i]! * s + L[i + 1]! * c, x1 = L[i + 2]! * c - L[i + 3]! * s, y1 = L[i + 2]! * s + L[i + 3]! * c;
      const l = Math.hypot(x1 - x0, y1 - y0) || 1, dx = ((x1 - x0) / l) * wide, dy = ((y1 - y0) / l) * wide, base = pos.length / 3;
      pos.push(x0 - dx - dy, y0 - dy + dx, 0, x0 - dx + dy, y0 - dy - dx, 0, x1 + dx - dy, y1 + dy + dx, 0, x1 + dx + dy, y1 + dy - dx, 0);
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  if (!idx.length) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function buildPendant(b: Builder, q: Pendant, at: readonly [number, number, number], r: number, fine = false): void {
  b.add(shapeBadge(q.shape, r * 1.16, r * 0.2, fine ? 40 : 18), q.metal, { at: [at[0], at[1], at[2] - r * 0.1] })
    .add(shapeBadge(q.shape, r * 0.98, r * 0.2, fine ? 40 : 18), q.enamel, { at: [at[0], at[1], at[2] - r * 0.02] })
    .ring(r * 0.2, r * 0.07, q.metal, { at: [at[0], at[1] + r * 1.2, at[2]], seg: 10 });
  const g = engraved(q.lines, q.turns, r * 0.72, r * 0.026, fine ? 480 : 120);
  if (g) b.add(g, q.ink ?? q.metal, { at: [at[0], at[1], at[2] + r * 0.19] });
  if (q.rim !== undefined) for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2; b.ball(r * 0.12, q.rim, { at: [at[0] + Math.sin(a) * r * 0.62, at[1] + Math.cos(a) * r * 0.62, at[2] + r * 0.2], seg: fine ? 10 : 6 }); }
  if (q.gem !== null) gem(b, q.gem, [at[0], at[1], at[2] + r * 0.2], 0, r * 0.3);
}
/** Where the string hangs: round her neck, or across his nose. t 0..1. */
export function strandAt(who: Who, t: number, out: Vector3): Vector3 {
  if (who === 'truck') return out.set((t - 0.5) * 1.3, 1.3 - Math.sin(t * Math.PI) * 0.34, 1.4 + Math.sin(t * Math.PI) * 0.06);
  const a = (t - 0.5) * 4.4, r = 0.44 + Math.cos(a) * 0.03, h = 0.02 - Math.max(0, Math.cos(a)) * 0.13, x = Math.sin(a) * r, z = Math.cos(a) * r, c = Math.cos(0.42), s = Math.sin(0.42);
  return out.set(x, 1.34 + h * c - z * s, 0.42 + h * s + z * c);
}
export function buildNeck(b: Builder, who: Who, n: Beads): void {
  if (who === 'truck' && n.pendant) {
    // His medal is a rosette beside the headlight, where the plough does not hide it.
    const q = n.pendant, at = [-0.6, 1.36, 1.3] as const;
    for (const s of [-1, 1]) b.box(0.12, 0.4, 0.03, 0.01, s < 0 ? PAL.coral : PAL.sun, { at: [at[0] + s * 0.08, at[1] - 0.36, at[2] - 0.04], rot: [0, 0, s * 0.25] });
    b.add(shapeBadge('flower', 0.36, 0.05, 24), 0xfff6e4, { at: [at[0], at[1], at[2] - 0.05] });
    buildPendant(b, q, at, 0.27);
    if (!n.beads.length) return;
  }
  const k = who === 'truck' ? 0.17 : 0.13, pts: P4[] = [];
  for (let i = 0; i <= 12; i++) {
    strandAt(who, i / 12, p);
    pts.push([p.x, p.y, p.z, 0.012]);
  }
  b.add(tubeThrough(pts, 14, 4), 0xfff6e4);
  const m = n.beads.length, gap = n.pendant ? 0.09 : 0;
  n.beads.forEach((id, i) => {
    const s = (i + 0.5) / m, t = 0.12 + s * 0.76 + (s < 0.5 ? -gap * s : gap * (1 - s));
    strandAt(who, t, p);
    buildBead(b, id, [p.x, p.y, p.z], k, 7);
  });
  if (!n.pendant || who === 'truck') return;
  strandAt(who, 0.5, p);
  const r = 0.2;
  buildPendant(b, n.pendant, [p.x, p.y - r * 1.3, p.z + 0.05], r);
}
/** A flag of own cloth on a pole at the back of the truck. */
export function buildFlag(b: Builder, own: Own): void {
  b.tube(0.035, 0.035, 2.1, PAL.cream, { at: [0.62, 2.1, -1.2], seg: 7 }).ball(0.08, PAL.sun, { at: [0.62, 3.18, -1.2], seg: 8 });
  for (const back of [0, 1])
    stitched(b, own, 10, 8, (u, v, o) => {
      const w = back ? 1 - u : u;
      o.set(0.62 + Math.sin(w * 5) * 0.09 * w + (back ? -0.008 : 0.008), 3.08 - v * 0.8, -1.24 - w * 1.05);
    }, back ? -1 : 1, 1);
}
export { curveAt };
