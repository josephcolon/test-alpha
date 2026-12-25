/**
 * The parade float (defs/parade-float.ts): what a visit offers, and the
 * drawings. Pure: the big figure, flowers, wheels, lamps, balloons, the whole float.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette, truckPartSvg } from '../art';
import { circle, ellipse, path, rect, shadow, soft, starPath, stroke, svg } from '../art/toy';
import { partWheel } from '../art/truck-parts';
import { fabric, piece } from '../core/creations';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, Level } from '../core/types';

export type Figure = 'swan' | 'moon' | 'castle' | 'whale' | 'crown' | 'snail' | 'balloon' | 'elephant';
export const FIGURES = shelf<Figure>('float-figure', [
  { id: 'swan' }, { id: 'moon' }, { id: 'castle' }, { id: 'whale' }, { id: 'crown', level: 2, trips: 2 }, { id: 'snail', level: 3, trips: 3 }, { id: 'balloon', level: 4, trips: 5 }, { id: 'elephant', level: 5, trips: 6 },
]);
export type Bloom = 'daisy' | 'rose' | 'tulip' | 'star' | 'leaf' | 'bow' | 'sun';
export const BLOOMS = shelf<Bloom>('bloom', [{ id: 'daisy' }, { id: 'rose' }, { id: 'tulip' }, { id: 'star' }, { id: 'leaf', level: 2, trips: 1 }, { id: 'bow', level: 3, trips: 3 }, { id: 'sun', level: 4, trips: 5 }]);
export type FloatWheel = 'spokes' | 'chunky' | 'star' | 'flower';
export const FLOAT_WHEELS = shelf<FloatWheel>('float-wheel', [{ id: 'spokes' }, { id: 'star' }, { id: 'flower', level: 2, trips: 2 }, { id: 'chunky', level: 3, trips: 4 }]);
export type FloatHorn = 'trumpet' | 'bell' | 'twin';
export const FLOAT_HORNS = shelf<FloatHorn>('float-horn', [{ id: 'trumpet' }, { id: 'bell' }, { id: 'twin', level: 3, trips: 3 }]);

export interface FloatSize {
  /** Kinds of flower to choose for the arch, one after another. */
  blooms: 1 | 2 | 3;
  lamps: 0 | 2 | 3;
  /** Flag poles to hammer in. */
  poles: 0 | 2;
  balloons: 3 | 4 | 5 | 6;
  pushes: number;
}
export const FLOAT_SIZES: Record<Level, FloatSize> = {
  1: { blooms: 1, lamps: 0, poles: 0, balloons: 3, pushes: 3 },
  2: { blooms: 2, lamps: 2, poles: 0, balloons: 3, pushes: 3 },
  3: { blooms: 2, lamps: 2, poles: 0, balloons: 4, pushes: 4 },
  4: { blooms: 3, lamps: 2, poles: 2, balloons: 5, pushes: 4 },
  5: { blooms: 3, lamps: 3, poles: 2, balloons: 6, pushes: 4 },
};

const PALE = fabric('white', { accent: 'silver' });
const eye = (x: number, y: number, s = 1): string => ellipse(x, y, 4.2 * s, 5.4 * s, palette.eye) + circle(x + 1.4 * s, y - 2 * s, 1.7 * s, palette.eyeShine);
const blush = (x: number, y: number): string => circle(x, y, 4, '#ff9f9f', { opacity: 0.45 });

