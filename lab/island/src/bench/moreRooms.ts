/**
 * The rooms of the machine projects. All of them are looked at from the front (camera yaw 0) with the
 * wall at z = -2.7, and each has its own light and stuff, so that every door leads somewhere else.
 */
import { BoxGeometry } from 'three';
import { PAL } from '../render/palette.ts';
import type { Builder } from '../render/toy.ts';
import { bunting, jar, lamp, windowTo } from './rooms.ts';
import { CRAFT_ROOMS } from './rooms-craft.ts';
import { prism, tubeThrough } from './shapes.ts';
import type { RoomId } from './types.ts';

export interface RoomSpec {
  back: number;
  /** Height of a table or stage in the middle, if there is one. */
  top?: number;
  friend: { x: number; z: number; yaw: number; scale: number };
  aside: readonly [number, number];
  build(b: Builder): void;
}
const WALL = -2.7, Q = Math.PI / 2;
const slats = (b: Builder, n: number, wide: number, colors: readonly number[], y0: number, h: number, z = WALL): void => {
  for (let i = 0; i < n; i++) b.add(new BoxGeometry(wide - 0.025, h, 0.14), colors[i % colors.length]!, { at: [(i - (n - 1) / 2) * wide, y0 + h / 2, z] });
};
const floor = (b: Builder, a: number, c: number): void => {
  b.box(22, 0.2, 12, 0.02, a, { at: [0, -0.1, 2.4] });
  for (let i = -9; i <= 9; i++) b.add(new BoxGeometry(0.03, 0.012, 11), c, { at: [i * 0.95, 0.004, 2.4] });
};
const hay = (b: Builder, x: number, y: number, z: number, yaw: number): void => {
  b.box(0.95, 0.5, 0.55, 0.12, 0xf5d37a, { at: [x, y + 0.25, z], rot: [0, yaw, 0], seg: 2 });
  for (const s of [-1, 1]) b.box(0.05, 0.52, 0.57, 0.02, PAL.coral, { at: [x + Math.cos(yaw) * 0.24 * s, y + 0.25, z - Math.sin(yaw) * 0.24 * s], rot: [0, yaw, 0] });
};

const barn = (b: Builder): void => {
  floor(b, 0xe8c79a, 0xdab583);
  slats(b, 20, 0.72, [0xf0a58c, 0xeb9c83, 0xf3ad95], 0, 5.4);
  // White beams, a hay loft and a hatch with the fields in it.
  b.box(15, 0.2, 0.3, 0.05, PAL.cream, { at: [0, 3.35, WALL + 0.12] });
  for (const x of [-4.6, 4.6]) b.box(0.24, 3.4, 0.3, 0.06, PAL.cream, { at: [x, 1.7, WALL + 0.14] });
  windowTo(b, 1.9, 2.35, WALL + 0.06, 1.5, 1.15, 0xbfe8fb, 0xa8d977);
  b.box(1.7, 2.5, 0.1, 0.06, 0xd97f6a, { at: [-3.1, 1.25, WALL + 0.1], seg: 2 });
  b.box(1.55, 0.12, 0.06, 0.03, PAL.cream, { at: [-3.1, 0.35, WALL + 0.18] }).box(1.55, 0.12, 0.06, 0.03, PAL.cream, { at: [-3.1, 2.15, WALL + 0.18] })
    .box(0.12, 2.3, 0.06, 0.03, PAL.cream, { at: [-3.1, 1.25, WALL + 0.18], rot: [0, 0, 0.62] });
  hay(b, 4.0, 0, WALL + 0.75, 0.15);
  hay(b, 3.2, 0, WALL + 0.6, -0.1);
  hay(b, 3.6, 0.5, WALL + 0.65, 0.05);
  // A row of milk cans and a horseshoe for luck.
  for (let i = 0; i < 2; i++) b.lathe([[0.2, 0], [0.24, 0.1], [0.24, 0.42], [0.12, 0.56], [0.15, 0.66], [0, 0.66]], i ? PAL.sky : 0xd3d8e6, { at: [0.25 + i * 0.6, 0, WALL + 0.45], seg: 14 });
  b.ring(0.2, 0.05, 0xc3cade, { at: [-0.35, 2.45, WALL + 0.12], arc: Math.PI * 1.35, rot: [0, 0, -Math.PI * 1.18], seg: 16 });
  bunting(b, -2.2, 3.4, 3.25, WALL + 0.4, 9);
  lamp(b, -1.3, 3.05, WALL + 1.1, PAL.sun);
};

