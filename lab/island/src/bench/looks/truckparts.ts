/** Wheels and things to bolt on. Wheels turn about x and are about 0.47 in radius; the rest is built in the space of the truck's body. */
import { BoxGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { prism, shapeBadge, tubeThrough } from '../shapes.ts';

const HALF = Math.PI / 2,
  TAU = Math.PI * 2;
/** A round tyre: radius, width, how round its shoulders are. */
function tyre(r: number, w: number, k = 0.13, inner = 0.2, seg = 24): BufferGeometry {
  const h = w / 2,
    g = new LatheGeometry(
      [
        [r - inner, -h],
        [r - k, -h],
        [r - k * 0.3, -h + k * 0.3],
        [r, -h + k],
        [r, h - k],
        [r - k * 0.3, h - k * 0.3],
        [r - k, h],
        [r - inner, h],
      ].map((p) => new Vector2(p[0], p[1])),
      seg,
    );
  g.rotateZ(HALF);
  return g;
}
const disc = (b: Builder, r: number, w: number, c: number, seg = 20): Builder =>
  b.tube(r, r, w, c, { rot: [0, 0, HALF], seg });
/** Badges on both cheeks of a wheel. */
const cheeks = (b: Builder, make: () => BufferGeometry, c: number, x: number): void => {
  for (const s of [-1, 1]) b.add(make(), c, { at: [s * x, 0, 0], rot: [0, s * HALF, 0] });
};
export interface WheelKind {
  id: string;
  r: number;
  build(b: Builder): void;
}
export const WHEELS: readonly WheelKind[] = [
  {
    id: 'round',
    r: 0.47,
    build: (b) => {
      b.add(tyre(0.47, 0.38), PAL.tyre);
      disc(b, 0.27, 0.42, PAL.cream);
      disc(b, 0.12, 0.47, PAL.sun, 12);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        b.tube(0.034, 0.034, 0.45, 0xc9bfd6, {
          at: [0, Math.cos(a) * 0.19, Math.sin(a) * 0.19],
          rot: [0, 0, HALF],
          seg: 6,
        });
      }
    },
  },
  {
    id: 'monster',
    r: 0.57,
    build: (b) => {
      b.add(tyre(0.52, 0.48, 0.12, 0.24), 0x5b5470);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        for (const s of [-1, 1]) {
          const w = a + (s > 0 ? 0.26 : 0);
          b.add(new BoxGeometry(0.21, 0.09, 0.15), 0x6d6586, {
            at: [s * 0.12, Math.cos(w) * 0.53, Math.sin(w) * 0.53],
            rot: [w, 0, 0],
          });
        }
      }
      disc(b, 0.29, 0.5, PAL.coral);
      disc(b, 0.17, 0.53, PAL.cream);
      disc(b, 0.09, 0.57, PAL.coral, 12);
    },
  },
  {
    id: 'balloon',
    r: 0.5,
    build: (b) => {
      b.ring(0.31, 0.2, PAL.sky, { rot: [0, HALF, 0], scale: [1, 1, 1.15], seg: 24, pat: 'dots', color2: PAL.cream });
      disc(b, 0.17, 0.4, PAL.pink);
      disc(b, 0.08, 0.45, PAL.cream, 12);
    },
  },
  {
    id: 'star',
    r: 0.47,
    build: (b) => {
      b.add(tyre(0.47, 0.38), 0x7b6fa8);
      disc(b, 0.3, 0.41, PAL.lilac, 24);
      cheeks(b, () => shapeBadge('star', 0.27, 0.05), PAL.sun, 0.2);
      cheeks(b, () => shapeBadge('dot', 0.07, 0.03), PAL.cream, 0.245);
    },
  },
  {
    id: 'flower',
    r: 0.47,
    build: (b) => {
      b.add(tyre(0.47, 0.36), 0x6fbf8a);
      disc(b, 0.31, 0.38, 0xe9f9ec, 24);
      for (const s of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          b.ball(0.1, PAL.pink, {
            at: [s * 0.19, Math.cos(a) * 0.17, Math.sin(a) * 0.17],
            scale: [0.45, 1, 1],
            seg: 7,
          });
        }
      for (const s of [-1, 1]) b.ball(0.095, PAL.sun, { at: [s * 0.21, 0, 0], scale: [0.6, 1, 1], seg: 7 });
    },
  },
  {
    id: 'wood',
    r: 0.48,
    build: (b) => {
      b.add(tyre(0.48, 0.24, 0.05, 0.1), PAL.woodDark);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        b.box(0.11, 0.36, 0.085, 0.035, PAL.wood, { at: [0, Math.cos(a) * 0.23, Math.sin(a) * 0.23], rot: [a, 0, 0] });
      }
      disc(b, 0.12, 0.34, PAL.coral, 14);
      disc(b, 0.06, 0.4, PAL.cream, 10);
    },
  },
  {
    id: 'candy',
    r: 0.47,
    build: (b) => {
      b.add(tyre(0.47, 0.34, 0.16, 0.12), PAL.coral);
      const cols = [PAL.coral, PAL.cream];
      for (const s of [-1, 1])
        for (let i = 0; i < 10; i++) {
          const p: [number, number, number, number][] = [];
          for (let k = 0; k < 4; k++) {
            const a = (i / 10) * TAU + k * 0.42 * s,
              r = 0.05 + k * 0.1;
            p.push([s * (0.17 - k * 0.012), Math.cos(a) * r, Math.sin(a) * r, 0.02 + k * 0.026]);
          }
          b.add(tubeThrough(p, 4, 5), cols[i % 2]!);
        }
      for (const s of [-1, 1]) b.ball(0.07, PAL.sun, { at: [s * 0.19, 0, 0], scale: [0.6, 1, 1], seg: 10 });
    },
  },
  {
    id: 'snow',
    r: 0.5,
    build: (b) => {
      b.add(tyre(0.46, 0.44, 0.14), 0x6e86b4);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        b.ball(0.055, PAL.cream, { at: [i % 2 ? 0.1 : -0.1, Math.cos(a) * 0.46, Math.sin(a) * 0.46], seg: 6 });
      }
      disc(b, 0.27, 0.46, 0xe4f6ff);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          b.add(new BoxGeometry(0.04, 0.44, 0.055), PAL.sky, { at: [s * 0.235, 0, 0], rot: [(i / 3) * Math.PI, 0, 0] });
    },
  },
];
export const wheelOf = (id: unknown): WheelKind => WHEELS.find((w) => w.id === id) ?? WHEELS[0]!;

