/** Crowns and hats for the unicorn. The brim sits at y = 0 behind her horn; about 0.75 wide. Some carry gems the child sets. */
import { LatheGeometry, Vector2 } from 'three';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { shapeBadge, tubeThrough } from '../shapes.ts';

const HALF = Math.PI / 2,
  TAU = Math.PI * 2;
export interface HatKind {
  id: string;
  /** Places for gems on her left: angle from the front, height, distance from the middle. Each gem has a twin on the other side. */ gems: readonly (readonly [
    number,
    number,
    number,
  ])[];
  build(b: Builder): void;
}
const ring = (n: number, h: number, r: number, from = 0.5, to = 1.9): [number, number, number][] =>
  Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / Math.max(1, n - 1), h, r]);
export const HATS: readonly HatKind[] = [
  {
    id: 'crown',
    gems: ring(4, 0.13, 0.43, 0.5, 2.6),
    build: (b) => {
      b.tube(0.42, 0.38, 0.24, PAL.sun, { at: [0, 0.12, 0], seg: 18 })
        .tube(0.43, 0.43, 0.06, 0xffb84d, { at: [0, 0.03, 0], seg: 18 })
        .tube(0.435, 0.435, 0.05, 0xffb84d, { at: [0, 0.23, 0], seg: 18 })
        .ball(0.36, 0xe58bb4, { at: [0, 0.18, 0], scale: [1, 0.72, 1], seg: 18 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.39;
        b.cone(0.115, 0.26, PAL.sun, { at: [Math.sin(a) * 0.4, 0.36, Math.cos(a) * 0.4], seg: 6 }).ball(
          0.055,
          PAL.cream,
          { at: [Math.sin(a) * 0.4, 0.51, Math.cos(a) * 0.4], seg: 10 },
        );
      }
    },
  },
  {
    id: 'tiara',
    gems: [
      [0.42, 0.24, 0.43],
      [0.78, 0.17, 0.43],
      [1.16, 0.1, 0.43],
    ],
    build: (b) => {
      b.ring(0.41, 0.03, 0xe9edf6, { at: [0, 0.04, 0], rot: [HALF, 0, 0], seg: 24 });
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.36,
          h = 0.36 - Math.abs(i) * 0.075;
        b.add(
          tubeThrough(
            [
              [Math.sin(a - 0.19) * 0.41, 0.04, Math.cos(a - 0.19) * 0.41, 0.024],
              [Math.sin(a) * 0.4, h, Math.cos(a) * 0.4, 0.024],
              [Math.sin(a + 0.19) * 0.41, 0.04, Math.cos(a + 0.19) * 0.41, 0.024],
            ],
            7,
            5,
          ),
          0xe9edf6,
        ).ball(0.04, PAL.cream, { at: [Math.sin(a) * 0.4, h + 0.05, Math.cos(a) * 0.4], seg: 6 });
      }
    },
  },
  {
    id: 'wreath',
    gems: [],
    build: (b) => {
      b.ring(0.4, 0.045, PAL.leafDark, { at: [0, 0.06, 0], rot: [HALF, 0, 0], seg: 21 });
      const cols = [PAL.pink, PAL.sun, PAL.white, PAL.lilac, PAL.coral];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU,
          x = Math.sin(a) * 0.42,
          z = Math.cos(a) * 0.42,
          c = cols[i % 5]!;
        b.add(shapeBadge('flower', 0.145, 0.05, 10), c, { at: [x, 0.09, z], rot: [-0.35, a, 0] })
          .ball(0.04, c === PAL.sun ? PAL.coral : PAL.sun, { at: [x * 1.12, 0.115, z * 1.12], seg: 6 })
          .ball(0.075, PAL.leaf, {
            at: [Math.sin(a + 0.28) * 0.42, 0.03, Math.cos(a + 0.28) * 0.42],
            scale: [1, 0.5, 1],
            seg: 8,
          });
      }
    },
  },
  {
    id: 'princess',
    gems: ring(3, 0.09, 0.42),
    build: (b) => {
      b.lathe(
        [
          [0.4, 0],
          [0.41, 0.05],
          [0.22, 0.6],
          [0.045, 1.08],
          [0, 1.1],
        ],
        PAL.lilac,
        { seg: 18, pat: 'stars', color2: PAL.cream },
      )
        .tube(0.415, 0.41, 0.12, PAL.sun, { at: [0, 0.07, 0], seg: 18 })
        .ball(0.08, PAL.pink, { at: [0, 1.1, 0], seg: 12 });
      for (const s of [-1, 0, 1])
        b.add(
          tubeThrough(
            [
              [0, 1.08, 0, 0.03],
              [s * 0.1, 0.98, -0.24, 0.06],
              [s * 0.22, 0.56, -0.42, 0.075],
              [s * 0.3, 0.1, -0.5, 0.05],
              [s * 0.34, -0.2, -0.62, 0.01],
            ],
            12,
            7,
          ),
          s ? 0xffd0e2 : 0xffb9d3,
        );
    },
  },
  {
    id: 'sunhat',
    gems: [],
    build: (b) => {
      const g = new LatheGeometry(
        [
          [0, 0.03],
          [0.4, 0.0],
          [0.72, -0.05],
          [0.77, -0.02],
          [0.72, 0.02],
          [0.4, 0.09],
        ].map((p) => new Vector2(p[0], p[1])),
        28,
      );
      b.add(g, 0xffe3a6)
        .lathe(
          [
            [0.4, 0.04],
            [0.385, 0.27],
            [0.27, 0.42],
            [0, 0.46],
          ],
          0xffe3a6,
          { seg: 18 },
        )
        .tube(0.41, 0.415, 0.13, PAL.coral, { at: [0, 0.13, 0], seg: 18 })
        .add(shapeBadge('flower', 0.17, 0.06, 10), PAL.white, { at: [0.3, 0.17, 0.34], rot: [0, 0.72, 0] })
        .ball(0.06, PAL.sun, { at: [0.345, 0.17, 0.39], seg: 10 });
    },
  },
  {
    id: 'beret',
    gems: ring(3, 0.15, 0.55),
    build: (b) => {
      b.ball(0.52, PAL.berry, { at: [0.05, 0.17, -0.02], rot: [0.12, 0, -0.14], scale: [1.05, 0.42, 1.05], seg: 18 })
        .tube(0.385, 0.38, 0.1, 0xc9588a, { at: [0, 0.03, 0], seg: 16 })
        .pill(0.025, 0.07, 0xc9588a, { at: [0.09, 0.41, -0.02], seg: 6 });
    },
  },
  {
    id: 'ribbon',
    gems: [],
    build: (b) => {
      for (const s of [-1, 1])
        b.ball(0.29, PAL.pink, {
          at: [s * 0.31, 0.2, 0],
          rot: [0, 0, s * 0.42],
          scale: [1, 0.68, 0.42],
          seg: 18,
          pat: 'dots',
          color2: PAL.cream,
        }).add(
          tubeThrough(
            [
              [0, 0.12, 0.02, 0.05],
              [s * 0.16, -0.02, -0.14, 0.08],
              [s * 0.26, -0.3, -0.3, 0.075],
              [s * 0.36, -0.46, -0.36, 0.02],
            ],
            10,
            7,
          ),
          PAL.berry,
        );
      b.ball(0.12, PAL.berry, { at: [0, 0.18, 0.04], seg: 14 }).ring(0.38, 0.025, PAL.berry, {
        at: [0, 0.02, 0],
        rot: [HALF, 0, 0],
        seg: 19,
      });
    },
  },
  {
    id: 'moonhat',
    gems: [],
    build: (b) => {
      b.lathe(
        [
          [0.38, 0],
          [0.42, 0.05],
          [0.4, 0.2],
          [0.27, 0.36],
          [0, 0.42],
        ],
        PAL.sky,
        { seg: 18, pat: 'stars', color2: PAL.sun },
      )
        .ring(0.4, 0.07, PAL.cream, { at: [0, 0.05, 0], rot: [HALF, 0, 0], seg: 19 })
        .add(shapeBadge('moon', 0.26, 0.07, 16), PAL.sun, { at: [0, 0.6, 0], rot: [0, 0, 0.3] })
        .ball(0.05, PAL.cream, { at: [0.03, 0.42, 0], seg: 6 });
    },
  },
];
export const hatOf = (id: unknown): HatKind | null => HATS.find((h) => h.id === id) ?? null;
/** A cut stone that catches the light: drawn small and round, with a bright cap. */
export function gem(b: Builder, hex: number, at: readonly [number, number, number], rotY: number, r = 0.075): void {
  b.ball(r, hex, { at, rot: [0, rotY, 0], scale: [1, 1.15, 0.7], seg: 8, rings: 5 })
    .ball(r * 0.36, 0xffffff, {
      at: [at[0] + Math.sin(rotY) * r * 0.55 - r * 0.2, at[1] + r * 0.45, at[2] + Math.cos(rotY) * r * 0.55],
      seg: 6,
    })
    .ring(r * 0.95, r * 0.18, 0xfff0c0, { at, rot: [0, rotY, 0], seg: 12 });
}
export const gemAt = (h: HatKind, i: number): readonly [number, number, number] => {
  const g = h.gems[i]!;
  return [Math.sin(g[0]) * g[2], g[1], Math.cos(g[0]) * g[2]];
};
