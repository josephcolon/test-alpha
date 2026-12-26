/** Everything on the farm that can be picked up, small enough for a truck bed. The middle of the model is the middle of the body. */
import { PAL } from '../../render/palette.ts';
import { Builder, type Model } from '../../render/toy.ts';

const LEAF = 0x7cc46a;

export const goodModels = {
  carrot(): Model {
    const b = new Builder();
    b.lathe([[0, -0.5], [0.09, -0.42], [0.22, 0], [0.27, 0.24], [0.2, 0.34], [0, 0.36]], 0xffffff, { seg: 9 });
    for (let i = 0; i < 4; i++) b.ball(0.13, LEAF, { at: [Math.cos(i * 1.57) * 0.1, 0.5, Math.sin(i * 1.57) * 0.1], scale: [0.6, 1.7, 0.6], rot: [Math.sin(i * 1.57) * 0.4, 0, -Math.cos(i * 1.57) * 0.4], seg: 5, pat: 'fixed' });
    return b.build();
  },
  pumpkin(): Model {
    const b = new Builder();
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; b.ball(0.32, 0xffffff, { at: [Math.cos(a) * 0.23, 0, Math.sin(a) * 0.23], scale: [0.95, 1.18, 0.95], seg: 8, rings: 5 }); }
    b.pill(0.07, 0.14, 0x8fae5a, { at: [0.02, 0.42, 0], rot: [0, 0, -0.3], seg: 6, pat: 'fixed' }).ball(0.15, LEAF, { at: [0.2, 0.36, 0.05], scale: [1.2, 0.3, 0.9], seg: 6, pat: 'fixed' });
    return b.build();
  },
  corn(): Model {
    const b = new Builder();
    b.pill(0.19, 0.44, 0xffffff, { at: [0, 0.06, 0], seg: 9, pat: 'plain' });
    for (let j = 0; j < 4; j++) b.ring(0.19, 0.045, 0xf4ecd8, { at: [0, -0.08 + j * 0.13, 0], rot: [Math.PI / 2, 0, 0], seg: 9 });
    for (const s of [-1, 1]) b.ball(0.2, 0x9ad07a, { at: [s * 0.13, -0.24, 0], scale: [0.6, 1.5, 0.9], rot: [0, 0, s * 0.25], seg: 7, pat: 'fixed' });
    return b.build();
  },
  sunflower(): Model {
    const b = new Builder();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.ball(0.16, 0xffffff, { at: [Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36], scale: [1.3, 0.35, 0.8], rot: [0, -a, 0], seg: 6, rings: 3 }); }
    b.ball(0.29, 0xa9785a, { at: [0, 0.03, 0], scale: [1, 0.5, 1], seg: 10, pat: 'fixed' }).ball(0.2, 0x8a6248, { at: [0, 0.12, 0], scale: [1, 0.4, 1], seg: 8, pat: 'fixed' });
    return b.build();
  },
  wheat(): Model {
    const b = new Builder();
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = i ? 0.17 : 0;
      b.tube(0.035, 0.035, 0.66, 0xf0d58a, { at: [Math.cos(a) * r * 0.7, -0.05, Math.sin(a) * r * 0.7], rot: [Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28], seg: 4 });
      b.ball(0.1, 0xffffff, { at: [Math.cos(a) * r * 1.6, 0.36, Math.sin(a) * r * 1.6], scale: [0.85, 1.9, 0.85], seg: 6 });
    }
    return b.ring(0.17, 0.055, PAL.coral, { at: [0, -0.06, 0], rot: [Math.PI / 2, 0, 0], seg: 10, pat: 'fixed' }).build();
  },
  apple(): Model {
    const b = new Builder();
    b.ball(0.36, 0xffffff, { scale: [1.04, 0.94, 1.04], seg: 12 }).pill(0.03, 0.14, 0x9a7050, { at: [0, 0.4, 0], rot: [0, 0, 0.25], seg: 5, pat: 'fixed' }).ball(0.12, LEAF, { at: [0.13, 0.42, 0], scale: [1.4, 0.35, 0.8], rot: [0, 0, 0.3], seg: 6, pat: 'fixed' });
    return b.build();
  },
  yarn(): Model {
    const b = new Builder(), lines = 0xece6e0;
    b.ball(0.43, 0xffffff, { seg: 10 });
    for (let i = 0; i < 3; i++) b.ring(0.42, 0.032, lines, { rot: [i * 1.05, 0.4 + i * 0.7, 0], seg: 11 }).ring(0.4, 0.032, lines, { at: [0.07, 0.05, 0.05], rot: [0.5 + i * 1.05, 1.3, 0.3], seg: 10 });
    return b.build();
  },
  sack(): Model {
    const b = new Builder();
    b.lathe([[0, -0.42], [0.3, -0.42], [0.42, -0.24], [0.4, 0.08], [0.2, 0.28], [0.17, 0.32], [0.27, 0.46], [0, 0.44]], 0xffffff, { seg: 11 });
    return b.ring(0.18, 0.045, PAL.coral, { at: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0], seg: 10, pat: 'fixed' }).ball(0.13, 0xfff6e4, { at: [0, -0.04, 0.38], scale: [1.1, 1.1, 0.35], seg: 8 }).build();
  },
  pie(): Model {
    const b = new Builder(), crust = 0xf0bf7c;
    b.lathe([[0, -0.22], [0.36, -0.22], [0.5, 0.06], [0.44, 0.08], [0, 0.05]], 0xe2ab68, { seg: 14, pat: 'fixed' }).ball(0.43, 0xffffff, { at: [0, 0.03, 0], scale: [1, 0.36, 1], seg: 12 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.ball(0.105, crust, { at: [Math.cos(a) * 0.46, 0.08, Math.sin(a) * 0.46], seg: 5, rings: 3, pat: 'fixed' }); }
    for (const x of [-0.17, 0.17]) b.tube(0.05, 0.05, 0.78, crust, { at: [x, 0.18, 0], rot: [Math.PI / 2, 0, 0], seg: 5, pat: 'fixed' }).tube(0.05, 0.05, 0.78, crust, { at: [0, 0.19, x], rot: [0, 0, Math.PI / 2], seg: 5, pat: 'fixed' });
    return b.build();
  },
  hay(): Model {
    const b = new Builder();
    b.lathe([[0, -0.56], [0.55, -0.55], [0.63, -0.46], [0.64, 0.46], [0.55, 0.55], [0, 0.56]], 0xf3d27a, { rot: [0, 0, Math.PI / 2], seg: 13 });
    for (const x of [-0.27, 0.27]) b.ring(0.645, 0.032, 0xd9ad55, { at: [x, 0, 0], rot: [0, Math.PI / 2, 0], seg: 13 });
    for (const s of [-1, 1]) for (const r of [0.2, 0.4]) b.ring(r, 0.028, 0xdfb65f, { at: [s * 0.56, 0, 0], rot: [0, Math.PI / 2, 0], seg: 8 });
    return b.build();
  },
  giant(): Model {
    const b = new Builder();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.ball(0.78, 0xffffff, { at: [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], scale: [0.95, 1.36, 0.95], seg: 10 }); }
    b.pill(0.16, 0.36, 0x8fae5a, { at: [0.05, 1.12, 0], rot: [0, 0, -0.35], seg: 7, pat: 'fixed' });
    for (const s of [-1, 1]) b.ball(0.35, LEAF, { at: [s * 0.45, 1.0, 0.1], scale: [1.4, 0.25, 0.9], rot: [0, 0, -s * 0.3], seg: 7, pat: 'fixed' });
    return b.build();
  },
} as const;
export type Good = keyof typeof goodModels;
