/**
 * The snow plough (defs/snow-plough.ts): which plough fits, the road and the
 * snow on it, what lies under the snow and whose it is, and every drawing.
 * Pure.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, circle, cloud, coneTree, ellipse, group, lampPost, path, rect, shadow, soft, sparkle, starPath, stroke, svg, windowPane } from '../art/toy';
import { fabric } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf, type Shelf } from '../core/supplies';
import type { DyeColor, Fabric, PatternKind } from '../core/types';
import type { Point } from '../ui/hand';
import type { BlockShape, FriendKind } from './plan-two';
import { along } from './reach';

/* ================================================================== */
/* What a visit is made of                                             */
/* ================================================================== */

export type BladeKind = 'curve' | 'teeth' | 'tall';
export const BLADES: Shelf<BladeKind> = shelf('plough-blade', [{ id: 'curve' }, { id: 'teeth', level: 2, trips: 3 }, { id: 'tall', level: 4, trips: 6 }]);
export type LostKind = 'mitten' | 'hat' | 'boot' | 'ball' | 'sledge' | 'teddy';
export const LOST: Shelf<LostKind> = shelf('plough-lost', [{ id: 'mitten' }, { id: 'hat' }, { id: 'boot' }, { id: 'ball', level: 2, trips: 3 }, { id: 'sledge', level: 3, trips: 4 }, { id: 'teddy', level: 4, trips: 6 }]);
export type GritKind = 'sand' | 'pebbles' | 'sparkle';
export const GRITS: Shelf<GritKind> = shelf('plough-grit', [{ id: 'sand' }, { id: 'pebbles' }, { id: 'sparkle', level: 3, trips: 5 }]);
export type BrushKind = 'brush' | 'shovel' | 'blower';
export const BRUSHES: Shelf<BrushKind> = shelf('plough-brush', [{ id: 'brush' }, { id: 'shovel', level: 2, trips: 3 }, { id: 'blower', level: 4, trips: 6 }]);
export type GlobeKind = 'snowman' | 'fir' | 'cabin' | 'truck' | 'rainbow';
export const GLOBES: Shelf<GlobeKind> = shelf('plough-globe', [{ id: 'snowman' }, { id: 'fir' }, { id: 'cabin', level: 2, trips: 2 }, { id: 'truck', level: 3, trips: 4 }, { id: 'rainbow', level: 5, trips: 8 }]);
/** What comes to light beside the road as it is cleared. */
export type WayKind = 'lamp' | 'bench' | 'drops' | 'post' | 'bush';
export const WAY_KINDS: readonly WayKind[] = ['lamp', 'bench', 'drops', 'post', 'bush'];

export interface Blade {
  shape: BlockShape;
  color: DyeColor;
  kind: BladeKind;
}
export interface PloughPlan {
  /** The ploughs in the tray; exactly one has the shape that fits. */
  blades: Blade[];
  fits: number;
  bolts: number;
  /** Stretches of snow on the road. */
  drifts: number;
  /** After these stretches something comes to light. */
  finds: Array<{ after: number; kind: WayKind }>;
  icy: number;
  /** Heaps of snow over what was lost. */
  heaps: number;
  owners: Array<{ friend: FriendKind; thing: Fabric }>;
  /** Whose it is. */
  owner: number;
}

const BLADE_COLOURS: readonly DyeColor[] = ['orange', 'yellow', 'aqua', 'red', 'green', 'purple'];
const THING_COLOURS: readonly DyeColor[] = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'];
const THING_PATTERNS: readonly PatternKind[] = ['stripes', 'dots', 'stars', 'zigzag'];
const grow = (level: number, list: readonly number[]): number => list[Math.min(list.length, Math.max(1, Math.round(level))) - 1];

