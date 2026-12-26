/**
 * More neighbours: sheep, goose, fox, cat, dog, mouse. Import this module where one of them lives.
 * About 1.9 units tall, eyes and nose big enough to be read from the usual camera.
 */
import { PAL } from '../render/palette.ts';
import { Builder } from '../render/toy.ts';
import { defineFriend, type Look } from './friends.ts';

interface Fur { coat: number; belly: number; scarf: number; dark?: number }

/** Body with belly, paws, arms, a tail and something round the neck. */
function body(f: Fur, tail: (b: Builder) => void): Builder {
  const b = new Builder();
  b.lathe([[0, 0.04], [0.42, 0.08], [0.55, 0.42], [0.47, 0.84], [0.32, 1.1], [0, 1.2]], f.coat, { seg: 14 });
  b.ball(0.4, f.belly, { at: [0, 0.58, 0.22], scale: [0.9, 1.15, 0.76], seg: 12 });
  for (const s of [-1, 1]) {
    b.ball(0.2, f.dark ?? f.coat, { at: [s * 0.26, 0.1, 0.24], scale: [0.9, 0.5, 1.4], seg: 9 });
    b.pill(0.115, 0.22, f.coat, { at: [s * 0.48, 0.74, 0.16], rot: [-0.75, 0, s * 0.45], seg: 7 });
  }
  b.ring(0.35, 0.1, f.scarf, { at: [0, 1.02, 0.03], rot: [Math.PI / 2, 0, 0], seg: 14 });
  tail(b);
  return b;
}

/** A round head with a snout; ears are up to you. */
function head(f: Fur, nose: number, snout: number): Builder {
  const h = new Builder();
  h.ball(0.48, f.coat, { at: [0, 0.32, 0], scale: [1.08, 0.94, 0.98], seg: 16 });
  h.ball(snout, f.belly, { at: [0, 0.2, 0.36], scale: [1.25, 0.85, 0.9], seg: 12 });
  h.ball(0.075, nose, { at: [0, 0.31, 0.38 + snout * 0.82], scale: [1.35, 0.9, 0.8], seg: 8 });
  for (const s of [-1, 1]) h.ball(0.09, 0xffb3a8, { at: [s * 0.36, 0.16, 0.36], scale: [0.8, 0.6, 0.6], seg: 7 });
  return h;
}

const EYES = [0.24, 0.4, 0.42, 0.1] as const;

defineFriend('fox', (): Look => {
  const f: Fur = { coat: 0xf5a568, belly: 0xfff4e6, scarf: 0x7cc3ea, dark: 0x8a6a72 };
  const b = body(f, (t) => t.ball(0.3, f.coat, { at: [0.12, 0.44, -0.72], scale: [0.85, 0.85, 1.5], rot: [0.5, 0.2, 0], seg: 10 }).ball(0.2, f.belly, { at: [0.2, 0.72, -1.08], scale: [0.9, 0.9, 1.2], seg: 9 }));
  const h = head(f, 0x5b4a5a, 0.24);
  for (const s of [-1, 1]) h.cone(0.2, 0.44, f.coat, { at: [s * 0.3, 0.82, -0.04], rot: [0, 0, -s * 0.25], scale: [1, 1, 0.6], seg: 9 }).cone(0.12, 0.28, 0xffe0cf, { at: [s * 0.3, 0.79, 0.05], rot: [0, 0, -s * 0.25], scale: [1, 1, 0.5], seg: 8 });
  return { body: b, head: h, neck: 0.98, eyes: EYES, tall: 2.2, voice: 1.3, crown: 0.72 };
});

defineFriend('cat', (): Look => {
  const f: Fur = { coat: 0xc7bce4, belly: 0xfdf6ff, scarf: 0xffc94d };
  const b = body(f, (t) => { for (let i = 0; i < 5; i++) t.ball(0.12, i > 3 ? f.belly : f.coat, { at: [0.12 + i * 0.05, 0.2 + i * 0.2, -0.56 - Math.sin(i * 0.7) * 0.18], seg: 7 }); });
  const h = head(f, 0xe88ba4, 0.2);
  for (const s of [-1, 1]) {
    h.cone(0.19, 0.34, f.coat, { at: [s * 0.3, 0.79, -0.02], rot: [0, 0, -s * 0.22], scale: [1, 1, 0.6], seg: 8 }).cone(0.11, 0.2, 0xffc3d4, { at: [s * 0.3, 0.77, 0.07], rot: [0, 0, -s * 0.22], scale: [1, 1, 0.5], seg: 7 });
    for (let i = 0; i < 2; i++) h.pill(0.011, 0.22, 0xfffaf0, { at: [s * 0.44, 0.2 - i * 0.08, 0.4], rot: [0, 0, s * (1.35 + i * 0.25)], seg: 3 });
  }
  return { body: b, head: h, neck: 0.98, eyes: EYES, tall: 2.1, voice: 1.6, crown: 0.72 };
});

defineFriend('dog', (): Look => {
  const f: Fur = { coat: 0xfbe6c8, belly: 0xffffff, scarf: 0xff8a7a, dark: 0xd8a878 };
  const b = body(f, (t) => t.pill(0.11, 0.32, 0xd8a878, { at: [0, 0.62, -0.56], rot: [-0.7, 0, 0], seg: 7 }));
  b.ball(0.3, 0xd8a878, { at: [0.22, 0.72, -0.3], scale: [1, 1.1, 0.8], seg: 10 });
  const h = head(f, 0x5b4a5a, 0.26);
  h.ball(0.22, 0xd8a878, { at: [0.24, 0.44, 0.24], scale: [1, 1.1, 0.7], seg: 10 });
  for (const s of [-1, 1]) h.ball(0.2, 0xd8a878, { at: [s * 0.52, 0.34, -0.04], rot: [0, 0, s * 0.25], scale: [0.55, 1.45, 0.95], seg: 10 });
  return { body: b, head: h, neck: 0.98, eyes: [0.24, 0.42, 0.45, 0.1], tall: 2.0, voice: 0.95, crown: 0.72 };
});

