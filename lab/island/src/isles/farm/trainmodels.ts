/** Engine, coach and wagons of the little railway. They look along +z; y 0 is the top of the rails. */
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';

function wheels(b: Builder, at: readonly number[], r: number, hex: number): Builder {
  for (const z of at) for (const s of [-1, 1]) b.tube(r, r, 0.16, hex, { at: [s * 0.56, r, z], rot: [0, 0, Math.PI / 2], seg: 12, pat: 'fixed' }).tube(r * 0.45, r * 0.45, 0.2, PAL.cream, { at: [s * 0.57, r, z], rot: [0, 0, Math.PI / 2], seg: 8, pat: 'fixed' });
  return b;
}

/** A small red engine with a face, and room behind the boiler for whoever drives. */
export function engine(): Builder {
  const b = wheels(new Builder(), [-0.95, -0.2, 0.62], 0.33, PAL.tyre);
  b.box(1.35, 0.24, 2.9, 0.1, 0x6c79b8, { at: [0, 0.6, 0] });
  b.tube(0.52, 0.52, 1.35, PAL.coral, { at: [0, 1.16, 0.62], rot: [Math.PI / 2, 0, 0], seg: 16 }).ball(0.5, PAL.coral, { at: [0, 1.16, 1.28], scale: [1, 1, 0.42], seg: 14 });
  b.ring(0.52, 0.05, PAL.sun, { at: [0, 1.16, 1.22], seg: 18 }).ring(0.52, 0.04, PAL.sun, { at: [0, 1.16, 0.2], seg: 18 });
  b.tube(0.2, 0.15, 0.55, 0x6c79b8, { at: [0, 1.85, 0.92], seg: 10 }).tube(0.27, 0.2, 0.18, PAL.sun, { at: [0, 2.16, 0.92], seg: 10 }).ball(0.19, PAL.sun, { at: [0, 1.7, 0.36], seg: 9 });
  b.eye(0.16, [-0.22, 1.3, 1.46]).eye(0.16, [0.22, 1.3, 1.46]).ball(0.09, 0xffb7a8, { at: [-0.38, 1.02, 1.42], scale: [1, 0.7, 0.4], seg: 6 }).ball(0.09, 0xffb7a8, { at: [0.38, 1.02, 1.42], scale: [1, 0.7, 0.4], seg: 6 });
  // The cowcatcher is a soft scoop: it lifts what lies on the rails.
  b.box(1.3, 0.14, 0.5, 0.06, PAL.sun, { at: [0, 0.3, 1.62], rot: [0.5, 0, 0] });
  // Low sides round the driver, open at the top.
  for (const s of [-1, 1]) b.box(0.14, 0.5, 1.25, 0.06, PAL.coral, { at: [s * 0.66, 0.92, -0.72] });
  b.box(1.4, 0.62, 0.14, 0.06, PAL.coral, { at: [0, 0.98, -1.38] });
  return b.tube(0.12, 0.12, 0.12, PAL.cream, { at: [0, 0.62, -1.5], rot: [Math.PI / 2, 0, 0], seg: 7 });
}

/** An open tub on wheels. White takes a colour, one for each wagon. */
export function wagon(): Builder {
  const b = wheels(new Builder(), [-0.62, 0.62], 0.27, PAL.tyre);
  b.box(1.25, 0.16, 2.05, 0.06, PAL.woodDark, { at: [0, 0.52, 0], pat: 'fixed' });
  for (const s of [-1, 1]) b.box(0.13, 0.52, 2.0, 0.05, 0xffffff, { at: [s * 0.64, 0.82, 0] }).box(1.4, 0.52, 0.13, 0.05, 0xffffff, { at: [0, 0.82, s * 0.98] }).box(0.17, 0.09, 2.12, 0.04, PAL.cream, { at: [s * 0.64, 1.11, 0], pat: 'fixed' });
  return b.box(0.14, 0.1, 0.5, 0.04, 0x8f8aa8, { at: [0, 0.46, 1.2], pat: 'fixed' });
}

/** A stop: a little platform, a post with a bell under a roof. Put into b with its foot at (x, y, z). */
export function halt(b: Builder, hex: number, x: number, y: number, z: number): void {
  b.box(2.6, 0.2, 1.7, 0.08, 0xeac596, { at: [x, y + 0.08, z] });
  b.box(0.2, 2.0, 0.2, 0.07, PAL.cream, { at: [x, y + 1.05, z - 0.5] }).box(0.16, 0.16, 0.8, 0.06, PAL.cream, { at: [x, y + 1.92, z - 0.2] });
  b.cone(0.8, 0.42, hex, { at: [x, y + 2.28, z - 0.2], seg: 10 }).ball(0.1, PAL.sun, { at: [x, y + 2.52, z - 0.2], seg: 7 });
}
export function bell(): Builder {
  return new Builder().lathe([[0, 0], [0.09, -0.02], [0.17, -0.12], [0.2, -0.3], [0.29, -0.4], [0.24, -0.42], [0, -0.34]], PAL.sun, { seg: 12 }).ball(0.075, 0xc4925f, { at: [0, -0.44, 0], seg: 6 });
}
/** Two signs on a lever at the points: the arm leans to where the train will go. */
export function lever(): Builder {
  const b = new Builder();
  b.pill(0.075, 1.3, PAL.cream, { at: [0, 0.75, 0], seg: 7 }).ball(0.26, PAL.coral, { at: [0, 1.55, 0], seg: 10 });
  return b.cone(0.3, 0.5, PAL.sun, { at: [0, 1.1, 0], rot: [0, 0, 0], scale: [1, 1, 0.4], seg: 3 });
}
