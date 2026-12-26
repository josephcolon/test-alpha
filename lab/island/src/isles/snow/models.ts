/** Models of the snow isle. */
import { PAL } from '../../render/palette.ts';
import { Builder, type Model } from '../../render/toy.ts';

/** A snowball big enough to roll about, faintly blue below. */
export function snowball(): Model {
  const b = new Builder();
  b.ball(0.7, 0xffffff, { seg: 14 });
  for (const [x, y, z] of [[0.3, 0.5, 0.36], [-0.44, 0.1, 0.5], [0.4, -0.4, -0.4], [-0.3, -0.42, 0.44], [-0.4, 0.4, -0.4]] as const) b.ball(0.16, 0xdce8fb, { at: [x, y, z], seg: 6, rings: 4 });
  return b.build();
}

/** The ice of the lake: a pale oval with a snowy rim and a few long skating curves. */
export function ice(rx: number, rz: number): Builder {
  const b = new Builder();
  b.tube(1, 1, 0.06, 0xbfe4f7, { scale: [rx, 1, rz], seg: 40 });
  b.tube(1, 1, 0.07, 0xd3eefb, { at: [-rx * 0.12, 0, -rz * 0.1], scale: [rx * 0.76, 1, rz * 0.72], seg: 36 });
  for (const [x, z, r, a] of [[-2.4, 0.6, 1.6, 0.4], [1.8, -0.8, 2.1, 2.2], [2.6, 1.2, 1.1, 4]] as const) b.ring(r, 0.035, 0xf4fbff, { at: [x, 0.035, z], rot: [Math.PI / 2, 0, a], arc: 3.6, seg: 20 });
  return b;
}

/** A snow figure with a scarf and a bucket hat; friendly, no carrot longer than a thumb. */
export function snowFriend(): Builder {
  const b = new Builder();
  b.ball(0.85, 0xffffff, { at: [0, 0.7, 0], seg: 16 }).ball(0.62, 0xffffff, { at: [0, 1.75, 0], seg: 14 }).ball(0.48, 0xffffff, { at: [0, 2.6, 0], seg: 14 });
  b.ring(0.47, 0.12, PAL.coral, { at: [0, 2.18, 0], rot: [Math.PI / 2, 0, 0], seg: 16 }).box(0.22, 0.6, 0.12, 0.05, PAL.coral, { at: [0.24, 1.9, 0.56], rot: [-0.15, 0, 0.1] });
  b.cone(0.1, 0.36, PAL.orange, { at: [0, 2.58, 0.6], rot: [Math.PI / 2, 0, 0], seg: 8 });
  b.tube(0.3, 0.38, 0.46, PAL.sky, { at: [0.06, 3.14, -0.02], rot: [0, 0, -0.14], seg: 12 });
  b.eye(0.075, [-0.17, 2.72, 0.44]).eye(0.075, [0.17, 2.72, 0.44]);
  for (const y of [1.55, 1.9]) b.ball(0.07, PAL.tyre, { at: [0, y, 0.6], seg: 7 });
  for (const s of [-1, 1]) b.pill(0.05, 0.8, PAL.woodDark, { at: [s * 0.86, 1.95, 0], rot: [0, 0, -s * 1.0], seg: 5 });
  return b;
}

/** The warm spring: a ring of round stones with turquoise water. */
export function spring(): Builder {
  const b = new Builder();
  b.tube(1.9, 1.9, 0.3, 0x8fe3e0, { at: [0, 0.2, 0], seg: 24 });
  for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2; b.ball(0.46 + (i % 3) * 0.07, i % 2 ? 0xdcd2e6 : 0xcfc6d4, { at: [Math.cos(a) * 2.05, 0.22, Math.sin(a) * 2.05], scale: [1, 0.8, 1], seg: 9, rings: 6 }).ball(0.34, 0xffffff, { at: [Math.cos(a) * 2.1, 0.5, Math.sin(a) * 2.1], scale: [1, 0.4, 1], seg: 8, rings: 4 }); }
  return b;
}