defineFriend('mouse', (): Look => {
  const f: Fur = { coat: 0xd9cbd6, belly: 0xfff6f2, scarf: 0x8fdcb4 };
  const b = body(f, (t) => { for (let i = 0; i < 4; i++) t.pill(0.045, 0.18, 0xf3b6c0, { at: [i * 0.1, 0.12 + i * 0.05, -0.62 - i * 0.15], rot: [1.3, 0.5, 0], seg: 5 }); });
  const h = head(f, 0xe88ba4, 0.18);
  for (const s of [-1, 1]) h.ball(0.29, f.coat, { at: [s * 0.44, 0.76, -0.06], scale: [1, 1, 0.42], seg: 12 }).ball(0.2, 0xffc3d0, { at: [s * 0.44, 0.76, 0.03], scale: [1, 1, 0.4], seg: 11 });
  return { body: b, head: h, neck: 0.98, eyes: EYES, tall: 2.15, voice: 1.9, crown: 0.72 };
});

defineFriend('sheep', (): Look => {
  const face = 0xf3d2bf, wool = 0xfffaf2, b = new Builder(), h = new Builder();
  b.ball(0.5, wool, { at: [0, 0.66, 0], seg: 12 });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = 0.32 + (i / 16) * 0.72, r = Math.sin(((i + 1.5) / 18) * Math.PI) * 0.46 + 0.06;
    b.ball(0.23, i % 3 ? wool : 0xf6ecdf, { at: [Math.cos(a) * r, y, Math.sin(a) * r], seg: 8, rings: 6 });
  }
  for (const s of [-1, 1]) b.tube(0.1, 0.11, 0.3, face, { at: [s * 0.24, 0.12, 0.16], seg: 8 }).ball(0.13, 0x8a7484, { at: [s * 0.24, 0.05, 0.2], scale: [1, 0.6, 1.2], seg: 8 }).pill(0.1, 0.16, face, { at: [s * 0.52, 0.7, 0.2], rot: [-0.7, 0, s * 0.4], seg: 7 });
  b.ring(0.31, 0.07, 0xff9fc4, { at: [0, 1.06, 0.03], rot: [Math.PI / 2, 0, 0], seg: 14 }).ball(0.12, PAL.sun, { at: [0, 0.94, 0.38], seg: 9 });
  h.ball(0.42, face, { at: [0, 0.3, 0.08], scale: [1, 0.96, 1], seg: 15 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; h.ball(0.2, wool, { at: [Math.cos(a) * 0.31, 0.55 + (i % 2) * 0.07, Math.sin(a) * 0.3 - 0.04], seg: 8, rings: 6 }); }
  h.ball(0.26, wool, { at: [0, 0.7, 0], seg: 9 });
  h.ball(0.075, 0xe88ba4, { at: [0, 0.22, 0.49], scale: [1.4, 0.8, 0.7], seg: 7 });
  for (const s of [-1, 1]) h.ball(0.17, face, { at: [s * 0.5, 0.36, 0], rot: [0, 0, -s * 0.35], scale: [1.35, 0.55, 0.7], seg: 9 }).ball(0.08, 0xffb3a8, { at: [s * 0.3, 0.14, 0.39], scale: [0.8, 0.6, 0.6], seg: 7 });
  return { body: b, head: h, neck: 0.98, eyes: [0.2, 0.34, 0.47, 0.095], tall: 2.1, voice: 1.0, crown: 0.86 };
});

defineFriend('goose', (): Look => {
  const w = 0xffffff, o = 0xffa24f, b = new Builder(), h = new Builder();
  b.lathe([[0, 0.16], [0.4, 0.2], [0.58, 0.5], [0.42, 0.9], [0.2, 1.2], [0.17, 1.4], [0, 1.42]], w, { seg: 14 });
  b.ball(0.3, w, { at: [0, 0.6, -0.52], scale: [0.95, 0.7, 1.2], rot: [-0.5, 0, 0], seg: 10 });
  for (const s of [-1, 1]) {
    b.ball(0.32, 0xeef2fb, { at: [s * 0.52, 0.62, -0.04], rot: [0, 0, s * 0.2], scale: [0.34, 0.95, 1.05], seg: 10 });
    b.ball(0.17, o, { at: [s * 0.22, 0.06, 0.22], scale: [1.1, 0.35, 1.4], seg: 8 }).tube(0.05, 0.05, 0.2, o, { at: [s * 0.22, 0.17, 0.12], seg: 6 });
  }
  b.ring(0.19, 0.075, 0x7cc3ea, { at: [0, 1.24, 0.02], rot: [Math.PI / 2, 0, 0], seg: 12 }).ball(0.1, 0x7cc3ea, { at: [0.08, 1.16, 0.2], seg: 7 });
  h.ball(0.38, w, { at: [0, 0.24, 0], seg: 14 }).ball(0.19, o, { at: [0, 0.16, 0.42], scale: [0.9, 0.55, 1.3], seg: 10 });
  for (const s of [-1, 1]) h.ball(0.08, 0xffc3b4, { at: [s * 0.27, 0.1, 0.25], scale: [0.8, 0.6, 0.6], seg: 7 });
  return { body: b, head: h, neck: 1.3, eyes: [0.17, 0.3, 0.32, 0.085], tall: 2.2, voice: 0.85, crown: 0.6 };
});
