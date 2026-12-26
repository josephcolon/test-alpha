/** The five who hatch at home, their eggs, and the nest. About 1.1 units tall when they are grown. */
import { PAL } from '../../render/palette.ts';
import { Builder, type PatternId } from '../../render/toy.ts';
import { shapeOf, type Shape } from './pool.ts';

export type PetId = 'duck' | 'turtle' | 'penguin' | 'dragon' | 'owl';
export const PETS: readonly PetId[] = ['duck', 'dragon', 'turtle', 'penguin', 'owl'];

const eyes = (b: Builder, x: number, y: number, z: number, r = 0.065): void => {
  for (const s of [-1, 1]) b.ball(r, PAL.ink, { at: [s * x, y, z], scale: [1, 1.25, 0.6], seg: 6, rings: 4 }).ball(r * 0.36, 0xffffff, { at: [s * x + r * 0.3, y + r * 0.45, z + r * 0.52], seg: 4, rings: 3 }).ball(r * 1.15, 0xffb3b8, { at: [s * (x + 0.1), y - 0.13, z - 0.05], scale: [1, 0.6, 0.5], seg: 5, rings: 3 });
};

const MAKE: Record<PetId, (b: Builder) => void> = {
  duck: (b) => {
    const c = 0xffd95e;
    b.ball(0.36, c, { at: [0, 0.4, 0], scale: [1, 0.9, 1.2], seg: 10, rings: 7 }).cone(0.14, 0.24, c, { at: [0, 0.55, -0.45], rot: [-0.9, 0, 0], seg: 6 }).ball(0.3, c, { at: [0, 0.86, 0.16], seg: 10, rings: 7 });
    b.ball(0.13, 0xffa24f, { at: [0, 0.8, 0.46], scale: [1.25, 0.5, 1], seg: 7, rings: 4 }).cone(0.05, 0.16, c, { at: [0, 1.2, 0.1], rot: [-0.3, 0, 0], seg: 5 });
    for (const s of [-1, 1]) b.ball(0.2, 0xffcb45, { at: [s * 0.35, 0.44, -0.04], scale: [0.35, 0.75, 1.15], seg: 7, rings: 4 }).ball(0.12, 0xffa24f, { at: [s * 0.16, 0.05, 0.1], scale: [1, 0.4, 1.4], seg: 6, rings: 3 });
    eyes(b, 0.15, 0.92, 0.4);
  },
  dragon: (b) => {
    const c = 0x8fdca0, l = 0xfff1c9;
    b.ball(0.35, c, { at: [0, 0.42, 0], scale: [1, 1.05, 1], seg: 10, rings: 7 }).ball(0.26, l, { at: [0, 0.38, 0.17], scale: [0.9, 1.05, 0.8], seg: 8, rings: 5 }).ball(0.33, c, { at: [0, 0.95, 0.08], scale: [1.08, 0.92, 1], seg: 10, rings: 7 }).ball(0.2, l, { at: [0, 0.86, 0.32], scale: [1.2, 0.7, 0.8], seg: 8, rings: 5 });
    b.cone(0.18, 0.6, c, { at: [0, 0.22, -0.5], rot: [-1.35, 0, 0], seg: 7 });
    for (let i = 0; i < 4; i++) b.cone(0.09, 0.17, 0xffa7c4, { at: [0, 1.28 - i * 0.24, -0.1 - Math.sin(i * 0.9 + 0.3) * 0.26], rot: [-0.5 - i * 0.25, 0, 0], seg: 5 });
    for (const s of [-1, 1]) b.ball(0.22, 0xffc3d8, { at: [s * 0.42, 0.62, -0.18], rot: [0, s * 0.5, s * 0.5], scale: [1.1, 0.7, 0.2], seg: 7, rings: 4 }).ball(0.13, c, { at: [s * 0.18, 0.08, 0.12], scale: [1, 0.6, 1.3], seg: 6, rings: 4 }).cone(0.05, 0.14, l, { at: [s * 0.16, 1.28, 0.05], seg: 5 });
    eyes(b, 0.16, 1.02, 0.36, 0.07);
  },
  turtle: (b) => {
    const c = 0xa8dc8f;
    b.ball(0.46, 0x7cc3ea, { at: [0, 0.36, -0.06], scale: [1, 0.78, 1.1], seg: 11, rings: 7, pat: 'dots', color2: 0xbfe6f7 }).ball(0.46, 0xfff1c9, { at: [0, 0.27, -0.04], scale: [0.98, 0.4, 1.08], seg: 10, rings: 4 }).ball(0.27, c, { at: [0, 0.62, 0.5], seg: 10, rings: 7 });
    for (const s of [-1, 1]) for (const z of [-0.32, 0.26]) b.ball(0.14, c, { at: [s * 0.32, 0.1, z], scale: [1, 0.75, 1.2], seg: 6, rings: 4 });
    b.cone(0.07, 0.2, c, { at: [0, 0.2, -0.6], rot: [-1.6, 0, 0], seg: 5 });
    eyes(b, 0.13, 0.69, 0.71);
  },
  penguin: (b) => {
    const c = 0x6b7fc0;
    b.ball(0.36, c, { at: [0, 0.48, 0], scale: [1, 1.25, 0.95], seg: 10, rings: 7 }).ball(0.29, 0xffffff, { at: [0, 0.43, 0.13], scale: [0.95, 1.2, 0.82], seg: 9, rings: 6 }).ball(0.29, c, { at: [0, 0.98, 0.02], seg: 10, rings: 7 });
    for (const s of [-1, 1]) b.ball(0.17, 0xffffff, { at: [s * 0.11, 0.95, 0.17], scale: [0.95, 1.05, 0.75], seg: 7, rings: 5 }).ball(0.2, c, { at: [s * 0.37, 0.5, 0], rot: [0, 0, s * 0.35], scale: [0.3, 1.15, 0.7], seg: 6, rings: 4 }).ball(0.12, 0xffa24f, { at: [s * 0.15, 0.05, 0.14], scale: [1, 0.4, 1.4], seg: 6, rings: 3 });
    b.cone(0.075, 0.17, 0xffa24f, { at: [0, 0.89, 0.36], rot: [1.5, 0, 0], seg: 6 }).ring(0.25, 0.07, 0xff8a7a, { at: [0, 0.76, 0.03], rot: [Math.PI / 2, 0, 0], seg: 10 });
    eyes(b, 0.12, 1.0, 0.29);
  },
  owl: (b) => {
    const c = 0xc9b0f0, l = 0xfff3e4;
    b.ball(0.4, c, { at: [0, 0.48, 0], scale: [1, 1.12, 0.92], seg: 10, rings: 7 }).ball(0.29, l, { at: [0, 0.4, 0.16], scale: [0.95, 1.1, 0.8], seg: 9, rings: 6, pat: 'waves', color2: 0xe8d4f4 }).ball(0.36, c, { at: [0, 0.92, 0.02], scale: [1.08, 0.85, 0.95], seg: 10, rings: 7 });
    for (const s of [-1, 1]) b.ball(0.18, l, { at: [s * 0.15, 0.94, 0.24], scale: [1, 1, 0.5], seg: 9, rings: 5 }).cone(0.1, 0.24, c, { at: [s * 0.24, 1.24, 0], rot: [0, 0, -s * 0.35], seg: 5 }).ball(0.22, 0xb397e2, { at: [s * 0.38, 0.5, -0.04], scale: [0.35, 1.05, 0.8], seg: 7, rings: 4 }).ball(0.1, 0xffc24f, { at: [s * 0.14, 0.05, 0.16], scale: [1, 0.5, 1.3], seg: 5, rings: 3 });
    b.cone(0.06, 0.14, 0xffc24f, { at: [0, 0.84, 0.36], rot: [2.2, 0, 0], seg: 5 });
    eyes(b, 0.15, 0.95, 0.33, 0.08);
  },
};
export const petShape = (id: PetId): Shape => { const b = new Builder(); MAKE[id](b); return shapeOf(b.build()); };

