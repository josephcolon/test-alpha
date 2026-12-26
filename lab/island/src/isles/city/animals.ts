/** Three neighbours who only live in the city: an elephant calf, a raccoon and a pigeon with a bow tie. */
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { defineFriend, type Look } from '../../life/friends.ts';

defineFriend('elephant', (): Look => {
  const c = 0xb9c6e6, light = 0xdbe4f6, ear = 0xffc3d4, b = new Builder(), h = new Builder();
  b.ball(0.7, c, { at: [0, 0.78, -0.04], scale: [1, 0.96, 1.06], seg: 13 }).ball(0.48, light, { at: [0, 0.68, 0.26], scale: [1, 1.05, 0.72], seg: 12 });
  for (const s of [-1, 1]) for (const z of [0.3, -0.36]) {
    b.tube(0.23, 0.26, 0.5, c, { at: [s * 0.36, 0.25, z], seg: 10 });
    b.ball(0.2, light, { at: [s * 0.36, 0.06, z + 0.13], scale: [1, 0.5, 0.7], seg: 8, rings: 4 });
  }
  b.pill(0.05, 0.3, c, { at: [0, 0.78, -0.82], rot: [0.5, 0, 0], seg: 6 }).ball(0.1, 0x8fa0cc, { at: [0, 0.6, -0.92], seg: 6 });
  b.ring(0.42, 0.1, PAL.sun, { at: [0, 1.28, 0.12], rot: [Math.PI / 2 - 0.2, 0, 0], seg: 11 });
  h.ball(0.56, c, { at: [0, 0.32, 0.06], scale: [1.05, 0.96, 0.98], seg: 13 });
  // Ears like two big petals: they make the calf from any side.
  for (const s of [-1, 1]) {
    h.ball(0.44, c, { at: [s * 0.74, 0.4, -0.1], rot: [0, -s * 0.35, 0], scale: [1, 1.1, 0.24], seg: 11 });
    h.ball(0.32, ear, { at: [s * 0.76, 0.38, -0.02], rot: [0, -s * 0.35, 0], scale: [1, 1.1, 0.22], seg: 12 });
    h.ball(0.1, ear, { at: [s * 0.34, 0.12, 0.48], scale: [0.9, 0.6, 0.5], seg: 7 });
  }
  // The trunk goes down and curls up at its end.
  for (let i = 0; i < 6; i++) {
    const a = i / 5;
    h.ball(0.19 - a * 0.06, c, { at: [0, 0.16 - Math.sin(a * 2.4) * 0.36, 0.56 + a * 0.52], seg: 9 });
  }
  return { body: b, head: h, neck: 1.18, eyes: [0.25, 0.4, 0.55, 0.105], tall: 2.35, voice: 0.72, crown: 0.86 };
});

