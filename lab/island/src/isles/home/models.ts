/** Models of the home isle: garden shed bits and the shelf where made things stand. The treehouse is in treemodel.ts. */
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';

/** Vegetable rows for the bed that is not soft ground: cabbages, carrots, pumpkins. */
export function vegetables(): Builder {
  const b = new Builder();
  for (let i = 0; i < 4; i++) b.ball(0.32, 0x8fd693, { at: [i * 0.95, 0.24, 0], scale: [1.1, 0.8, 1.1], seg: 9 }).ball(0.2, 0xc4efb0, { at: [i * 0.95, 0.42, 0.05], seg: 8 });
  for (let i = 0; i < 4; i++) b.ball(0.36, PAL.orange, { at: [i * 0.95, 0.25, 1.1], scale: [1.15, 0.78, 1.15], seg: 10 }).tube(0.05, 0.07, 0.2, 0x7fae6a, { at: [i * 0.95, 0.56, 1.1], seg: 6 });
  return b;
}

/** Two open shelves like steps, with a narrow striped roof behind them, so that one sees from above what stands there. */
export function shelf(): Builder {
  const b = new Builder();
  for (const x of [-2, 2]) b.box(0.24, 2.7, 0.3, 0.08, PAL.cream, { at: [x, 1.35, -0.42] }).box(0.24, 1.2, 0.9, 0.08, PAL.cream, { at: [x, 0.6, 0.0] });
  b.box(4.1, 0.16, 0.95, 0.06, PAL.wood, { at: [0, 1.2, 0] }).box(4.1, 0.16, 1.0, 0.06, PAL.wood, { at: [0, 0.35, 0.85] });
  b.box(4.2, 2.2, 0.1, 0.05, 0xffe9d2, { at: [0, 1.45, -0.5] }).box(4.1, 0.8, 0.1, 0.04, 0xffdcbc, { at: [0, 0.75, 0.42] });
  for (let i = 0; i < 10; i++) b.box(0.48, 0.12, 0.75, 0.05, i % 2 ? PAL.cream : PAL.lilac, { at: [-2.16 + i * 0.48, 2.68, -0.3], rot: [0.35, 0, 0] });
  return b;
}
