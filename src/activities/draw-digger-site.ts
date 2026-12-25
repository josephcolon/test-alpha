/**
 * The building site (defs/digger-site.ts): what can be built there, what the
 * hole is filled with, what may lie in the ground, and every drawing. Pure.
 *
 * Something built is a box of 230 x 140 standing on y = 134, made of parts
 * that lie one over the other in a fixed order, whichever goes up first.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, bush, circle, cloud, coneTree, ellipse, fence, flowers, group, mix, path, rect, roundTree, shadow, soft, starPath, stroke, svg } from '../art/toy';
import type { Rng } from '../core/rng';
import { shelf, type Shelf } from '../core/supplies';
import type { DyeColor, Fabric } from '../core/types';
import type { Point } from '../ui/hand';
import type { Rect } from '../world/layout';
import { diggerSvg } from './draw-two';

/* ================================================================== */
/* What a visit is made of                                             */
/* ================================================================== */

export type BuildId = 'slide' | 'bridge' | 'swing' | 'tunnel' | 'fountain' | 'tower';
export const BUILDS: Shelf<BuildId> = shelf('site-build', [
  { id: 'slide' }, { id: 'bridge' }, { id: 'swing' },
  { id: 'tunnel', level: 2, trips: 2 }, { id: 'fountain', level: 3, trips: 4 }, { id: 'tower', level: 4, trips: 6 },
]);
export type FillId = 'gravel' | 'sand' | 'brick' | 'pebbles' | 'glass' | 'gold';
export const FILLS: Shelf<FillId> = shelf('site-fill', [
  { id: 'gravel' }, { id: 'sand' }, { id: 'brick' }, { id: 'pebbles', level: 2, trips: 2 }, { id: 'glass', level: 3, trips: 4 }, { id: 'gold', level: 5, trips: 8 },
]);
export type FindId = 'marble' | 'shell' | 'spoon' | 'key' | 'teapot' | 'crown';
export const FINDS: Shelf<FindId> = shelf('site-find', [
  { id: 'marble' }, { id: 'shell' }, { id: 'spoon' }, { id: 'key', level: 2, trips: 2 }, { id: 'teapot', level: 3, trips: 4 }, { id: 'crown', level: 5, trips: 8 },
]);

/** The hole, in field units; its depth depends on the rows of soil. */
export const PIT = { x: 288, y: 250, w: 168, row: 44 } as const;

export interface Clod {
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
}
/** The soil to dig out: how many lumps in each row, from the top. */
const ROWS: Record<number, readonly number[]> = { 1: [3], 2: [4], 3: [3, 2], 4: [3, 3], 5: [4, 3] };
export function clods(level: number): Clod[] {
  return (ROWS[level] ?? ROWS[1]).flatMap((count, row) =>
    Array.from({ length: count }, (_, i) => ({ x: PIT.x + (PIT.w / count) * i, y: PIT.y + PIT.row * row, w: PIT.w / count, h: PIT.row, row })),
  );
}
export const pitDepth = (level: number): number => (ROWS[level] ?? ROWS[1]).length * PIT.row;

export interface SitePlan {
  clods: Clod[];
  depth: number;
  /** Lumps that hide something, and what. */
  hidden: Array<{ clod: number; find: FindId }>;
  /** What lies ready to fill the hole, and how many loads it takes. */
  fills: FillId[];
  loads: number;
  /** Lumps to roll flat. */
  bumps: number;
  /** Parts of the thing that is built. */
  parts: number;
  /** Colours of each picture on offer. */
  machine: DyeColor;
}
export function planSite(level: number, rng: Rng, fills: readonly FillId[], find: FindId, more: readonly FindId[]): SitePlan {
  const lumps = clods(level);
  const last = lumps[lumps.length - 1].row;
  const deep = lumps.map((c, i) => ({ c, i })).filter(({ c }) => c.row === last).map(({ i }) => i);
  const top = lumps.map((_, i) => i).filter((i) => !deep.includes(i));
  const hidden = [{ clod: rng.pick(deep), find }];
  const second = more.filter((f) => f !== find);
  if (level >= 3 && top.length && second.length) hidden.push({ clod: rng.pick(top), find: rng.pick(second) });
  const loads = level >= 3 ? 3 : 2;
  return {
    clods: lumps,
    depth: pitDepth(level),
    hidden,
    fills: rng.sample(fills, Math.min(4, loads + 1)),
    loads,
    bumps: [3, 4, 4, 5, 5][Math.min(5, Math.max(1, level)) - 1],
    parts: level >= 5 ? 5 : level >= 3 ? 4 : 3,
    machine: rng.pick(['orange', 'yellow', 'green', 'aqua', 'pink'] as const),
  };
}

export interface BuildColours {
  a: DyeColor;
  b: DyeColor;
  c: DyeColor;
}
const SETS: ReadonlyArray<readonly [DyeColor, DyeColor, DyeColor]> = [
  ['red', 'yellow', 'blue'], ['blue', 'orange', 'green'], ['purple', 'aqua', 'yellow'], ['green', 'pink', 'yellow'], ['orange', 'blue', 'red'], ['aqua', 'red', 'purple'],
];
/** A set of colours for each picture on offer, all different. */
export const colourSets = (rng: Rng, count: number): BuildColours[] => rng.sample(SETS, count).map(([a, b, c]) => ({ a, b, c }));

/* ================================================================== */
/* The things that are built                                           */
/* ================================================================== */

export const BUILD = { w: 230, h: 140, ground: 134 } as const;