defineFriend('raccoon', (): Look => {
  const c = 0xb7b0c4, dark = 0x756b8c, w = 0xfdf6ee, b = new Builder(), h = new Builder();
  b.lathe([[0, 0.04], [0.42, 0.08], [0.55, 0.42], [0.47, 0.84], [0.32, 1.1], [0, 1.2]], c, { seg: 11 }).ball(0.4, w, { at: [0, 0.58, 0.22], scale: [0.9, 1.15, 0.76], seg: 12 });
  for (const s of [-1, 1]) {
    b.ball(0.2, dark, { at: [s * 0.26, 0.1, 0.24], scale: [0.9, 0.5, 1.4], seg: 9 });
    b.pill(0.115, 0.22, dark, { at: [s * 0.48, 0.74, 0.16], rot: [-0.75, 0, s * 0.45], seg: 7 });
  }
  b.ring(0.35, 0.1, PAL.mint, { at: [0, 1.02, 0.03], rot: [Math.PI / 2, 0, 0], seg: 11 });
  for (let i = 0; i < 6; i++) b.ball(0.24 - Math.abs(i - 2.4) * 0.02, i % 2 ? dark : c, { at: [0.08 + i * 0.03, 0.26 + i * 0.17, -0.6 - Math.sin(i * 0.6) * 0.24], scale: [1, 0.72, 1], seg: 9 });
  h.ball(0.48, c, { at: [0, 0.32, 0], scale: [1.12, 0.92, 0.98], seg: 13 });
  for (const s of [-1, 1]) {
    h.ball(0.2, dark, { at: [s * 0.25, 0.36, 0.36], rot: [0, s * 0.4, -s * 0.4], scale: [1.3, 0.85, 0.5], seg: 10 });
    h.ball(0.13, w, { at: [s * 0.24, 0.56, 0.32], rot: [0, 0, s * 0.35], scale: [1.4, 0.5, 0.5], seg: 8 });
    h.ball(0.17, c, { at: [s * 0.36, 0.74, -0.04], scale: [1, 1.1, 0.6], seg: 9 }).ball(0.1, 0xffc3d4, { at: [s * 0.36, 0.74, 0.05], scale: [1, 1.1, 0.5], seg: 7 });
  }
  h.ball(0.2, w, { at: [0, 0.18, 0.42], scale: [1.2, 0.85, 0.9], seg: 11 }).ball(0.078, 0x5b4a5a, { at: [0, 0.27, 0.6], scale: [1.3, 0.9, 0.8], seg: 8 });
  return { body: b, head: h, neck: 0.98, eyes: [0.24, 0.39, 0.45, 0.1], tall: 2.15, voice: 1.4, crown: 0.72 };
});

defineFriend('pigeon', (): Look => {
  const c = 0xa9bde8, light = 0xe6ecfb, neck = 0x9fdcc6, b = new Builder(), h = new Builder();
  b.lathe([[0, 0.12], [0.34, 0.16], [0.56, 0.46], [0.5, 0.84], [0.3, 1.1], [0, 1.18]], c, { seg: 11 }).ball(0.46, light, { at: [0, 0.6, 0.16], scale: [0.94, 1, 0.92], seg: 13 });
  b.ball(0.24, 0x8ba2d6, { at: [0, 0.34, -0.58], rot: [0.5, 0, 0], scale: [1, 0.35, 1.6], seg: 8 }).ring(0.34, 0.12, neck, { at: [0, 0.98, 0.02], rot: [Math.PI / 2, 0, 0], seg: 11 });
  for (const s of [-1, 1]) {
    b.ball(0.34, 0x8ba2d6, { at: [s * 0.5, 0.64, -0.04], rot: [0.25, 0, s * 0.2], scale: [0.32, 1.05, 0.95], seg: 9 });
    b.ball(0.15, PAL.coral, { at: [s * 0.2, 0.07, 0.24], scale: [1, 0.4, 1.5], seg: 8 }).tube(0.045, 0.045, 0.2, PAL.coral, { at: [s * 0.2, 0.16, 0.1], seg: 6 });
    b.cone(0.16, 0.28, PAL.berry, { at: [s * 0.17, 0.92, 0.42], rot: [0, 0, s * (Math.PI / 2)], scale: [1, 1, 0.5], seg: 7 });
  }
  b.ball(0.09, PAL.sun, { at: [0, 0.92, 0.46], seg: 7 });
  h.ball(0.45, c, { at: [0, 0.32, 0], scale: [1, 0.98, 1], seg: 13 }).ball(0.15, 0xffb866, { at: [0, 0.24, 0.5], scale: [0.8, 0.7, 1.3], seg: 9 }).ball(0.09, 0xfffaf0, { at: [0, 0.34, 0.46], scale: [1.3, 0.7, 0.8], seg: 7 });
  for (const s of [-1, 1]) h.ball(0.085, 0xffb8c8, { at: [s * 0.36, 0.17, 0.3], scale: [0.8, 0.6, 0.6], seg: 7 });
  return { body: b, head: h, neck: 0.96, eyes: [0.25, 0.4, 0.37, 0.105], tall: 2.0, voice: 1.1, crown: 0.72 };
});