const boathouse = (b: Builder): void => {
  b.box(22, 0.2, 5.2, 0.02, 0xe2bd8d, { at: [0, -0.1, -0.6] });
  for (let i = -9; i <= 9; i++) b.add(new BoxGeometry(0.03, 0.012, 5), 0xd0a874, { at: [i * 0.95, 0.004, -0.5] });
  slats(b, 20, 0.72, [0xbfe3ee, 0xb3dce9, 0xc9e9f2], 0, 5.4);
  // A wide gate onto the sea: sky, water, a far isle and a sail.
  b.box(4.9, 2.7, 0.1, 0.1, PAL.cream, { at: [0.6, 1.9, WALL + 0.06], seg: 2 }).box(4.6, 2.4, 0.1, 0.06, 0xcfeffb, { at: [0.6, 1.9, WALL + 0.1] });
  b.box(4.6, 0.95, 0.1, 0.02, 0x7fd0ea, { at: [0.6, 1.18, WALL + 0.13] }).box(4.6, 0.06, 0.1, 0.02, 0xd8f4fb, { at: [0.6, 1.4, WALL + 0.15] });
  b.ball(0.6, 0x9bdc9a, { at: [-0.7, 1.64, WALL + 0.13], scale: [1.5, 0.5, 0.1], seg: 14 }).ball(0.3, PAL.sun, { at: [2.1, 2.55, WALL + 0.13], scale: [1, 1, 0.1], seg: 16 });
  b.add(prism(0.3, 0, 0.04, 3), PAL.white, { at: [1.15, 1.95, WALL + 0.18], rot: [0, 0, Q], scale: [1.2, 0.8, 1] }).box(0.5, 0.1, 0.05, 0.03, PAL.coral, { at: [1.15, 1.63, WALL + 0.19] });
  for (const x of [-0.5, 1.7]) b.box(0.08, 2.4, 0.1, 0.03, PAL.cream, { at: [x, 1.9, WALL + 0.16] });
  // Rings, ropes and oars on the wall.
  b.ring(0.32, 0.1, PAL.coral, { at: [-3.3, 2.5, WALL + 0.16], seg: 20 });
  for (let i = 0; i < 4; i++) b.box(0.13, 0.24, 0.22, 0.05, PAL.white, { at: [-3.3 + Math.cos(i * Q + 0.78) * 0.32, 2.5 + Math.sin(i * Q + 0.78) * 0.32, WALL + 0.17], rot: [0, 0, i * Q + 0.78 + Q] });
  for (const [x, r] of [[-4.35, 0.08], [-4.05, -0.08]] as const) b.pill(0.04, 1.6, PAL.wood, { at: [x, 1.5, WALL + 0.14], rot: [0, 0, r], seg: 8 }).box(0.2, 0.55, 0.06, 0.05, PAL.sun, { at: [x, 2.5, WALL + 0.14], rot: [0, 0, r] });
  for (let i = 0; i < 3; i++) b.ring(0.3 - i * 0.05, 0.05, 0xe9c78f, { at: [3.95, 0.06 + i * 0.09, WALL + 0.75], rot: [Q, 0, 0], seg: 18 });
  b.lathe([[0.26, 0], [0.33, 0.3], [0.26, 0.62], [0, 0.62]], PAL.wood, { at: [-2.55, 0, WALL + 0.5], seg: 16 }).ring(0.3, 0.025, 0x8f86ab, { at: [-2.55, 0.18, WALL + 0.5], rot: [Q, 0, 0], seg: 18 }).ring(0.3, 0.025, 0x8f86ab, { at: [-2.55, 0.46, WALL + 0.5], rot: [Q, 0, 0], seg: 18 });
  bunting(b, -4.8, -1.4, 3.6, WALL + 0.2, 6);
  lamp(b, -1.9, 3.2, WALL + 1.1, PAL.coral);
};