interface PartDef {
  id: string;
  /** The room the part takes in the build's own box. */
  box: Rect;
  draw(c: BuildColours): string;
}
export interface Stage {
  /** Where the friend goes (their feet), in the build's own box. */
  walk?: readonly Point[];
  /** What else moves: the seat swings, the water rises one step. */
  moves?: 'seat' | 'water';
  /** Hidden behind what was built. */
  behind?: boolean;
}
interface BuildDef {
  base?(c: BuildColours): string;
  parts: readonly PartDef[];
  /** One tap each. */
  stages: readonly Stage[];
}

const bar = (x: number, y: number, w: number, h: number, c: DyeColor, r = Math.min(w, h) / 2): string =>
  rect(x, y + 3, w, h, r, dyeDeep(c)) + rect(x, y, w, h, r, DYE[c]) + (w > h ? rect(x + r, y + 2, Math.max(2, w * 0.5), Math.min(3, h * 0.26), 1.5, '#ffffff', { opacity: 0.45 }) : rect(x + w * 0.2, y + r, Math.min(3, w * 0.26), Math.max(2, h * 0.4), 1.5, '#ffffff', { opacity: 0.45 }));
const pole = (d: string, c: DyeColor, w = 8): string => stroke(d, dyeDeep(c), w, { transform: 'translate(1.6 1.6)' }) + stroke(d, DYE[c], w);
const STONE = { main: '#d9d3e8', light: '#ece8f5', deep: '#b7aed0' } as const;
const stones = (list: ReadonlyArray<readonly [number, number, number, number]>): string => list.map(([x, y, w, h], i) => rect(x, y, w, h, 5, i % 3 === 1 ? STONE.light : i % 3 === 2 ? '#cbc3de' : STONE.main)).join('');
const pt = (x: number, y: number): Point => ({ x, y });

/** The stones round the tunnel's mouth never have the green of the hill. */
const ring = (c: BuildColours): DyeColor => (c.a === 'green' ? c.c : c.a);

