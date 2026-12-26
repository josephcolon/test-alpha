/** The tall crane as a thing: a tower that grows, a face at its top, an arm on either side and a grabber on each. */
import { Group, type Mesh, type Object3D } from 'three';
import { PAL } from '../../../render/palette.ts';
import { Builder, type PatternId } from '../../../render/toy.ts';
import { Piece, flatten, oneOf, recOf, scrap } from '../../pieces.ts';
import { shapeBadge, tubeThrough } from '../../shapes.ts';
import type { V3 } from '../../types.ts';
import { FRAME, Q, STEEL, coatOf, type Coat } from './common.ts';

export const BOOMS = ['cross', 'holes', 'arrow', 'candy'] as const;
export type Boom = (typeof BOOMS)[number];
export const HEADS = ['claw', 'magnet', 'hook', 'cup', 'mitten'] as const;
export type Head = (typeof HEADS)[number];
export const CRANE_PARTS = ['tower', 'cabin', 'foot'] as const;
export interface CraneLook { coat: Coat; booms: (Boom | null)[]; heads: (Head | null)[] }
/** Height of the arms, their inner end and their length. */
export const TOP = 2.72, IN = 0.3, LONG = 2.0;
const COLORS: Record<string, number> = { tower: PAL.sun, cabin: PAL.coral, foot: PAL.lilac };
export const BOOM_COLOR: Record<Boom, number> = { cross: PAL.coral, holes: PAL.sky, arrow: PAL.mint, candy: PAL.pink };

/** An arm along x, its middle at the origin. */
export function boom(b: Builder, k: Boom, len: number): void {
  const c = BOOM_COLOR[k], h = len / 2;
  if (k === 'cross') {
    for (const y of [-0.13, 0.13]) b.box(len, 0.08, 0.16, 0.03, c, { at: [0, y, 0], seg: 1 });
    const n = Math.round(len / 0.28);
    for (let i = 0; i < n; i++) b.box(0.05, 0.36, 0.08, 0.02, PAL.cream, { at: [-h + (i + 0.5) * (len / n), 0, 0], rot: [0, 0, i % 2 ? 0.75 : -0.75] });
  } else if (k === 'holes') {
    b.box(len, 0.34, 0.14, 0.06, c, { seg: 2 });
    const n = Math.round(len / 0.33);
    for (let i = 0; i < n; i++) b.tube(0.1, 0.1, 0.16, PAL.cream, { at: [-h + (i + 0.5) * (len / n), 0, 0], rot: [Q, 0, 0], seg: 14 });
  } else if (k === 'arrow') {
    b.box(len, 0.1, 0.16, 0.04, c, { at: [0, -0.13, 0], seg: 1 });
    const n = Math.round(len / 0.36);
    for (let i = 0; i < n; i++) { const x = -h + (i + 0.5) * (len / n); for (const s of [-1, 1]) b.box(0.27, 0.07, 0.1, 0.03, i % 2 ? PAL.sun : c, { at: [x + s * 0.08, 0.05, 0], rot: [0, 0, -s * 0.85] }); }
  } else {
    const n = Math.round(len / 0.2);
    for (let i = 0; i < n; i++) b.tube(0.15, 0.15, len / n + 0.005, i % 2 ? PAL.cream : c, { at: [-h + (i + 0.5) * (len / n), 0, 0], rot: [0, 0, Q], seg: 14 });
  }
}
/** Grabbers hang from the origin and reach down to about -0.3. */
export const HEAD: Record<Head, (b: Builder) => void> = {
  claw: (b) => { b.ball(0.12, PAL.sun, { at: [0, -0.05, 0], seg: 12 }); for (const [x, z] of [[-1, 0], [1, 0], [0, 1]] as const) b.add(tubeThrough([[x * 0.05, -0.08, z * 0.05, 0.04], [x * 0.22, -0.14, z * 0.22, 0.04], [x * 0.24, -0.26, z * 0.24, 0.035], [x * 0.14, -0.35, z * 0.14, 0.025]], 8, 6), PAL.coral); },
  magnet: (b) => { b.add(tubeThrough([[-0.18, -0.3, 0, 0.075], [-0.18, -0.12, 0, 0.075], [0, 0.0, 0, 0.075], [0.18, -0.12, 0, 0.075], [0.18, -0.3, 0, 0.075]], 18, 10), PAL.berry); for (const s of [-1, 1]) b.tube(0.085, 0.085, 0.1, PAL.cream, { at: [s * 0.18, -0.29, 0], seg: 12 }); },
  hook: (b) => { b.ball(0.09, PAL.sun, { at: [0, -0.03, 0], seg: 10 }).add(tubeThrough([[0, -0.05, 0, 0.045], [0, -0.16, 0, 0.05], [0.13, -0.25, 0, 0.05], [0.02, -0.36, 0, 0.05], [-0.13, -0.27, 0, 0.03]], 16, 8), PAL.sky); },
  cup: (b) => { b.tube(0.06, 0.06, 0.16, FRAME, { at: [0, -0.06, 0], seg: 10 }).lathe([[0.05, 0.16], [0.1, 0.12], [0.2, 0.03], [0.27, 0], [0, 0.02]], PAL.mint, { at: [0, -0.33, 0], seg: 20 }).ring(0.07, 0.025, PAL.sun, { at: [0, -0.03, 0], rot: [Q, 0, 0], seg: 12 }); },
  mitten: (b) => { b.box(0.3, 0.1, 0.18, 0.045, PAL.cream, { at: [0, -0.04, 0], seg: 2 }).ball(0.17, PAL.pink, { at: [0, -0.2, 0], scale: [1, 1, 0.65], seg: 12 }).ball(0.08, PAL.pink, { at: [0.17, -0.15, 0], rot: [0, 0, 0.6], scale: [0.8, 1.3, 0.8], seg: 8 }).add(shapeBadge('heart', 0.08, 0.04, 24), PAL.cream, { at: [0, -0.2, 0.11] }); },
};