/** The big figure in a box 110 x 110, standing on y = 106. */
export function figureMarkup(k: Figure, f: Fabric): string {
  const deep = dyeDeep(f.color);
  const both = (d: string): string => path(d, deep, { transform: 'translate(0 3)' }) + cloth((fill) => path(d, fill), f, { scale: 1.2 });
  switch (k) {
    case 'swan':
      return both('M14 62Q10 96 46 102H72Q104 98 104 62Q92 54 82 66Q70 80 52 74Q40 68 44 50Q50 40 50 28A20 18 0 0 0 11 24L2 32Q0 36 6 36H22Q28 38 26 44Q16 52 14 62Z') + path('M58 82Q64 60 92 62Q94 84 74 90Q60 92 58 82Z', dyeLight(f.color)) + stroke('M68 80Q76 72 86 72', deep, 3, { opacity: 0.5 }) + soft('M12 27L1 33L13 35Z', '#ffb84f', 3) + eye(27, 23) + blush(34, 31);
    case 'moon':
      return both('M66 4A51 51 0 1 0 104 74A42 42 0 0 1 66 4Z') + eye(34, 50) + eye(52, 54) + blush(26, 62) + blush(54, 66) + stroke('M36 65Q42 71 48 67', '#8a6f86', 3) + soft(starPath(88, 26, 10), palette.gold, 4) + circle(88, 48, 1.6, palette.gold) + stroke('M88 2V14', palette.goldDeep, 1.8);
    case 'castle':
      return [[6, 46, 30], [74, 46, 30]].map(([x, y, w]) => both(`M${x} ${y}H${x + w}V104H${x}Z`)).join('') + both('M30 34H80V104H30Z') + soft('M4 44L21 18L38 44Z', DYE.pink, 5) + soft('M72 44L89 18L106 44Z', DYE.pink, 5) + soft('M28 32L55 -2L82 32Z', DYE.purple, 6) + path('M43 104V80A12 12 0 0 1 67 80V104Z', deep) + [[21, 62], [89, 62], [55, 50]].map(([x, y]) => rect(x - 5, y - 8, 10, 16, 5, '#fff3c4')).join('') + soft('M55 -4L66 -9V1Z', palette.gold, 2);
    case 'whale':
      return both('M4 62Q4 32 42 32Q72 32 84 56Q92 58 94 46Q82 42 84 30Q94 30 98 38Q104 28 110 32Q112 44 102 50Q104 100 56 104H34Q4 102 4 62Z') + path('M6 74Q30 86 66 82Q50 104 34 104Q8 102 6 74Z', '#fffaf2', { opacity: 0.85 }) + eye(26, 58, 1.1) + blush(18, 70) + stroke('M10 72Q18 78 26 75', '#7a7494', 2.8) + stroke('M42 26Q42 14 32 12M42 26Q42 12 53 11', '#a9def5', 5) + circle(29, 14, 3.6, '#d4f0fb') + circle(56, 13, 3.6, '#d4f0fb');
    case 'crown':
      return both('M12 96L4 34Q4 28 10 31L32 50L50 16Q55 8 60 16L78 50L100 31Q106 28 106 34L98 96Q97 102 90 102H20Q13 102 12 96Z') + circle(55, 12, 7, palette.gold) + circle(6, 31, 6, palette.gold) + circle(104, 31, 6, palette.gold) + rect(14, 80, 82, 14, 7, palette.gold) + [[30, 'pink'], [55, 'aqua'], [80, 'purple']].map(([x, c]) => circle(x as number, 87, 6, DYE[c as DyeColor]) + circle((x as number) - 2, 85, 1.8, '#ffffff', { opacity: 0.8 })).join('');
    case 'snail':
      return path('M4 104Q0 92 12 90Q16 60 20 54Q30 46 36 56Q38 66 34 78Q40 90 56 90H98Q108 92 106 104Z', '#f6d6b0') + path('M4 104Q2 98 6 95H104Q108 98 106 104Z', '#e4b98a') + both('M30 62A34 34 0 1 1 98 62A34 32 0 0 1 30 62Z') + stroke('M64 62A7 7 0 0 1 77 62A15 15 0 0 1 48 64A23 23 0 0 1 86 52', dyeLight(f.color), 6) + stroke('M22 56L16 38M32 54L33 36', '#f6d6b0', 5) + circle(16, 36, 5, '#ffffff') + circle(33, 34, 5, '#ffffff') + eye(16, 36.500, 0.6) + eye(33, 34.500, 0.6) + blush(18, 72) + stroke('M20 68Q25 72 30 69', '#a87f5f', 2.6);
    case 'balloon':
      return stroke('M38 74L44 92M72 74L66 92M55 78V92', palette.woodShade, 2.6) + both('M55 0C88 0 100 24 96 42C92 60 76 72 68 78H42C34 72 18 60 14 42C10 24 22 0 55 0Z') + path('M55 0C40 14 38 60 48 78H62C72 60 70 14 55 0Z', '#ffffff', { opacity: 0.25 }) + eye(42, 36) + eye(66, 36) + stroke('M48 47Q54 53 60 47', '#8a6f86', 3) + blush(32, 46) + blush(76, 46) + rect(38, 88, 34, 18, 7, palette.woodShade) + rect(38, 86, 34, 16, 7, palette.wood) + rect(35, 84, 40, 7, 3.500, '#f0d2b4');
    default:
      return both('M22 40Q22 14 50 16Q100 14 104 58V98Q104 104 98 104H86Q82 104 82 98V88H54V98Q54 104 48 104H36Q32 104 32 98V80Q24 78 22 66Q20 78 14 86Q12 96 4 94Q-2 90 4 82Q12 74 12 54Q12 42 22 40Z') + ellipse(56, 42, 17, 22, dyeLight(f.color)) + ellipse(57, 43, 11, 15, '#f9c3d2') + eye(30, 42) + blush(26, 54) + stroke('M103 56Q112 62 108 74', deep, 4) + path('M34 14Q52 2 74 14L70 24Q52 14 38 24Z', palette.gold) + circle(54, 9, 5, DYE.pink);
  }
}
export const figureSvg = (k: Figure, f: Fabric = PALE): string => svg('0 -4 110 112', shadow(55, 106, 46, 4, 0.12) + figureMarkup(k, f));