export const BUILD_DEFS: Record<BuildId, BuildDef> = {
  slide: {
    parts: [
      {
        id: 'roof', box: { x: 34, y: 0, w: 68, h: 44 },
        draw: (c) => bar(44, 22, 6, 24, 'white', 3) + bar(86, 22, 6, 24, 'white', 3) + soft('M38 26L68 6L98 26Z', dyeDeep(c.b), 7, { transform: 'translate(0 3)' }) + soft('M38 26L68 6L98 26Z', DYE[c.b], 7) + soft('M50 21L67 9.500L64 21Z', dyeLight(c.b), 3),
      },
      {
        id: 'deck', box: { x: 34, y: 36, w: 68, h: 100 },
        draw: (c) => bar(44, 40, 8, 94, c.c, 4) + bar(85, 40, 8, 94, c.c, 4) + stroke('M52 124L84 84M52 84L84 124', dyeDeep(c.c), 4.6) + bar(46, 42, 46, 7, c.a, 3.5) + [58, 68, 78].map((x) => rect(x - 1.8, 46, 3.6, 18, 1.8, dyeLight(c.a))).join('') + bar(36, 64, 64, 10, c.b, 5),
      },
      {
        id: 'ladder', box: { x: 4, y: 58, w: 46, h: 78 },
        draw: (c) => pole('M12 133L36 64', c.a, 6.5) + pole('M24 133L46 72', c.a, 6.5) + [0, 1, 2, 3].map((i) => stroke(`M${17 + i * 5.6} ${120 - i * 15}L${30 + i * 5} ${120 - i * 15}`, DYE.white, 5)).join(''),
      },
      {
        id: 'chute', box: { x: 88, y: 50, w: 138, h: 86 },
        draw: (c) => bar(146, 104, 7, 30, c.c, 3.5) + stroke('M97 69C132 70 136 126 214 126', dyeDeep(c.a), 17, { transform: 'translate(0 4)' }) + stroke('M97 67C132 68 136 124 214 124', DYE[c.a], 17) + stroke('M99 63C134 65 140 119 210 119.600', dyeLight(c.a), 4),
      },
      {
        id: 'sand', box: { x: 170, y: 108, w: 60, h: 30 },
        draw: (c) => ellipse(200, 132, 29, 7, '#e9c98f') + path('M174 132Q186 118 200 120Q216 118 227 132Z', '#f6dfb0') + path('M206 114H222L219.500 129H208.500Z', DYE[c.b]) + rect(204.500, 111, 19, 5, 2.5, dyeLight(c.b)) + stroke('M208 111Q214 102 220 111', dyeDeep(c.b), 2.4),
      },
    ],
    stages: [
      { walk: [pt(-30, 134), pt(12, 130), pt(40, 72), pt(66, 64)] },
      { walk: [pt(66, 64), pt(98, 62), pt(124, 82), pt(146, 108), pt(180, 119), pt(216, 122)] },
      { walk: [pt(216, 122), pt(226, 110), pt(240, 134)] },
    ],
  },
  bridge: {
    base: () => path('M40 134Q54 113 84 117Q116 110 148 117Q180 113 192 134Q160 143 116 142Q70 143 40 134Z', palette.waterShade) + path('M50 132Q62 118 86 121Q116 114 146 121Q172 118 182 132Q156 139 116 138Q76 139 50 132Z', palette.water) + stroke('M80 128Q92 124 104 128M126 132Q138 128 150 131', palette.waterLight, 2.6),
    parts: [
      {
        id: 'rail', box: { x: 26, y: 20, w: 178, h: 76 },
        draw: (c) => [[38, 90, 62], [66, 74, 46], [96, 66, 37], [134, 66, 37], [164, 74, 46], [192, 90, 62]].map(([x, y0, y1]) => bar(x - 3, y1, 6, y0 - y1, 'white', 3)).join('') + stroke('M36 62Q115 10 194 62', dyeDeep(c.b), 8, { transform: 'translate(0 2.4)' }) + stroke('M36 61Q115 9 194 61', DYE[c.b], 8),
      },
      {
        id: 'left', box: { x: 0, y: 84, w: 66, h: 52 },
        draw: () => soft('M8 131L30 96H60V131Z', STONE.deep, 6, { transform: 'translate(0 2)' }) + soft('M8 131L30 96H60V131Z', STONE.main, 6) + stones([[32, 99, 14, 10], [48, 99, 13, 10], [24, 112, 16, 9], [42, 112, 19, 9], [14, 123, 18, 9], [34, 123, 12, 9], [48, 123, 13, 9]]),
      },
      {
        id: 'right', box: { x: 164, y: 84, w: 66, h: 52 },
        draw: () => soft('M222 131L200 96H170V131Z', STONE.deep, 6, { transform: 'translate(0 2)' }) + soft('M222 131L200 96H170V131Z', STONE.main, 6) + stones([[169, 99, 13, 10], [184, 99, 14, 10], [169, 112, 19, 9], [190, 112, 16, 9], [169, 123, 13, 9], [184, 123, 12, 9], [198, 123, 18, 9]]),
      },
      {
        id: 'deck', box: { x: 20, y: 54, w: 190, h: 54 },
        draw: (c) => stroke('M34 100Q115 44 196 100', dyeDeep(c.a), 15, { transform: 'translate(0 4)' }) + stroke('M34 98Q115 42 196 98', DYE[c.a], 15) + [0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88].map((t) => {
          const x = 34 + 162 * t;
          const y = 98 - 112 * t * (1 - t);
          return stroke(`M${x.toFixed(1)} ${(y - 5).toFixed(1)}V${(y + 5).toFixed(1)}`, dyeDeep(c.a), 2.4, { opacity: 0.55 });
        }).join(''),
      },
      {
        id: 'boat', box: { x: 88, y: 82, w: 54, h: 54 },
        draw: (c) => bar(112, 85, 4, 34, 'white', 2) + soft('M119 88L136 112H119Z', DYE[c.b], 3) + soft('M109 94V112H97Z', dyeLight(c.b), 3) + path('M92 117H138Q134 132 124 132H106Q96 132 92 117Z', dyeDeep(c.c)) + path('M92 115H138Q134 128 124 128H106Q96 128 92 115Z', DYE[c.c]) + rect(98, 118, 24, 3, 1.5, dyeLight(c.c)),
      },
    ],
    stages: [
      { walk: [pt(-32, 134), pt(10, 130), pt(34, 94), pt(74, 74), pt(115, 66)] },
      { walk: [pt(115, 66), pt(156, 74), pt(196, 94), pt(222, 130), pt(262, 134)] },
      { walk: [pt(262, 134), pt(222, 130), pt(196, 94), pt(156, 74), pt(115, 66)] },
    ],
  },
  swing: {
    parts: [
      { id: 'mat', box: { x: 42, y: 116, w: 146, h: 24 }, draw: (c) => ellipse(115, 132, 70, 8, dyeDeep(c.b)) + ellipse(115, 129.500, 70, 8, DYE[c.b]) + ellipse(115, 129.500, 48, 5, dyeLight(c.b)) },
      { id: 'left', box: { x: 22, y: 16, w: 66, h: 120 }, draw: (c) => pole('M58 26L30 131', c.a, 9) + pole('M58 26L82 131', c.a, 9) + pole('M43 88H71', c.a, 6) },
      { id: 'right', box: { x: 142, y: 16, w: 66, h: 120 }, draw: (c) => pole('M172 26L148 131', c.a, 9) + pole('M172 26L200 131', c.a, 9) + pole('M159 88H187', c.a, 6) },
      { id: 'beam', box: { x: 42, y: 10, w: 146, h: 26 }, draw: (c) => bar(44, 17, 142, 12, c.c, 6) + circle(46, 23, 8.5, dyeDeep(c.b)) + circle(46, 21.500, 8.5, DYE[c.b]) + circle(184, 23, 8.5, dyeDeep(c.b)) + circle(184, 21.500, 8.5, DYE[c.b]) },
      { id: 'seat', box: { x: 84, y: 22, w: 62, h: 88 }, draw: (c) => stroke('M97 29V100M133 29V100', '#e8c79c', 4) + bar(88, 98, 54, 9, c.b, 4.5) },
    ],
    stages: [
      { walk: [pt(-32, 134), pt(40, 134), pt(96, 126), pt(115, 100)] },
      { moves: 'seat' },
      { moves: 'seat' },
    ],
  },
  tunnel: {
    parts: [
      { id: 'tree', box: { x: 146, y: 2, w: 56, h: 72 }, draw: () => at(176, 64, roundTree('blossom'), 1.2) },
      {
        id: 'hill', box: { x: 2, y: 36, w: 226, h: 100 },
        draw: () => path('M4 134Q12 40 115 40Q218 40 226 134Z', palette.leafShade) + path('M4 132Q14 38 112 38Q206 40 216 132Z', palette.leaf) + path('M30 88Q48 52 96 46Q60 62 46 96Z', palette.leafLight) + flowers(186, 104, 5, 15) + flowers(40, 116, 5, 13),
      },
      {
        id: 'arch', box: { x: 70, y: 64, w: 90, h: 72 },
        draw: (c) => path('M74 134V104A41 40 0 0 1 156 104V134Z', dyeDeep(ring(c))) + path('M74 132V101A41 38 0 0 1 156 101V132Z', DYE[ring(c)]) + [-72, -36, 0, 36, 72].map((a) => group(null, rect(113, 66, 4, 14, 2, dyeLight(ring(c)), { opacity: 0.9 }), { transform: `rotate(${a} 115 104)` })).join('') + path('M90 134V106A25 25 0 0 1 140 106V134Z', '#8d83ad') + path('M96 134V108A19 20 0 0 1 134 108V134Z', '#a79fc4'),
      },
      { id: 'lamp', box: { x: 94, y: 34, w: 42, h: 36 }, draw: (c) => bar(112, 40, 6, 12, c.c, 3) + circle(115, 58, 12, palette.glow, { opacity: 0.45 }) + rect(106, 48, 18, 19, 7, DYE[c.b]) + rect(110, 52, 10, 11, 4, palette.windowLitCore) },
      { id: 'flag', box: { x: 40, y: 0, w: 44, h: 60 }, draw: (c) => bar(47, 10, 5, 48, 'white', 2.5) + soft('M54 12L80 20L54 30Z', dyeDeep(c.b), 4, { transform: 'translate(0 2)' }) + soft('M54 12L80 20L54 30Z', DYE[c.b], 4) + circle(49.500, 8, 5, palette.gold) },
    ],
    stages: [
      { walk: [pt(-32, 134), pt(20, 134), pt(115, 134)], behind: true },
      { walk: [pt(115, 134), pt(200, 134), pt(262, 134)], behind: true },
      { walk: [pt(262, 134), pt(190, 135), pt(115, 135)] },
    ],
  },
  fountain: {
    parts: [
      { id: 'fish', box: { x: 92, y: 0, w: 46, h: 48 }, draw: (c) => ellipse(115, 25, 17, 13, dyeDeep(c.b)) + ellipse(115, 23, 17, 13, DYE[c.b]) + soft('M99 23L90 13V33Z', DYE[c.b], 4) + path('M108 12Q116 2 122 13Z', dyeDeep(c.b)) + ellipse(108, 27, 7, 4, dyeLight(c.b)) + circle(123, 20, 2.8, palette.eye) + circle(124, 19, 1, palette.eyeShine) + bar(111, 35, 8, 11, c.a, 3) },
      { id: 'stem', box: { x: 92, y: 54, w: 46, h: 60 }, draw: (c) => bar(105, 58, 20, 54, c.a, 7) + bar(99, 74, 32, 9, c.b, 4.5) + bar(99, 98, 32, 9, c.b, 4.5) },
      { id: 'bowl', box: { x: 62, y: 38, w: 106, h: 32 }, draw: (c) => path('M66 48H164Q158 69 130 69H100Q72 69 66 48Z', dyeDeep(c.a)) + path('M66 46H164Q158 65 130 65H100Q72 65 66 46Z', DYE[c.a]) + ellipse(115, 46, 49, 6.5, dyeLight(c.a)) + ellipse(115, 46.500, 42, 4.4, palette.water) },
      { id: 'basin', box: { x: 18, y: 88, w: 194, h: 48 }, draw: (c) => path('M22 104H208L198 128Q196 135 188 135H42Q34 135 32 128Z', dyeDeep(c.a)) + path('M22 101H208L198 124Q196 131 188 131H42Q34 131 32 124Z', DYE[c.a]) + ellipse(115, 101, 93, 10.5, dyeLight(c.a)) + ellipse(115, 101.500, 84, 7.6, palette.water) + stroke('M58 102Q70 99 82 102M146 103Q158 100 172 102', palette.waterLight, 2.4) + [52, 94, 136, 178].map((x) => circle(x, 118, 5, DYE[c.b])).join('') },
      { id: 'duck', box: { x: 144, y: 74, w: 40, h: 34 }, draw: () => ellipse(162, 98, 14, 8, '#f5c23f') + ellipse(162, 96.500, 14, 8, '#ffd65e') + circle(171, 86, 8, '#ffd65e') + soft('M178 85L184 87.500L178 90Z', '#ff9f5a', 2.4) + ellipse(172.500, 84.500, 1.8, 2.3, palette.eye) + ellipse(158, 96, 6.500, 4, '#ffeaa6') },
    ],
    stages: [
      { walk: [pt(-32, 134), pt(-2, 134)], moves: 'water' },
      { moves: 'water' },
      { moves: 'water' },
    ],
  },
  tower: {
    parts: [
      { id: 'flag', box: { x: 104, y: 0, w: 40, h: 34 }, draw: (c) => bar(113, 6, 4.6, 26, 'white', 2.3) + soft('M119 8L140 14L119 21Z', dyeDeep(c.b), 3, { transform: 'translate(0 1.6)' }) + soft('M119 8L140 14L119 21Z', DYE[c.b], 3) + circle(115.300, 5, 4, palette.gold) },
      { id: 'legs', box: { x: 60, y: 82, w: 110, h: 54 }, draw: (c) => pole('M80 88L68 131', c.c, 9) + pole('M150 88L162 131', c.c, 9) + stroke('M76 116L152 94M154 116L78 94', dyeDeep(c.c), 5) + pole('M104 88V131', 'white', 5) + pole('M126 88V131', 'white', 5) + [96, 107, 118, 128].map((y) => stroke(`M105 ${y}H125`, dyeDeep('white'), 4.4)).join('') },
      { id: 'room', box: { x: 62, y: 44, w: 106, h: 50 }, draw: (c) => bar(76, 48, 78, 40, c.a, 8) + path('M100 88V68A15 14 0 0 1 130 68V88Z', '#8d83ad') + circle(88, 66, 6.5, palette.glassLight) + circle(142, 66, 6.5, palette.glassLight) + bar(64, 84, 102, 9, c.b, 4.5) },
      { id: 'roof', box: { x: 62, y: 24, w: 106, h: 32 }, draw: (c) => soft('M72 48L104 32H126L158 48Z', dyeDeep(c.b), 8, { transform: 'translate(0 3)' }) + soft('M72 48L104 32H126L158 48Z', DYE[c.b], 8) + soft('M84 44L105 34H112L100 44Z', dyeLight(c.b), 3) },
      { id: 'telescope', box: { x: 154, y: 50, w: 52, h: 42 }, draw: (c) => pole('M172 84L166 70M172 84L180 72', 'silver', 4) + group(null, bar(160, 62, 26, 11, c.a, 4) + bar(183, 60, 16, 15, c.c, 4), { transform: 'rotate(-20 172 68)' }) },
    ],
    stages: [
      { walk: [pt(-32, 134), pt(60, 134), pt(115, 132)] },
      { walk: [pt(115, 132), pt(115, 86)] },
      { walk: [pt(115, 86), pt(115, 74), pt(115, 86)] },
    ],
  },
};