export function planPlough(level: number, rng: Rng, shapes: readonly BlockShape[], kinds: readonly BladeKind[], friends: readonly FriendKind[]): PloughPlan {
  const count = Math.min(shapes.length, level >= 2 ? 3 : 2);
  const own = rng.sample(shapes, count);
  const colours = rng.sample(BLADE_COLOURS, count);
  // The newest kind is always among them.
  const look = rng.shuffle([kinds[kinds.length - 1], ...own.slice(1).map(() => rng.pick(kinds))]);
  const blades = own.map((shape, i): Blade => ({ shape, color: colours[i], kind: look[i] }));

  const drifts = grow(level, [6, 7, 8, 9, 10]);
  const spots = rng.sample(Array.from({ length: drifts - 2 }, (_, i) => i + 1), grow(level, [2, 2, 3, 4, 5])).sort((a, b) => a - b);
  const ways = rng.shuffle(WAY_KINDS);

  // Whose is it? First the colour tells, later the pattern does too.
  const [c1, c2, c3] = rng.sample(THING_COLOURS, 3);
  const [p1, p2] = rng.sample(THING_PATTERNS, 2);
  const cloths =
    level <= 2 ? [fabric(c1), fabric(c2), fabric(c3)].slice(0, level === 1 ? 2 : 3)
      : [fabric(c1, { pattern: p1, accent: 'white' }), fabric(c1, { pattern: p2, accent: 'white' }), fabric(c2, { pattern: level >= 5 ? p1 : p2, accent: 'white' })];
  const things = rng.shuffle(cloths.map((thing, i) => ({ thing, mine: i === 0 })));
  const who = rng.sample(friends, things.length);
  return {
    blades,
    fits: rng.int(0, blades.length - 1),
    bolts: level >= 3 ? 3 : 2,
    drifts,
    finds: spots.map((after, i) => ({ after, kind: ways[i % ways.length] })),
    icy: grow(level, [3, 4, 5, 5, 6]),
    heaps: grow(level, [4, 4, 5, 6, 6]),
    owners: things.map((t, i) => ({ friend: who[i], thing: t.thing })),
    owner: things.findIndex((t) => t.mine),
  };
}

/* ================================================================== */
/* The road                                                            */
/* ================================================================== */

/** The road under the snow: across, round the bend and back, in field units. */
export const ROAD_W = 58;
const BEND = { x: 460, y: 254, r: 58 } as const;
export const ROAD: readonly Point[] = [
  { x: 166, y: BEND.y - BEND.r },
  ...Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * i) / 12;
    return { x: BEND.x + BEND.r * Math.cos(a), y: BEND.y + BEND.r * Math.sin(a) };
  }),
  { x: 200, y: BEND.y + BEND.r },
];
export const onRoad = (part: number): Point => along(ROAD, part);
/** Which way the truck faces: 1 to the right, -1 to the left, in between while it goes round the bend. */
export function facing(part: number): number {
  const a = onRoad(Math.max(0, part - 0.03));
  const b = onRoad(Math.min(1, part + 0.03));
  const k = (b.x - a.x) / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
  return Math.abs(k) < 0.3 ? (k < 0 ? -0.3 : 0.3) : k;
}
/** The snow begins a little way in, in front of the plough. */
const SNOW_FROM = 0.1;
export const driftAt = (i: number, count: number): number => SNOW_FROM + ((1 - SNOW_FROM) * i) / count;

const SNOW = { white: '#fbfcff', shade: '#dbe4f6', blue: '#c5d3ee' } as const;
const roadLine = `M-90 ${BEND.y - BEND.r}H${BEND.x}A${BEND.r} ${BEND.r} 0 0 1 ${BEND.x} ${BEND.y + BEND.r}H-90`;