const snowshed = (b: Builder): void => {
  floor(b, 0xdcd6ee, 0xcdc5e4);
  // Round logs, warm inside, snow and northern light outside.
  for (let i = 0; i < 12; i++) b.tube(0.24, 0.24, 14, i % 2 ? 0xd9b48c : 0xe2c09a, { at: [0, 0.23 + i * 0.44, WALL - 0.08], rot: [0, 0, Q], seg: 10 });
  windowTo(b, 1.75, 2.35, WALL + 0.16, 1.9, 1.2, 0x8fa8e6, 0xf3f8ff);
  b.add(tubeThrough([[0.95, 2.62, WALL + 0.23, 0.06], [1.4, 2.8, WALL + 0.23, 0.09], [1.9, 2.62, WALL + 0.23, 0.09], [2.5, 2.8, WALL + 0.23, 0.05]], 16, 5), 0xa7f0d0, { scale: [1, 1, 1] });
  for (let i = 0; i < 7; i++) b.ball(0.09 + (i % 3) * 0.03, PAL.white, { at: [0.85 + i * 0.3, 1.74, WALL + 0.35], scale: [1.4, 0.6, 1], seg: 8 });
  // A small stove, skis and mittens.
  b.box(0.95, 0.85, 0.6, 0.12, 0x8d86a8, { at: [-3.35, 0.55, WALL + 0.6], seg: 2 }).box(0.55, 0.4, 0.06, 0.08, 0xffd98a, { at: [-3.35, 0.56, WALL + 0.92], pat: 'glow', color2: 0xffb35a })
    .tube(0.12, 0.12, 2.6, 0x8d86a8, { at: [-3.35, 2.2, WALL + 0.5], seg: 12 }).box(1.1, 0.08, 0.7, 0.03, 0x6f6888, { at: [-3.35, 1.0, WALL + 0.6] });
  for (const [x, c] of [[-2.2, PAL.coral], [-1.95, PAL.coral], [3.75, PAL.sky], [4.0, PAL.sky]] as const) b.box(0.16, 1.9, 0.06, 0.03, c, { at: [x, 1.05, WALL + 0.24], rot: [0.06, 0, 0] }).ball(0.08, c, { at: [x, 2.02, WALL + 0.24], seg: 8 });
  for (const [i, c] of [PAL.pink, PAL.mint, PAL.sun].entries()) b.ball(0.13, c, { at: [-1.0 + i * 0.42, 2.3 - Math.sin((i + 0.5) * 1.05) * 0.1, WALL + 0.28], scale: [0.9, 1.25, 0.5], seg: 10 }).ball(0.06, c, { at: [-0.88 + i * 0.42, 2.26, WALL + 0.28], seg: 6 });
  b.tube(0.012, 0.012, 1.4, PAL.cream, { at: [-0.6, 2.47, WALL + 0.26], rot: [0, 0, Q], seg: 5 });
  b.box(1.1, 0.5, 0.6, 0.08, PAL.wood, { at: [3.3, 0.25, WALL + 0.65], seg: 2 });
  jar(b, 3.05, 0.5, WALL + 0.65, PAL.sky);
  jar(b, 3.4, 0.5, WALL + 0.6, PAL.pink);
  lamp(b, -0.6, 3.25, WALL + 1.1, PAL.sky);
};

const hall = (b: Builder): void => {
  b.box(22, 0.2, 12, 0.02, 0xd9e2ea, { at: [0, -0.1, 2.4] });
  for (let i = -6; i <= 6; i++) for (let j = 0; j < 4; j++) if ((i + j) & 1) b.add(new BoxGeometry(1.35, 0.02, 1.35), 0xe5ecf2, { at: [i * 1.38, 0.004, j * 1.38 - 1.4] });
  b.box(22, 6.4, 0.2, 0.02, 0xdff0f4, { at: [0, 3.2, WALL - 0.1] });
  // Tall arched windows with the town in them.
  for (const x of [-3.7, -1.25, 1.25, 3.7]) {
    b.box(1.75, 3.0, 0.1, 0.4, PAL.cream, { at: [x, 2.4, WALL + 0.02], seg: 3 }).box(1.5, 2.75, 0.1, 0.35, 0xc4e9fb, { at: [x, 2.4, WALL + 0.06], seg: 3 });
    [0xffcfb8, 0xffe3a4, 0xd3c2f5].forEach((c, i) => {
      const h = 0.7 + ((i * 7 + x * 3) % 3 + 3) % 3 * 0.32;
      b.box(0.42, h, 0.06, 0.05, c, { at: [x - 0.48 + i * 0.48, 1.08 + h / 2, WALL + 0.12] });
      for (let k = 0; k < 2; k++) b.box(0.12, 0.12, 0.02, 0.02, PAL.white, { at: [x - 0.48 + i * 0.48, 1.0 + h - 0.2 - k * 0.26, WALL + 0.16] });
    });
    b.box(0.06, 2.75, 0.08, 0.02, PAL.cream, { at: [x, 2.4, WALL + 0.14] }).box(1.5, 0.06, 0.08, 0.02, PAL.cream, { at: [x, 2.5, WALL + 0.14] });
  }
  b.box(22, 0.75, 0.14, 0.04, 0xf6b8a4, { at: [0, 0.37, WALL + 0.04] }).box(22, 0.09, 0.2, 0.03, PAL.cream, { at: [0, 0.79, WALL + 0.06] });
  // A yellow girder across the hall.
  b.box(16, 0.12, 0.2, 0.03, PAL.sun, { at: [0, 4.45, WALL + 0.8] }).box(16, 0.12, 0.2, 0.03, PAL.sun, { at: [0, 4.05, WALL + 0.8] });
  for (let i = -8; i < 8; i++) b.box(0.07, 0.52, 0.08, 0.02, PAL.sun, { at: [i + 0.5, 4.25, WALL + 0.8], rot: [0, 0, i % 2 ? 0.7 : -0.7] });
  for (let i = 0; i < 3; i++) b.cone(0.2, 0.5, i % 2 ? PAL.coral : PAL.orange, { at: [4.0 + i * 0.05 - (i === 2 ? 0.7 : 0) + (i === 1 ? 0.5 : 0), 0.27, WALL + 0.8], seg: 12 });
};