/** The parts that go up on a visit: the three the thing cannot do without, then what makes it richer. */
const CORE: Record<BuildId, readonly string[]> = {
  slide: ['deck', 'ladder', 'chute'],
  bridge: ['left', 'right', 'deck'],
  swing: ['left', 'right', 'beam', 'seat'],
  tunnel: ['hill', 'arch', 'tree'],
  fountain: ['basin', 'stem', 'bowl'],
  tower: ['legs', 'room', 'roof'],
};
export function partsOf(id: BuildId, count: number): string[] {
  const core = CORE[id];
  const extra = BUILD_DEFS[id].parts.map((p) => p.id).filter((p) => !core.includes(p));
  return [...core, ...extra].slice(0, Math.max(core.length, Math.min(5, count)));
}
const partOf = (id: BuildId, part: string): PartDef => BUILD_DEFS[id].parts.find((p) => p.id === part) ?? BUILD_DEFS[id].parts[0];

/** A square around the part, so that its picture in the tray and in its place are the same. */
export function partSquare(id: BuildId, part: string): Rect {
  const b = partOf(id, part).box;
  const s = Math.max(b.w, b.h);
  return { x: b.x + b.w / 2 - s / 2, y: b.y + b.h / 2 - s / 2, w: s, h: s };
}
export function partSvg(id: BuildId, part: string, c: BuildColours): string {
  const q = partSquare(id, part);
  return svg(`${q.x} ${q.y} ${q.w} ${q.h}`, partOf(id, part).draw(c));
}
/** One part in the whole box, to be laid over the others. */
export const partLayerSvg = (id: BuildId, part: string, c: BuildColours): string => svg(`0 0 ${BUILD.w} ${BUILD.h}`, partOf(id, part).draw(c));
/** A pale outline of where things will stand. */
export const ghostSvg = (id: BuildId, parts: readonly string[], c: BuildColours): string => svg(`0 0 ${BUILD.w} ${BUILD.h}`, group(null, inOrder(id, parts).map((p) => partOf(id, p).draw(c)).join('').replace(/(fill|stroke)="#[0-9a-fA-F]{6}"/g, '$1="#ffffff"'), { opacity: 0.4 }));
export const baseSvg = (id: BuildId, c: BuildColours): string => svg(`0 0 ${BUILD.w} ${BUILD.h}`, BUILD_DEFS[id].base?.(c) ?? '');
/** The order the parts lie in, back to front. */
export const inOrder = (id: BuildId, parts: readonly string[]): string[] => BUILD_DEFS[id].parts.map((p) => p.id).filter((p) => parts.includes(p));
const whole = (id: BuildId, parts: readonly string[], c: BuildColours): string => shadow(115, 134, 104, 5, 0.12) + (BUILD_DEFS[id].base?.(c) ?? '') + inOrder(id, parts).map((p) => partOf(id, p).draw(c)).join('');