export type GadgetSlot = 'roof' | 'nose' | 'tail';
export interface Gadget {
  id: string;
  slot: GadgetSlot;
  /** Middle and size, for the tray. */ mid: readonly [number, number, number];
  size: number;
  build(b: Builder): void;
}
const lampAt = (b: Builder, x: number, y: number, z: number, r: number): void => {
  b.tube(r, r * 0.7, r * 0.9, PAL.cream, { at: [x, y, z], rot: [HALF, 0, 0], seg: 16 }).ball(r * 0.86, 0xfff1bf, {
    at: [x, y, z + r * 0.42],
    scale: [1, 1, 0.45],
    seg: 14,
    pat: 'glow',
    color2: 0xffe08a,
  });
};
export const GADGETS: readonly Gadget[] = [
  {
    id: 'lamps',
    slot: 'roof',
    mid: [0, 2.42, 0.78],
    size: 0.72,
    build: (b) => {
      b.box(1.3, 0.09, 0.14, 0.04, PAL.coral, { at: [0, 2.3, 0.78] });
      for (let i = 0; i < 4; i++) lampAt(b, -0.48 + i * 0.32, 2.46, 0.82, 0.145);
    },
  },
  {
    id: 'trumpets',
    slot: 'roof',
    mid: [0, 2.42, 0.6],
    size: 0.62,
    build: (b) => {
      for (const s of [-1, 1])
        b.lathe(
          [
            [0.035, -0.55],
            [0.045, 0],
            [0.07, 0.22],
            [0.13, 0.36],
            [0.2, 0.42],
            [0.19, 0.44],
            [0.05, 0.34],
          ],
          PAL.sun,
          { at: [s * 0.24, 2.44, 0.56], rot: [HALF, 0, 0], seg: 16 },
        )
          .ball(0.1, PAL.coral, { at: [s * 0.24, 2.44, 0.0], seg: 12 })
          .box(0.09, 0.2, 0.09, 0.03, PAL.cream, { at: [s * 0.24, 2.31, 0.5] });
    },
  },
  {
    id: 'rack',
    slot: 'roof',
    mid: [0, 2.48, 0.5],
    size: 0.78,
    build: (b) => {
      for (const s of [-1, 1]) b.box(0.07, 0.09, 1.02, 0.03, PAL.woodDark, { at: [s * 0.52, 2.3, 0.52] });
      for (let i = 0; i < 4; i++)
        b.add(new BoxGeometry(1.16, 0.06, 0.12), PAL.wood, { at: [0, 2.37, 0.14 + i * 0.26] });
      b.box(0.52, 0.3, 0.42, 0.08, PAL.sky, { at: [-0.24, 2.55, 0.36], seg: 2 })
        .box(0.54, 0.05, 0.44, 0.02, PAL.cream, { at: [-0.24, 2.56, 0.36] })
        .tube(0.12, 0.12, 0.7, PAL.pink, { at: [0.06, 2.52, 0.76], rot: [0, 0, HALF], seg: 12 })
        .tube(0.07, 0.07, 0.72, PAL.cream, { at: [0.06, 2.52, 0.76], rot: [0, 0, HALF], seg: 10 })
        .ball(0.17, PAL.sun, { at: [0.36, 2.56, 0.34], seg: 14 });
    },
  },
  {
    id: 'ears',
    slot: 'roof',
    mid: [0, 2.4, 0.6],
    size: 0.7,
    build: (b) => {
      for (const s of [-1, 1])
        b.ball(0.27, 0xc99a6b, { at: [s * 0.52, 2.36, 0.56], scale: [1, 1, 0.55], seg: 16 }).ball(0.16, 0xffc9b4, {
          at: [s * 0.52, 2.37, 0.68],
          scale: [1, 1, 0.35],
          seg: 14,
        });
    },
  },
  {
    id: 'propeller',
    slot: 'roof',
    mid: [0, 2.5, 0.56],
    size: 0.62,
    build: (b) => {
      b.ball(0.34, PAL.mint, {
        at: [0, 2.22, 0.56],
        scale: [1, 0.7, 1],
        seg: 18,
        pat: 'stripes',
        color2: PAL.cream,
      }).tube(0.035, 0.035, 0.26, PAL.cream, { at: [0, 2.54, 0.56], seg: 8 });
      for (const s of [-1, 1])
        b.ball(0.24, s < 0 ? PAL.coral : PAL.sun, {
          at: [s * 0.24, 2.68, 0.56],
          scale: [1, 0.13, 0.36],
          rot: [s * 0.35, 0, 0],
          seg: 12,
        });
      b.ball(0.065, PAL.coral, { at: [0, 2.7, 0.56], seg: 10 });
    },
  },
  {
    id: 'board',
    slot: 'roof',
    mid: [0, 2.4, 0.35],
    size: 1.05,
    build: (b) => {
      for (const z of [0.05, 0.85]) b.box(1.1, 0.07, 0.1, 0.03, PAL.cream, { at: [0, 2.28, z] });
      b.ball(1, PAL.sky, {
        at: [0, 2.38, 0.35],
        scale: [0.36, 0.06, 1.15],
        seg: 22,
        pat: 'stripes',
        color2: PAL.sun,
      }).cone(0.1, 0.2, PAL.coral, { at: [0, 2.5, -0.6], scale: [0.35, 1, 1], seg: 8 });
    },
  },
  {
    id: 'bull',
    slot: 'nose',
    mid: [0, 0.85, 1.72],
    size: 0.8,
    build: (b) => {
      b.add(
        tubeThrough(
          [
            [-0.68, 0.5, 1.56, 0.07],
            [-0.62, 1.02, 1.66, 0.07],
            [0, 1.1, 1.74, 0.07],
            [0.62, 1.02, 1.66, 0.07],
            [0.68, 0.5, 1.56, 0.07],
          ],
          18,
          7,
        ),
        PAL.metal,
      ).box(1.46, 0.18, 0.2, 0.08, PAL.metal, { at: [0, 0.6, 1.66], seg: 2 });
      for (const s of [-1, 1]) b.ball(0.1, PAL.coral, { at: [s * 0.44, 0.62, 1.78], seg: 12 });
    },
  },
  {
    id: 'moustache',
    slot: 'nose',
    mid: [0, 1.0, 1.42],
    size: 0.62,
    build: (b) => {
      for (const s of [-1, 1])
        b.add(
          tubeThrough(
            [
              [0, 1.03, 1.42, 0.075],
              [s * 0.2, 0.97, 1.46, 0.125],
              [s * 0.42, 0.99, 1.4, 0.085],
              [s * 0.57, 1.14, 1.34, 0.02],
            ],
            14,
            8,
          ),
          0x9a6b4a,
        );
    },
  },
  {
    id: 'daisy',
    slot: 'nose',
    mid: [0, 0.76, 1.66],
    size: 0.4,
    build: (b) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.ball(0.13, PAL.white, {
          at: [Math.cos(a) * 0.22, 0.8 + Math.sin(a) * 0.22, 1.64],
          scale: [1, 1, 0.4],
          seg: 10,
        });
      }
      b.ball(0.14, PAL.sun, { at: [0, 0.8, 1.68], scale: [1, 1, 0.6], seg: 14 });
    },
  },
  {
    id: 'bumper',
    slot: 'nose',
    mid: [0, 0.6, 1.66],
    size: 0.8,
    build: (b) => {
      b.box(1.62, 0.32, 0.28, 0.14, PAL.mint, { at: [0, 0.58, 1.62], seg: 3 });
      for (const s of [-1, 1]) lampAt(b, s * 0.52, 0.62, 1.76, 0.13);
      b.add(shapeBadge('star', 0.16, 0.05), PAL.sun, { at: [0, 0.6, 1.75] });
    },
  },
  {
    id: 'flag',
    slot: 'tail',
    mid: [0, 2.2, -1.2],
    size: 0.9,
    build: (b) => {
      for (const s of [-1, 1]) {
        b.tube(0.032, 0.032, 1.5, PAL.cream, { at: [s * 0.62, 2.0, -1.3], seg: 8 }).ball(0.07, PAL.sun, {
          at: [s * 0.62, 2.78, -1.3],
          seg: 10,
        });
        for (let i = 0; i < 4; i++)
          b.add(new BoxGeometry(0.03, 0.36 - i * 0.03, 0.16), i % 2 ? PAL.cream : s < 0 ? PAL.coral : PAL.sky, {
            at: [s * 0.62 + Math.sin(i * 1.5) * 0.035, 2.5, -1.4 - i * 0.145],
          });
      }
    },
  },
  {
    id: 'pipes',
    slot: 'tail',
    mid: [0, 1.9, -0.1],
    size: 0.8,
    build: (b) => {
      for (const s of [-1, 1]) {
        b.tube(0.085, 0.085, 1.3, PAL.metal, { at: [s * 0.66, 1.75, -0.04], seg: 12 })
          .add(
            tubeThrough(
              [
                [s * 0.66, 2.38, -0.04, 0.085],
                [s * 0.68, 2.52, -0.1, 0.09],
                [s * 0.7, 2.6, -0.24, 0.11],
              ],
              6,
              12,
            ),
            PAL.metal,
          )
          .box(0.21, 0.1, 0.21, 0.04, PAL.coral, { at: [s * 0.66, 1.5, -0.04] });
      }
    },
  },
  {
    id: 'spare',
    slot: 'tail',
    mid: [0, 1.2, -1.62],
    size: 0.5,
    build: (b) => {
      const g = tyre(0.42, 0.24, 0.1, 0.2);
      g.rotateY(HALF);
      b.add(g, PAL.tyre, { at: [0, 1.22, -1.62] })
        .tube(0.24, 0.24, 0.26, PAL.sun, { at: [0, 1.22, -1.62], rot: [HALF, 0, 0], seg: 18 })
        .add(shapeBadge('star', 0.17, 0.04), PAL.cream, { at: [0, 1.22, -1.75], rot: [0, Math.PI, 0] });
    },
  },
  {
    id: 'fins',
    slot: 'tail',
    mid: [0, 1.6, -1.3],
    size: 0.8,
    build: (b) => {
      for (const s of [-1, 1]) {
        b.add(prism(0.42, 0, 0.12, 3), PAL.lilac, {
          at: [s * 0.76, 1.6, -1.16],
          rot: [0, HALF, 0],
          scale: [1.1, 1, 1],
        }).ball(0.09, 0xffb3a0, { at: [s * 0.78, 1.52, -1.55], seg: 10, pat: 'glow', color2: 0xff9a80 });
      }
    },
  },
];
export const gadgetOf = (slot: GadgetSlot, id: unknown): Gadget | null =>
  GADGETS.find((g) => g.slot === slot && g.id === id) ?? null;
