/** The cow and the pig, built like the other neighbours of life/animals.ts. */
import '../../life/animals.ts';
import { defineFriend } from '../../life/friends.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';

const PINK = 0xffb9c4, DEEP = 0xf596aa;

defineFriend('cow', () => {
  const coat = 0xfffaf2, patch = 0xc99a7c, b = new Builder(), h = new Builder();
  b.lathe([[0, 0.05], [0.52, 0.09], [0.68, 0.48], [0.6, 0.94], [0.4, 1.24], [0, 1.34]], coat, { seg: 16 });
  b.ball(0.36, patch, { at: [0.4, 0.82, -0.16], scale: [0.72, 1.05, 0.95], seg: 10 }).ball(0.3, patch, { at: [-0.42, 0.52, -0.2], scale: [0.7, 0.95, 0.95], seg: 10 });
  b.ball(0.36, PINK, { at: [0, 0.4, 0.4], scale: [1, 0.86, 0.62], seg: 12 });
  for (const s of [-1, 1]) {
    b.ball(0.23, 0x8a7074, { at: [s * 0.31, 0.11, 0.3], scale: [0.9, 0.5, 1.2], seg: 9 }).pill(0.14, 0.26, coat, { at: [s * 0.58, 0.8, 0.16], rot: [-0.7, 0, s * 0.45], seg: 8 });
  }
  for (let i = 0; i < 4; i++) b.ball(0.07, i === 3 ? patch : coat, { at: [0.1 + i * 0.05, 0.5 + i * 0.13, -0.68 - i * 0.04], scale: i === 3 ? 1.9 : 1, seg: 6 });
  b.ring(0.42, 0.09, PAL.coral, { at: [0, 1.13, 0.03], rot: [Math.PI / 2, 0, 0], seg: 14 }).ball(0.15, PAL.sun, { at: [0, 0.98, 0.5], scale: [1, 1.1, 0.9], seg: 9 });
  h.ball(0.52, coat, { at: [0, 0.36, 0], scale: [1, 1, 0.96], seg: 16 }).ball(0.34, PINK, { at: [0, 0.14, 0.38], scale: [1.32, 0.8, 0.82], seg: 14 });
  h.ball(0.27, patch, { at: [0.27, 0.52, 0.24], scale: [0.95, 1.05, 0.75], seg: 10 });
  for (const s of [-1, 1]) {
    h.ball(0.055, DEEP, { at: [s * 0.16, 0.19, 0.64], scale: [0.9, 1.2, 0.5], seg: 6 });
    h.ball(0.2, s > 0 ? patch : coat, { at: [s * 0.58, 0.5, -0.04], scale: [1.35, 0.6, 0.6], rot: [0, 0, -s * 0.25], seg: 8 });
    h.cone(0.1, 0.26, 0xf0dcc0, { at: [s * 0.27, 0.9, -0.02], rot: [0, 0, -s * 0.35], seg: 8 });
  }
  return { body: b, head: h, neck: 1.06, eyes: [0.24, 0.48, 0.46, 0.105], tall: 2.35, voice: 0.62, crown: 0.84 };
});

defineFriend('pig', () => {
  const b = new Builder(), h = new Builder();
  b.lathe([[0, 0.04], [0.52, 0.08], [0.68, 0.42], [0.57, 0.84], [0.36, 1.08], [0, 1.16]], PINK, { seg: 16 });
  b.ball(0.44, 0xffd6da, { at: [0, 0.52, 0.28], scale: [0.95, 1.05, 0.7], seg: 12 });
  for (const s of [-1, 1]) b.ball(0.21, DEEP, { at: [s * 0.3, 0.1, 0.28], scale: [0.9, 0.52, 1.25], seg: 9 }).pill(0.13, 0.2, PINK, { at: [s * 0.57, 0.7, 0.16], rot: [-0.75, 0, s * 0.5], seg: 7 });
  // A curl for a tail.
  for (let i = 0; i < 6; i++) b.ball(0.055, DEEP, { at: [Math.cos(i * 1.2) * 0.1, 0.52 + Math.sin(i * 1.2) * 0.1, -0.66 - i * 0.03], seg: 5 });
  b.ring(0.37, 0.1, PAL.leaf, { at: [0, 0.99, 0.03], rot: [Math.PI / 2, 0, 0], seg: 14 });
  h.ball(0.52, PINK, { at: [0, 0.32, 0], scale: [1.08, 0.94, 0.98], seg: 16 });
  h.tube(0.21, 0.23, 0.2, DEEP, { at: [0, 0.22, 0.53], rot: [Math.PI / 2, 0, 0], scale: [1.15, 1, 0.86], seg: 14 });
  for (const s of [-1, 1]) {
    h.ball(0.045, 0xc9677f, { at: [s * 0.085, 0.22, 0.635], scale: [0.8, 1.2, 0.4], seg: 6 }).ball(0.09, 0xff9fae, { at: [s * 0.4, 0.15, 0.34], scale: [0.8, 0.6, 0.6], seg: 7 });
    h.cone(0.2, 0.34, DEEP, { at: [s * 0.34, 0.76, 0.1], rot: [0.55, 0, -s * 0.35], scale: [1, 1, 0.45], seg: 8 });
  }
  return { body: b, head: h, neck: 0.98, eyes: [0.24, 0.43, 0.45, 0.1], tall: 2.15, voice: 0.8, crown: 0.72 };
});