/** Snow on the tops, along the curve of each hill. */
const CAPS = [
  'M-40 127Q-9 108 24 114Q17 124 6 118Q-1 130 -11 123Q-21 133 -27 125Q-35 133 -40 127Z',
  'M140 111Q171 100 204 111Q197 120 186 112Q179 122 169 113Q159 121 153 112Q145 118 140 111Z',
  'M345 118Q389 107 429 116Q419 125 405 118Q395 128 383 119Q370 128 362 119Q352 125 345 118Z',
  'M568 120Q613 110 669 121Q656 130 640 122Q628 132 613 123Q598 131 588 121Q576 127 568 120Z',
] as const;
/** The snowy hills. The scene's box is '-90 0 874 400'. */
export function winterSvg(): string {
  const fir = (x: number, y: number, s: number): string => at(x, y, coneTree('teal') + path('M-7 -40Q0 -56 7 -40Q3 -43 0 -40Q-4 -44 -7 -40Z', SNOW.white) + path('M-13 -20Q-8 -27 -2 -27Q-6 -21 -13 -20Z', SNOW.white), s);
  return svg(
    '-90 0 874 400',
    rect(-90, 0, 874, 240, 0, '#c9dff5') + cloud(70, 78, 1, 0.85) + cloud(610, 60, 1, 0.85) + cloud(400, 92, 0.6, 0.7) +
      path('M-90 176Q-10 66 90 146Q170 62 270 152Q400 72 500 152Q600 74 784 162V240H-90Z', palette.mountain) + CAPS.map((d) => path(d, SNOW.white)).join('') +
      path('M-90 180Q80 144 260 170Q460 142 784 176V260H-90Z', '#e3ebf9') + fir(-46, 212, 1.4) + fir(2, 200, 1.15) + fir(606, 204, 1.2) + fir(660, 212, 1.5) + fir(722, 206, 1.25) + fir(44, 214, 1) +
      path('M-90 206Q120 178 340 196Q560 180 784 202V400H-90Z', '#eef3fc') + path('M-90 276Q140 252 400 270Q620 282 784 262V400H-90Z', '#f6f9fe') + path('M-90 400V366Q180 350 400 362Q620 372 784 356V400Z', '#e3ebf9') +
      [[-40, 300], [30, 254], [220, 372], [610, 256], [700, 300], [746, 360], [440, 378], [130, 236]].map(([x, y]) => sparkle(x, y, 5, SNOW.white)).join(''),
  );
}
/** The road as it is under the snow, 694 x 390. */
export const roadSvg = (): string =>
  svg(
    '0 0 694 390',
    stroke(roadLine, SNOW.blue, ROAD_W + 16, { transform: 'translate(0 5)', 'stroke-linecap': 'butt' }) + stroke(roadLine, SNOW.white, ROAD_W + 12, { 'stroke-linecap': 'butt' }) + stroke(roadLine, palette.roadLip, ROAD_W, { 'stroke-linecap': 'butt' }) + stroke(roadLine, palette.road, ROAD_W - 6, { 'stroke-linecap': 'butt' }) +
      stroke(roadLine, '#efeafc', 4, { 'stroke-dasharray': '16 20', opacity: 0.9 }),
  );

/** One stretch of snow on the road. `x`, `y`, `w`, `h` say where its picture lies in the field. */
export function driftArt(i: number, count: number): { x: number; y: number; w: number; h: number; markup: string } {
  const [a, b] = [driftAt(i, count), driftAt(i + 1, count)];
  const puffs = Array.from({ length: 5 }, (_, k) => {
    const p = onRoad(a + ((b - a) * (k + 0.2)) / 4.4);
    return { x: p.x, y: p.y + ((k * 13 + i * 7) % 9) - 4, r: 33 + ((k * 5 + i * 3) % 4) * 2 };
  });
  const x = Math.min(...puffs.map((p) => p.x - p.r)) - 2;
  const y = Math.min(...puffs.map((p) => p.y - p.r)) - 2;
  const w = Math.max(...puffs.map((p) => p.x + p.r)) + 2 - x;
  const h = Math.max(...puffs.map((p) => p.y + p.r)) + 8 - y;
  const all = (fill: string, d: number, k = 1): string => puffs.map((p) => circle(p.x, p.y + d, p.r * k, fill)).join('');
  return { x, y, w, h, markup: svg(`${x} ${y} ${w} ${h}`, all(SNOW.blue, 5) + all(SNOW.shade, 1) + all(SNOW.white, -3, 0.93) + puffs.map((p, k) => (k % 2 ? '' : ellipse(p.x - 6, p.y + 8, 9, 3, SNOW.shade))).join('')) };
}
/** Pushed aside: a soft bank, 90 x 40. */
export const bankSvg = (): string => svg('0 0 90 40', path('M2 38Q0 22 16 20Q20 4 38 10Q56 0 66 14Q86 14 88 38Z', SNOW.blue) + path('M4 35Q4 20 18 19Q24 4 40 10Q56 2 64 15Q82 16 84 35Z', SNOW.white) + ellipse(34, 18, 9, 4, '#ffffff'));

