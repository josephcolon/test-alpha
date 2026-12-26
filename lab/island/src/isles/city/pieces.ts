/** What houses are made of. Origin at the foot of a piece, front towards +z; the instance gives the colour. */
import { CylinderGeometry, ExtrudeGeometry, Shape } from 'three';
import { PAL } from '../../render/palette.ts';
import { Builder, type Model } from '../../render/toy.ts';
import { slab } from './models.ts';

/** 0 room, 1 door, 2 arch, 3 beam, 4 roof, 5 dome, 6 clock, 7 bell. The last three lie buried at first. */
export type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface KindInfo {
  /** Plots it covers. */
  wide: number;
  high: number;
  /** One can walk through underneath. */
  open: boolean;
  /** A house is finished with it. */
  cap: boolean;
  /** Where its windows go: x, y and size. */
  panes: readonly (readonly [number, number, number])[];
}
const ROOM = 1.45;
export const KINDS: readonly KindInfo[] = [
  { wide: 1, high: ROOM, open: false, cap: false, panes: [[0, 0.76, 1]] },
  { wide: 1, high: ROOM, open: false, cap: false, panes: [[0.46, 0.92, 0.68]] },
  { wide: 1, high: ROOM, open: true, cap: false, panes: [] },
  { wide: 3, high: 0.42, open: false, cap: false, panes: [] },
  { wide: 1, high: 1.35, open: false, cap: true, panes: [] },
  { wide: 1, high: 1.3, open: false, cap: true, panes: [] },
  { wide: 1, high: 1.9, open: false, cap: true, panes: [] },
  { wide: 1, high: 1.8, open: false, cap: true, panes: [] },
];
/** Most windows one piece has. */
export const PANES = 1;
export const TENANT = [0xffe0c2, 0xd9cdf6, 0xfff3d6, 0xcfe6fb, 0xffd3dc, 0xd4f0dc, 0xf3d9b8] as const;

const W = 1.74, D = 1.8, F = { pat: 'fixed' } as const, TINT = 0xffffff, CREAM = PAL.cream;

function room(b: Builder): void {
  b.box(W, ROOM - 0.02, D, 0.16, TINT, { at: [0, ROOM / 2, 0], seg: 1 }).box(W + 0.1, 0.16, D + 0.1, 0.07, CREAM, { at: [0, ROOM - 0.08, 0], ...F });
}