export interface Crane {
  /** Seen from +z, the arms along x. */
  root: Group;
  tower: Piece;
  cabin: Piece;
  foot: Piece;
  /** Cabin and arms: goes up with the tower. */
  head: Group;
  /** Only the arms: they tip about the cabin. */
  jib: Group;
  eyes: Mesh;
  /** 0: folded down, 1: as tall as it gets. */
  grow(k: number): void;
  arms: Group[];
  setBoom(i: number, id: Boom | null): void;
}
const SECTIONS = 3, LOW = 1.35;
/** `n`: arms in all, half of them on each side. */
export function buildCrane(look: CraneLook, n: number): Crane {
  const root = new Group(), head = new Group(), jib = new Group(), shaft = new Group();
  const piece = (id: (typeof CRANE_PARTS)[number], to: Object3D, draw: (b: Builder, h: number, p: PatternId, i: number) => void): Piece => {
    const c = coatOf(look.coat, id, COLORS[id]!), p = new Piece(c.hue, draw);
    if (c.pat !== 'plain') p.wear({ pat: c.pat });
    to.add(p.mesh);
    return p;
  };
  const foot = piece('foot', root, (b, h, p, i) => {
    b.box(1.1, 0.26, 0.95, 0.1, h, { at: [0, 0.27, 0], seg: 3, pat: p, color2: i }).box(0.72, 0.16, 0.66, 0.06, PAL.cream, { at: [0, 0.46, 0], seg: 2 });
    for (const x of [-0.4, 0.4]) for (const z of [-0.36, 0.36]) b.tube(0.15, 0.15, 0.16, PAL.tyre, { at: [x, 0.15, z], rot: [Q, 0, 0], seg: 14 }).tube(0.07, 0.07, 0.18, PAL.sun, { at: [x, 0.15, z], rot: [Q, 0, 0], seg: 10 });
  });
  const tower = piece('tower', shaft, (b, h, p, i) => {
    // Four posts and a zigzag, drawn for the full height; `grow` slides it out of the foot.
    for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) b.box(0.09, 2.1, 0.09, 0.03, h, { at: [x, -1.05, z], pat: p, color2: i });
    for (let s = 0; s < SECTIONS * 2; s++) for (const z of [-0.2, 0.2]) b.box(0.05, 0.5, 0.05, 0.02, PAL.cream, { at: [0, -0.2 - s * 0.34, z], rot: [0, 0, s % 2 ? 0.85 : -0.85] });
    for (let s = 0; s <= SECTIONS; s++) b.box(0.5, 0.07, 0.5, 0.03, h, { at: [0, -0.02 - s * 0.68, 0] });
  });
  const cabin = piece('cabin', head, (b, h, p, i) => {
    b.box(0.86, 0.66, 0.74, 0.2, h, { at: [0, -0.02, 0], seg: 3, pat: p, color2: i }).box(0.62, 0.36, 0.06, 0.1, PAL.cream, { at: [0, -0.02, 0.36], seg: 2 })
      .ring(0.09, 0.02, PAL.ink, { at: [0, -0.06, 0.405], rot: [0, 0, Math.PI * 1.2], arc: Math.PI * 0.6, seg: 10 }).cone(0.42, 0.26, PAL.cream, { at: [0, 0.44, 0], seg: 18 }).ball(0.08, PAL.sun, { at: [0, 0.6, 0], seg: 10 });
  });
  const eyes = new Builder().eye(0.1, [-0.15, 0, 0]).eye(0.1, [0.15, 0, 0]).mesh(undefined, false);
  eyes.position.set(0, 0.05, 0.42);
  head.add(eyes, jib);
  root.add(shaft, head);
  const arms = Array.from({ length: n }, (_, i) => { const g = new Group(), [x] = boomAt(i, n); g.position.set(x, 0, 0); jib.add(g); return g; });
  const crane: Crane = {
    root, tower, cabin, foot, head, jib, eyes, arms,
    grow(k) {
      const y = LOW + (TOP - LOW) * k;
      head.position.y = y;
      shaft.position.y = y - 0.25;
      // The part still folded away would stick through the floor.
      shaft.scale.y = Math.min(1, (y - 0.25 - 0.4) / 2.1);
    },
    setBoom(i, id) {
      const g = arms[i];
      if (!g) return;
      for (const c of [...g.children]) { scrap(c); g.remove(c); }
      if (!id) return;
      const b = new Builder();
      boom(b, id, LONG / (n / 2));
      g.add(b.mesh());
    },
  };
  look.booms.slice(0, n).forEach((k, i) => crane.setBoom(i, k));
  crane.grow(1);
  return crane;
}
/** Middle of arm `i` of `n`: the first half is on the left, from the inside out. */
export function boomAt(i: number, n: number): V3 {
  const half = n / 2, len = LONG / half, k = i % half;
  return [(i < half ? -1 : 1) * (IN + len * (k + 0.5)), 0, 0];
}
export function readCrane(x: unknown): CraneLook {
  const c = recOf(x), coat: Coat = {}, list = <T extends string>(v: unknown, all: readonly T[], d: T[]): T[] => (Array.isArray(v) && v.length >= 2 ? v.slice(0, 4).map((k, i) => oneOf(k, all, d[i % d.length]!)) : d);
  for (const p of CRANE_PARTS) { const q = coatOf(c.coat, p, COLORS[p]!); coat[p] = [q.hue, q.pat]; }
  const booms = list(c.booms, BOOMS, ['cross', 'holes']);
  return { coat, booms: booms.length === 3 ? booms.slice(0, 2) : booms, heads: list(c.heads, HEADS, ['hook', 'magnet']).slice(0, 2) };
}
/** The whole crane as one mesh, seen from +z, 3.3 high and 4.6 wide at scale 1; for outside. */
export function showCrane(x: unknown, scale = 0.42): Object3D {
  const look = readCrane(x), c = buildCrane(look, look.booms.length);
  look.heads.forEach((h, i) => {
    const b = new Builder(), s = i ? 1 : -1;
    b.tube(0.02, 0.02, 0.75, STEEL, { at: [0, 0.37, 0], seg: 6 }).box(0.3, 0.12, 0.26, 0.05, FRAME, { at: [0, 0.78, 0] });
    if (h) HEAD[h](b);
    const m = b.mesh();
    m.position.set(s * 1.7, TOP - 1.0, 0);
    c.root.add(m);
  });
  const m = flatten(c.root, scale);
  scrap(c.root);
  return m;
}