export function waySvg(kind: WayKind): string {
  const cap = (x: number, y: number, w: number): string => path(`M${x} ${y}Q${x + w * 0.1} ${y - 8} ${x + w / 2} ${y - 7}T${x + w} ${y}Q${x + w / 2} ${y + 4} ${x} ${y}Z`, SNOW.white);
  const body: Record<WayKind, () => string> = {
    lamp: () => at(30, 57, circle(0, -26.5, 11, palette.glow, { opacity: 0.45 }) + lampPost(), 1.5) + cap(23, 8, 14),
    bench: () => shadow(30, 56, 26, 3) + rect(10, 38, 5, 18, 2.5, palette.slate) + rect(45, 38, 5, 18, 2.5, palette.slate) + rect(4, 22, 52, 8, 4, '#f1837e') + rect(4, 36, 52, 8, 4, '#f1837e') + rect(4, 41, 52, 3, 1.5, '#dc686b') + cap(6, 22, 48),
    drops: () => [[16, 0], [30, 6], [44, -2]].map(([x, d]) => stroke(`M${x} 56Q${x - 2} ${34 + d} ${x + 5} ${26 + d}`, palette.leafShade, 4) + path(`M${x + 5} ${26 + d}Q${x + 16} ${28 + d} ${x + 12} ${44 + d}Q${x + 7} ${38 + d} ${x + 3} ${43 + d}Q${x - 1} ${32 + d} ${x + 5} ${26 + d}Z`, '#ffffff') + circle(x + 7, 39 + d, 2.2, '#8fd3a0')).join(''),
    post: () => shadow(30, 56, 16, 3) + rect(26, 28, 8, 28, 4, palette.wood) + rect(10, 12, 40, 22, 9, '#2c82c4') + rect(10, 10, 40, 21, 9, '#6fb4ee') + rect(17, 18, 20, 4, 2, '#ffffff') + rect(44, 4, 4, 14, 2, '#f1837e') + rect(44, 3, 11, 7, 2, '#f1837e') + cap(12, 11, 30),
    bush: () => shadow(30, 56, 24, 3) + circle(18, 42, 14, palette.leafTeal) + circle(42, 42, 14, palette.leafTeal) + circle(30, 34, 17, palette.leafTealLight) + [[20, 40], [32, 30], [40, 44], [28, 48]].map(([x, y]) => circle(x, y, 3.4, '#f1837e')).join('') + cap(16, 24, 28),
  };
  return svg('0 0 60 60', body[kind]());
}

