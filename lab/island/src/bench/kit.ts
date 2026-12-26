/** Tools of the machine projects: see tools.ts for how a tool is drawn (working end at the origin, +z towards the child). */
import { PAL } from '../render/palette.ts';
import { tubeThrough } from './shapes.ts';
import type { ToolSpec } from './tools.ts';

const STEEL = 0xd3d8e6, STEEL2 = 0xb4bccf, Q = Math.PI / 2;
export const KIT = {
  /** Pops rivets in, one after the other. */
  gun: {
    id: 'gun', grip: 'glide', lean: [0.35, 0.5, 0],
    build: (b) => {
      b.tube(0.05, 0.035, 0.14, STEEL, { at: [0, 0, 0.08], rot: [Q, 0, 0], seg: 10 })
        .box(0.2, 0.22, 0.42, 0.09, PAL.coral, { at: [0, 0.02, 0.36], seg: 2 })
        .tube(0.11, 0.11, 0.08, PAL.cream, { at: [0, 0.02, 0.18], rot: [Q, 0, 0], seg: 14 })
        .box(0.14, 0.38, 0.16, 0.06, 0x6f6888, { at: [0, -0.24, 0.44], rot: [-0.2, 0, 0], seg: 2 })
        .ball(0.05, PAL.sun, { at: [0, -0.08, 0.3], seg: 8 });
    },
  },
  /** Planes wood: the curl comes out of its top. */
  plane: {
    id: 'plane', grip: 'follow',
    build: (b) => {
      b.box(0.62, 0.24, 0.1, 0.05, 0xd6a878, { at: [0, 0, 0.05], seg: 2 })
        .box(0.56, 0.2, 0.1, 0.05, PAL.coral, { at: [0, 0, 0.13], seg: 2 })
        .ball(0.09, PAL.sun, { at: [0.2, 0, 0.24], seg: 12 })
        .box(0.1, 0.12, 0.26, 0.05, PAL.wood, { at: [-0.2, 0, 0.28], rot: [0, -0.3, 0], seg: 2 })
        .box(0.05, 0.17, 0.2, 0.02, STEEL, { at: [0.02, 0, 0.22], rot: [0, -0.6, 0] });
    },
  },
  /** Drives soft rope into a seam. */
  mallet: {
    id: 'mallet', grip: 'glide', lean: [0.25, 0.3, 0],
    build: (b) => {
      b.box(0.11, 0.05, 0.22, 0.02, STEEL, { at: [0, 0, 0.11] }).pill(0.045, 0.16, PAL.wood, { at: [0, 0, 0.3], rot: [Q, 0, 0], seg: 8 })
        .tube(0.13, 0.13, 0.34, 0xe0b583, { at: [0, 0, 0.52], rot: [0, 0, Q], seg: 14 }).pill(0.035, 0.5, PAL.woodDark, { at: [0, -0.3, 0.54], seg: 8 });
    },
  },
  /** A cloth with wax. */
  cloth: {
    id: 'waxcloth', grip: 'follow',
    build: (b) => {
      b.ball(0.24, PAL.pink, { at: [0, 0, 0.06], scale: [1.15, 0.8, 0.42], seg: 14 }).ball(0.12, 0xffc6dc, { at: [0.12, 0.06, 0.14], scale: [1, 0.8, 0.6], seg: 10 })
        .ball(0.1, 0xffc6dc, { at: [-0.1, -0.04, 0.15], scale: [1, 0.9, 0.6], seg: 10 });
    },
  },
  glue: {
    id: 'glue', grip: 'glide', lean: [0.5, 0.4, 0],
    build: (b) => {
      b.cone(0.045, 0.16, PAL.coral, { at: [0, 0, 0.07], rot: [-Q, 0, 0], seg: 10 }).pill(0.12, 0.2, PAL.cream, { at: [0, 0, 0.36], rot: [Q, 0, 0], seg: 12 })
        .tube(0.126, 0.126, 0.14, PAL.sky, { at: [0, 0, 0.38], rot: [Q, 0, 0], seg: 14 });
    },
  },
  /** A thick brush for tar and lacquer. */
  brush: {
    id: 'brush', grip: 'follow', lean: [0.4, 0.2, 0],
    build: (b) => {
      b.box(0.3, 0.09, 0.18, 0.03, 0xf4dcb4, { at: [0, 0, 0.09], seg: 2 }).box(0.33, 0.11, 0.08, 0.03, STEEL2, { at: [0, 0, 0.21] })
        .add(tubeThrough([[0, 0, 0.24, 0.07], [0, 0, 0.42, 0.035], [0, 0, 0.7, 0.045]], 8, 8), PAL.sun);
    },
  },
} satisfies Record<string, ToolSpec>;
