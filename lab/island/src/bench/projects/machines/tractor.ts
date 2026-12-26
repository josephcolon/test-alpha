/** The tractor as a thing: its parts, what can be chosen, and one mesh of it for the fields outside. */
import { Group, type Mesh, type Object3D } from 'three';
import { PAL } from '../../../render/palette.ts';
import { Builder, type PatternId } from '../../../render/toy.ts';
import { Piece, flatten, oneOf, recOf, scrap } from '../../pieces.ts';
import { coil } from '../../shapes.ts';
import type { V3 } from '../../types.ts';
import { FRAME, HUBS, Q, STEEL, coatOf, wheel, type Coat, type Hub } from './common.ts';

/** What it pulls. All of them do something on the farm. */
export const TOOLS_BEHIND = ['plough', 'seeder', 'barrel', 'wagon', 'roller'] as const;
export type Behind = (typeof TOOLS_BEHIND)[number];
/** What sits on the chimney. */
export const TOPS = ['whistle', 'flower', 'windmill', 'lid', 'bubbles'] as const;
export type Top = (typeof TOPS)[number];
export const BODY = ['hood', 'roof', 'fender'] as const;
export interface TractorLook { coat: Coat; wheel: Hub; front: Hub; behind: Behind | null; top: Top | null }
export const REAR = { r: 0.62, x: 0.62, y: 0.62, z: -0.62, wide: 0.36 }, FRONT = { r: 0.36, x: 0.56, y: 0.36, z: 0.98, wide: 0.24 };
export const HITCH: V3 = [0, 0.5, -1.35], CHIMNEY: V3 = [-0.22, 2.02, 0.95];
const COLORS: Record<string, number> = { hood: PAL.leaf, roof: PAL.sun, fender: PAL.leaf };