/** Shiny ice on the road and the grit over it, 76 x 46. */
export const iceSvg = (): string => svg('0 0 76 46', path('M8 26Q2 12 20 8Q38 -2 54 8Q76 10 70 26Q72 42 48 40Q30 48 20 40Q6 40 8 26Z', '#d6ecfb') + stroke('M22 18L34 12M42 30L56 23M26 32L32 29', '#ffffff', 3.6));
const GRIT: Record<GritKind, readonly string[]> = { sand: ['#f0a95c', '#ffd49a', '#e59448'], pebbles: ['#f79ac0', '#fdd3e3', '#e4749f'], sparkle: ['#ffd65e', '#ffffff', '#7fd8d6'] };
export const gritColour = (k: GritKind, i: number): string => GRIT[k][i % GRIT[k].length];
export function gritSvg(kind: GritKind): string {
  let out = '';
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.39996;
    const r = 4 + 31 * Math.sqrt(i / 26);
    const [x, y] = [38 + r * Math.cos(a), 23 + r * 0.58 * Math.sin(a)];
    out += kind === 'sparkle' && i % 4 === 0 ? sparkle(x, y, 5, gritColour(kind, i)) : circle(x, y, 2 + (i % 3) * 0.7, gritColour(kind, i));
  }
  return svg('0 0 76 46', out);
}
export const grainSvg = (kind: GritKind, i: number): string => svg('0 0 10 10', circle(5, 5, 3.6, gritColour(kind, i)));
/** The shaker, tipped over; the holes are at (14, 66) of 76 x 76. */
export const shakerSvg = (kind: GritKind): string =>
  svg('0 0 76 76', group(null, rect(16, 10, 34, 46, 9, '#2c82c4') + rect(16, 8, 34, 44, 9, '#6fb4ee') + rect(16, 24, 34, 16, 0, '#fffaf2') + circle(26, 32, 4, gritColour(kind, 0)) + circle(36, 30, 3.2, gritColour(kind, 2)) + circle(41, 35, 3, gritColour(kind, 0)) + rect(12, 48, 42, 13, 6, palette.slate) + rect(12, 46, 42, 11, 5.5, palette.slateLight) + [22, 33, 44].map((x) => circle(x, 57, 2, palette.slateDeep)).join('') + rect(21, 12, 4, 9, 2, '#ffffff', { opacity: 0.6 }), { transform: 'rotate(38 38 38)' }));

/* ================================================================== */
/* The plough                                                          */
/* ================================================================== */

export function shapePath(shape: BlockShape, x: number, y: number, r: number, fill: string): string {
  switch (shape) {
    case 'circle':
      return circle(x, y, r, fill);
    case 'square':
      return rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, r * 0.18, fill);
    case 'rectangle':
      return rect(x - r * 1.1, y - r * 0.62, r * 2.2, r * 1.24, r * 0.16, fill);
    default:
      return soft(`M${x} ${y - r * 0.86}L${x + r * 0.92} ${y + r * 0.7}H${x - r * 0.92}Z`, fill, r * 0.24);
  }
}
/** The plate on the truck's nose with its hole, 72 x 72; the middle of the hole is the middle. */
export const mountSvg = (shape: BlockShape): string => svg('0 0 72 72', rect(2, 5, 68, 67, 14, palette.slateDeep) + rect(2, 1, 68, 67, 14, palette.slateLight) + shapePath(shape, 36, 36, 23, '#6f6694') + shapePath(shape, 36, 38, 20, '#8d83ad'));

/** The plough from the side, 120 x 124; its peg is at (34, 66) and it pushes to the right. */
export const PLOUGH = { w: 120, h: 124, peg: { x: 34, y: 66 } } as const;
export function ploughSvg(b: Blade): string {
  const c = DYE[b.color];
  const top = b.kind === 'tall' ? -6 : 10;
  const face = `M66 ${top}Q50 62 78 117H113Q80 62 98 ${top}Z`;
  return svg(
    '0 0 120 124',
    rect(30, 57, 42, 18, 6, palette.slate) + rect(30, 57, 42, 6, 3, palette.slateLight) + soft(face, dyeDeep(b.color), 7, { transform: 'translate(0 3)' }) + soft(face, c, 7) + stroke(`M72 ${top + 8}Q59 62 84 110`, dyeLight(b.color), 6) +
      [30, 62, 92].map((y) => stroke(`M${70 + Math.abs(y - 62) * 0.1} ${y}l20 -7`, '#fffaf2', 7, { opacity: 0.85 })).join('') +
      (b.kind === 'teeth' ? [78, 90, 102].map((x) => rect(x, 112, 9, 13, 3, palette.slate)).join('') : rect(74, 114, 42, 9, 4.5, palette.slate)) +
      (b.kind === 'tall' ? rect(84, -26, 5, 22, 2.5, palette.slate) + soft('M88 -26L104 -20L88 -14Z', '#ffd65e', 3) : '') +
      circle(34, 69, 32, palette.slateDeep) + circle(34, 66, 32, '#fffaf2') + shapePath(b.shape, 34, 66, 20, dyeDeep(b.color)) + shapePath(b.shape, 34, 64, 20, c),
  );
}
/** A close look at where the plough meets the truck, 390 x 210. */
export const couplingSvg = (b: Blade): string =>
  svg('0 0 390 210', shadow(195, 204, 180, 6, 0.12) + rect(0, 12, 390, 190, 34, dyeDeep(b.color)) + rect(0, 4, 390, 188, 34, DYE[b.color]) + rect(22, 14, 346, 9, 4.5, dyeLight(b.color)) + rect(24, 38, 342, 140, 24, palette.slate) + rect(24, 32, 342, 138, 24, palette.slateLight) + rect(42, 40, 306, 6, 3, '#ffffff', { opacity: 0.6 }) + circle(195, 62, 21, '#fffaf2') + shapePath(b.shape, 195, 62, 13, DYE[b.color]));

