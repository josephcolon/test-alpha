/** Models of the city. */
import { PAL } from '../../render/palette.ts';
import { Builder, type Model } from '../../render/toy.ts';

/** A two-part tram with a friendly face, front towards +z. */
export function tram(): Model {
  const b = new Builder();
  b.part('body');
  for (const z of [-2.55, 2.55]) b.box(2.1, 1.9, 4.7, 0.42, PAL.coral, { at: [0, 1.45, z], seg: 2 });
  b.part('belt');
  for (const z of [-2.55, 2.55]) b.box(2.16, 0.42, 4.76, 0.18, PAL.cream, { at: [0, 0.92, z] });
  b.part('roof');
  for (const z of [-2.55, 2.55]) b.box(1.8, 0.3, 4.2, 0.14, PAL.cream, { at: [0, 2.5, z] });
  b.box(1.7, 1.6, 0.6, 0.1, PAL.lilac, { at: [0, 1.4, 0] });
  for (const s of [-1, 1]) for (const z of [-4, -2.6, -1.2, 1.2, 2.6, 4]) b.box(0.1, 0.78, 0.98, 0.1, 0xbfe6f7, { at: [s * 1.05, 1.75, z], pat: 'glow', color2: 0xffcf74 });
  b.box(1.6, 0.8, 0.1, 0.16, 0xe4f6ff, { at: [0, 1.75, 4.9] }).eye(0.2, [-0.4, 1.75, 4.96]).eye(0.2, [0.4, 1.75, 4.96]);
  b.ball(0.16, PAL.sun, { at: [0, 1.0, 4.92], seg: 8 });
  for (const z of [-4, -1.3, 1.3, 4]) for (const s of [-1, 1]) b.tube(0.34, 0.34, 0.24, PAL.tyre, { at: [s * 0.82, 0.32, z], rot: [0, 0, Math.PI / 2], seg: 12 });
  return b.build();
}

/** The fountain of the square: basin, bowl, and a ball of water on top. */
export function fountain(): Builder {
  const b = new Builder();
  b.tube(1.7, 1.85, 0.6, PAL.cream, { at: [0, 0.28, 0], seg: 22 }).tube(1.45, 1.45, 0.1, 0x8fe0ec, { at: [0, 0.56, 0], seg: 22 });
  b.tube(0.24, 0.34, 1.2, PAL.lilac, { at: [0, 1.0, 0], seg: 10 }).lathe([[0.1, 1.5], [0.85, 1.72], [0.92, 1.86], [0.7, 1.84], [0, 1.78]], PAL.cream, { seg: 18 });
  b.ball(0.42, 0xb8f0f6, { at: [0, 2.05, 0], seg: 12 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.ring(0.42, 0.06, 0xcaf4f8, { at: [Math.cos(a) * 0.95, 1.3, Math.sin(a) * 0.95], rot: [0, -a, 0], arc: Math.PI * 0.75, seg: 10 }); }
  return b;
}

/** A tower crane as tall as three houses, for the building ground. */
export function crane(): Model {
  const b = new Builder();
  b.box(2.4, 0.5, 2.4, 0.16, PAL.stone, { at: [0, 0.25, 0] });
  for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) b.box(0.16, 8.4, 0.16, 0.05, PAL.sun, { at: [x, 4.4, z] });
  for (let i = 0; i < 7; i++) b.box(1.24, 0.13, 0.13, 0.04, PAL.sun, { at: [0, 1.1 + i * 1.15, 0.42], rot: [0, 0, i % 2 ? 0.75 : -0.75] }).box(0.13, 0.13, 1.24, 0.04, PAL.sun, { at: [0.42, 1.1 + i * 1.15, 0], rot: [i % 2 ? 0.75 : -0.75, 0, 0] });
  b.box(1.5, 1.3, 1.5, 0.3, PAL.coral, { at: [0, 9, 0] }).box(1.1, 0.6, 0.1, 0.1, 0xe4f6ff, { at: [0, 9.1, 0.76] }).eye(0.17, [-0.26, 9.1, 0.8]).eye(0.17, [0.26, 9.1, 0.8]);
  b.box(8.6, 0.36, 0.5, 0.1, PAL.sun, { at: [-2.6, 9.95, 0] }).box(1.2, 1, 0.9, 0.16, PAL.stoneDark, { at: [1.5, 9.5, 0] });
  b.pill(0.04, 2.6, PAL.tyre, { at: [-5.8, 8.5, 0], seg: 5 }).ring(0.26, 0.08, PAL.coral, { at: [-5.8, 6.9, 0], seg: 12, arc: 4.6 });
  return b.build();
}