/** One flower of the arch, radius about r, round (0, 0). */
export function bloomMark(b: Bloom, r: number, i = 0): string {
  const c = (['pink', 'yellow', 'purple', 'aqua', 'orange'] as const)[i % 5];
  const put = (body: string): string => `<g transform="scale(${(r / 10).toFixed(3)})">${body}</g>`;
  const ring = (n: number, d: number, rr: number, fill: string): string => Array.from({ length: n }, (_, k) => circle(d * Math.cos((k * 2 * Math.PI) / n), d * Math.sin((k * 2 * Math.PI) / n), rr, fill)).join('');
  switch (b) {
    case 'rose':
      return put(circle(0, 1, 10, dyeDeep(c)) + circle(0, 0, 10, DYE[c]) + stroke('M-6 2A6 6 0 0 1 6 0A4.500 4.500 0 0 1 -3 2A2 2 0 0 1 1 0', dyeLight(c), 2.4));
    case 'tulip':
      return put(path('M-8 -8L-4 -3L0 -10L4 -3L8 -8Q11 8 0 9Q-11 8 -8 -8Z', DYE[c]) + path('M0 -10L4 -3L8 -8Q11 8 0 9Z', dyeDeep(c), { opacity: 0.3 }));
    case 'star':
      return put(soft(starPath(0, 0, 8), DYE[c], 3.4));
    case 'leaf':
      return put(ellipse(-4, 0, 7, 4.4, DYE.green, { transform: 'rotate(34 -4 0)' }) + ellipse(4, 0, 7, 4.4, palette.leafShade, { transform: 'rotate(-34 4 0)' }) + circle(0, 1, 4, DYE.red));
    case 'bow':
      return put(soft('M0 0L-9 -6V6Z', DYE[c], 4) + soft('M0 0L9 -6V6Z', DYE[c], 4) + circle(0, 0, 3.6, dyeDeep(c)));
    case 'sun':
      return put(ring(10, 8.5, 2.6, '#ffb84f') + circle(0, 0, 7.4, palette.gold) + circle(-2.6, -1, 1, palette.eye) + circle(2.6, -1, 1, palette.eye) + stroke('M-2 2Q0 4 2 2', palette.eye, 1.2));
    default:
      return put(ring(6, 6, 4.6, c === 'yellow' ? '#fffaf2' : DYE[c]) + circle(0, 0, 4.4, '#ffd65e'));
  }
}
export const bloomSvg = (b: Bloom): string => svg('-26 -26 52 52', `<g transform="translate(0 -5)">${bloomMark(b, 14, 0)}</g><g transform="translate(-15 13)">${bloomMark(b, 8, 1)}</g><g transform="translate(15 13)">${bloomMark(b, 8, 2)}</g>`);