const den = (b: Builder): void => {
  floor(b, 0xecd2ae, 0xdfc196);
  b.box(22, 5.6, 0.2, 0.02, 0xe4f3dc, { at: [0, 2.7, WALL - 0.1] }).box(22, 1.0, 0.12, 0.03, 0xffd8a8, { at: [0, 0.5, WALL + 0.02] }).box(22, 0.09, 0.18, 0.03, PAL.cream, { at: [0, 1.03, WALL + 0.04] });
  windowTo(b, -2.9, 2.5, WALL + 0.02, 1.6, 1.15, 0xbfe8fb, 0x86d08d);
  // Shelves full of odds and ends, and planks that lean in the corner.
  for (const y of [1.75, 2.55]) b.box(2.7, 0.09, 0.42, 0.04, PAL.wood, { at: [2.75, y, WALL + 0.25] });
  [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.lilac].forEach((c, i) => jar(b, 1.68 + i * 0.34, 1.8, WALL + 0.25, c));
  b.ring(0.17, 0.06, PAL.tyre, { at: [3.75, 2.0, WALL + 0.25], seg: 14 });
  b.box(0.42, 0.3, 0.3, 0.05, PAL.pink, { at: [1.8, 2.75, WALL + 0.25] }).ball(0.16, PAL.sun, { at: [2.35, 2.76, WALL + 0.25], seg: 12 }).add(prism(0.18, 0.06, 0.08, 6, 8), PAL.lilac, { at: [2.8, 2.78, WALL + 0.25] })
    .cone(0.15, 0.34, PAL.mint, { at: [3.2, 2.77, WALL + 0.25], seg: 12 }).box(0.36, 0.42, 0.28, 0.05, PAL.sky, { at: [3.65, 2.81, WALL + 0.25] });
  for (let i = 0; i < 4; i++) b.box(0.2, 2.5 - i * 0.22, 0.09, 0.03, i % 2 ? 0xe9c194 : PAL.wood, { at: [4.45 + i * 0.22, 1.2 - i * 0.1, WALL + 0.4], rot: [-0.12, 0, 0.05 * i] });
  // A drawing of a flying machine on the wall: nobody builds without a plan.
  b.box(1.35, 0.95, 0.04, 0.03, 0x9cc9ee, { at: [0.1, 2.35, WALL + 0.04] });
  for (const [x, y, w, h, r] of [[0.1, 2.35, 0.7, 0.04, 0.1], [0.1, 2.35, 0.04, 0.5, 0.1], [-0.2, 2.2, 0.3, 0.03, 0.7], [0.35, 2.52, 0.3, 0.03, -0.5]] as const) b.box(w, h, 0.02, 0.01, PAL.white, { at: [x, y, WALL + 0.07], rot: [0, 0, r] });
  bunting(b, -1.8, 4.4, 3.6, WALL + 0.2, 11);
  lamp(b, 0.2, 3.2, WALL + 1.1, PAL.mint);
};

export const MORE_ROOMS: Partial<Record<RoomId, RoomSpec>> = {
  ...CRAFT_ROOMS,
  barn: { back: 0xf7c9b4, friend: { x: -3.1, z: -1.3, yaw: 0.75, scale: 0.55 }, aside: [0, 0], build: barn },
  boathouse: { back: 0xcfe9f2, friend: { x: -3.1, z: -1.2, yaw: 0.8, scale: 0.55 }, aside: [0, 0], build: boathouse },
  snowshed: { back: 0xe2c09a, friend: { x: 3.0, z: -1.2, yaw: -0.8, scale: 0.55 }, aside: [0, 0], build: snowshed },
  hall: { back: 0xdff0f4, friend: { x: -3.3, z: -1.2, yaw: 0.8, scale: 0.55 }, aside: [0, 0], build: hall },
  den: { back: 0xe4f3dc, friend: { x: -2.5, z: -1.0, yaw: 0.7, scale: 0.6 }, aside: [0, 0], build: den },
};