/** A soft road cone that always stands up again. */
export function cone(): Model {
  const b = new Builder();
  b.ball(0.46, PAL.orange, { at: [0, -0.16, 0], scale: [1, 0.7, 1], seg: 12 }).cone(0.36, 1.05, PAL.orange, { at: [0, 0.4, 0], seg: 12 }).tube(0.2, 0.28, 0.24, PAL.cream, { at: [0, 0.4, 0], seg: 12 }).ball(0.1, PAL.orange, { at: [0, 0.9, 0], seg: 8 });
  return b.build();
}

/** A park bench. */
export function bench(b: Builder, x: number, y: number, z: number, yaw: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  b.box(1.9, 0.14, 0.6, 0.05, PAL.wood, { at: [x, y + 0.5, z], rot: [0, yaw, 0] }).box(1.9, 0.5, 0.12, 0.05, PAL.wood, { at: [x - s * 0.3, y + 0.9, z - c * 0.3], rot: [0, yaw, 0] });
  for (const k of [-0.7, 0.7]) b.box(0.14, 0.5, 0.5, 0.05, PAL.mint, { at: [x + c * k, y + 0.25, z - s * k], rot: [0, yaw, 0] });
}

const RIDES = [PAL.pink, PAL.sky, PAL.sun, PAL.mint, PAL.lilac, PAL.coral] as const;

/** The part of the carousel that stands still: a round step. */
export function carouselFloor(): Model {
  const b = new Builder();
  b.tube(2.6, 2.75, 0.34, PAL.cream, { at: [0, 0.17, 0], seg: 22 }).tube(2.4, 2.4, 0.1, PAL.pink, { at: [0, 0.38, 0], seg: 22 });
  return b.build();
}

/** The part that turns: striped canopy, and little boats on poles. */
export function carouselTop(): Model {
  const b = new Builder();
  b.tube(0.4, 0.5, 3, PAL.cream, { at: [0, 1.9, 0], seg: 12 }).ball(0.3, PAL.sun, { at: [0, 4.75, 0], seg: 9 });
  b.cone(2.75, 1.25, PAL.coral, { at: [0, 3.98, 0], seg: 18 }).tube(2.75, 2.75, 0.34, PAL.cream, { at: [0, 3.28, 0], seg: 18 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.ball(0.15, i % 2 ? PAL.sun : PAL.sky, { at: [Math.cos(a) * 2.74, 3.2, Math.sin(a) * 2.74], seg: 6 });
  }
  RIDES.forEach((color, i) => {
    const a = (i / RIDES.length) * Math.PI * 2, x = Math.cos(a) * 1.75, z = Math.sin(a) * 1.75, y = 0.98 + (i % 2) * 0.34;
    b.tube(0.05, 0.05, 2.7, PAL.cream, { at: [x, 1.85, z], seg: 5 });
    b.pill(0.32, 0.5, color, { at: [x, y, z], rot: [Math.PI / 2, 0, -a], seg: 8 }).ball(0.22, PAL.white, { at: [x - Math.sin(a) * 0.5, y + 0.3, z + Math.cos(a) * 0.5], seg: 8 });
  });
  return b.build();
}