export function piece(k: Kind): Model {
  const b = new Builder();
  if (k === 0) {
    room(b);
    // A hole for the window that is still to come.
    slab(b, 0.82, 0.82, 0.06, 0xa9a3c4, { at: [0, 0.76, D / 2], ...F });
  } else if (k === 1) {
    room(b);
    b.box(0.66, 1.06, 0.12, 0.2, PAL.coral, { at: [-0.34, 0.54, D / 2], ...F }).ball(0.06, PAL.sun, { at: [-0.13, 0.54, D / 2 + 0.09], seg: 6, ...F }).box(0.86, 0.1, 0.4, 0.05, CREAM, { at: [-0.34, 0.05, D / 2 + 0.15], ...F });
    slab(b, 0.56, 0.62, 0.06, 0xa9a3c4, { at: [0.46, 0.92, D / 2], ...F });
  } else if (k === 2) {
    const s = new Shape(), w = W / 2;
    s.moveTo(-w, 0).lineTo(-w, ROOM - 0.1).lineTo(w, ROOM - 0.1).lineTo(w, 0).lineTo(0.56, 0).lineTo(0.56, 0.55);
    s.absarc(0, 0.55, 0.56, 0, Math.PI, false);
    s.lineTo(-0.56, 0).closePath();
    const g = new ExtrudeGeometry(s, { depth: D - 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 8 });
    g.translate(0, 0, -(D - 0.12) / 2);
    b.add(g, TINT).box(W + 0.1, 0.16, D + 0.1, 0.07, CREAM, { at: [0, ROOM - 0.08, 0], ...F });
  } else if (k === 3) {
    const L = 5.3;
    b.box(L, 0.12, 0.9, 0.05, TINT, { at: [0, 0.06, 0] }).box(L, 0.12, 0.9, 0.05, TINT, { at: [0, 0.36, 0] }).box(L, 0.3, 0.2, 0.05, TINT, { at: [0, 0.21, 0] });
    for (let i = 0; i < 7; i++) b.ball(0.07, CREAM, { at: [-2.4 + i * 0.8, 0.21, 0.14], seg: 6, ...F });
  } else if (k === 4) {
    const s = new Shape(), g0 = 1.0;
    s.moveTo(-W / 2 - 0.12, 0).lineTo(0, g0).lineTo(W / 2 + 0.12, 0).closePath();
    const g = new ExtrudeGeometry(s, { depth: D, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
    g.translate(0, 0.08, -D / 2);
    b.add(g, TINT).pill(0.13, D, TINT, { at: [0, 1.1, 0], rot: [Math.PI / 2, 0, 0], seg: 8 }).box(0.34, 0.7, 0.34, 0.08, CREAM, { at: [0.5, 0.95, -0.4], ...F });
    b.ball(0.2, PAL.sun, { at: [0, 0.48, D / 2 + 0.06], scale: [1, 1, 0.4], seg: 10, ...F });
  } else if (k === 5) {
    b.tube(0.84, 0.86, 0.2, CREAM, { at: [0, 0.1, 0], seg: 18, ...F }).lathe([[0.8, 0.18], [0.84, 0.5], [0.6, 0.92], [0.2, 1.14], [0, 1.18]], TINT, { seg: 18 });
    b.tube(0.03, 0.03, 0.5, PAL.woodDark, { at: [0, 1.3, 0], seg: 4, ...F }).box(0.4, 0.22, 0.04, 0.02, PAL.coral, { at: [0.2, 1.42, 0], ...F });
  } else if (k === 6) {
    b.box(1.5, 1.3, 1.5, 0.18, TINT, { at: [0, 0.65, 0], seg: 2 }).cone(1.1, 0.75, TINT, { at: [0, 1.62, 0], rot: [0, Math.PI / 4, 0], seg: 4 }).ball(0.1, PAL.sun, { at: [0, 2.02, 0], seg: 7, ...F });
    const g = new CylinderGeometry(0.52, 0.52, 0.1, 18);
    g.rotateX(Math.PI / 2);
    b.add(g, 0xfffaf0, { at: [0, 0.68, 0.76], ...F }).box(0.07, 0.36, 0.05, 0.02, PAL.lilac, { at: [0, 0.82, 0.84], ...F }).box(0.07, 0.28, 0.05, 0.02, PAL.coral, { at: [0.1, 0.64, 0.84], rot: [0, 0, 1.1], ...F });
    for (let i = 0; i < 4; i++) b.ball(0.05, PAL.sun, { at: [Math.sin((i * Math.PI) / 2) * 0.42, 0.68 + Math.cos((i * Math.PI) / 2) * 0.42, 0.82], seg: 4, ...F });
  } else {
    for (const x of [-0.62, 0.62]) for (const z of [-0.5, 0.5]) b.tube(0.1, 0.12, 1.1, CREAM, { at: [x, 0.55, z], seg: 8, ...F });
    b.box(1.6, 0.16, 1.4, 0.07, TINT, { at: [0, 0.08, 0] }).cone(1.16, 0.7, TINT, { at: [0, 1.42, 0], rot: [0, Math.PI / 4, 0], seg: 4 });
    b.lathe([[0.42, 0.42], [0.34, 0.5], [0.26, 0.82], [0.1, 0.98], [0, 1]], PAL.sun, { seg: 14, ...F }).ball(0.1, PAL.coral, { at: [0, 0.4, 0], seg: 7, ...F });
  }
  return b.build();
}

/** A window; its frame takes the colour of the instance, the glass is warm at night. */
export function pane(): Model {
  const b = new Builder();
  b.box(0.92, 0.92, 0.12, 0.12, TINT, { at: [0, 0, 0] }).box(0.7, 0.7, 0.16, 0.1, 0xbfe6f7, { at: [0, 0, 0], pat: 'glow', color2: 0xffcf74 });
  slab(b, 1.02, 0.1, 0.26, TINT, { at: [0, -0.47, 0.06] });
  return b.build();
}
