/** Models of the farm. */
import { PAL } from '../../render/palette.ts';
import { Builder, type Model } from '../../render/toy.ts';

/** A round bale of straw lying on its side; its middle is the middle of the body. */
export function bale(): Model {
  const b = new Builder();
  b.lathe([[0, -0.62], [0.62, -0.6], [0.72, -0.5], [0.74, 0], [0.72, 0.5], [0.62, 0.6], [0, 0.62]], 0xf3d27a, { rot: [0, 0, Math.PI / 2], seg: 14 });
  for (const x of [-0.3, 0.3]) b.ring(0.745, 0.035, 0xd9ad55, { at: [x, 0, 0], rot: [0, Math.PI / 2, 0], seg: 16 });
  for (const s of [-1, 1]) for (const r of [0.22, 0.44]) b.ring(r, 0.03, 0xdfb65f, { at: [s * 0.62, 0, 0], rot: [0, Math.PI / 2, 0], seg: 12 });
  return b.build();
}

/** The wheel of the watermill, turning round x. */
export function millWheel(): Model {
  const b = new Builder(), r = 1.75;
  b.tube(0.28, 0.28, 1.1, PAL.woodDark, { rot: [0, 0, Math.PI / 2], seg: 10 });
  for (const x of [-0.42, 0.42]) b.ring(r, 0.11, PAL.wood, { at: [x, 0, 0], rot: [0, Math.PI / 2, 0], seg: 22 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, y = Math.cos(a), z = Math.sin(a);
    b.box(0.14, r * 1.02, 0.14, 0.05, PAL.woodDark, { at: [0, (y * r) / 2, (z * r) / 2], rot: [a, 0, 0] });
    b.box(1.02, 0.5, 0.1, 0.04, i % 2 ? PAL.sun : PAL.wood, { at: [0, y * r, z * r], rot: [a, 0, 0] });
  }
  return b.build();
}

/** A row of tall corn, or of sunflowers, `n` plants long. */
export function crop(n: number, sun: boolean): Builder {
  const b = new Builder();
  for (let i = 0; i < n; i++) {
    const x = i * 1.05, h = 1.7 + (i % 3) * 0.16;
    b.tube(0.05, 0.08, h, 0x7cbf6c, { at: [x, h / 2, 0], seg: 5 });
    for (const s of [-1, 1]) b.ball(0.3, 0x96d47c, { at: [x + s * 0.24, h * 0.45 + s * 0.12, 0], scale: [1, 0.22, 0.5], rot: [0, 0, s * 0.5], seg: 6, rings: 4 });
    if (sun) {
      for (let k = 0; k < 9; k++) b.ball(0.17, PAL.sun, { at: [x + Math.cos(k * 0.698) * 0.36, h + Math.sin(k * 0.698) * 0.36, 0.1], scale: [1.2, 1.2, 0.4], seg: 6, rings: 4 });
      b.ball(0.27, 0xa9785a, { at: [x, h, 0.14], scale: [1, 1, 0.5], seg: 10, rings: 6 });
    } else b.pill(0.13, 0.34, 0xffd766, { at: [x + 0.12, h * 0.75, 0.12], rot: [0, 0, -0.3], seg: 7 });
  }
  return b;
}
