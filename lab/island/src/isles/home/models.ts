/** Models of the home isle: the treehouse, the garden shed bits, and the shelf where made things stand. */
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';

/** A big friendly tree with a cabin in its crown. The ladder leans on the front. */
export function treehouse(): Builder {
  const b = new Builder(), bark = 0xb98a68;
  b.lathe([[1.25, 0], [0.85, 0.5], [0.7, 1.6], [0.8, 3]], bark, { seg: 12 });
  for (const [x, z, r] of [[-1.5, -0.7, 0.4], [1.6, -0.6, -0.4]] as const) b.pill(0.24, 1.6, bark, { at: [x * 0.7, 3.4, z], rot: [0, 0, r * 2], seg: 8 });
  // The crown sits behind and above the cabin, so that the door can be seen.
  for (const [x, y, z, r, c] of [[-2.1, 4.7, -0.9, 1.5, 0x63bd76], [2.1, 4.8, -1.0, 1.5, 0x7bcf80], [0, 6.6, -0.9, 1.75, 0x9ce08f], [-1.2, 5.9, -1.5, 1.4, 0x7bcf80], [1.3, 5.9, -1.5, 1.4, 0x63bd76]] as const) b.ball(r, c, { at: [x, y, z], seg: 13, rings: 8 });
  b.tube(1.95, 1.95, 0.22, PAL.wood, { at: [0, 2.95, 0.5], seg: 16 });
  b.box(2.3, 1.7, 1.9, 0.16, 0xffe3c2, { at: [0, 3.9, 0.3] });
  for (const s of [-1, 1]) b.box(1.7, 0.2, 2.5, 0.08, PAL.coral, { at: [s * 0.66, 5.05, 0.35], rot: [0, 0, -s * 0.6] });
  b.box(0.7, 1.15, 0.12, 0.28, 0x8d6f86, { at: [-0.45, 3.68, 1.26] });
  b.ball(0.32, 0xbfe6f7, { at: [0.55, 4.0, 1.24], scale: [1, 1, 0.3], seg: 12, pat: 'glow', color2: 0xffcf74 });
  for (const s of [-1, 1]) b.pill(0.07, 3.1, PAL.woodDark, { at: [-0.45 + s * 0.38, 1.5, 2.55], rot: [-0.2, 0, 0], seg: 6 });
  for (let i = 0; i < 6; i++) b.pill(0.055, 0.7, PAL.wood, { at: [-0.45, 0.35 + i * 0.5, 2.78 - i * 0.1], rot: [0, 0, Math.PI / 2], seg: 6 });
  // A swing under the right branch.
  for (const s of [-1, 1]) b.pill(0.03, 2.1, 0xf0dcb8, { at: [1.9 + s * 0.32, 2.0, 0.2], seg: 5 });
  b.box(0.95, 0.12, 0.4, 0.05, PAL.sun, { at: [1.9, 0.95, 0.2] });
  return b;
}

/** Vegetable rows for the bed that is not soft ground: cabbages, carrots, pumpkins. */
export function vegetables(): Builder {
  const b = new Builder();
  for (let i = 0; i < 4; i++) b.ball(0.32, 0x8fd693, { at: [i * 0.95, 0.24, 0], scale: [1.1, 0.8, 1.1], seg: 9 }).ball(0.2, 0xc4efb0, { at: [i * 0.95, 0.42, 0.05], seg: 8 });
  for (let i = 0; i < 4; i++) b.ball(0.36, PAL.orange, { at: [i * 0.95, 0.25, 1.1], scale: [1.15, 0.78, 1.15], seg: 10 }).tube(0.05, 0.07, 0.2, 0x7fae6a, { at: [i * 0.95, 0.56, 1.1], seg: 6 });
  return b;
}

/** Two open shelves with a striped awning, still empty: things that children made come here. */
export function shelf(): Builder {
  const b = new Builder();
  for (const x of [-2, 2]) b.box(0.24, 2.1, 0.9, 0.08, PAL.cream, { at: [x, 1.05, 0] });
  for (const y of [0.35, 1.2]) b.box(4.1, 0.16, 0.95, 0.06, PAL.wood, { at: [0, y, 0] });
  b.box(4.2, 1.8, 0.1, 0.05, 0xffe9d2, { at: [0, 1.15, -0.42] });
  for (let i = 0; i < 10; i++) b.box(0.48, 0.12, 1.5, 0.05, i % 2 ? PAL.cream : PAL.lilac, { at: [-2.16 + i * 0.48, 2.3, 0.1], rot: [0.28, 0, 0] });
  return b;
}
