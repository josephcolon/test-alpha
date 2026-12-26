/** Who lives in the snow: a penguin, a bear cub and a seal, beside the fox and the mouse from life/animals.ts. */
import '../../life/animals.ts';
import { defineFriend } from '../../life/friends.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';

const NOSE = 0x6b5160;

defineFriend('penguin', () => {
  const dark = 0x66719c, white = 0xffffff, b = new Builder(), h = new Builder();
  b.lathe([[0, 0.05], [0.4, 0.09], [0.6, 0.42], [0.54, 0.85], [0.34, 1.16], [0, 1.26]], dark, { seg: 16 });
  b.ball(0.5, white, { at: [0, 0.6, 0.17], scale: [0.95, 1.12, 0.92], seg: 14 });
  for (const s of [-1, 1]) {
    b.ball(0.32, dark, { at: [s * 0.58, 0.68, 0], scale: [0.32, 1.2, 0.75], rot: [0, 0, s * 0.32], seg: 9 });
    b.ball(0.2, PAL.orange, { at: [s * 0.22, 0.07, 0.28], scale: [1, 0.4, 1.4], seg: 9 });
  }
  b.ring(0.38, 0.11, PAL.sun, { at: [0, 1.06, 0.02], rot: [Math.PI / 2, 0, 0], seg: 14 }).box(0.2, 0.46, 0.1, 0.05, PAL.sun, { at: [0.22, 0.82, 0.5], rot: [-0.2, 0, 0.14] });
  h.ball(0.49, dark, { at: [0, 0.32, 0], scale: [1.04, 0.95, 1], seg: 16 });
  for (const s of [-1, 1]) h.ball(0.29, white, { at: [s * 0.18, 0.31, 0.24], scale: [0.9, 1, 0.8], seg: 12 }).ball(0.09, 0xffb3b8, { at: [s * 0.38, 0.17, 0.33], scale: [0.8, 0.6, 0.6], seg: 7 });
  h.cone(0.12, 0.3, PAL.orange, { at: [0, 0.24, 0.58], rot: [Math.PI / 2, 0, 0], scale: [1.2, 1, 0.8], seg: 9 });
  return { body: b, head: h, neck: 0.98, eyes: [0.22, 0.4, 0.44, 0.1], tall: 2.05, voice: 1.1, crown: 0.74 };
});

defineFriend('bearcub', () => {
  const coat = 0xfdf6ee, shade = 0xf0e2da, b = new Builder(), h = new Builder();
  b.lathe([[0, 0.04], [0.46, 0.08], [0.62, 0.44], [0.54, 0.88], [0.34, 1.12], [0, 1.22]], coat, { seg: 16 }).ball(0.42, 0xffffff, { at: [0, 0.58, 0.27], scale: [0.95, 1.1, 0.72], seg: 12 }).ball(0.15, coat, { at: [0, 0.4, -0.6], seg: 8 });
  for (const s of [-1, 1]) {
    b.ball(0.24, coat, { at: [s * 0.32, 0.13, 0.3], scale: [0.95, 0.65, 1.3], seg: 10 }).ball(0.1, 0xffc2cc, { at: [s * 0.32, 0.14, 0.58], scale: [1, 1, 0.4], seg: 7 });
    b.pill(0.15, 0.24, coat, { at: [s * 0.56, 0.74, 0.14], rot: [-0.7, 0, s * 0.5], seg: 8 });
  }
  b.ring(0.39, 0.12, 0x8fd2f5, { at: [0, 1.04, 0.03], rot: [Math.PI / 2, 0, 0], seg: 14 }).box(0.22, 0.44, 0.1, 0.05, 0x8fd2f5, { at: [-0.24, 0.8, 0.5], rot: [-0.2, 0, -0.14] });
  h.ball(0.54, coat, { at: [0, 0.32, 0], scale: [1.08, 0.94, 0.98], seg: 16 }).ball(0.25, shade, { at: [0, 0.18, 0.42], scale: [1.2, 0.85, 0.85], seg: 12 }).ball(0.09, NOSE, { at: [0, 0.27, 0.63], scale: [1.35, 0.9, 0.7], seg: 8 });
  for (const s of [-1, 1]) h.ball(0.17, coat, { at: [s * 0.4, 0.7, -0.04], scale: [1, 1, 0.7], seg: 10 }).ball(0.1, 0xffc2cc, { at: [s * 0.4, 0.7, 0.07], scale: [1, 1, 0.5], seg: 8 }).ball(0.1, 0xffb9bd, { at: [s * 0.42, 0.17, 0.33], scale: [0.8, 0.6, 0.6], seg: 7 });
  return { body: b, head: h, neck: 1, eyes: [0.24, 0.4, 0.46, 0.1], tall: 2.15, voice: 0.85, crown: 0.76 };
});

defineFriend('seal', () => {
  const coat = 0xb4bfdc, belly = 0xe9effb, b = new Builder(), h = new Builder();
  // Chest up, tail along the ice behind it.
  b.lathe([[0, 0], [0.46, 0.06], [0.56, 0.38], [0.44, 0.8], [0.3, 1.04], [0, 1.12]], coat, { seg: 16 }).ball(0.42, belly, { at: [0, 0.5, 0.22], scale: [0.95, 1.15, 0.8], seg: 12 });
  b.ball(0.5, coat, { at: [0, 0.3, -0.5], scale: [0.92, 0.62, 1.35], seg: 12 }).ball(0.26, coat, { at: [0, 0.16, -1.12], scale: [0.8, 0.6, 1.4], seg: 9 });
  for (const s of [-1, 1]) b.ball(0.24, 0x9aa6c9, { at: [s * 0.2, 0.12, -1.48], scale: [0.62, 0.3, 1.15], rot: [0, s * 0.55, 0], seg: 8 }).ball(0.27, 0x9aa6c9, { at: [s * 0.55, 0.12, 0.22], scale: [1.25, 0.32, 0.7], rot: [0, s * 0.3, -s * 0.12], seg: 8 });
  for (const [x, y, z] of [[0.36, 0.66, -0.26], [-0.32, 0.72, -0.24], [0.1, 0.52, -0.92], [-0.26, 0.46, -0.72]] as const) b.ball(0.09, 0x9aa6c9, { at: [x, y, z], seg: 6 });
  h.ball(0.47, coat, { at: [0, 0.3, 0.02], scale: [1.06, 0.92, 1], seg: 16 });
  for (const s of [-1, 1]) {
    h.ball(0.2, belly, { at: [s * 0.14, 0.17, 0.4], scale: [1, 0.82, 0.8], seg: 10 }).ball(0.09, 0xffb3c0, { at: [s * 0.39, 0.16, 0.3], scale: [0.8, 0.6, 0.6], seg: 7 });
    for (let i = 0; i < 2; i++) h.pill(0.012, 0.22, 0xffffff, { at: [s * 0.38, 0.2 - i * 0.08, 0.5], rot: [0, 0, s * (1.45 + i * 0.28)], seg: 4 });
  }
  h.ball(0.085, NOSE, { at: [0, 0.27, 0.56], scale: [1.35, 0.9, 0.7], seg: 8 });
  return { body: b, head: h, neck: 0.92, eyes: [0.23, 0.4, 0.4, 0.115], tall: 1.9, voice: 0.95, crown: 0.7 };
});