/** Flowers all along an arch from (x0, y) up and over to (x1, y). They take turns. */
export function archMarkup(blooms: readonly Bloom[], x0: number, x1: number, y: number, h: number, r: number): string {
  const cx = (x0 + x1) / 2;
  const rx = (x1 - x0) / 2;
  const at = (k: number): [number, number] => [cx - rx * Math.cos(Math.PI * k), y - h * Math.sin(Math.PI * k)];
  let out = stroke(`M${x0} ${y + 2}A${rx} ${h} 0 0 1 ${x1} ${y + 2}`, palette.leafShade, r * 0.8) + stroke(`M${x0} ${y}A${rx} ${h} 0 0 1 ${x1} ${y}`, palette.leaf, r * 0.6);
  if (!blooms.length) return out;
  const n = Math.round((Math.PI * (rx + h)) / 2 / (r * 2.1));
  for (let i = 0; i <= n; i += 1) {
    const [x, yy] = at(i / n);
    out += `<g transform="translate(${x.toFixed(1)} ${yy.toFixed(1)})">${bloomMark(blooms[i % blooms.length], r, i)}</g>`;
  }
  return out;
}

/** The skirt: a long frill of cloth, w x h, its top on y = 0. */
export function skirtMarkup(f: Fabric, w: number, h: number): string {
  const n = Math.max(3, Math.round(w / 34));
  const s = w / n;
  let d = `M0 0H${w}V${h - 9}`;
  for (let i = n; i > 0; i -= 1) d += `Q${s * (i - 0.5)} ${h + 9} ${s * (i - 1)} ${h - 9}`;
  d += 'Z';
  let folds = '';
  for (let i = 0; i < n; i += 1) folds += rect(s * i + s * 0.8, 8, 4, h - 20, 2, '#4a4466', { opacity: 0.08 }) + rect(s * i + s * 0.3, 8, 4, h - 16, 2, '#ffffff', { opacity: 0.22 });
  return path(d, dyeDeep(f.color), { transform: 'translate(0 3)' }) + cloth((fill) => path(d, fill), f, { scale: 1.3 }) + folds + rect(-3, -5, w + 6, 11, 5.5, dyeLight(f.accent)) + rect(-3, 3, w + 6, 3, 1.500, dyeDeep(f.accent), { opacity: 0.4 });
}
/** A piece of the float's side to try things on: 97 x 140, the arch above and the cloth below. */
export const sidePanelSvg = (blooms: readonly Bloom[], f: Fabric): string => svg('0 0 97 140', shadow(48, 137, 42, 4, 0.14) + archMarkup(blooms, 14, 83, 72, 56, 9) + `<g transform="translate(5 74)">${skirtMarkup(f, 87, 62)}</g>`);
/** The figure on its round step: 97 x 140. */
export const figureOnStepSvg = (k: Figure, f: Fabric): string => svg('0 0 97 140', shadow(48, 137, 42, 4, 0.14) + ellipse(48.500, 126, 44, 11, palette.woodShade) + ellipse(48.500, 122, 44, 11, palette.wood) + ellipse(48.500, 120.500, 36, 7.5, '#f0d2b4') + `<g transform="translate(2.500 24) scale(0.84)">${figureMarkup(k, f)}</g>`);

/* ---------- Player two's side ---------- */

const wheelPiece = (w: FloatWheel, c: DyeColor) => piece(w, fabric(c, { accent: 'white' }));
export const floatWheelSvg = (w: FloatWheel, c: DyeColor): string => truckPartSvg('wheels', wheelPiece(w, c));
export const floatHornSvg = (h: FloatHorn, c: DyeColor): string => truckPartSvg('horn', piece(h, fabric(c)));
/** The bare wagon, 300 x 90: hubs on (62, 64) and (238, 64). */
export const wagonSvg = (): string =>
  svg('0 0 300 90', rect(30, 40, 240, 12, 5, palette.slate) + [62, 238].map((x) => circle(x, 64, 17, palette.slateDeep) + circle(x, 62, 15, palette.slateLight) + circle(x, 62, 6, palette.slateDeep)).join('') + rect(2, 10, 296, 32, 10, palette.woodShade) + rect(2, 5, 296, 32, 10, palette.wood) + rect(12, 10, 276, 5, 2.500, '#f0d2b4') + [40, 95, 150, 205, 260].map((x) => circle(x, 26, 3, palette.goldSoft)).join('') + stroke('M298 24H312', palette.slate, 7) + circle(314, 24, 6, palette.slateDeep));