const EGG: Record<PetId, readonly [number, PatternId, number]> = {
  duck: [0xfff0b8, 'dots', 0xffcf5a], dragon: [0xc9f0cf, 'stars', 0xff9fc4], turtle: [0xcfeafa, 'waves', 0x7cc3ea], penguin: [0xffffff, 'stripes', 0x9db0e8], owl: [0xe9dcfb, 'checks', 0xfff6ff],
};
/** Every egg already shows a little of who is inside. */
export const eggShape = (id: PetId): Shape => {
  const [c, pat, color2] = EGG[id];
  return shapeOf(new Builder().ball(0.5, c, { at: [0, 0.6, 0], scale: [1, 1.24, 1], seg: 14, rings: 10, pat, color2 }).build());
};
export function nest(): Builder {
  const b = new Builder();
  for (let i = 0; i < 3; i++) b.ring(0.95 - i * 0.06, 0.2, [0xd8a873, 0xe8bd86, 0xf0cd9a][i]!, { at: [0, 0.14 + i * 0.2, 0], rot: [Math.PI / 2, 0, i], seg: 14 });
  b.ball(0.85, 0xffc3d8, { at: [0, 0.18, 0], scale: [1, 0.35, 1], seg: 12, rings: 5 });
  // A little roof of leaves keeps the sun off.
  for (const s of [-1, 1]) b.tube(0.07, 0.09, 2.2, PAL.woodDark, { at: [s * 1.15, 1.1, -0.65], seg: 6 });
  for (let i = 0; i < 5; i++) b.ball(0.5, i % 2 ? 0x8fd07a : 0x74bb68, { at: [-1.1 + i * 0.55, 2.25 + Math.sin(i * 0.78) * 0.18, -0.65], scale: [1, 0.5, 0.9], seg: 8, rings: 5 });
  return b;
}