/** The picture on a card. */
export const buildCardSvg = (id: BuildId, parts: number, c: BuildColours): string => svg('-8 -44 246 214', rect(-8, -44, 246, 214, 30, '#dff0fa') + path('M-8 128Q60 116 120 122T238 124V140Q238 170 208 170H22Q-8 170 -8 140Z', palette.meadowB) + whole(id, partsOf(id, parts), c));

/** What is kept: "slide.4", with its colours in the cloth and the trim. */
export const buildStyle = (id: BuildId, parts: number): string => `${id}.${parts}`;
/** The finished thing for the lawn, 340 x 226 and standing on y = 216; null when the save says nothing we know. */
export function lawnBuildSvg(style: string, f: Fabric, trim: DyeColor): string | null {
  const [name, count] = style.split('.');
  const id = BUILDS.items.find((b) => b.id === name)?.id;
  if (!id) return null;
  const k = 340 / BUILD.w;
  return svg('0 0 340 226', at(0, 216 - BUILD.ground * k, whole(id, partsOf(id, Number(count) || 3), { a: f.color, b: f.accent, c: trim }), k));
}

/* ---------- Water for the fountain: three steps ---------- */

const JETS: readonly string[] = [
  stroke('M72 50Q60 66 58 98M158 50Q170 66 172 98', palette.waterShade, 6) + stroke('M72 50Q60 66 58 98M158 50Q170 66 172 98', palette.waterLight, 3),
  stroke('M100 24Q82 16 78 44M130 24Q148 16 152 44', palette.waterShade, 6) + stroke('M100 24Q82 16 78 44M130 24Q148 16 152 44', palette.waterLight, 3),
  stroke('M111 12Q94 -12 74 16M119 12Q136 -12 156 16M115 10V-8', palette.waterShade, 6) + stroke('M111 12Q94 -12 74 16M119 12Q136 -12 156 16M115 10V-8', palette.waterLight, 3) + [[66, 24], [164, 24], [102, -6], [128, -6]].map(([x, y]) => circle(x, y, 3.4, palette.waterLight)).join(''),
];
export const jetSvg = (i: number): string => svg(`0 0 ${BUILD.w} ${BUILD.h}`, JETS[Math.min(JETS.length - 1, i)]);

