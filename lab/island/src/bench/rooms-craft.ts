/** The rooms of the crafts: a wool loft, a fashion house and a jeweller's den. Looked at from the front, the wall at z = -2.6. */
import { BoxGeometry } from 'three';
import { PAL } from '../render/palette.ts';
import type { Builder } from '../render/toy.ts';
import type { RoomSpec } from './moreRooms.ts';
import { bunting, lamp, windowTo } from './rooms.ts';
import { prism, shapeBadge } from './shapes.ts';

/** Height of the table tops, and of the stage in the fashion house. */
export const TOP = 0.93, STAGE = 0.24;
/** The cutting table of the fashion house stands here. */
export const CUT_X = 5.4;
const WALL = -2.6, Q = Math.PI / 2;

const floor = (b: Builder, a: number, c: number): void => {
  b.box(26, 0.2, 10, 0.02, a, { at: [1, -0.1, 1.4] });
  for (let i = -10; i <= 14; i++) b.add(new BoxGeometry(0.03, 0.012, 9), c, { at: [i * 0.9, 0.004, 1.4] });
};
/** A round table everything stands on. */
const table = (b: Builder, cloth: number, edge: number, x = 0): void => {
  b.tube(1.75, 1.75, 0.12, edge, { at: [x, 0.86, 0], seg: 36 }).tube(1.6, 1.6, 0.13, cloth, { at: [x, 0.865, 0], seg: 36 }).tube(0.2, 0.3, 0.84, PAL.woodDark, { at: [x, 0.42, 0], seg: 14 });
};
/** A ball of wool: rings that cross each other. */
export function woolBall(b: Builder, r: number, hex: number, at: readonly [number, number, number], seg = 14): void {
  b.ball(r * 0.95, hex, { at, seg });
  for (let i = 0; i < 5; i++) b.ring(r * 0.9, r * 0.13, i % 2 ? hex : shade(hex, 0.9), { at, rot: [i * 0.7, i * 1.3, 0], seg: 16 });
}
export const shade = (hex: number, k: number): number => {
  let o = 0;
  for (const s of [16, 8, 0]) {
    const v = (hex >> s) & 255;
    o |= Math.min(255, Math.max(0, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))) << s;
  }
  return o;
};

const wool = (b: Builder): void => {
  floor(b, 0xe5bf92, 0xd6aa7a);
  b.box(26, 5.4, 0.2, 0.02, 0xffead2, { at: [1, 2.6, WALL - 0.1] }).box(26, 0.9, 0.1, 0.03, 0xc7e4d2, { at: [1, 0.45, WALL + 0.03] }).box(26, 0.09, 0.16, 0.04, PAL.cream, { at: [1, 0.93, WALL + 0.05] });
  // Pigeon holes full of wool.
  const hues = [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.lilac, PAL.pink, 0xfff3d8, PAL.leaf];
  b.box(2.9, 1.75, 0.12, 0.06, 0xd3a06b, { at: [-2.75, 2.15, WALL + 0.08] });
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const x = -3.87 + i * 0.56, y = 1.6 + j * 0.55;
      b.box(0.5, 0.48, 0.06, 0.05, 0xf2d3a6, { at: [x, y, WALL + 0.14] });
      if ((i * 3 + j) % 7) b.ball(0.2, hues[(i * 3 + j * 2) % 8]!, { at: [x, y - 0.03, WALL + 0.24], scale: [1, 0.95, 0.7], seg: 12 }).ring(0.17, 0.02, shade(hues[(i * 3 + j * 2) % 8]!, 0.88), { at: [x, y - 0.03, WALL + 0.3], rot: [0.5, 0.4, i], seg: 14 });
    }
  windowTo(b, 2.55, 2.3, WALL + 0.02, 1.35, 1.2, 0xcdeafb, 0x9bdc9a);
  // A basket.
  b.lathe([[0.4, 0], [0.5, 0.4], [0.46, 0.44]], PAL.wood, { at: [2.6, 0, -1.7], seg: 18 });
  for (let i = 0; i < 4; i++) woolBall(b, 0.2, hues[i * 2]!, [2.6 + Math.sin(i * 1.7) * 0.2, 0.45, -1.7 + Math.cos(i * 1.7) * 0.2], 10);
  bunting(b, -4.4, 4, 3.6, WALL + 0.2, 12);
  lamp(b, 1.4, 3.05, -1.6, PAL.coral);
  table(b, 0xf6dcb4, PAL.wood);
};

