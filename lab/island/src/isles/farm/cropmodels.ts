/** What grows in the field. Few triangles: there may be more than a hundred plants. Foot at y 0. White takes the colour of the crop. */
import { Builder, type Model } from '../../render/toy.ts';

const LEAF = 0x86cd72, DARK = 0x6fba68;
const leaves = (b: Builder, n: number, r: number, y: number, long: number, tilt: number, hex = LEAF): Builder => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    b.cone(r, long, hex, { at: [Math.cos(a) * long * 0.42, y, Math.sin(a) * long * 0.42], rot: [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], scale: [1, 1, 0.4], seg: 5, pat: 'fixed' });
  }
  return b;
};

export const cropModels = {
  sprout(): Model {
    const b = new Builder();
    b.tube(0.035, 0.05, 0.26, DARK, { at: [0, 0.13, 0], seg: 5 });
    for (const s of [-1, 1]) b.ball(0.15, LEAF, { at: [s * 0.13, 0.3, 0], scale: [1.2, 0.4, 0.8], rot: [0, 0, s * 0.45], seg: 6, rings: 4 });
    return b.build();
  },
  carrot(): Model {
    const b = new Builder();
    b.lathe([[0.2, 0], [0.32, 0.22], [0.31, 0.38], [0.18, 0.5], [0, 0.52]], 0xffffff, { seg: 9 });
    return leaves(b, 5, 0.11, 0.76, 0.56, 0.4).build();
  },
  pumpkin(): Model {
    const b = new Builder();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.ball(0.3, 0xffffff, { at: [Math.cos(a) * 0.2, 0.32, Math.sin(a) * 0.2], scale: [0.95, 1.1, 0.95], seg: 6, rings: 4 }); }
    return leaves(b, 4, 0.2, 0.24, 0.62, 1.25).tube(0.05, 0.07, 0.18, 0x8fae5a, { at: [0.02, 0.7, 0], rot: [0, 0, -0.3], seg: 5, pat: 'fixed' }).build();
  },
  corn(): Model {
    const b = new Builder();
    b.tube(0.05, 0.08, 1.75, DARK, { at: [0, 0.87, 0], seg: 5, pat: 'fixed' });
    leaves(b, 4, 0.13, 0.75, 0.85, 0.75);
    for (const s of [-1, 1]) b.ball(0.16, 0xffffff, { at: [s * 0.15, 1.08 + s * 0.13, 0.08], scale: [0.85, 1.75, 0.85], rot: [0, 0, -s * 0.25], seg: 7, rings: 5 });
    return b.cone(0.12, 0.3, 0xf2dc9a, { at: [0, 1.85, 0], seg: 5, pat: 'fixed' }).build();
  },
  sunflower(): Model {
    const b = new Builder();
    b.tube(0.05, 0.08, 1.7, DARK, { at: [0, 0.85, 0], seg: 5, pat: 'fixed' });
    leaves(b, 3, 0.16, 0.7, 0.6, 1);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.ball(0.2, 0xffffff, { at: [Math.cos(a) * 0.36, 1.78 + Math.sin(a) * 0.33, 0.1 - Math.sin(a) * 0.1], scale: [1.05, 1.05, 0.35], seg: 5, rings: 3 }); }
    return b.ball(0.28, 0xa9785a, { at: [0, 1.78, 0.16], scale: [1, 1, 0.5], rot: [-0.3, 0, 0], seg: 8, rings: 5, pat: 'fixed' }).build();
  },
  wheat(): Model {
    const b = new Builder();
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, r = 0.1 + (i % 3) * 0.1, h = 0.75 + (i % 2) * 0.14, x = Math.cos(a) * r, z = Math.sin(a) * r;
      b.tube(0.022, 0.03, h, 0xe6d489, { at: [x, h / 2, z], seg: 4, pat: 'fixed' }).ball(0.095, 0xffffff, { at: [x * 1.15, h + 0.12, z * 1.15], scale: [0.85, 2.1, 0.85], seg: 5, rings: 3 });
    }
    return b.build();
  },
} as const;
export type Crop = 'carrot' | 'pumpkin' | 'corn' | 'sunflower' | 'wheat';
export const CROPS: readonly Crop[] = ['carrot', 'pumpkin', 'corn', 'sunflower', 'wheat'];