/* ================================================================== */
/* The ground, the loads and the machines                              */
/* ================================================================== */

const SOIL = ['#c79b79', '#b78567', '#a67a63'] as const;

/** The site from the side, with the ground cut open below y = 250. The scene's box is '-90 0 874 400'. */
export function siteSvg(): string {
  const g = PIT.y;
  return svg(
    '-90 0 874 400',
    rect(-90, 0, 874, 260, 0, '#d3ecf7') + cloud(60, 84, 1.1, 0.9) + cloud(620, 66, 0.9, 0.85) + cloud(424, 98, 0.6, 0.7) +
      path('M-90 178Q30 122 180 160Q330 110 500 158Q640 120 784 166V260H-90Z', palette.hillFar) + path('M-90 202Q100 158 300 188Q520 156 784 196V262H-90Z', palette.hillFarLight) +
      at(-40, 236, coneTree('teal'), 1.3) + at(8, 240, roundTree('leaf'), 1.25) + at(664, 240, roundTree('leaf'), 1.35) + at(716, 238, coneTree('teal'), 1.3) + at(610, 242, bush('teal', 18)) +
      fence(46, 122, 243) + fence(520, 596, 243) +
      rect(-90, 236, 874, 30, 0, palette.meadowA) + rect(-90, g - 6, 874, 160, 0, palette.leafShade) + rect(-90, g, 874, 160, 0, SOIL[0]) +
      path(`M-90 ${g - 6}H784V${g + 5}${Array.from({ length: 23 }, (_, k) => `q-9.500 ${k % 2 ? 9 : 6} -19 0t-19 0`).join('')}Z`, palette.leaf) +
      path(`M-90 ${g + 46}Q100 ${g + 36} 260 ${g + 48}T560 ${g + 44}T784 ${g + 48}V400H-90Z`, SOIL[1]) + path(`M-90 ${g + 98}Q120 ${g + 88} 300 ${g + 100}T600 ${g + 96}T784 ${g + 100}V400H-90Z`, SOIL[2]) +
      [[-50, 290, 7], [30, 330, 9], [168, 286, 6], [196, 340, 10], [240, 306, 6], [150, 372, 8], [490, 290, 7], [524, 338, 9], [610, 300, 8], [700, 344, 10], [746, 288, 6], [470, 374, 7], [340, 380, 8]].map(([x, y, r], i) => ellipse(x, y, r * 1.3, r, i % 2 ? '#d9bfa6' : '#94705c', { opacity: 0.75 })).join('') +
      cone(516, 247) + cone(204, 247),
  );
}
const cone = (x: number, y: number): string => path(`M${x - 8} ${y}L${x - 2.6} ${y - 21}Q${x} ${y - 25} ${x + 2.6} ${y - 21}L${x + 8} ${y}Z`, '#ffb070') + rect(x - 5.6, y - 12, 11.2, 4.4, 1, '#fff7e8') + rect(x - 11, y - 2, 22, 5, 2.5, '#f0995a');

/** The open hole behind the soil, as wide as PIT and `h` deep. */
export const holeWallSvg = (h: number): string => svg(`0 0 ${PIT.w} ${h + 8}`, path(`M0 0H${PIT.w}V${h - 12}Q${PIT.w} ${h + 6} ${PIT.w - 18} ${h + 5}Q${PIT.w / 2} ${h + 10} 18 ${h + 5}Q0 ${h + 6} 0 ${h - 12}Z`, '#7f6066') + path(`M0 0H${PIT.w}V10Q${PIT.w * 0.7} 20 ${PIT.w * 0.4} 13T0 14Z`, '#6e5460', { opacity: 0.6 }));

/** One lump of soil that fills its place in the hole. */
export function clodSvg(c: Clod, i: number): string {
  const [w, h] = [c.w + 1.5, c.h + 2];
  const col = SOIL[Math.min(2, c.row)];
  const light = mix(col, '#ffffff', 0.22);
  const deep = mix(col, '#4a4466', 0.2);
  const grass = c.row === 0 ? path(`M0 -6H${w}V5q${-w / 8} 8 ${-w / 4} 0t${-w / 4} 0q${-w / 8} 6 ${-w / 4} 0t${-w / 4} 0Z`, palette.leaf) : '';
  return svg(
    `0 0 ${w} ${h}`,
    rect(0, 0, w, h, 5, deep) + rect(0.6, 0, w - 2, h - 2.4, 6, col) + ellipse(w * (0.3 + (i % 3) * 0.16), h * 0.42, w * 0.16, 4, light) + circle(w * 0.72, h * 0.66, 3.2, deep) + circle(w * 0.24, h * 0.72, 2.4, light) + grass,
  );
}