const salon = (b: Builder): void => {
  b.box(26, 0.2, 10, 0.02, 0xf3e3f4, { at: [1, -0.1, 1.4] });
  for (let i = -10; i <= 12; i++) for (let j = 0; j < 5; j++) if ((i + j) & 1) b.add(new BoxGeometry(0.98, 0.02, 0.98), 0xe9d5ee, { at: [i, 0.004, j - 1.6] });
  b.box(26, 5.4, 0.2, 0.02, 0xfff3e2, { at: [1, 2.6, WALL - 0.1] });
  for (let i = -12; i <= 14; i++) b.box(0.3, 4.9, 0.05, 0.02, 0xffe9cf, { at: [i * 0.9, 2.5, WALL + 0.02] });
  // A stage with a curtain, lit by round lamps.
  b.box(5.9, STAGE - 0.04, 1.9, 0.08, PAL.pink, { at: [0, (STAGE - 0.04) / 2, 0.1], seg: 2 }).box(5.7, 0.05, 1.7, 0.02, 0xffe3ee, { at: [0, STAGE - 0.025, 0.1] });
  for (let i = 0; i < 15; i++) b.ball(0.06, 0xfff2c0, { at: [-2.7 + i * 0.386, 0.12, 1.06], seg: 8, pat: 'glow', color2: 0xffe6a0 });
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) b.pill(0.17, 2.6, i % 2 ? 0xc7a6ee : PAL.lilac, { at: [s * (1.35 + i * 0.27), 1.75, WALL + 0.32], seg: 8 });
  for (let i = 0; i < 9; i++) b.ball(0.32, i % 2 ? 0xc7a6ee : PAL.lilac, { at: [-2.72 + i * 0.68, 3.18, WALL + 0.34], scale: [1.2, 0.8, 0.6], seg: 12 });
  b.box(6.4, 0.16, 0.3, 0.06, PAL.sun, { at: [0, 3.46, WALL + 0.32] });
  // The cutting corner: a long table, rolls of cloth, hats on a shelf.
  b.box(4.6, 0.12, 2.0, 0.06, PAL.cream, { at: [CUT_X, TOP - 0.06, 0.1], seg: 2 }).box(4.4, 0.02, 1.8, 0.01, 0xbfe6d4, { at: [CUT_X, TOP - 0.006, 0.1] });
  for (const s of [-1, 1]) b.box(0.2, 0.86, 1.6, 0.06, PAL.wood, { at: [CUT_X + s * 1.9, 0.43, 0.1] });
  b.box(3.4, 0.1, 0.42, 0.04, PAL.wood, { at: [CUT_X, 1.75, WALL + 0.25] });
  const hues = [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.pink, PAL.leaf];
  hues.forEach((h, i) => b.tube(0.13, 0.13, 1.0, h, { at: [CUT_X - 1.4 + i * 0.3, 2.3, WALL + 0.25], seg: 12 }).tube(0.04, 0.04, 1.12, PAL.cream, { at: [CUT_X - 1.4 + i * 0.3, 2.3, WALL + 0.25], seg: 6 }));
  b.tube(0.3, 0.32, 0.04, PAL.sun, { at: [CUT_X + 0.95, 1.83, WALL + 0.28], seg: 16 }).ball(0.2, PAL.sun, { at: [CUT_X + 0.95, 1.86, WALL + 0.28], seg: 12 });
  bunting(b, CUT_X - 2.2, CUT_X + 2.4, 3.55, WALL + 0.2, 8);
  lamp(b, CUT_X + 0.4, 3.2, -1.2, PAL.mint);
};

const gems = (b: Builder): void => {
  floor(b, 0xcdb8dc, 0xbfa7d1);
  b.box(26, 5.4, 0.2, 0.02, 0xffeef4, { at: [1, 2.6, WALL - 0.1] }).box(26, 0.9, 0.1, 0.03, 0xe2cdf4, { at: [1, 0.45, WALL + 0.03] }).box(26, 0.09, 0.16, 0.04, PAL.sun, { at: [1, 0.93, WALL + 0.05] });
  // A cabinet with a treasure in every drawer, and big soft crystals.
  b.box(3.0, 1.9, 0.14, 0.08, 0xb58fd8, { at: [-2.7, 2.2, WALL + 0.08], seg: 2 });
  const hues = [PAL.sky, PAL.pink, PAL.mint, PAL.sun, PAL.lilac, PAL.coral];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const x = -3.75 + i * 0.7, y = 1.62 + j * 0.58, c = hues[(i + j * 2) % 6]!;
      b.box(0.62, 0.5, 0.06, 0.06, 0xf7f0ff, { at: [x, y, WALL + 0.15] });
      if ((i + j) % 3 === 0) b.add(prism(0.16, 0, 0.14, 6), c, { at: [x, y, WALL + 0.24] });
      else if ((i + j) % 3 === 1) b.ball(0.15, c, { at: [x, y, WALL + 0.24], seg: 12 });
      else b.add(shapeBadge('heart', 0.18, 0.12, 20), c, { at: [x, y, WALL + 0.18] });
    }
  for (const [x, h, c, r] of [[2.35, 1.1, PAL.sky, 0.12], [2.75, 1.5, PAL.lilac, -0.06], [3.15, 0.95, PAL.pink, -0.22], [2.55, 0.7, PAL.mint, 0.34]] as const)
    b.tube(0.2, 0.24, h, c, { at: [x, h / 2, -1.75 + x * 0.02], rot: [0, 0, r], seg: 6 }).cone(0.2, 0.32, shade(c, 1.3), { at: [x - Math.sin(r) * (h / 2 + 0.15), h / 2 + Math.cos(r) * (h / 2 + 0.15), -1.75 + x * 0.02], rot: [0, 0, r], seg: 6 });
  windowTo(b, 2.7, 2.6, WALL + 0.02, 1.2, 0.95, 0xcdeafb, 0x9bdc9a);
  bunting(b, -4.4, 1.6, 3.6, WALL + 0.2, 9);
  lamp(b, -1.35, 3.05, -1.6, PAL.sun);
  table(b, 0xd9c9f2, 0xa77fd0);
};

export const CRAFT_ROOMS: Record<'wool' | 'salon' | 'gems', RoomSpec> = {
  wool: { top: TOP, back: 0xffead2, friend: { x: -2.15, z: -0.95, yaw: 0.65, scale: 0.6 }, aside: [0, 0], build: wool },
  salon: { top: STAGE, back: 0xfff3e2, friend: { x: -2.5, z: -1.25, yaw: 0.6, scale: 0.55 }, aside: [0, 0], build: salon },
  gems: { top: TOP, back: 0xffeef4, friend: { x: -2.15, z: -0.95, yaw: 0.65, scale: 0.6 }, aside: [0, 0], build: gems },
};
