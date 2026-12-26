/** The boat as a thing: planks bent round ribs, a mast with a sail, something on the bow. One mesh of it for the sea outside. */
import { BufferAttribute, BufferGeometry, Group, type Mesh, type Object3D } from 'three';
import { PAL } from '../../../render/palette.ts';
import { Builder, type PatternId } from '../../../render/toy.ts';
import { Piece, flatten, oneOf, recOf, scrap } from '../../pieces.ts';
import { shapeBadge, tubeThrough } from '../../shapes.ts';
import type { V3 } from '../../types.ts';
import { Q, coatOf, type Coat } from './common.ts';

export const STRAKES = 4;
export const SAILS = ['kite', 'square', 'two', 'leaf', 'umbrella'] as const;
export type Sail = (typeof SAILS)[number];
export const NOSES = ['star', 'swan', 'shell', 'lantern', 'drum'] as const;
export type Nose = (typeof NOSES)[number];
export interface BoatLook { coat: Coat; sail: Sail | null; nose: Nose | null }
export const WOODS = [0xd9a468, 0xe0b07a, 0xd39c62, 0xe6ba86] as const;
const LONG = 1.6;

/** A point of the hull: `u` from the stern (-1) to the bow (1), `h` from the keel (0) to the rim (1). */
export function hull(u: number, h: number): V3 {
  const bow = u > 0 ? 1 - u ** 2.8 : 1 - 0.18 * u * u, w = 0.78 * bow * (0.38 + 0.62 * Math.sqrt(Math.max(0, h)));
  return [w + 0.02, 0.1 + h * 0.78 + u * u * 0.2 * h, u * LONG * (0.9 + 0.1 * h)];
}
/** One plank on both sides, a little thick, with a gap to the next. */
function strake(i: number): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], N = 18, h0 = i / STRAKES + 0.012, h1 = (i + 1) / STRAKES - 0.012;
  for (const s of [-1, 1]) {
    const base = pos.length / 3;
    for (let k = 0; k <= N; k++) {
      const u = -1 + (k / N) * 2, a = hull(u, h0), c = hull(u, h1), m = hull(u, (h0 + h1) / 2);
      // Low, belly, high on the outside; high and low inside.
      for (const [p, d] of [[a, 0.02], [m, 0.055], [c, 0.02], [c, -0.05], [a, -0.05]] as const) pos.push(s * Math.max(0.0, p[0] + d), p[1], p[2]);
      if (k) for (let j = 0; j < 5; j++) {
        const p0 = base + (k - 1) * 5 + j, p1 = base + (k - 1) * 5 + ((j + 1) % 5);
        if (s > 0) idx.push(p0, p1, p0 + 5, p1, p1 + 5, p0 + 5);
        else idx.push(p0, p0 + 5, p1, p1, p0 + 5, p1 + 5);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export const strakePiece = (i: number, hue: number, shadow = true): Piece =>
  new Piece(hue, (b, h, pat, ink) => {
    b.add(strake(i), h, { pat, color2: ink });
    // Its share of the flat stern.
    const y = 0.1 + ((i + 0.5) / STRAKES) * 0.78 + 0.2 * ((i + 0.5) / STRAKES);
    const w = hull(-1, (i + 0.5) / STRAKES)[0] * 2;
    b.box(w - 0.02, 0.215, 0.07, 0.03, h, { at: [0, y, -LONG * (0.9 + (0.1 * (i + 0.5)) / STRAKES)], pat, color2: ink });
  }, shadow);

export const SAIL: Record<Sail, { size: number; mid: V3; build(b: Builder): void }> = {
  kite: { size: 0.95, mid: [0, 1.0, -0.2], build: (b) => { b.add(shapeSail([[0.06, 0.35], [0.06, 1.75], [-0.95, 0.42]]), PAL.coral).add(shapeSail([[0.14, 0.5], [0.14, 1.6], [0.85, 0.45]]), PAL.cream); } },
  square: { size: 0.9, mid: [0, 1.05, 0], build: (b) => { b.box(0.07, 1.05, 1.35, 0.06, PAL.cream, { at: [0.08, 1.05, 0], pat: 'stripes', color2: PAL.sky, seg: 2 }).tube(0.04, 0.04, 1.5, PAL.wood, { at: [0.04, 1.6, 0], rot: [Q, 0, 0], seg: 8 }); } },
  two: { size: 0.95, mid: [0, 1.0, 0], build: (b) => { b.add(shapeSail([[0.06, 0.35], [0.06, 1.7], [-0.9, 0.4]]), PAL.sun, { pat: 'dots', color2: PAL.cream }).add(shapeSail([[0.12, 0.9], [0.12, 1.72], [0.9, 0.5], [0.12, 0.4]]), PAL.mint); } },
  leaf: { size: 0.95, mid: [0, 1.05, -0.1], build: (b) => { b.ball(0.7, PAL.leaf, { at: [0.05, 1.05, -0.12], scale: [0.1, 1.0, 0.78], seg: 16 }).add(tubeThrough([[0.13, 0.4, 0, 0.03], [0.14, 1.05, -0.1, 0.035], [0.12, 1.68, -0.18, 0.02]], 8, 6), PAL.leafDark); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.pill(0.018, 0.3, PAL.leafDark, { at: [0.12, 0.7 + i * 0.24, -0.08 + s * 0.17], rot: [s * 0.9, 0, 0], seg: 5 }); } },
  umbrella: { size: 0.95, mid: [0, 1.35, 0], build: (b) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.ball(0.5, i % 2 ? PAL.pink : PAL.cream, { at: [Math.sin(a) * 0.36, 1.35, Math.cos(a) * 0.36], scale: [0.62, 0.45, 0.62], seg: 8 }); } b.ball(0.09, PAL.sun, { at: [0, 1.68, 0], seg: 8 }); } },
};
/** A soft flat cloth in the plane of the mast: points are [z, y]. */
function shapeSail(p: [number, number][]): BufferGeometry {
  const cz = p.reduce((n, q) => n + q[0], 0) / p.length, cy = p.reduce((n, q) => n + q[1], 0) / p.length, pos: number[] = [], idx: number[] = [], n = p.length;
  // The middle bulges to both sides, like cloth with wind in it.
  pos.push(0.16, cy, cz, 0.04, cy, cz);
  for (const [z, y] of p) pos.push(0.02, y, z);
  const area = p.reduce((s, q, i) => { const r = p[(i + 1) % n]!; return s + q[0] * r[1] - r[0] * q[1]; }, 0);
  for (let i = 0; i < n; i++) { const a = 2 + i, c = 2 + ((i + 1) % n); if (area > 0) idx.push(0, c, a, 1, a, c); else idx.push(0, a, c, 1, c, a); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}
/** They sit on the bow and look ahead (+z). */
export const NOSE: Record<Nose, { size: number; mid: V3; build(b: Builder): void }> = {
  star: { size: 0.26, mid: [0, 0.18, 0.05], build: (b) => { b.add(shapeBadge('star', 0.24, 0.1, 30), PAL.sun, { at: [0.02, 0.2, 0.04], rot: [0, Q, 0] }).add(shapeBadge('star', 0.24, 0.1, 30), PAL.sun, { at: [-0.02, 0.2, 0.04], rot: [0, -Q, 0] }); } },
  swan: { size: 0.36, mid: [0, 0.3, 0.08], build: (b) => { b.add(tubeThrough([[0, 0, -0.05, 0.1], [0, 0.2, 0.08, 0.08], [0, 0.42, 0.0, 0.065], [0, 0.54, 0.1, 0.08], [0, 0.5, 0.2, 0.06]], 14, 9), PAL.white).cone(0.045, 0.13, PAL.orange, { at: [0, 0.48, 0.29], rot: [Q, 0, 0], seg: 8 }); for (const s of [-1, 1]) b.ball(0.02, PAL.ink, { at: [s * 0.065, 0.55, 0.15], seg: 6 }); } },
  shell: { size: 0.28, mid: [0, 0.16, 0], build: (b) => { for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; b.ball(0.14, i % 2 ? 0xffc6dc : PAL.pink, { at: [0, 0.06 + Math.cos(a) * 0.17, Math.sin(a) * 0.17], rot: [a, 0, 0], scale: [0.55, 1.1, 0.42], seg: 8 }); } b.ball(0.06, PAL.cream, { at: [0, 0.03, 0], seg: 8 }); } },
  lantern: { size: 0.28, mid: [0, 0.2, 0], build: (b) => { b.tube(0.11, 0.13, 0.05, PAL.coral, { at: [0, 0.03, 0], seg: 10 }).tube(0.1, 0.1, 0.2, 0xfff0b8, { at: [0, 0.16, 0], seg: 10, pat: 'glow', color2: 0xffd98a }).cone(0.15, 0.12, PAL.coral, { at: [0, 0.32, 0], seg: 10 }).ring(0.05, 0.015, PAL.coral, { at: [0, 0.41, 0], seg: 10 }); } },
  drum: { size: 0.27, mid: [0, 0.14, 0], build: (b) => { b.tube(0.17, 0.17, 0.22, PAL.coral, { at: [0, 0.13, 0], seg: 14, pat: 'waves', color2: PAL.cream }).tube(0.18, 0.18, 0.04, PAL.sun, { at: [0, 0.03, 0], seg: 14 }).tube(0.18, 0.18, 0.04, PAL.sun, { at: [0, 0.23, 0], seg: 14 }).tube(0.155, 0.155, 0.02, PAL.cream, { at: [0, 0.255, 0], seg: 14 }); } },
};
export const MAST_FOOT: V3 = [0, 0.42, 0.18], BOW: V3 = [0, 1.02, 1.42];

export interface Boat {
  /** The keel is at y = 0; it floats with the water at about 0.42. */
  root: Group;
  strakes: Piece[];
  deck: Mesh;
  mast: Group;
  sail: Group;
  nose: Group;
  setSail(id: Sail | null): void;
  setNose(id: Nose | null): void;
}
const refill = (g: Group, build: ((b: Builder) => void) | null, shadow: boolean): void => {
  for (const c of [...g.children]) { scrap(c); g.remove(c); }
  if (!build) return;
  const b = new Builder();
  build(b);
  g.add(b.mesh(undefined, shadow));
};
export function buildBoat(look: BoatLook): Boat {
  const root = new Group(), ribs = new Builder();
  // Keel, ribs, a floor to stand on and a bench across.
  ribs.add(tubeThrough([[0, 0.12, -1.42, 0.07], [0, 0.06, -0.6, 0.075], [0, 0.06, 0.6, 0.075], [0, 0.3, 1.35, 0.07], [0, 1.0, 1.58, 0.075]], 20, 8), PAL.woodDark);
  for (const u of [-0.75, -0.4, -0.05, 0.3, 0.62]) for (const s of [-1, 1])
    ribs.add(tubeThrough([0, 0.33, 0.66, 1].map((h) => { const p = hull(u, h); return [s * Math.max(0.02, p[0] - 0.07), p[1] + 0.02, p[2], 0.035] as const; }), 6, 5), 0xb98553);
  ribs.box(0.95, 0.06, 1.9, 0.03, 0xe9c794, { at: [0, 0.4, -0.3] });
  const deck = ribs.mesh(undefined, false), bench = new Builder().box(1.28, 0.08, 0.36, 0.035, PAL.wood, { at: [0, 0.68, -0.72], seg: 2 }).mesh(undefined, false);
  root.add(deck, bench);
  const strakes = Array.from({ length: STRAKES }, (_, i) => {
    const c = coatOf(look.coat, 's' + i, WOODS[i]!), p = strakePiece(i, c.hue);
    if (c.pat !== 'plain') p.wear({ pat: c.pat as PatternId });
    root.add(p.mesh);
    return p;
  });
  const mast = new Group(), sail = new Group(), nose = new Group();
  mast.position.set(...MAST_FOOT);
  mast.add(new Builder().tube(0.045, 0.07, 1.9, PAL.wood, { at: [0, 0.95, 0], seg: 10 }).ball(0.075, PAL.sun, { at: [0, 1.93, 0], seg: 10 }).add(shapeSail([[0.03, 1.88], [0.03, 1.72], [-0.36, 1.8]]), PAL.coral).mesh(), sail);
  nose.position.set(...BOW);
  root.add(mast, nose);
  const boat: Boat = {
    root, strakes, deck, mast, sail, nose,
    setSail: (id) => refill(sail, id && SAIL[id].build, true),
    setNose: (id) => refill(nose, id && NOSE[id].build, false),
  };
  boat.setSail(look.sail);
  boat.setNose(look.nose);
  return boat;
}
export function readBoat(x: unknown): BoatLook {
  const c = recOf(x), coat: Coat = {};
  for (let i = 0; i < STRAKES; i++) { const q = coatOf(c.coat, 's' + i, [PAL.coral, PAL.cream, PAL.sky, PAL.cream][i]!); coat['s' + i] = [q.hue, q.pat]; }
  return { coat, sail: c.sail === null ? null : oneOf(c.sail, SAILS, 'kite'), nose: c.nose === null ? null : oneOf(c.nose, NOSES, 'star') };
}
/** The whole boat as one mesh, bow to +z, keel at 0; 3.2 long at scale 1. */
export function showBoat(x: unknown, scale = 0.5): Object3D {
  const boat = buildBoat(readBoat(x)), m = flatten(boat.root, scale);
  scrap(boat.root);
  return m;
}