/* ================================================================== */
/* What was lost, and the present                                      */
/* ================================================================== */

/** 100 x 100. */
export function lostSvg(kind: LostKind, f: Fabric): string {
  const deep = dyeDeep(f.color);
  const light = dyeLight(f.color);
  const wear = (d: string, k = 2.4): string => path(d, deep, { transform: 'translate(0 4)' }) + cloth((fill) => path(d, fill), f, { scale: k });
  const cuff = (x: number, y: number, w: number, h: number): string => rect(x, y + 3, w, h, h / 2, dyeDeep('white')) + rect(x, y, w, h, h / 2, '#fffdf8');
  const body: Record<LostKind, () => string> = {
    mitten: () => wear('M30 74V38Q30 10 52 10Q72 10 72 36V42Q82 32 90 40Q97 48 86 58L72 74Z') + cuff(24, 70, 54, 18),
    hat: () => circle(50, 14, 12, dyeDeep('white')) + circle(50, 12, 12, '#fffdf8') + wear('M16 70Q14 22 50 20Q86 22 84 70Z') + cuff(9, 64, 82, 20),
    boot: () => wear('M28 22H60V52Q62 58 74 60Q94 64 93 80H28Z') + rect(24, 78, 72, 11, 5.5, palette.slate) + cuff(22, 12, 44, 17),
    ball: () => circle(50, 54, 38, deep) + cloth((fill) => circle(50, 50, 38, fill), f, { scale: 2.8 }) + stroke('M14 44Q50 66 86 44', '#fffaf2', 9) + ellipse(36, 28, 9, 6, '#ffffff', { opacity: 0.7, transform: 'rotate(-30 36 28)' }),
    sledge: () => stroke('M8 78H76Q92 78 92 60', palette.slate, 6) + rect(22, 56, 7, 22, 3, palette.slateDeep) + rect(64, 56, 7, 22, 3, palette.slateDeep) + wear('M8 42Q8 34 16 34H78Q90 34 92 46Q90 56 80 56H16Q8 56 8 48Z') + stroke('M88 42Q98 26 84 18', '#e8c79c', 4),
    teddy: () => [28, 72].map((x) => circle(x, 20, 12, '#c79a78') + circle(x, 20, 6, '#ecd0b2')).join('') + circle(50, 34, 26, '#d6ab84') + ellipse(50, 42, 12, 9, '#ecd0b2') + ellipse(50, 38, 4.4, 3, '#7a5f6e') + ellipse(40, 31, 3.4, 4.4, palette.eye) + ellipse(60, 31, 3.4, 4.4, palette.eye) + stroke('M46 44Q50 48 54 44', '#7a5f6e', 2.4) + ellipse(20, 70, 10, 14, '#d6ab84') + ellipse(80, 70, 10, 14, '#d6ab84') + wear('M26 60Q50 50 74 60L78 92H22Z') + stroke('M42 60Q50 64 58 60', light, 3),
  };
  return svg('0 0 100 100', body[kind]());
}

