/** What the workbench can build: five things of three wooden parts each, and a box of odd parts that fit anywhere on all of them. */
import { Group, type Object3D } from 'three';
import { PAL } from '../../../render/palette.ts';
import { Builder, type PatternId } from '../../../render/toy.ts';
import { Piece, flatten, oneOf, recOf, scrap } from '../../pieces.ts';
import { coil, prism, shapeBadge, tubeThrough } from '../../shapes.ts';
import type { V3 } from '../../types.ts';
import { Q, coatOf, wheel, type Coat } from './common.ts';

export const THINGS = ['birdhouse', 'wagon', 'kart', 'boat', 'robot'] as const;
export type Thing = (typeof THINGS)[number];
export const ODDS = ['spring', 'propeller', 'flower', 'horn', 'bell', 'eye', 'gear', 'wing', 'lamp', 'star'] as const;
export type Odd = (typeof ODDS)[number];
export interface WorkLook { thing: Thing; coat: Coat; odds: Record<string, Odd> }

/** Odd parts stand on the origin and reach up (+y). */
export const ODD: Record<Odd, (b: Builder) => void> = {
  spring: (b) => { b.add(coil(0.09, 0.028, 0.28, 3), PAL.mint).ball(0.12, PAL.coral, { at: [0, 0.38, 0], seg: 12 }); },
  propeller: (b) => { b.tube(0.04, 0.05, 0.2, PAL.cream, { at: [0, 0.1, 0], seg: 8 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b.ball(0.17, PAL.sky, { at: [Math.cos(a) * 0.2, 0.21, Math.sin(a) * 0.2], rot: [0.25, -a, 0], scale: [1.2, 0.2, 0.55], seg: 10 }); } b.ball(0.07, PAL.sun, { at: [0, 0.24, 0], seg: 10 }); },
  flower: (b) => { b.tube(0.025, 0.03, 0.2, PAL.leafDark, { at: [0, 0.1, 0], seg: 6 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.ball(0.1, PAL.pink, { at: [Math.cos(a) * 0.13, 0.22, Math.sin(a) * 0.13], scale: [1, 0.5, 1], seg: 8 }); } b.ball(0.09, PAL.sun, { at: [0, 0.25, 0], seg: 10 }); },
  horn: (b) => { b.add(tubeThrough([[0, 0, 0, 0.05], [0, 0.18, 0, 0.055], [0, 0.3, 0, 0.09], [0, 0.4, 0, 0.19]], 14, 14), PAL.sun).ball(0.09, PAL.coral, { at: [0, 0.02, 0], seg: 10 }).tube(0.17, 0.17, 0.02, PAL.cream, { at: [0, 0.39, 0], seg: 14 }); },
  bell: (b) => { b.tube(0.03, 0.03, 0.08, PAL.wood, { at: [0, 0.03, 0], seg: 8 }).lathe([[0.17, 0], [0.13, 0.05], [0.11, 0.17], [0.05, 0.23], [0, 0.23]], PAL.sun, { at: [0, 0.07, 0], seg: 16 }).ball(0.05, PAL.coral, { at: [0, 0.32, 0], seg: 8 }); },
  eye: (b) => { b.ball(0.17, PAL.white, { at: [0, 0.1, 0], seg: 14 }).ball(0.09, PAL.ink, { at: [0, 0.2, 0.03], seg: 10 }).ball(0.03, PAL.white, { at: [0.03, 0.27, 0.06], seg: 6 }); },
  gear: (b) => { b.tube(0.05, 0.05, 0.12, PAL.cream, { at: [0, 0.06, 0], seg: 8 }).add(prism(0.2, 0.05, 0.09, 6, 8, 0.24), PAL.lilac, { at: [0, 0.13, 0], rot: [Q, 0, 0] }).ball(0.06, PAL.sun, { at: [0, 0.18, 0], seg: 8 }); },
  wing: (b) => { for (let i = 0; i < 4; i++) b.ball(0.15, i % 2 ? PAL.cream : PAL.lilac, { at: [(i - 1) * 0.1, 0.24 - i * 0.035, 0], rot: [0, 0, -0.25 - i * 0.28], scale: [0.45, 1.6, 0.3], seg: 9 }); b.ball(0.08, PAL.sun, { at: [0, 0.03, 0], seg: 8 }); },
  lamp: (b) => { b.tube(0.09, 0.11, 0.08, PAL.sky, { at: [0, 0.04, 0], seg: 12 }).ball(0.13, 0xfff0b8, { at: [0, 0.18, 0], seg: 12, pat: 'glow', color2: 0xffd98a }); },
  star: (b) => { b.tube(0.025, 0.03, 0.16, PAL.cream, { at: [0, 0.08, 0], seg: 6 }).add(shapeBadge('star', 0.18, 0.08, 30), PAL.sun, { at: [0, 0.27, 0] }); },
};

type Draw = (b: Builder, hue: number, pat: PatternId, ink: number) => void;
export interface Panel { id: string; hue: number; at: V3; r: number; draw: Draw }
export interface Slot { at: V3; /** Turned so that +y points out of the thing. */ rot: V3 }
export interface Plan {
  /** How it stands on the bench, so that its best side is seen. */
  turn: number;
  panels: Panel[];
  slots: Slot[];
  /** Places on the seen side for nails, screws or glue, all looking to +z when `turn` is nearly 0, else to +x. */
  joints: V3[];
  out: V3;
  /** Everything that is always there: eyes, a hole, a steering wheel. */
  trim?(b: Builder): void;
}
const UP: V3 = [0, 0, 0], RIGHT: V3 = [0, 0, -Q], LEFT: V3 = [0, 0, Q], FRONT: V3 = [Q, 0, 0], BACK: V3 = [-Q, 0, 0];
const smile = (b: Builder, y: number, z: number, r = 0.1): Builder => b.ring(r, 0.02, PAL.ink, { at: [0, y, z], rot: [0, 0, Math.PI * 1.2], arc: Math.PI * 0.6, seg: 10 });
const wheels = (b: Builder, x: number, z: number, r: number, h: number): void => {
  for (const s of [-1, 1]) for (const k of [-1, 1]) { wheel(b, r, 0.16, 'disc', { at: [s * x, r, k * z], seg: 16 }); b.tube(r * 0.5, r * 0.5, 0.2, h, { at: [s * x, r, k * z], rot: [0, 0, Q], seg: 14 }); }
  for (const k of [-1, 1]) b.tube(0.05, 0.05, x * 2, 0x8f86ab, { at: [0, r, k * z], rot: [0, 0, Q], seg: 8 });
};
export const PLANS: Record<Thing, Plan> = {
  birdhouse: {
    turn: 0.3, out: [0, 0, 1],
    panels: [
      { id: 'a', hue: PAL.sky, at: [0, 0.95, 0.4], r: 0.45, draw: (b, h, p, i) => { b.box(1.0, 0.95, 0.8, 0.07, h, { at: [0, 0.95, 0], seg: 2, pat: p, color2: i }).tube(0.25, 0.25, 0.05, PAL.cream, { at: [0, 1.05, 0.4], rot: [Q, 0, 0], seg: 22 }).tube(0.19, 0.19, 0.06, PAL.ink, { at: [0, 1.05, 0.402], rot: [Q, 0, 0], seg: 22 }); } },
      { id: 'b', hue: PAL.coral, at: [0, 1.65, 0.3], r: 0.45, draw: (b, h, p, i) => { for (const s of [-1, 1]) b.box(0.92, 0.13, 1.1, 0.05, h, { at: [s * 0.33, 1.6, 0], rot: [0, 0, -s * 0.72], seg: 2, pat: p, color2: i }); b.add(prism(0.42, 0, 0.7, 3), PAL.cream, { at: [0, 1.5, 0], rot: [0, 0, Q], scale: [0.8, 1.25, 1] }); } },
      { id: 'c', hue: PAL.wood, at: [0, 0.3, 0.2], r: 0.4, draw: (b, h, p, i) => { b.tube(0.11, 0.13, 0.5, h, { at: [0, 0.27, 0], seg: 12, pat: p, color2: i }).box(1.1, 0.1, 0.9, 0.05, h, { at: [0, 0.05, 0], seg: 2, pat: p, color2: i }).box(1.2, 0.09, 1.05, 0.04, PAL.cream, { at: [0, 0.47, 0.06], seg: 2 }).tube(0.035, 0.035, 0.3, PAL.sun, { at: [0, 0.76, 0.5], rot: [Q, 0, 0], seg: 8 }).ball(0.05, PAL.sun, { at: [0, 0.76, 0.66], seg: 8 }); } },
    ],
    slots: [{ at: [0, 1.9, 0], rot: UP }, { at: [-0.5, 0.95, 0], rot: LEFT }, { at: [0.5, 0.95, 0], rot: RIGHT }, { at: [-0.45, 0.52, 0.4], rot: UP }, { at: [0.45, 0.52, 0.4], rot: UP }],
    joints: [[-0.4, 1.32, 0.42], [0.4, 1.32, 0.42], [-0.4, 0.58, 0.42], [0.4, 0.58, 0.42]],
  },
  wagon: {
    turn: -0.95, out: [1, 0, 0],
    panels: [
      { id: 'a', hue: PAL.coral, at: [0.5, 0.7, 0], r: 0.45, draw: (b, h, p, i) => { b.box(0.98, 0.12, 1.6, 0.05, h, { at: [0, 0.5, 0], seg: 2, pat: p, color2: i }); for (const s of [-1, 1]) b.box(0.09, 0.42, 1.6, 0.04, h, { at: [s * 0.46, 0.72, 0], seg: 2, pat: p, color2: i }).box(0.98, 0.42, 0.09, 0.04, h, { at: [0, 0.72, s * 0.78], seg: 2, pat: p, color2: i }); for (const s of [-1, 1]) b.box(0.12, 0.06, 1.66, 0.03, PAL.cream, { at: [s * 0.46, 0.95, 0] }); } },
      { id: 'b', hue: PAL.sky, at: [0.6, 0.28, 0.5], r: 0.34, draw: (b, h) => wheels(b, 0.53, 0.52, 0.28, h) },
      { id: 'c', hue: PAL.wood, at: [0, 0.95, 1.2], r: 0.34, draw: (b, h, p, i) => { b.add(tubeThrough([[0, 0.45, 0.78, 0.045], [0, 0.6, 1.05, 0.045], [0, 1.15, 1.28, 0.045]], 10, 8), h, { pat: p, color2: i }).tube(0.05, 0.05, 0.5, PAL.sun, { at: [0, 1.17, 1.29], rot: [0, 0, Q], seg: 8 }); } },
    ],
    slots: [{ at: [0.48, 0.72, 0.45], rot: RIGHT }, { at: [0.48, 0.72, -0.45], rot: RIGHT }, { at: [0, 0.94, -0.78], rot: UP }, { at: [-0.44, 0.96, 0.7], rot: UP }, { at: [0, 0.72, -0.82], rot: BACK }],
    joints: [[0.52, 0.86, 0.65], [0.52, 0.86, 0.22], [0.52, 0.86, -0.22], [0.52, 0.86, -0.65]],
    trim: (b) => { smile(b.eye(0.1, [-0.17, 0.76, 0.84]).eye(0.1, [0.17, 0.76, 0.84]), 0.68, 0.84, 0.08); },
  },
  kart: {
    turn: -0.95, out: [1, 0, 0],
    panels: [
      { id: 'a', hue: PAL.mint, at: [0.45, 0.45, 0.2], r: 0.45, draw: (b, h, p, i) => { b.box(0.82, 0.3, 1.9, 0.12, h, { at: [0, 0.42, 0], seg: 3, pat: p, color2: i }).box(0.66, 0.3, 0.66, 0.14, h, { at: [0, 0.6, 0.62], seg: 3, pat: p, color2: i }).box(1.1, 0.09, 0.2, 0.04, PAL.cream, { at: [0, 0.34, 1.0], seg: 2 }); } },
      { id: 'b', hue: PAL.sun, at: [0.6, 0.3, -0.6], r: 0.34, draw: (b, h) => wheels(b, 0.55, 0.64, 0.3, h) },
      { id: 'c', hue: PAL.lilac, at: [0.2, 0.9, -0.45], r: 0.34, draw: (b, h, p, i) => { b.box(0.62, 0.62, 0.13, 0.06, h, { at: [0, 0.88, -0.66], rot: [-0.18, 0, 0], seg: 2, pat: p, color2: i }).box(0.62, 0.12, 0.5, 0.05, h, { at: [0, 0.62, -0.42], seg: 2, pat: p, color2: i }).tube(0.03, 0.03, 0.4, 0x8f86ab, { at: [0, 0.82, 0.24], rot: [-0.7, 0, 0], seg: 8 }).ring(0.16, 0.035, PAL.coral, { at: [0, 0.96, 0.12], rot: [Q - 0.75, 0, 0], seg: 16 }); } },
    ],
    slots: [{ at: [0, 0.74, 0.66], rot: UP }, { at: [0.41, 0.45, 0], rot: RIGHT }, { at: [0, 0.5, -0.95], rot: BACK }, { at: [-0.22, 1.18, -0.7], rot: UP }, { at: [0.22, 1.18, -0.7], rot: UP }],
    joints: [[0.42, 0.52, 0.35], [0.42, 0.52, 0.1], [0.42, 0.52, -0.15], [0.42, 0.52, -0.36]],
    trim: (b) => { smile(b.eye(0.1, [-0.16, 0.64, 0.95]).eye(0.1, [0.16, 0.64, 0.95]), 0.55, 0.95, 0.08); },
  },
  boat: {
    turn: -0.95, out: [1, 0, 0],
    panels: [
      { id: 'a', hue: PAL.coral, at: [0.45, 0.35, 0], r: 0.45, draw: (b, h, p, i) => { b.box(0.9, 0.46, 1.3, 0.16, h, { at: [0, 0.32, -0.2], seg: 3, pat: p, color2: i }).ball(0.45, h, { at: [0, 0.34, 0.42], scale: [0.98, 0.5, 1.35], seg: 18, pat: p, color2: i }).box(0.74, 0.05, 1.1, 0.02, PAL.wood, { at: [0, 0.56, -0.16] }); } },
      { id: 'b', hue: PAL.cream, at: [0.3, 0.82, -0.25], r: 0.32, draw: (b, h, p, i) => { b.box(0.62, 0.5, 0.66, 0.1, h, { at: [0, 0.8, -0.25], seg: 2, pat: p, color2: i }).box(0.74, 0.08, 0.8, 0.03, PAL.sky, { at: [0, 1.07, -0.25], seg: 2 }); for (const s of [-1, 1]) b.tube(0.12, 0.12, 0.05, PAL.sun, { at: [s * 0.31, 0.84, -0.25], rot: [0, 0, Q], seg: 16 }).tube(0.085, 0.085, 0.06, 0xbfe8fb, { at: [s * 0.312, 0.84, -0.25], rot: [0, 0, Q], seg: 16 }); } },
      { id: 'c', hue: PAL.sun, at: [0.05, 1.3, -0.4], r: 0.28, draw: (b, h, p, i) => { b.tube(0.14, 0.16, 0.44, h, { at: [0, 1.3, -0.4], seg: 14, pat: p, color2: i }).tube(0.155, 0.155, 0.09, PAL.coral, { at: [0, 1.45, -0.4], seg: 14 }); } },
    ],
    slots: [{ at: [0, 0.57, 0.62], rot: UP }, { at: [0.46, 0.4, -0.5], rot: RIGHT }, { at: [0, 0.42, -0.85], rot: BACK }, { at: [0, 1.11, 0], rot: UP }, { at: [0.46, 0.4, 0.15], rot: RIGHT }],
    joints: [[0.46, 0.48, 0.3], [0.46, 0.48, 0.02], [0.46, 0.48, -0.3], [0.46, 0.48, -0.65]],
    trim: (b) => { smile(b.eye(0.09, [-0.18, 0.44, 0.96], { rot: [0, -0.3, 0] }).eye(0.09, [0.18, 0.44, 0.96], { rot: [0, 0.3, 0] }), 0.36, 1.03, 0.07); },
  },
  robot: {
    turn: 0.25, out: [0, 0, 1],
    panels: [
      { id: 'a', hue: PAL.mint, at: [0, 0.78, 0.35], r: 0.42, draw: (b, h, p, i) => { b.box(0.86, 0.72, 0.6, 0.13, h, { at: [0, 0.78, 0], seg: 3, pat: p, color2: i }).box(0.46, 0.34, 0.05, 0.07, PAL.cream, { at: [0, 0.76, 0.3], seg: 2 }).ball(0.05, PAL.coral, { at: [-0.11, 0.8, 0.33], seg: 8 }).ball(0.05, PAL.sun, { at: [0.02, 0.8, 0.33], seg: 8 }).ball(0.05, PAL.sky, { at: [0.14, 0.8, 0.33], seg: 8 }); } },
      { id: 'b', hue: PAL.sun, at: [0, 1.5, 0.3], r: 0.38, draw: (b, h, p, i) => { b.tube(0.13, 0.13, 0.14, 0xb4bccf, { at: [0, 1.18, 0], seg: 12 }).box(0.78, 0.56, 0.56, 0.14, h, { at: [0, 1.5, 0], seg: 3, pat: p, color2: i }).box(0.62, 0.36, 0.05, 0.1, PAL.cream, { at: [0, 1.5, 0.28], seg: 2 }); smile(b.eye(0.085, [-0.14, 1.54, 0.32]).eye(0.085, [0.14, 1.54, 0.32]), 1.43, 0.32, 0.07); } },
      { id: 'c', hue: PAL.lilac, at: [0, 0.22, 0.2], r: 0.34, draw: (b, h, p, i) => { for (const s of [-1, 1]) b.tube(0.09, 0.09, 0.32, 0xb4bccf, { at: [s * 0.22, 0.3, 0], seg: 10 }).box(0.32, 0.2, 0.46, 0.08, h, { at: [s * 0.22, 0.1, 0.05], seg: 2, pat: p, color2: i }); } },
    ],
    slots: [{ at: [0, 1.78, 0], rot: UP }, { at: [-0.39, 1.5, 0], rot: LEFT }, { at: [0.39, 1.5, 0], rot: RIGHT }, { at: [-0.43, 0.85, 0], rot: LEFT }, { at: [0.43, 0.85, 0], rot: RIGHT }],
    joints: [[-0.33, 1.02, 0.31], [0.33, 1.02, 0.31], [-0.33, 0.54, 0.31], [0.33, 0.54, 0.31]],
  },
};
export interface Built {
  /** Faces +z, stands at 0. */
  root: Group;
  panels: Piece[];
  odds: Group[];
  trim: Object3D | null;
  setOdd(i: number, id: Odd | null): void;
}
export function buildThing(look: WorkLook): Built {
  const plan = PLANS[look.thing], root = new Group();
  const panels = plan.panels.map((d) => {
    const c = coatOf(look.coat, d.id, d.hue), p = new Piece(c.hue, d.draw);
    if (c.pat !== 'plain') p.wear({ pat: c.pat });
    root.add(p.mesh);
    return p;
  });
  let trim: Object3D | null = null;
  if (plan.trim) { const b = new Builder(); plan.trim(b); trim = b.mesh(undefined, false); root.add(trim); }
  const odds = plan.slots.map((s) => { const g = new Group(); g.position.set(...s.at); g.rotation.set(...s.rot); root.add(g); return g; });
  const it: Built = {
    root, panels, odds, trim,
    setOdd(i, id) {
      const g = odds[i];
      if (!g) return;
      for (const c of [...g.children]) { scrap(c); g.remove(c); }
      if (!id) return;
      const b = new Builder();
      ODD[id](b);
      g.add(b.mesh());
    },
  };
  for (const [k, id] of Object.entries(look.odds)) it.setOdd(Number(k), id);
  return it;
}
export function readThing(x: unknown): WorkLook {
  const c = recOf(x), thing = oneOf(c.thing, THINGS, 'robot'), coat: Coat = {}, odds: Record<string, Odd> = {}, o = recOf(c.odds);
  for (const p of PLANS[thing].panels) { const q = coatOf(c.coat, p.id, p.hue); coat[p.id] = [q.hue, q.pat]; }
  PLANS[thing].slots.forEach((_, i) => { const id = o[i]; if (ODDS.includes(id as Odd)) odds[i] = id as Odd; });
  if (!c.odds) { odds[0] = 'propeller'; odds[2] = 'horn'; odds[1] = 'gear'; }
  return { thing, coat, odds };
}
/** The thing as one mesh, facing +z, 1.4 to 2.2 high at scale 1; for outside. */
export function showThing(x: unknown, scale = 0.85): Object3D {
  const t = buildThing(readThing(x)), m = flatten(t.root, scale);
  scrap(t.root);
  return m;
}