const round = (b: Builder, r: number, len: number, c: number, at: V3): Builder => b.tube(r, r, len, c, { at, rot: [0, 0, Q], seg: 16 });
/** Each stands on the hitch and reaches backwards (-z). `size` is about its radius, for the tray. */
export const BEHIND: Record<Behind, { size: number; mid: V3; build(b: Builder): void }> = {
  plough: {
    size: 0.62, mid: [0, 0, -0.55],
    build: (b) => {
      b.box(0.1, 0.1, 1.0, 0.04, PAL.coral, { at: [0, 0.1, -0.5] }).box(1.15, 0.12, 0.12, 0.05, PAL.coral, { at: [0, 0.1, -0.6] });
      for (const x of [-0.42, 0, 0.42]) b.box(0.07, 0.42, 0.1, 0.03, FRAME, { at: [x, -0.12, -0.68] }).box(0.22, 0.26, 0.05, 0.03, STEEL, { at: [x + 0.05, -0.32, -0.6], rot: [0.5, 0.5, 0] });
    },
  },
  seeder: {
    size: 0.62, mid: [0, 0.1, -0.55],
    build: (b) => {
      b.box(0.1, 0.1, 0.5, 0.04, FRAME, { at: [0, 0.02, -0.25] }).box(1.2, 0.42, 0.42, 0.1, PAL.sky, { at: [0, 0.22, -0.6], seg: 2 }).box(1.26, 0.08, 0.48, 0.04, PAL.cream, { at: [0, 0.45, -0.6] });
      for (let i = 0; i < 4; i++) { const x = -0.45 + i * 0.3; b.tube(0.05, 0.03, 0.36, PAL.sun, { at: [x, -0.14, -0.6], seg: 8 }).ball(0.075, [PAL.pink, PAL.sun, PAL.mint, PAL.coral][i]!, { at: [x, 0.5, -0.6], seg: 8 }); }
      for (const x of [-0.7, 0.7]) round(b, 0.24, 0.12, PAL.tyre, [x, -0.26, -0.6]), round(b, 0.13, 0.14, PAL.cream, [x, -0.26, -0.6]);
    },
  },
  barrel: {
    size: 0.64, mid: [0, 0.12, -0.7],
    build: (b) => {
      b.box(0.12, 0.1, 1.2, 0.04, FRAME, { at: [0, -0.02, -0.6] }).tube(0.4, 0.4, 0.95, 0x8fd2f5, { at: [0, 0.36, -0.75], rot: [Q, 0, 0], seg: 18 });
      for (const z of [-0.42, -0.75, -1.08]) b.ring(0.4, 0.04, PAL.cream, { at: [0, 0.36, z], seg: 20 });
      b.tube(0.1, 0.12, 0.14, PAL.coral, { at: [0, 0.8, -0.75], seg: 12 }).tube(0.05, 0.05, 0.9, PAL.coral, { at: [0, -0.05, -1.25], rot: [0, 0, Q], seg: 8 });
      for (const x of [-0.5, 0.5]) round(b, 0.27, 0.14, PAL.tyre, [x, -0.22, -0.75]), round(b, 0.14, 0.17, PAL.sun, [x, -0.22, -0.75]);
    },
  },
  wagon: {
    size: 0.68, mid: [0, 0.1, -0.75],
    build: (b) => {
      b.box(0.1, 0.1, 0.5, 0.04, FRAME, { at: [0, -0.02, -0.2] }).box(0.95, 0.1, 1.15, 0.04, PAL.wood, { at: [0, 0.06, -0.85] });
      for (const s of [-1, 1]) b.box(0.07, 0.28, 1.15, 0.03, PAL.coral, { at: [s * 0.46, 0.22, -0.85] }).box(0.95, 0.28, 0.07, 0.03, PAL.coral, { at: [0, 0.22, -0.85 + s * 0.56] });
      b.ball(0.44, 0xf7d983, { at: [0, 0.32, -0.85], scale: [0.95, 0.75, 1.2], seg: 12 }).ball(0.2, 0xffe49a, { at: [0.15, 0.55, -0.65], seg: 8 });
      for (const x of [-0.52, 0.52]) round(b, 0.27, 0.14, PAL.tyre, [x, -0.22, -0.85]), round(b, 0.14, 0.17, PAL.mint, [x, -0.22, -0.85]);
    },
  },
  roller: {
    size: 0.6, mid: [0, -0.05, -0.6],
    build: (b) => {
      b.box(0.1, 0.1, 0.45, 0.04, FRAME, { at: [0, 0.02, -0.22] });
      for (const s of [-1, 1]) b.box(0.07, 0.1, 0.65, 0.03, PAL.sun, { at: [s * 0.62, 0, -0.62] });
      b.box(1.3, 0.1, 0.1, 0.04, PAL.sun, { at: [0, 0, -0.38] }).tube(0.38, 0.38, 1.12, PAL.lilac, { at: [0, -0.12, -0.78], rot: [0, 0, Q], seg: 20, pat: 'dots', color2: PAL.cream });
    },
  },
};
/** They stand on the chimney's rim. */
export const TOP: Record<Top, { size: number; mid: V3; build(b: Builder): void }> = {
  whistle: { size: 0.24, mid: [0, 0.14, 0], build: (b) => { b.tube(0.1, 0.08, 0.2, PAL.sun, { at: [0, 0.1, 0], seg: 12 }).ball(0.1, PAL.sun, { at: [0, 0.22, 0], seg: 12 }).box(0.13, 0.05, 0.08, 0.02, PAL.ink, { at: [0, 0.12, 0.08] }).ball(0.04, PAL.coral, { at: [0, 0.34, 0], seg: 8 }); } },
  flower: { size: 0.27, mid: [0, 0.2, 0], build: (b) => { b.tube(0.03, 0.03, 0.2, PAL.leafDark, { at: [0, 0.08, 0], seg: 6 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.ball(0.1, PAL.pink, { at: [Math.cos(a) * 0.12, 0.24, Math.sin(a) * 0.12], scale: [1, 0.55, 1], seg: 8 }); } b.ball(0.085, PAL.sun, { at: [0, 0.27, 0], seg: 10 }); } },
  windmill: { size: 0.28, mid: [0, 0.2, 0], build: (b) => { b.tube(0.03, 0.04, 0.3, PAL.cream, { at: [0, 0.13, 0], seg: 8 }); for (let i = 0; i < 4; i++) { const a = i * Q + 0.4; b.box(0.05, 0.11, 0.24, 0.03, i % 2 ? PAL.coral : PAL.sky, { at: [0.06, 0.28 + Math.sin(a) * 0.13, Math.cos(a) * 0.13], rot: [-a, 0, 0] }); } b.ball(0.05, PAL.sun, { at: [0.09, 0.28, 0], seg: 8 }); } },
  lid: { size: 0.22, mid: [0, 0.1, 0], build: (b) => { b.tube(0.03, 0.03, 0.12, STEEL, { at: [0, 0.05, 0], seg: 6 }).cone(0.2, 0.16, PAL.coral, { at: [0, 0.16, 0], seg: 14 }).ball(0.04, PAL.cream, { at: [0, 0.25, 0], seg: 8 }); } },
  bubbles: { size: 0.26, mid: [0, 0.17, 0], build: (b) => { b.add(coil(0.08, 0.025, 0.16, 2), PAL.mint).ring(0.11, 0.03, PAL.lilac, { at: [0, 0.28, 0], rot: [0, 0.5, 0], seg: 16 }).ball(0.07, 0xd8f4ff, { at: [0.02, 0.3, 0], seg: 10 }); } },
};

export interface Tractor {
  /** Faces +z, wheels on the ground. Everything above the axles is in `body`. */
  root: Group;
  body: Group;
  pieces: Record<(typeof BODY)[number], Piece>;
  eyes: Mesh;
  seat: Group;
  rear: Group;
  front: Group;
  behind: Group;
  top: Group;
  setWheels(which: 'rear' | 'front', hub: Hub | null): void;
  setBehind(id: Behind | null): void;
  setTop(id: Top | null): void;
}
const clear = (g: Group): void => {
  for (const c of [...g.children]) { scrap(c); g.remove(c); }
};
export function buildTractor(look: TractorLook): Tractor {
  const root = new Group(), body = new Group();
  root.add(body);
  body.add(new Builder()
    .box(0.52, 0.26, 2.5, 0.1, FRAME, { at: [0, 0.68, 0.05], seg: 2 })
    .tube(0.1, 0.1, 1.05, 0x8f86ab, { at: [0, 0.62, REAR.z], rot: [0, 0, Q], seg: 10 }).tube(0.07, 0.07, 0.95, 0x8f86ab, { at: [0, 0.38, FRONT.z], rot: [0, 0, Q], seg: 10 }).box(0.3, 0.3, 0.2, 0.06, FRAME, { at: [0, 0.5, FRONT.z] })
    // The floor of the cab, the wheel to steer with, four thin posts and the chimney.
    .box(0.95, 0.1, 0.85, 0.04, 0x8f86ab, { at: [0, 0.84, -0.42] })
    .tube(0.03, 0.03, 0.42, FRAME, { at: [0, 1.3, 0.0], rot: [-0.6, 0, 0], seg: 8 }).ring(0.17, 0.035, PAL.coral, { at: [0, 1.48, -0.12], rot: [Q - 0.6, 0, 0], seg: 16 })
    .tube(0.07, 0.08, 0.6, STEEL, { at: [CHIMNEY[0], 1.72, CHIMNEY[2]], seg: 12 }).tube(0.1, 0.1, 0.06, FRAME, { at: [CHIMNEY[0], 2.0, CHIMNEY[2]], seg: 12 })
    .mesh());
  const posts = new Builder();
  for (const x of [-0.46, 0.46]) for (const z of [-0.86, 0.04]) posts.tube(0.035, 0.035, 1.2, PAL.cream, { at: [x, 1.5, z], seg: 6 });
  const pm = posts.mesh();
  body.add(pm);
  const piece = (id: (typeof BODY)[number], draw: (b: Builder, h: number, p: PatternId, i: number) => void): Piece => {
    const c = coatOf(look.coat, id, COLORS[id]!), p = new Piece(c.hue, draw);
    if (c.pat !== 'plain') p.wear({ pat: c.pat });
    body.add(p.mesh);
    return p;
  };
  const pieces = {
    hood: piece('hood', (b, h, p, i) => {
      b.box(0.72, 0.62, 1.3, 0.2, h, { at: [0, 1.12, 0.66], seg: 3, pat: p, color2: i })
        .box(0.6, 0.44, 0.1, 0.12, PAL.cream, { at: [0, 1.06, 1.3], seg: 2 });
      // A soft smile and warm lamps.
      for (const s of [-1, 1]) b.ball(0.085, 0xfff3c4, { at: [s * 0.27, 0.95, 1.33], scale: [1, 1, 0.6], seg: 10, pat: 'glow', color2: 0xffeeb0 });
      b.ring(0.13, 0.024, PAL.ink, { at: [0, 1.03, 1.35], rot: [0, 0, Math.PI * 1.2], arc: Math.PI * 0.6, seg: 10 });
    }),
    roof: piece('roof', (b, h, p, i) => { b.box(1.16, 0.15, 1.2, 0.07, h, { at: [0, 2.14, -0.42], seg: 3, pat: p, color2: i }).box(1.02, 0.06, 1.06, 0.03, PAL.cream, { at: [0, 2.05, -0.42] }); }),
    fender: piece('fender', (b, h, p, i) => {
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = -0.35 + k * 0.42; b.box(0.4, 0.075, 0.34, 0.035, h, { at: [s * REAR.x, REAR.y + Math.sin(a) * 0.76, REAR.z + Math.cos(a) * 0.76], rot: [Q - a, 0, 0], pat: p, color2: i }); }
      b.box(0.62, 0.1, 0.42, 0.05, h, { at: [0, 0.98, -0.42], seg: 2, pat: p, color2: i });
    }),
  };
  const eyes = new Builder().eye(0.115, [-0.145, 0, 0]).eye(0.115, [0.145, 0, 0]).mesh(undefined, false);
  eyes.position.set(0, 1.23, 1.34);
  body.add(eyes);
  const seat = new Group();
  seat.position.set(0, 1.02, -0.5);
  seat.add(new Builder().box(0.42, 0.12, 0.4, 0.055, PAL.coral, { at: [0, 0.18, 0], seg: 2 }).box(0.42, 0.4, 0.12, 0.055, PAL.coral, { at: [0, 0.38, -0.2], rot: [-0.12, 0, 0], seg: 2 }).add(coil(0.09, 0.025, 0.16, 3), STEEL).mesh());
  body.add(seat);
  const rear = new Group(), front = new Group(), behind = new Group(), top = new Group();
  rear.position.set(0, REAR.y, REAR.z);
  front.position.set(0, FRONT.y, FRONT.z);
  behind.position.set(...HITCH);
  top.position.set(...CHIMNEY);
  root.add(rear, front, behind);
  body.add(top);
  const t: Tractor = {
    root, body, pieces, eyes, seat, rear, front, behind, top,
    setWheels(which, hub) {
      const g = which === 'rear' ? rear : front, d = which === 'rear' ? REAR : FRONT;
      clear(g);
      if (!hub) return;
      const b = new Builder();
      for (const s of [-1, 1]) wheel(b, d.r, d.wide, hub, { at: [s * d.x, 0, 0], lugs: which === 'rear' ? 12 : 0, seg: which === 'rear' ? 20 : 16 });
      g.add(b.mesh());
    },
    setBehind(id) {
      clear(behind);
      if (!id) return;
      const b = new Builder();
      BEHIND[id].build(b);
      behind.add(b.mesh());
    },
    setTop(id) {
      clear(top);
      if (!id) return;
      const b = new Builder();
      TOP[id].build(b);
      top.add(b.mesh(undefined, false));
    },
  };
  t.setWheels('rear', look.wheel);
  t.setWheels('front', look.front);
  t.setBehind(look.behind);
  t.setTop(look.top);
  return t;
}
/** What a save says, without the nonsense. */
export function readTractor(x: unknown): TractorLook {
  const c = recOf(x), coat: Coat = {};
  for (const p of BODY) { const q = coatOf(c.coat, p, COLORS[p]!); coat[p] = [q.hue, q.pat]; }
  return {
    coat,
    wheel: oneOf(c.wheel, HUBS, 'disc'),
    front: oneOf(c.front, HUBS, 'disc'),
    behind: c.behind === null ? null : oneOf(c.behind, TOOLS_BEHIND, 'wagon'),
    top: c.top === null ? null : oneOf(c.top, TOPS, 'whistle'),
  };
}
/** The whole tractor as one mesh, facing +z, 1.9 units high at scale 1; for outside. */
export function showTractor(x: unknown, scale = 0.62): Object3D {
  const t = buildTractor(readTractor(x)), m = flatten(t.root, scale);
  scrap(t.root);
  return m;
}