/** Snow over it: 96 x 72. */
export const heapSvg = (i: number): string => svg('0 0 96 72', group(null, path('M4 68Q-2 44 18 38Q18 14 42 16Q58 2 72 20Q94 24 90 46Q98 60 90 68Z', SNOW.blue) + path('M6 63Q2 42 20 36Q22 14 43 16Q58 4 70 21Q88 26 86 46Q92 56 86 63Z', SNOW.white) + ellipse(40, 28, 12, 5, '#ffffff') + ellipse(62, 50, 10, 4, SNOW.shade), i % 2 ? { transform: 'translate(96 0) scale(-1 1)' } : {}));
export const flakeSvg = (): string => svg('0 0 20 20', circle(10, 11, 8, SNOW.blue) + circle(10, 9.500, 8, SNOW.white));

/** What clears it, 84 x 84; the working end is low on the left. */
export function brushSvg(kind: BrushKind): string {
  const body: Record<BrushKind, () => string> = {
    brush: () => stroke('M72 10L46 40', '#e58a4e', 10) + stroke('M71 9L46 38', '#ffb070', 7) + soft('M34 38L52 54L46 62L26 44Z', '#6fb4ee', 5) + path('M25 45L45 62L24 82Q14 80 6 66Z', '#ffe2a8') + stroke('M30 54L16 70M36 60L22 76', '#eebf6a', 3),
    shovel: () => stroke('M74 8L42 44', '#e58a4e', 9) + stroke('M73 7L42 42', '#ffb070', 6) + stroke('M66 4L80 16', '#ffb070', 8) + soft('M30 36L52 56L34 76Q14 80 10 58Z', '#dc686b', 6, { transform: 'translate(0 3)' }) + soft('M30 36L52 56L34 76Q14 80 10 58Z', '#f1837e', 6) + stroke('M32 44L20 60', '#f8ada4', 5),
    blower: () => rect(38, 14, 40, 36, 12, dyeDeep('green')) + rect(38, 11, 40, 35, 12, DYE.green) + circle(58, 28, 9, '#fffaf2') + circle(58, 28, 4, palette.slate) + stroke('M46 4H70', palette.slate, 7) + stroke('M42 36L16 62', palette.slateDeep, 17) + stroke('M42 34L16 60', palette.slateLight, 13) + stroke('M12 72Q6 76 2 74M20 78Q16 84 10 83', '#ffffff', 4),
  };
  return svg('0 0 84 84', body[kind]());
}

/** What a friend is thinking of, 96 x 84. */
export const thoughtSvg = (kind: LostKind, f: Fabric): string =>
  svg('0 0 96 92', circle(46, 83, 4, '#dfeafa') + rect(2, 3, 92, 74, 26, SNOW.blue) + rect(2, 0, 92, 74, 26, '#dfeafa') + lostSvg(kind, f).replace('<svg', '<svg x="17" y="6" width="62" height="62"'));