/** One balloon, 60 x 84, its string down to the bottom. */
export const balloonSvg = (c: DyeColor): string => svg('0 0 60 84', stroke('M30 58Q26 70 31 84', '#b3addb', 2) + path('M30 3C48 3 56 18 54 32C52 46 40 56 30 57C20 56 8 46 6 32C4 18 12 3 30 3Z', dyeDeep(c), { transform: 'translate(0 2)' }) + path('M30 3C48 3 56 18 54 32C52 46 40 56 30 57C20 56 8 46 6 32C4 18 12 3 30 3Z', DYE[c]) + soft('M27 58H33L30 55Z', dyeDeep(c), 3) + ellipse(20, 18, 5.5, 8, '#ffffff', { opacity: 0.55, transform: 'rotate(24 20 18)' }));
/** A flag on its pole, 40 x 80, the pole's foot at the bottom middle. */
export const poleFlagSvg = (c: DyeColor): string => svg('0 0 40 80', rect(17, 4, 6, 76, 3, palette.woodShade) + rect(17, 4, 3.500, 76, 1.700, palette.wood) + soft('M23 8L40 16L23 25Z', DYE[c], 4) + circle(20, 4, 4.4, palette.gold));

/* ---------- The whole float: 320 x 214, standing on y = 208 ---------- */

export interface FloatLook {
  figure: Figure;
  body: Fabric;
  skirt: Fabric;
  blooms: readonly Bloom[];
  wheel: FloatWheel;
  wheelColor: DyeColor;
  horn: FloatHorn;
  hornColor: DyeColor;
  lamps: number;
  balloons: readonly DyeColor[];
  flags: readonly DyeColor[];
}
export const FLOAT = { w: 320, h: 214, ground: 208 } as const;
export function floatMarkup(o: FloatLook): string {
  const deck = 126;
  const wheel = (x: number): string => partWheel(wheelPiece(o.wheel, o.wheelColor), x, 184, 24);
  const balloon = (c: DyeColor, i: number): string => {
    const side = i % 2 ? 1 : -1;
    const k = Math.floor(i / 2);
    const x = 160 + side * (118 - (k % 2) * 24 + (k > 1 ? 10 : 0));
    const y = 30 + k * 21;
    return stroke(`M${x} ${y + 24}Q${x - side * 8} ${y + 50} ${160 + side * 112} ${deck}`, '#ffffff', 1.6, { opacity: 0.8 }) + balloonSvg(c).replace('<svg', `<svg x="${x - 19}" y="${y - 30}" width="38" height="53"`);
  };
  const lamp = (x: number): string => circle(x, deck - 14, 15, '#fff0a8', { opacity: 0.35 }) + rect(x - 2.500, deck - 8, 5, 12, 2, palette.slate) + circle(x, deck - 14, 7.5, '#ffe08a') + circle(x - 2, deck - 16, 2.4, '#ffffff');
  const lampX = o.lamps === 3 ? [54, 266, 98] : [54, 266];
  return (
    shadow(160, 208, 140, 6, 0.16) + o.balloons.map(balloon).join('') + o.flags.map((c, i) => poleFlagSvg(c).replace('<svg', `<svg x="${i ? 268 : 12}" y="${deck - 74}" width="38" height="78"`)).join('') +
    `<g transform="translate(105 ${deck - 108})">${figureMarkup(o.figure, o.body)}</g>` + archMarkup(o.blooms, 80, 240, deck, 120, 9.5) + lampX.slice(0, o.lamps).map(lamp).join('') +
    rect(16, deck - 2, 288, 20, 9, palette.woodShade) + rect(16, deck - 5, 288, 17, 8, palette.wood) + stroke('M304 150H318', palette.slate, 7) + wheel(74) + wheel(246) +
    // The cloth hangs down as far as the hubs, so the wheels show below it.
    `<g transform="translate(18 ${deck + 8})">${skirtMarkup(o.skirt, 284, 38)}</g>` + floatHornSvg(o.horn, o.hornColor).replace('<svg', `<svg x="284" y="${deck - 32}" width="36" height="32"`)
  );
}
export const floatSvg = (o: FloatLook): string => svg(`0 0 ${FLOAT.w} ${FLOAT.h}`, floatMarkup(o), { className: 'rh-char' });
/** For the lawn: 340 x 226, standing on y = 216. */
export const floatThingSvg = (o: FloatLook): string => svg('0 0 340 226', `<g transform="translate(10 8)">${floatMarkup(o)}</g>`);
