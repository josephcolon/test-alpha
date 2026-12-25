/**
 * The knitting cabin (defs/winter-wardrobe.ts): what is on the shelf, how a
 * dressed family is remembered, and the drawings. Pure: no DOM.
 */
import { DYE, dyeDeep, dyeLight } from '../art';
import { circle, ellipse, path, rect, shadow, soft, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import { shelf } from '../core/supplies';
import type { DyeColor, HomePiece, Level } from '../core/types';
import { STAGE_VIEWBOX } from '../world/layout';
import { ANIMALS, colorOf, crewSvg, DECOS, knitRow, letter, MOTIFS, onLawn, pompomMark, sewnMark, type Animal, type Deco, type KnitRow, type Motif, type Sewn, type Worn } from './draw-crew';

/* ---------- What grows ---------- */

export const FAMILIES = shelf<Animal>('winter-family', [{ id: 'bear' }, { id: 'bunny' }, { id: 'penguin' }, { id: 'fox', level: 2, trips: 2 }, { id: 'mouse', level: 3, trips: 4 }, { id: 'deer', level: 4, trips: 6 }]);
export const YARNS = shelf<DyeColor>('winter-yarn', [
  { id: 'red' }, { id: 'yellow' }, { id: 'blue' }, { id: 'pink' }, { id: 'green' }, { id: 'white' }, { id: 'purple', level: 2, trips: 1 }, { id: 'aqua', level: 2, trips: 2 },
  { id: 'orange', level: 3, trips: 4 }, { id: 'brown', level: 4, trips: 6 }, { id: 'gold', level: 4, trips: 7 }, { id: 'silver', level: 5, trips: 9 },
]);
/** What can be knitted into a row. `plain` is always there: tap the picture again. */
export const KNITS = shelf<Motif>('winter-motif', [{ id: 'plain' }, { id: 'dots', level: 2, trips: 2 }, { id: 'zigzag', level: 2, trips: 3 }, { id: 'hearts', level: 3, trips: 5 }, { id: 'flakes', level: 4, trips: 7 }]);
export const SEWN = shelf<Deco>('winter-sewn', [{ id: 'button' }, { id: 'heart' }, { id: 'star', level: 2, trips: 2 }, { id: 'flower', level: 3, trips: 4 }, { id: 'tree', level: 4, trips: 6 }]);
export type Extra = 'scarf' | 'mittens' | 'boots';
export const EXTRAS = shelf<Extra | 'none'>('winter-extra', [{ id: 'none' }, { id: 'scarf', level: 2, trips: 2 }, { id: 'mittens', level: 3, trips: 4 }, { id: 'boots', level: 4, trips: 6 }]);

export const WORK: Record<Level, { rows: number; winds: number; members: number; extras: number }> = {
  1: { rows: 6, winds: 4, members: 2, extras: 0 },
  2: { rows: 7, winds: 4, members: 2, extras: 1 },
  3: { rows: 8, winds: 5, members: 3, extras: 1 },
  4: { rows: 9, winds: 5, members: 3, extras: 1 },
  5: { rows: 10, winds: 5, members: 3, extras: 2 },
};
/** Buttons and patches on one sweater: more would hide the knitting. */
export const MAX_SEWN = 5;
/** Parents and little ones: each one's height as a part of the tallest. */
export const SIZES: Record<number, readonly number[]> = { 1: [1], 2: [1, 0.78], 3: [0.96, 1, 0.74] };

/* ---------- How it is kept ---------- */

export interface Family {
  who: Animal;
  members: number;
  rows: readonly KnitRow[];
  sewn: readonly Sewn[];
  /** Hats and their bands; the pompoms' yarns; scarves, mittens and boots. */
  hat: DyeColor;
  band: DyeColor;
  pompom: readonly DyeColor[];
  warm: DyeColor;
  extras: readonly Extra[];
}
const EXTRA_IDS: readonly Extra[] = ['scarf', 'mittens', 'boots'];
/**
 * All of it in one short word (40 letters at most, see safeHomePiece):
 * animal, how many, how many sewn on - a letter and a digit for each row - the pompom - the extras.
 */
export const familyStyle = (f: Family): string =>
  [`${f.who}${f.members}${f.sewn.length}`, f.rows.map((r) => letter(r.color) + MOTIFS.indexOf(r.motif)).join(''), f.pompom.map(letter).join('') + EXTRA_IDS.filter((e) => f.extras.includes(e)).map((e) => EXTRA_IDS.indexOf(e)).join('')].join('-');
export function familyPieces(f: Family): HomePiece[] {
  return [
    ...f.sewn.map((s, i): HomePiece => ({ id: `winter.sewn.${i + 1}`, style: `${s.kind}-${Math.round(s.x)}-${Math.round(s.y)}`, fabric: fabric(s.color), trim: { kind: 'none', color: s.color }, by: 'p1' })),
    // The one that stands for the family is saved last.
    { id: 'winter.family', style: familyStyle(f), fabric: fabric(f.hat, { accent: f.band }), trim: { kind: 'none', color: f.warm }, by: 'p1' },
  ];
}
export function readFamily(p: Pick<HomePiece, 'style' | 'fabric' | 'trim'>, all: ReadonlyArray<Pick<HomePiece, 'id' | 'style' | 'fabric'>>): Family | null {
  const m = /^([a-z]+)([123])([0-5])-((?:[a-l][0-4]){1,10})-([a-l]{0,5})([012]{0,3})$/.exec(p.style);
  const who = ANIMALS.find((a) => a === m?.[1]);
  if (!m || !who) return null;
  const rows = (m[4].match(/../g) ?? []).map((r): KnitRow => ({ color: colorOf(r[0]) as DyeColor, motif: MOTIFS[Number(r[1])] }));
  const sewn = Array.from({ length: Number(m[3]) }, (_, i) => all.find((q) => q.id === `winter.sewn.${i + 1}`)).flatMap((q): Sewn[] => {
    const [kind, x, y] = q?.style.split('-') ?? [];
    const k = DECOS.find((d) => d === kind);
    return q && k && Number.isFinite(Number(x)) && Number.isFinite(Number(y)) ? [{ kind: k, color: q.fabric.color, x: Number(x), y: Number(y) }] : [];
  });
  return { who, members: Number(m[2]), rows, sewn, hat: p.fabric.color, band: p.fabric.accent, pompom: [...m[5]].map((l) => colorOf(l) as DyeColor), warm: p.trim.color, extras: [...m[6]].map((d) => EXTRA_IDS[Number(d)]) };
}
/** One member with what it has on so far. The hats go round: every other one has its colours the other way. */
export type On = 'sweater' | 'hat' | Extra;
export function lookOf(f: Family, member: number, on: ReadonlySet<On>): Worn {
  const swap = member % 2 === 1;
  return {
    sweater: on.has('sweater') ? { rows: f.rows, sewn: f.sewn } : null,
    hat: on.has('hat') ? hatOf(f, swap) : null,
    scarf: on.has('scarf') ? f.warm : null,
    mittens: on.has('mittens') ? f.warm : null,
    boots: on.has('boots') ? f.warm : null,
  };
}
export const hatOf = (f: Family, swap: boolean): NonNullable<Worn['hat']> => ({ color: swap ? f.band : f.hat, band: swap ? f.hat : f.band, pompom: f.pompom });
export function familyOnLawn(f: Family): string {
  const on = new Set<On>(['sweater', 'hat', ...f.extras]);
  return onLawn(Array.from({ length: f.members }, (_, i) => crewSvg(f.who, lookOf(f, i, on))), SIZES[f.members]);
}

/* ---------- The knitting ---------- */

/** The knitting on the needles. Its rows are `h` high each. */
export const KNIT = { w: 190, h: 204 } as const;
export const rowSvg = (r: KnitRow, w: number, h: number): string => svg(`0 0 ${w} ${h}`, knitRow(r, w, h));
export function yarnSvg(c: DyeColor): string {
  return svg(
    '0 0 60 60',
    stroke('M46 46Q56 50 58 58', DYE[c], 3.4) + circle(30, 31.6, 24, dyeDeep(c)) + circle(30, 30, 24, DYE[c]) +
      stroke('M10 22Q28 14 48 24M8 31Q28 22 52 32M12 42Q28 32 50 41', dyeDeep(c), 2.6, { opacity: 0.45 }) + stroke('M22 9Q12 30 24 52M32 7Q24 30 36 52', dyeLight(c), 2.8, { opacity: 0.85 }),
  );
}
/** A little square of the knitting with its picture. */
export const motifSvg = (m: Motif, c: DyeColor): string => svg('0 0 62 62', rect(3, 5, 56, 54, 12, dyeDeep(c)) + `<svg x="6" y="6" width="50" height="50" viewBox="0 0 50 50" style="overflow:hidden">${([['plain', 14.9, 0], [m, 20.16, 14.9], ['plain', 14.9, 35.06]] as const).map(([k, h, y]) => knitRow({ color: c, motif: k }, 50, h, y)).join('')}</svg>` + stroke('M9 5H53Q58 5 58 10V52Q58 57 53 57H9Q4 57 4 52V10Q4 5 9 5Z', DYE[c], 4));
/** Two wooden needles, one through the stitches and one that works; 236 wide. */
export const needleBarSvg = (): string => svg('0 0 236 30', rect(6, 12, 218, 10, 5, '#b98a70') + rect(6, 10, 218, 9, 4.5, '#e9c9a6') + circle(226, 15.6, 9, '#db779f') + circle(226, 14.4, 8.6, '#f79ac0') + circle(223.4, 12, 2.6, '#ffffff', { opacity: 0.6 }));
export const needleWorkSvg = (): string => svg('0 0 150 60', `<g transform="rotate(16 20 14)">${rect(10, 12, 118, 10, 5, '#b98a70')}${rect(10, 10, 118, 9, 4.5, '#f0d4b4')}${circle(130, 15.6, 9, '#59b9b8')}${circle(130, 14.4, 8.6, '#7fd8d6')}</g>`);

/** A ring to wind on, with the yarn so far; 200 x 200. */
export function windSvg(colors: readonly DyeColor[], need: number): string {
  const each = 360 / need;
  let yarn = '';
  colors.forEach((c, i) => {
    for (let k = 0; k < 7; k += 1) {
      const a = ((i * each + (each * (k + 0.5)) / 7 - 90) * Math.PI) / 180;
      const p = (r: number): string => `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`;
      yarn += stroke(`M${p(30)}L${p(78)}`, k % 2 ? dyeLight(c) : DYE[c], (each / 360) * 74);
    }
  });
  return svg('0 0 200 200', circle(100, 104, 76, '#c9a27f') + circle(100, 100, 76, '#f0d4b4') + circle(100, 100, 32, '#c9a27f') + yarn + circle(100, 100, 25, '#fff6ec'));
}
export const pompomSvg = (colors: readonly DyeColor[]): string => svg('0 0 80 80', pompomMark(colors, 40, 40, 34));
export const sewnSvg = (kind: Deco, color: DyeColor): string => svg('-14 -14 28 28', sewnMark({ kind, color }, 0, 0, 10));

export const WINTER_PICTURES = {
  knit: (): string => svg('0 0 60 60', `<g transform="translate(10 20)">${[0, 1].map((i) => knitRow({ color: i ? 'red' : 'yellow', motif: 'plain' }, 40, 16, i * 16)).join('')}</g>` + rect(4, 14, 50, 6, 3, '#e0b48e') + circle(54, 17, 5, '#f79ac0')),
  pompom: (): string => pompomSvg(['red', 'white', 'yellow']),
  sew: (): string => sewnSvg('button', 'yellow'),
} as const;

/* ---------- Where it happens ---------- */

/** The cabin: warm wood, a window with snow outside, baskets of yarn. */
export function cabinSvg(): string {
  const L = -80;
  const W = 860;
  let logs = '';
  for (let y = 0; y < 270; y += 38) logs += rect(L, y, W, 38, 0, '#f3d9bd') + rect(L, y + 31, W, 7, 0, '#e2bd9a') + rect(L, y + 3, W, 4, 0, '#fbe9d5');
  let floor = '';
  for (let y = 298; y < 396; y += 30) floor += rect(L, y, W, 3, 0, '#c99f80', { opacity: 0.55 });
  const pine = (x: number, y: number, k: number): string => `<g transform="translate(${x} ${y}) scale(${k})">${rect(-4, -8, 8, 10, 3, '#b98a70')}${soft('M0 -58L16 -34H-16Z', '#9fd3bd', 6)}${soft('M0 -42L22 -8H-22Z', '#86c4aa', 6)}${soft('M0 -57L8 -45H-8Z', '#ffffff', 4)}</g>`;
  const basket = (x: number, colors: readonly DyeColor[]): string =>
    colors.map((c, i) => `<g transform="translate(${x + 6 + i * 24} ${i % 2 ? 266 : 274}) scale(0.62)">${circle(30, 31.6, 24, dyeDeep(c))}${circle(30, 30, 24, DYE[c])}${stroke('M10 22Q28 14 48 24M8 31Q28 22 52 32', dyeLight(c), 3, { opacity: 0.7 })}</g>`).join('') +
    shadow(x + 46, 346, 46, 6, 0.13) + path(`M${x} 298H${x + 92}L${x + 82} 340Q${x + 80} 346 ${x + 72} 346H${x + 20}Q${x + 12} 346 ${x + 10} 340Z`, '#c99f73') + stroke(`M${x + 8} 312H${x + 84}M${x + 10} 326H${x + 82}`, '#b0855b', 3) + rect(x - 4, 293, 100, 11, 5.5, '#e0b98a');
  return svg(
    STAGE_VIEWBOX,
    logs +
      `<g>${rect(214, 34, 266, 188, 24, '#ffffff')}${rect(224, 44, 246, 168, 16, '#d6e8f8')}${path('M224 164Q280 132 340 156T470 150V196Q470 212 454 212H240Q224 212 224 196Z', '#ffffff')}${path('M224 184Q300 162 380 180T470 176V196Q470 212 454 212H240Q224 212 224 196Z', '#eaf2fb')}${pine(268, 176, 0.9)}${pine(300, 184, 0.62)}${pine(430, 178, 0.8)}${[[250, 70], [292, 96], [330, 64], [392, 82], [430, 60], [446, 112], [380, 124]].map(([x, y]) => circle(x, y, 3.4, '#ffffff')).join('')}${rect(343, 44, 8, 168, 0, '#ffffff')}${rect(206, 216, 282, 13, 6.5, '#ffffff')}</g>` +
      // a warm lamp on either side
      [70, 612].map((x) => circle(x, 112, 46, '#ffe9b0', { opacity: 0.45 }) + path(`M${x - 17} 120L${x - 10} 92H${x + 10}L${x + 17} 120Z`, '#ffd98a') + rect(x - 3, 120, 6, 20, 3, '#c99f80')).join('') +
      rect(L, 262, W, 12, 0, '#fbe9d5') + rect(L, 272, W, 124, 0, '#dcb592') + floor + basket(-74, ['red', 'aqua', 'yellow']) + basket(694, ['purple', 'white', 'green']),
    { fit: 'slice' },
  );
}
/** Out in the snow, a quiet afternoon. */
export function snowYardSvg(): string {
  const L = -80;
  const W = 860;
  const pine = (x: number, y: number, k: number): string => `<g transform="translate(${x} ${y}) scale(${k})">${shadow(2, 2, 26, 4, 0.1)}${rect(-5, -10, 10, 12, 3, '#b98a70')}${soft('M0 -92L20 -62H-20Z', '#a6d8c3', 8)}${soft('M0 -72L28 -34H-28Z', '#92cdb3', 8)}${soft('M0 -48L36 -8H-36Z', '#80c0a4', 8)}${soft('M0 -92L9 -78Q0 -72 -9 -78Z', '#ffffff', 6)}${stroke('M-20 -36Q-10 -30 0 -36T20 -36M-26 -11Q-13 -4 0 -11T26 -11', '#ffffff', 7)}</g>`;
  return svg(
    STAGE_VIEWBOX,
    rect(L, 0, W, 396, 0, '#d9e9f9') + rect(L, 120, W, 120, 0, '#e9f0fb') + circle(560, 62, 24, '#fff3cf') + path(`M${L} 196Q60 120 210 170T500 150T${L + W} 180V396H${L}Z`, '#cfdff4') + path(`M${L} 230Q140 176 330 214T${L + W} 206V396H${L}Z`, '#e4edfa') +
      pine(30, 250, 0.9) + pine(92, 262, 0.7) + pine(648, 250, 1) + pine(590, 262, 0.66) + pine(-50, 262, 1.1) + pine(740, 264, 1.1) +
      path(`M${L} 268Q160 238 347 258T${L + W} 256V396H${L}Z`, '#fbfdff') + ellipse(347, 352, 210, 22, '#e4edfa') + [[60, 330], [150, 372], [540, 376], [660, 352], [-30, 350], [742, 380]].map(([x, y]) => ellipse(x, y, 26, 5, '#e9f1fb')).join(''),
    { fit: 'slice' },
  );
}
export const flakeSvg = (): string => svg('0 0 20 20', circle(10, 10, 8, '#ffffff', { opacity: 0.95 }));