const inGlobe: Record<GlobeKind, (c: DyeColor) => string> = {
  snowman: (c) => shadow(100, 146, 34, 5, 0.12) + circle(100, 118, 30, SNOW.shade) + circle(98, 116, 28, SNOW.white) + circle(100, 74, 22, SNOW.shade) + circle(98.500, 72.500, 20.500, SNOW.white) + rect(78, 88, 44, 11, 5.5, dyeDeep(c)) + rect(78, 86, 44, 11, 5.5, DYE[c]) + rect(108, 92, 11, 26, 5, DYE[c]) + ellipse(92, 69, 2.8, 3.6, palette.eye) + ellipse(107, 69, 2.8, 3.6, palette.eye) + soft('M99 75L116 78L99 81Z', '#ffb35c', 3) + rect(80, 50, 40, 8, 4, DYE[c]) + rect(86, 32, 28, 22, 6, DYE[c]),
  fir: (c) => at(100, 146, coneTree('teal'), 2.2) + soft(starPath(100, 38, 9), palette.gold, 3) + [[88, 92], [112, 86], [100, 70], [82, 114], [118, 112], [100, 104]].map(([x, y], i) => circle(x, y, 5, i % 2 ? palette.gold : DYE[c])).join(''),
  cabin: (c) => shadow(100, 146, 46, 5, 0.12) + rect(62, 92, 76, 54, 6, palette.wood) + [102, 114, 126, 138].map((y) => rect(62, y, 76, 3, 1.5, palette.woodShade, { opacity: 0.5 })).join('') + soft('M58 92L100 58L142 92Z', dyeDeep(c), 8) + path('M50 94Q60 88 100 52Q140 88 150 94Q138 102 128 93Q114 102 100 92Q86 102 74 93Q62 102 50 94Z', SNOW.white) + rect(90, 112, 22, 34, 6, DYE[c]) + windowPane(120, 108, 12, 12, 3, true),
  truck: (c) => shadow(100, 144, 50, 5, 0.14) + rect(52, 94, 50, 34, 8, DYE[c]) + rect(52, 116, 50, 12, 6, dyeDeep(c)) + path('M100 128V84Q100 76 108 76H126Q134 76 138 84L148 104V128Z', palette.gold) + rect(108, 83, 24, 20, 6, palette.glassLight) + ellipse(117, 93, 2.6, 3.4, palette.eye) + ellipse(126, 93, 2.6, 3.4, palette.eye) + [72, 126].map((x) => circle(x, 130, 14, palette.tyre) + circle(x, 130, 7, palette.rim)).join('') + path('M54 94Q58 80 72 84Q84 74 100 94Z', SNOW.white),
  rainbow: (c) => ['#f1837e', '#ffb070', '#ffd65e', '#8fd3a0', '#6fb4ee', '#b99aee'].map((f, i) => stroke(`M${46 + i * 8} 140A${54 - i * 8} ${56 - i * 8} 0 0 1 ${154 - i * 8} 140`, f, 8.6, { 'stroke-linecap': 'butt' })).join('') + [46, 154].map((x) => circle(x - 8, 138, 13, SNOW.white) + circle(x + 9, 140, 12, SNOW.white) + circle(x, 130, 13, SNOW.white)).join('') + soft(starPath(100, 118, 11), DYE[c], 4),
};
/** A snow globe, 200 x 200, on y = 194: the little world in it, and its foot in the colour of what was found. */
export function globeSvg(kind: GlobeKind, c: DyeColor): string {
  const base = 'M40 156H160L172 184Q174 194 164 194H36Q26 194 28 184Z';
  return svg(
    '0 0 200 200',
    shadow(100, 194, 80, 5, 0.14) + circle(100, 88, 84, '#a9cdec') + circle(100, 86, 82, '#cfe6f8') + path('M20 104Q60 90 100 100Q150 90 180 104A82 82 0 0 1 20 104Z', '#e6eefb') + path('M24 120Q70 136 100 142Q140 134 176 120A82 82 0 0 1 24 120Z', SNOW.white) + inGlobe[kind](c) +
      [[44, 60], [66, 34], [136, 30], [158, 64], [150, 96], [40, 92], [122, 52], [76, 62]].map(([x, y], i) => circle(x, y, i % 2 ? 3 : 4, '#ffffff')).join('') + path('M36 58Q50 22 86 14Q58 32 48 66Z', '#ffffff', { opacity: 0.55 }) +
      path(base, dyeDeep(c), { transform: 'translate(0 3)' }) + path(base, DYE[c]) + rect(34, 154, 132, 9, 4.5, dyeLight(c)) + soft(starPath(100, 178, 7), palette.goldSoft, 3),
  );
}
export function lawnGlobeSvg(style: string, f: Fabric): string | null {
  const kind = GLOBES.items.find((g) => g.id === style)?.id;
  return kind ? svg('0 0 340 226', globeSvg(kind, f.color).replace('<svg', '<svg x="62" y="6" width="216" height="216" overflow="visible"')) : null;
}
export const roadIcon = (): string => svg('0 0 60 60', rect(4, 16, 52, 28, 10, palette.road) + rect(4, 28, 18, 4, 2, '#ffffff') + path('M28 46Q24 30 34 24Q38 10 50 16Q60 20 57 46Z', SNOW.white) + path('M30 46Q28 40 34 38Q44 44 57 40V46Z', SNOW.blue));
