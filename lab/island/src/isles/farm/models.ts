/** The water wheel. */
import { PAL } from '../../render/palette.ts';
import { Builder, type Model } from '../../render/toy.ts';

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