const FILL: Record<FillId, { main: string; light: string; deep: string; bits: readonly string[]; round: number }> = {
  gravel: { main: '#c9c3dc', light: '#e6e2f1', deep: '#a79fc4', bits: ['#e6e2f1', '#a79fc4', '#b9b1d1'], round: 3.4 },
  sand: { main: '#f3d79c', light: '#fbeac4', deep: '#e0b970', bits: ['#fbeac4', '#e6c27c'], round: 1.8 },
  brick: { main: '#f0a08e', light: '#f9c8ba', deep: '#d87f70', bits: ['#f9c8ba', '#d87f70', '#e58f7e'], round: 3.8 },
  pebbles: { main: '#a9dccf', light: '#d4f1e8', deep: '#7dbfb0', bits: ['#d4f1e8', '#f7f2e8', '#7dbfb0'], round: 5 },
  glass: { main: '#a5cdf3', light: '#dcecfb', deep: '#78abdf', bits: ['#ffffff', '#cdb7f2', '#dcecfb', '#7fd8d6'], round: 4.2 },
  gold: { main: '#ffd76a', light: '#fff0b8', deep: '#eeb040', bits: ['#fffbe0', '#f7c04a', '#fff0b8'], round: 3.6 },
};
const bitsIn = (id: FillId, w: number, y0: number, y1: number, step: number): string => {
  const f = FILL[id];
  let out = '';
  let i = 0;
  for (let y = y0; y < y1; y += step * 0.8) for (let x = step * (0.4 + (i % 2) * 0.4); x < w - 3; x += step, i += 1) out += ellipse(x + ((i * 7) % 5) - 2, y + ((i * 11) % 5) - 2, f.round * (0.8 + (i % 3) * 0.2), f.round * 0.8, f.bits[i % f.bits.length]);
  return out;
};
/** A layer in the hole: as wide as the hole, `h` high, a little wavy on top. */
export const layerSvg = (id: FillId, h: number, i: number): string => {
  const f = FILL[id];
  const w = PIT.w;
  return svg(`0 0 ${w} ${h}`, path(`M0 ${4 + (i % 2) * 3}Q${w * 0.25} ${-3 + (i % 2) * 6} ${w * 0.5} 4T${w} ${5 - (i % 2) * 3}V${h + 6}H0Z`, f.main) + stroke(`M4 ${6 + (i % 2) * 3}Q${w * 0.25} ${(i % 2) * 6} ${w * 0.5} 6.500T${w - 4} ${7 - (i % 2) * 3}`, f.light, 3) + bitsIn(id, w, 14, h, 15));
};
/** A bucket of it, 60 x 60, and the same one pouring to the right. */
export const bucketSvg = (id: FillId, tint: DyeColor = 'blue'): string => {
  const f = FILL[id];
  return svg('0 0 60 60', path('M10 20Q14 4 30 6Q46 4 50 20Z', f.main) + ellipse(26, 11, 7, 3, f.light) + circle(37, 14, f.round * 0.8, f.bits[0]) + circle(20, 16, f.round * 0.7, f.bits[1]) + path('M8 20H52L47 51Q46 57 40 57H20Q14 57 13 51Z', dyeDeep(tint)) + path('M8 18H52L47.400 47Q46.500 53 40 53H20Q13.500 53 12.600 47Z', DYE[tint]) + rect(5, 14, 50, 8, 4, dyeLight(tint)) + circle(30, 36, 13.5, f.deep) + circle(30, 35, 12.5, f.main) + [[24, 31], [34, 29], [30, 38], [38, 38], [23, 40], [32, 45]].map(([x, y], k) => circle(x, y, f.round * 0.75, f.bits[k % f.bits.length])).join(''));
};
export const grainSvg = (id: FillId, i: number): string => svg('0 0 20 20', circle(6, 7, 3 + FILL[id].round * 0.5, FILL[id].main) + circle(14, 11, 2.4 + FILL[id].round * 0.4, FILL[id].bits[i % FILL[id].bits.length]) + circle(8, 15, 3, FILL[id].deep));
/** A lump that wants rolling, 60 x 26, on its bottom edge. */
export const bumpSvg = (id: FillId): string => svg('0 0 60 26', path('M0 26Q8 3 30 3T60 26Z', FILL[id].deep) + path('M2 26Q10 1 29 1T55 26Z', FILL[id].main) + ellipse(24, 9, 10, 3.4, FILL[id].light) + circle(38, 14, FILL[id].round, FILL[id].bits[0]) + circle(17, 18, FILL[id].round * 0.9, FILL[id].bits[1]));
/** The firm, flat ground after the roller, `w` long and 16 high. */
export const padSvg = (id: FillId, w: number): string => svg(`0 0 ${w} 16`, rect(0, 3, w, 13, 6.5, FILL[id].deep) + rect(0, 0, w, 12, 6, FILL[id].main) + rect(8, 2, w - 16, 3, 1.5, FILL[id].light) + bitsIn(id, w, 8, 10, 26));

/** What may lie in the ground: 60 x 60. */
export function findSvg(id: FindId): string {
  const body: Record<FindId, () => string> = {
    marble: () => circle(30, 32, 20, '#4fa9b8') + circle(30, 30, 20, '#7fd8d6') + path('M14 24Q30 12 44 40Q26 48 14 24Z', '#f79ac0') + path('M20 22Q32 18 41 37Q28 36 20 22Z', '#ffe08a') + ellipse(22, 20, 6, 3.8, '#ffffff', { opacity: 0.8, transform: 'rotate(-30 22 20)' }),
    shell: () => path('M30 54Q4 44 8 24Q14 6 30 8Q46 6 52 24Q56 44 30 54Z', '#ee9db1', { transform: 'translate(0 3)' }) + path('M30 54Q4 44 8 24Q14 6 30 8Q46 6 52 24Q56 44 30 54Z', '#fbc6d2') + stroke('M30 50V13M27 49L16 16M33 49L44 16M24 48L10 27M36 48L50 27', '#ee9db1', 2.6),
    spoon: () => group(null, rect(26.500, 26, 7, 31, 3.5, '#a9a8c6') + ellipse(30, 17, 11, 14, '#a9a8c6') + ellipse(30, 15.500, 11, 14, '#dcdcea') + ellipse(30, 16, 6.5, 9.5, '#c3c2d8') + rect(28, 28, 2.4, 25, 1.2, '#ffffff', { opacity: 0.7 }), { transform: 'rotate(38 30 32)' }),
    key: () => group(null, circle(30, 15, 11, '#dd9a2c') + circle(30, 13.500, 11, '#ffd166') + circle(30, 13.500, 4.6, '#c4852c') + rect(26.600, 23, 7, 32, 3, '#f7c04a') + rect(32, 42, 11, 5.6, 2, '#f7c04a') + rect(32, 50, 9, 5.6, 2, '#f7c04a'), { transform: 'rotate(-36 30 32)' }),
    teapot: () => stroke('M46 26Q58 26 55 38Q52 46 44 44', '#8a6cc4', 5) + path('M12 40Q2 32 4 22L11 24Q12 32 18 32Z', '#b99aee') + ellipse(30, 39, 19, 17, '#9a7fd6') + ellipse(30, 36.500, 19, 17, '#b99aee') + rect(18, 18, 24, 6, 3, '#dccdf8') + circle(30, 14.500, 4.4, '#ffd166') + soft(starPath(30, 38, 5.6), '#ffe08a', 2),
    crown: () => soft('M10 46L7 20L20 31L30 13L40 31L53 20L50 46Z', '#dd9a2c', 5, { transform: 'translate(0 3)' }) + soft('M10 46L7 20L20 31L30 13L40 31L53 20L50 46Z', '#ffd166', 5) + circle(30, 38, 4.6, '#f1837e') + circle(18, 40, 3.4, '#6fb4ee') + circle(42, 40, 3.4, '#8fd3a0'),
  };
  return svg('0 0 60 60', body[id]());
}

