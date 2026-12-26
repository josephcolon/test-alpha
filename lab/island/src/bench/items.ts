/** Things that lie on the tray in more than one project: pots of colour, pattern tiles, stamps, bolts of cloth. */
import { Mesh } from 'three';
import { DYES, PAL } from '../render/palette.ts';
import { Builder, type PatternId } from '../render/toy.ts';
import { ClothBuilder, FUR_SHELLS, type Dyed, type FabricMats } from './looks/fabric.ts';
import { SHAPES, shapeBadge, type ShapeId } from './shapes.ts';
import type { TraySpec } from './tray.ts';

/** The colours of the workshop: the island's dyes and a few more. */
export const HUES = [
  ...DYES,
  { id: 'mint', hex: 0x86dcb8 },
  { id: 'berry', hex: 0xe0669a },
  { id: 'cream', hex: 0xfff3d8 },
  { id: 'navy', hex: 0x4a6cc8 },
  { id: 'sea', hex: 0x3f9fd8 },
  { id: 'peach', hex: 0xffb48a },
] as const;
export type HueId = (typeof HUES)[number]['id'];
export const HUE_IDS = HUES.map((h) => h.id) as HueId[];
/** Also understands colours the children mixed themselves: 'x' and six hex digits. */
export const hexOf = (id: string): number => HUES.find((h) => h.id === id)?.hex ?? (/^x[0-9a-f]{6}$/.test(id) ? Number.parseInt(id.slice(1), 16) : 0xffffff);
export const mixedId = (hex: number): string => 'x' + hex.toString(16).padStart(6, '0');
const tilt = [0.28, -0.22, 0] as const;

/** A glass of paint. */
export const pot = (hue: string, more: Partial<TraySpec> = {}): TraySpec => ({
  id: 'hue:' + hue,
  size: 0.62,
  turn: [0.5, 0, 0],
  obj: () => {
    const c = hexOf(hue);
    return new Builder()
      .tube(0.46, 0.4, 0.66, PAL.cream, { at: [0, -0.06, 0], seg: 22 })
      .tube(0.475, 0.45, 0.34, c, { at: [0, -0.04, 0], seg: 22 })
      .tube(0.41, 0.41, 0.05, c, { at: [0, 0.27, 0], seg: 22 })
      .ball(0.13, 0xffffff, { at: [-0.16, 0.29, -0.08], scale: [1, 0.2, 0.7], seg: 10 })
      .mesh();
  },
  ...more,
});
/** A ball of dye, for hair and gems. */
export const drop = (hue: string, more: Partial<TraySpec> = {}): TraySpec => ({
  id: 'hue:' + hue,
  size: 0.5,
  obj: () =>
    new Builder()
      .ball(0.42, hexOf(hue), { at: [0, -0.06, 0], seg: 22 })
      .cone(0.25, 0.36, hexOf(hue), { at: [0, 0.4, 0], seg: 18 })
      .ball(0.09, 0xffffff, { at: [-0.15, 0.08, 0.36], seg: 8 })
      .mesh(),
  ...more,
});
/** A tile that shows a pattern to roll on. */
export const tile = (id: PatternId, back: number, ink: number, more: Partial<TraySpec> = {}): TraySpec => ({
  id: 'pat:' + id,
  size: 0.66,
  turn: tilt,
  obj: () => new Builder().box(1.05, 1.05, 0.16, 0.14, back, { seg: 3, pat: id, color2: ink }).mesh(),
  ...more,
});
/** A rubber stamp: its picture in front, a handle behind. */
export const stamper = (shape: ShapeId, hex: number, more: Partial<TraySpec> = {}): TraySpec => ({
  id: 'shape:' + shape,
  size: 0.55,
  turn: tilt,
  obj: () =>
    new Builder()
      .add(shapeBadge(shape, 0.46, 0.12, 30), hex, { at: [0, 0, 0.05] })
      .tube(0.4, 0.4, 0.1, PAL.wood, { rot: [Math.PI / 2, 0, 0], seg: 22 })
      .mesh(),
  ...more,
});
/** A small cushion of cloth: shows fabric, colour and print as they really are. */
export function swatch(id: string, d: Dyed, mats: FabricMats, more: Partial<TraySpec> = {}): TraySpec {
  return {
    id,
    size: 0.5,
    turn: [0.12, -0.3, 0.06],
    obj: () => {
      const b = new ClothBuilder(),
        r = 0.46;
      b.sheet(
        12,
        10,
        (u, v, o) => {
          const a = (u - 0.5) * 2,
            c = (v - 0.5) * 2,
            k = Math.pow(Math.max(0, 1 - a ** 4), 0.5) * Math.pow(Math.max(0, 1 - c ** 4), 0.5);
          o.set(a * r * (1 - 0.1 * c * c), c * r * (1 - 0.1 * a * a), k * 0.2);
        },
        (u, v) => [u * 0.62, v * 0.62, 0],
        d,
      );
      return new Mesh(b.build(d.fabric === 'fur' ? FUR_SHELLS : 1), d.fabric === 'fur' ? mats.fur : mats.flat);
    },
    ...more,
  };
}
/** Any model as an item: moved so that its middle is the middle. */
export const model = (
  id: string,
  size: number,
  mid: readonly [number, number, number],
  build: (b: Builder) => void,
  more: Partial<TraySpec> = {},
): TraySpec => ({
  id,
  size,
  turn: [0.12, -0.45, 0],
  obj: () => {
    const b = new Builder();
    build(b);
    const m = b.mesh();
    m.geometry.translate(-mid[0], -mid[1], -mid[2]);
    m.geometry.computeBoundingSphere();
    return m;
  },
  ...more,
});
export const isShape = (x: string): x is ShapeId => x in SHAPES;