/** The digger from the Dump it stop, in another colour. */
export function siteDiggerSvg(c: DyeColor): string {
  return diggerSvg().replaceAll('#ffb070', DYE[c]).replaceAll('#ffd1a6', dyeLight(c)).replaceAll('#ee9450', dyeDeep(c));
}
/** One bar of the arm: 100 long from its pin at (0, 0), and stretched to the length it needs. Box -12 -12 124 24. */
export const armBarSvg = (c: DyeColor, slim: boolean): string => {
  const r = slim ? 7 : 9;
  return svg('-12 -12 124 24', rect(-r, -r + 2.5, 100 + r * 2, r * 2, r, dyeDeep(c)) + rect(-r, -r, 100 + r * 2, r * 2 - 1, r, DYE[c]) + rect(4, -r + 2.6, 88, 3.4, 1.7, dyeLight(c)) + circle(0, 0, 4.4, palette.slateDeep) + circle(100, 0, 4.4, palette.slateDeep));
};
/** The bucket, hanging from its pin at (0, 0): box -34 -10 68 58. Its mouth is to the left. */
export const scoopSvg = (soil: number): string =>
  svg('-34 -10 68 58', group('mach-soil', path('M-28 14Q-22 -2 -8 2Q4 -8 14 2Q24 2 24 14Z', SOIL[Math.min(2, soil)]) + ellipse(-4, 5, 9, 3, mix(SOIL[Math.min(2, soil)], '#ffffff', 0.25)), { opacity: 0 }) + path('M-28 15H27L25 32Q22 46 8 46H-8Q-22 44 -26 30Z', palette.slate) + path('M-30 11H28L27 20H-29Z', palette.slateLight) + [-26, -14, -2].map((x) => rect(x, 6, 6, 8, 2, palette.slateDeep)).join('') + stroke('M0 0L14 12', palette.slate, 8) + circle(0, 0, 6.5, palette.slateDeep) + circle(0, 0, 2.6, palette.slateLight));

/** The road roller, 132 x 96, facing right; the drum's lowest point is (100, 92). */
export const ROLLER = { w: 132, h: 96, foot: { x: 100, y: 92 } } as const;
export const rollerSvg = (c: DyeColor): string =>
  svg(
    '0 0 132 96',
    shadow(66, 92, 60, 4, 0.13) + rect(56, 60, 46, 12, 6, palette.slate) + circle(30, 70, 22, palette.tyre) + circle(30, 70, 11, palette.rim) + circle(30, 70, 4, dyeDeep(c)) +
      path('M10 58V42Q10 32 20 32H40V16Q40 6 50 6H74Q82 6 84 14L88 40Q88 60 78 60Z', dyeDeep(c)) + path('M10 54V39Q10 29 20 29H40V14Q40 4 50 4H74Q82 4 84 12L88 38Q88 56 78 56Z', DYE[c]) + rect(16, 33, 22, 5, 2.5, dyeLight(c)) + rect(48, 12, 30, 24, 7, palette.glassLight) + ellipse(58, 25, 4, 5.2, palette.eye) + ellipse(70, 25, 4, 5.2, palette.eye) + circle(59.500, 23, 1.6, palette.eyeShine) + circle(71.500, 23, 1.6, palette.eyeShine) + stroke('M62 44Q67 49 73 44', dyeDeep(c), 2.6) +
      circle(100, 68, 25, palette.slateDeep) + circle(100, 66, 25, palette.slateLight) + group('mach-drum', circle(100, 66, 25, palette.slateLight, { opacity: 0 }) + [0, 90, 180, 270].map((a) => rect(97, 45, 6, 14, 3, palette.slate, { transform: `rotate(${a} 100 66)` })).join('') + circle(100, 66, 7, dyeDeep(c))),
  );

export const buildIcon = (): string => svg('0 0 60 60', bar(8, 38, 44, 13, 'blue', 4) + bar(14, 22, 32, 13, 'yellow', 4) + bar(22, 6, 16, 13, 'red', 4));
export const planIcon = (): string => svg('0 0 60 60', rect(7, 12, 46, 40, 7, '#b9dcf1') + rect(7, 9, 46, 40, 7, '#dff0fa') + stroke('M16 40V26L30 17L44 26V40Z', '#5aa3de', 4));
export const playIcon = (): string => svg('0 0 60 60', circle(30, 32, 23, '#e0a53a') + circle(30, 30, 23, '#ffd166') + ellipse(22, 27, 3.4, 4.6, palette.eye) + ellipse(38, 27, 3.4, 4.6, palette.eye) + stroke('M20 37Q30 46 40 37', palette.eye, 3.4));
