/**
 * The tailor's shop (defs/tailor.ts): what can be made, how each garment is
 * cut and sewn, and the drawings of cloth, scissors, needle, machine and iron.
 * Pure: rounds and SVG markup, no DOM.
 *
 * A garment is one or two pieces of cloth (`cuts`), each drawn exactly where
 * the friend or the unicorn wears it, so what is cut out is what is worn.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette, trimAlong } from '../art';
import { circle, ellipse, mix, path, rect, shadow, soft, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, Level, PatternKind, TextureKind, Trim } from '../core/types';
import type { Rect } from '../world/layout';
import { within } from './place-free';
import { flatten, lineOf, stretch, type Line } from './wear-path';

/* ---------- What can be made ---------- */

type Pts = ReadonlyArray<readonly [number, number]>;
export type Slot = 'bodice' | 'skirt' | 'cape';
export interface Cut {
  slot: Slot;
  /** The outline, in the wearer's own drawing units. */
  d: string;
  /** Its tight box: x, y, w, h. */
  box: readonly [number, number, number, number];
  /** Where a trim goes. */
  edges: readonly Pts[];
}
export interface Garment {
  who: 'friend' | 'unicorn';
  /** The style it is saved as. */
  style: string;
  cuts: readonly Cut[];
  /** Where the needle goes, one seam after the other (wearer's units). */
  seams: readonly string[];
}

const BALL_SKIRT: Cut = {
  slot: 'skirt',
  d: 'M80 124C52 134 24 178 14 224Q22 236 34 230Q46 242 60 233Q74 245 88 235Q100 246 112 235Q126 245 140 233Q154 242 166 230Q178 236 186 224C176 178 148 134 120 124Z',
  box: [14, 124, 172, 117],
  edges: [[[16, 222], [34, 229], [60, 232], [88, 234], [112, 234], [140, 232], [166, 229], [184, 222]]],
};
const TWIRL_SKIRT: Cut = {
  slot: 'skirt',
  d: 'M80 124C64 138 44 164 34 192Q48 206 64 196Q80 209 100 198Q120 209 136 196Q152 206 166 192C156 164 136 138 120 124Z',
  box: [34, 124, 132, 79],
  edges: [[[37, 192], [64, 196], [82, 200], [100, 198], [118, 200], [136, 196], [163, 192]]],
};
const TROUSERS: Cut = {
  slot: 'skirt',
  d: 'M79 122H121C138 160 154 206 138 222H110C101 212 98 188 100 160C102 188 99 212 90 222H62C46 206 62 160 79 122Z',
  box: [55, 122, 90, 100],
  edges: [[[61, 222], [76, 225], [91, 222]], [[109, 222], [124, 225], [139, 222]]],
};
const BALL_BODICE: Cut = {
  slot: 'bodice',
  d: 'M78 78Q90 88 100 88Q110 88 122 78L126 94L121 128Q100 136 79 128L74 94Z',
  box: [74, 78, 52, 54],
  edges: [[[77, 79], [88, 86], [100, 89], [112, 86], [123, 79]]],
};
const TWIRL_BODICE: Cut = {
  slot: 'bodice',
  d: 'M77 79Q88 76 90 78Q100 94 110 78Q112 76 123 79L125 96L121 128Q100 136 79 128L75 96Z',
  box: [75, 77, 50, 55],
  edges: [[[88, 78], [94, 86], [100, 89], [106, 86], [112, 78]]],
};
const TUNIC: Cut = {
  slot: 'bodice',
  d: 'M80 77Q100 86 120 77L126 96L122 124L134 158Q100 172 66 158L78 124L74 96Z',
  box: [66, 77, 68, 88],
  edges: [[[68, 158], [84, 163], [100, 165], [116, 163], [132, 158]]],
};
const CAPE: Cut = {
  slot: 'cape',
  d: 'M72 45.5C60 40.6 44 39.6 32 43.6C18 48.6 10.4 60 7 77Q12.4 82.4 18.6 79.4Q25 85 32 80.8Q39 84.6 45.6 78.6Q53 79.6 57 72C64 68 71 61 75 54Z',
  box: [7, 40.6, 68, 42],
  edges: [[[7.6, 77], [13, 80.4], [18.6, 79.4], [25, 82.8], [32, 80.8], [39, 82], [45.6, 78.6], [52, 77.6], [57, 72]]],
};
const BLANKET: Cut = {
  slot: 'cape',
  d: 'M30.6 46.6Q46 41.4 65.6 43.2L68.4 66Q64.4 70.6 60 67.4Q55.6 72.6 50.6 69.4Q46 74 41 70.4Q36.4 74 31.6 69.4Q28.4 58 30.6 46.6Z',
  box: [29.6, 43, 39, 29.4],
  edges: [[[31.4, 69], [36.4, 71.8], [41, 70.4], [46, 72], [50.6, 69.4], [55.6, 70.6], [60, 67.4], [64.4, 69], [68.2, 66]]],
};

const BALL_HEM = 'M27 206Q62 217 100 217Q138 217 173 206';
const TWIRL_HEM = 'M46 180Q72 188 100 188Q128 188 154 180';
const WAIST = 'M81 122Q100 129 119 122';
export const GARMENTS = {
  cape: { who: 'unicorn', style: 'cape', cuts: [CAPE], seams: ['M14 73Q26 77 38 74Q50 71 66 57'] },
  twirl: { who: 'friend', style: 'twirl', cuts: [TWIRL_SKIRT], seams: [TWIRL_HEM] },
  ball: { who: 'friend', style: 'ball', cuts: [BALL_SKIRT], seams: [BALL_HEM] },
  blanket: { who: 'unicorn', style: 'blanket', cuts: [BLANKET], seams: ['M34 49Q48 45.6 62.6 46.6L65 63Q50 66.6 34.8 65'] },
  trousers: { who: 'friend', style: 'explorer', cuts: [TROUSERS], seams: ['M80 134Q66 168 64 210', 'M120 134Q134 168 136 210'] },
  gown: { who: 'friend', style: 'ball', cuts: [BALL_BODICE, BALL_SKIRT], seams: [WAIST, BALL_HEM] },
  tunic: { who: 'friend', style: 'explorer', cuts: [TUNIC], seams: ['M80 90L83 124L74 151', 'M74 151Q100 159 126 151'] },
  dance: { who: 'friend', style: 'twirl', cuts: [TWIRL_BODICE, TWIRL_SKIRT], seams: [WAIST, TWIRL_HEM] },
  outing: { who: 'friend', style: 'explorer', cuts: [TUNIC, TROUSERS], seams: ['M74 151Q100 159 126 151', 'M66 208Q78 212 88 209', 'M112 209Q122 212 134 208'] },
} as const satisfies Record<string, Garment>;
export type GarmentId = keyof typeof GARMENTS;
export const garment = (id: GarmentId): Garment => GARMENTS[id];

/* ---------- What grows ---------- */

export const JOBS = shelf<GarmentId>('tailor-job', [
  { id: 'cape' }, { id: 'twirl' }, { id: 'ball' },
  { id: 'trousers', level: 2, trips: 2 }, { id: 'blanket', level: 2, trips: 3 },
  { id: 'gown', level: 3, trips: 4 }, { id: 'tunic', level: 3, trips: 5 },
  { id: 'dance', level: 4, trips: 7 }, { id: 'outing', level: 5, trips: 9 },
]);
export type SewTool = 'needle' | 'machine';
export const SEW_TOOLS = shelf<SewTool>('tailor-tool', [{ id: 'needle' }, { id: 'machine', level: 3, trips: 3 }]);
export type StitchKind = 'running' | 'cross' | 'zigzag' | 'hearts';
export const STITCHES = shelf<StitchKind>('tailor-stitch', [{ id: 'running' }, { id: 'cross', level: 2, trips: 2 }, { id: 'zigzag', level: 3, trips: 4 }, { id: 'hearts', level: 5, trips: 7 }]);

/** Marks on the tape, snips round all the cloth, stitches in all the seams, creases in all: never more than a minute. */
export const WORK: Record<Level, { marks: number; snips: number; stitches: number; creases: number; bolts: number; trims: number }> = {
  1: { marks: 4, snips: 5, stitches: 6, creases: 3, bolts: 3, trims: 3 },
  2: { marks: 5, snips: 6, stitches: 7, creases: 3, bolts: 4, trims: 3 },
  3: { marks: 5, snips: 7, stitches: 8, creases: 4, bolts: 4, trims: 4 },
  4: { marks: 6, snips: 8, stitches: 9, creases: 4, bolts: 5, trims: 4 },
  5: { marks: 6, snips: 9, stitches: 10, creases: 5, bolts: 5, trims: 5 },
};
/** Share `total` steps out over lines by their length, at least two each. */
export function share(total: number, lengths: readonly number[]): number[] {
  const all = lengths.reduce((a, b) => a + b, 0) || 1;
  return lengths.map((l) => Math.max(2, Math.round((total * l) / all)));
}

const CONTRAST: readonly DyeColor[] = ['white', 'yellow', 'pink', 'aqua', 'purple', 'red', 'blue'];
/**
 * The bolts on the shelf: every one another colour, with patterns and surfaces
 * in turn. The newest pattern in reach always lies there, and so does a cloth
 * she printed herself.
 */
export function planBolts(count: number, from: { colours: readonly DyeColor[]; patterns: readonly PatternKind[]; textures: readonly TextureKind[] }, prints: readonly Fabric[], rng: Rng): Fabric[] {
  const colours = rng.shuffle(from.colours);
  const newest = from.patterns[from.patterns.length - 1];
  const patterns = [newest, ...rng.shuffle(from.patterns.filter((p) => p !== newest && p !== 'plain'))];
  const rich = rng.shuffle(from.textures.filter((t) => t !== 'cotton'));
  const bolts = Array.from({ length: count }, (_, i): Fabric => {
    const color = colours[i % colours.length];
    const accent = rng.pick(CONTRAST.filter((c) => c !== color));
    // A strong surface shows best on plain cloth, so patterns and surfaces take turns.
    return i % 3 === 1 && rich.length ? fabric(color, { texture: rich[Math.floor(i / 3) % rich.length], pattern: 'plain', accent }) : fabric(color, { pattern: patterns[(i - Math.floor(i / 3)) % patterns.length], accent });
  });
  const own = prints.filter((p) => p.print).slice(-1);
  return rng.shuffle([...own, ...bolts].slice(0, count));
}

/** Two threads that show on every cloth in use. */
export function planThreads(used: readonly Fabric[], rng: Rng): [DyeColor, DyeColor] {
  const free = rng.shuffle(CONTRAST).filter((c) => used.every((f) => f.color !== c && (f.pattern === 'plain' || f.accent !== c)));
  const list = [...free, ...CONTRAST.filter((c) => !free.includes(c))];
  return [list[0], list[1]];
}

/** Points all over a crease, for a reach of 1: a narrow gap, as between two legs, is not missed. */
const LYING = Array.from({ length: 13 }, (_, i) => (i - 6) / 6).flatMap((a) => [-1, 0, 1].map((b) => [a, b * (0.7 - 0.4 * Math.abs(a))] as const));
/** Creases well inside the cloth, apart from each other (wearer's units). */
export function planCreases(cuts: readonly Cut[], count: number, rng: Rng, reach = 0): Array<{ x: number; y: number }> {
  const polys = cuts.map((c) => flatten(c.d, 6).map((p) => [p.x, p.y] as const));
  const out: Array<{ x: number; y: number }> = [];
  const size = Math.max(...cuts.map((c) => c.box[2]));
  for (let gap = size * 0.36, tries = 0; out.length < count && tries < 600; tries += 1) {
    if (tries % 60 === 59) gap *= 0.8;
    const i = out.length % cuts.length;
    const [x, y, w, h] = cuts[i].box;
    const p = { x: x + w * (0.14 + 0.72 * rng.next()), y: y + h * (0.16 + 0.64 * rng.next()) };
    // All of the crease lies on the cloth, not just its middle.
    const r = Math.max(size * 0.05, reach * (tries < 240 ? 1 : tries < 420 ? 0.7 : 0.4));
    const inside = LYING.every(([a, b]) => within(polys[i], [p.x + a * r, p.y + b * r]));
    if (inside && out.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= gap)) out.push(p);
  }
  return out;
}

/* ---------- Laying it out ---------- */

/** The size of one pattern repeat in the wearer's units. */
export const clothScale = (who: Garment['who']): number => (who === 'friend' ? 2.1 : 1);

export interface Sheet {
  /** The sheet of cloth on the table (field units). */
  rect: Rect;
  /** What part of the wearer's drawing it shows. */
  view: Rect;
  /** Field units for one of the wearer's units. */
  k: number;
}
/** A sheet of cloth that shows `box` with room round it, as large as fits in `area`. */
export function sheetFor(box: readonly [number, number, number, number], area: Rect, room = 0.09): Sheet {
  const pad = Math.max(box[2], box[3]) * room;
  const [x, y, w, h] = [box[0] - pad, box[1] - pad, box[2] + pad * 2, box[3] + pad * 2];
  const k = Math.min(area.w / w, area.h / h);
  return { rect: { x: area.x + (area.w - w * k) / 2, y: area.y + (area.h - h * k) / 2, w: w * k, h: h * k }, view: { x, y, w, h }, k };
}
export const onSheet = (s: Sheet, p: { x: number; y: number }): { x: number; y: number } => ({ x: s.rect.x + (p.x - s.view.x) * s.k, y: s.rect.y + (p.y - s.view.y) * s.k });
/** Pieces side by side: each gets room by its width, and at least enough to touch. */
export function lay(cuts: readonly Cut[], area: Rect): Sheet[] {
  if (cuts.length === 1) return [sheetFor(cuts[0].box, area)];
  const gap = 22;
  const all = cuts.reduce((n, c) => n + Math.max(70, c.box[2]), 0);
  let x = area.x;
  return cuts.map((c) => {
    const w = ((area.w - gap * (cuts.length - 1)) * Math.max(70, c.box[2])) / all;
    const s = sheetFor(c.box, { ...area, x, w });
    x += w + gap;
    return s;
  });
}
/** All the pieces together, as they are worn. */
export function together(cuts: readonly Cut[]): readonly [number, number, number, number] {
  const x0 = Math.min(...cuts.map((c) => c.box[0]));
  const y0 = Math.min(...cuts.map((c) => c.box[1]));
  return [x0, y0, Math.max(...cuts.map((c) => c.box[0] + c.box[2])) - x0, Math.max(...cuts.map((c) => c.box[1] + c.box[3])) - y0];
}
/** The seam on the sheet, in field units. */
export const seamLine = (s: Sheet, d: string): Line => lineOf(flatten(d).map((p) => onSheet(s, p)));

const viewOf = (s: Sheet): string => `${s.view.x} ${s.view.y} ${s.view.w} ${s.view.h}`;

/** The whole sheet of cloth with the shape chalked on it. */
export function sheetSvg(s: Sheet, c: Cut, f: Fabric, scale: number): string {
  const u = 1 / s.k;
  const { x, y, w, h } = s.view;
  const chalk = f.color === 'white' || f.color === 'silver' || f.color === 'yellow' ? '#a58fd6' : '#ffffff';
  return svg(
    viewOf(s),
    rect(x, y + 5 * u, w, h, 12 * u, palette.shadow, { opacity: 0.12 }) + rect(x, y + 3 * u, w, h, 12 * u, dyeDeep(f.color)) + cloth((fill) => rect(x, y, w, h, 12 * u, fill), f, { scale }) +
      path(c.d, '#ffffff', { opacity: 0.26 }) + stroke(c.d, chalk, 4.4 * u, { 'stroke-dasharray': `${9 * u} ${8.5 * u}` }),
  );
}
/** The cut so far, in short bits that show one after the other. */
export const CUT_BITS = 48;
export function cutLineSvg(s: Sheet, c: Cut, f: Fabric): string {
  const line = lineOf(flatten(c.d));
  const u = 1 / s.k;
  return svg(viewOf(s), Array.from({ length: CUT_BITS }, (_, i) => {
    const d = stretch(line, i / CUT_BITS, (i + 1) / CUT_BITS, 4);
    return `<g class="tailor-bit" opacity="0">${stroke(d, dyeDeep(f.color), 9 * u)}${stroke(d, mix(palette.paper, '#ffffff', 0.4), 5 * u)}</g>`;
  }).join(''));
}
export interface PieceLook {
  fabric: Fabric;
  trim: Trim | null;
}
/** The pieces cut out, lying where they are worn, with their thickness and trims. */
export function garmentFlatSvg(s: Sheet, cuts: readonly Cut[], looks: readonly PieceLook[], who: Garment['who']): string {
  const scale = clothScale(who);
  const u = scale / 2.1;
  const order = cuts.map((_, i) => i).sort((a, b) => (cuts[a].slot === 'bodice' ? 1 : 0) - (cuts[b].slot === 'bodice' ? 1 : 0));
  return svg(
    viewOf(s),
    order.map((i) => {
      const c = cuts[i];
      const { fabric: f, trim } = looks[i];
      return (
        path(c.d, palette.shadow, { opacity: 0.12, transform: `translate(0 ${6 * u})` }) + path(c.d, dyeDeep(f.color), { transform: `translate(0 ${3.4 * u})` }) + cloth((fill) => path(c.d, fill), f, { scale }) +
        (trim ? c.edges.map((e) => trimAlong(e, trim, who === 'friend' ? 1.9 : 1)).join('') : '')
      );
    }).join(''),
  );
}

/** One stitch, drawn round (0, 0) going to the right, `w` long. */
function stitchMark(kind: StitchKind, c: DyeColor, w: number): string {
  const t = Math.max(1, w * 0.2);
  const both = (d: string): string => stroke(d, dyeDeep(c), t * 1.12, { transform: `translate(0 ${t * 0.34})` }) + stroke(d, DYE[c], t);
  const a = w * 0.36;
  switch (kind) {
    case 'cross':
      return both(`M${-a * 0.8} ${-a * 0.8}L${a * 0.8} ${a * 0.8}M${-a * 0.8} ${a * 0.8}L${a * 0.8} ${-a * 0.8}`);
    case 'zigzag':
      return both(`M${-w * 0.48} ${a * 0.6}L0 ${-a * 0.7}L${w * 0.48} ${a * 0.6}`);
    case 'hearts':
      return path(`M0 ${a}C${-a * 1.7} ${-a * 0.2} ${-a} ${-a * 1.3} 0 ${-a * 0.4}C${a} ${-a * 1.3} ${a * 1.7} ${-a * 0.2} 0 ${a}Z`, dyeDeep(c), { transform: `translate(0 ${t * 0.3})` }) + path(`M0 ${a}C${-a * 1.7} ${-a * 0.2} ${-a} ${-a * 1.3} 0 ${-a * 0.4}C${a} ${-a * 1.3} ${a * 1.7} ${-a * 0.2} 0 ${a}Z`, DYE[c]);
    default:
      return both(`M${-a} 0H${a}`);
  }
}
/** One stitch in its place: the bit of seam between t0 and t1 (field units, for a full-field layer). */
export function stitchSvg(kind: StitchKind, c: DyeColor, size: number): string {
  return svg(`${-size / 2} ${-size / 2} ${size} ${size}`, stitchMark(kind, c, size));
}

/* ---------- Tools ---------- */

export const TAPE = { w: 34 } as const;
/** A tape measure of `marks` big steps, `h` high, printed from the bottom up. */
export function tapeSvg(marks: number, h: number): string {
  const step = h / marks;
  let body = rect(0, 0, TAPE.w, h + 20, 4, '#e8b73f') + rect(0, 0, TAPE.w - 3, h + 20, 4, '#ffd968');
  for (let i = 0; i < marks; i += 1) {
    const y = h - (i + 1) * step;
    body += rect(0, y, 14, 3, 1.5, palette.inkSoft) + rect(0, y + step / 2, 8, 2.4, 1.2, palette.inkSoft, { opacity: 0.6 });
    body += `<text data-mark="${i + 1}" x="${TAPE.w / 2 + 2}" y="${(y + 21).toFixed(1)}" text-anchor="middle" font-size="19" font-weight="700" fill="${palette.ink}">${i + 1}</text>`;
  }
  return svg(`0 0 ${TAPE.w} ${h}`, body);
}
/** The end of the tape, with a tab to pull. */
export const tapeTabSvg = (): string => svg('0 0 60 44', rect(8, 14, 44, 22, 11, '#d97f92') + rect(8, 11, 44, 22, 11, '#f7a0b2') + rect(15, 15, 22, 4, 2, '#ffffff', { opacity: 0.6 }) + rect(4, 32, 52, 10, 5, palette.slate) + rect(4, 30, 52, 9, 4.5, palette.slateLight));
export const tapeCaseSvg = (): string => svg('0 0 64 50', shadow(32, 48, 28, 4, 0.14) + rect(4, 6, 56, 42, 18, '#d97f92') + rect(4, 3, 56, 41, 18, '#f7a0b2') + circle(32, 24, 11, '#fbd3dc') + circle(32, 24, 5, '#d97f92') + rect(12, 7, 20, 5, 2.5, '#ffffff', { opacity: 0.55 }));

/** A chunky pair of children's scissors looking to the right; the cut is at (100, 40). Its two halves open round the screw. */
export function scissorsSvg(): string {
  const blade = (deep: string, main: string, grip: string, gripDeep: string): string =>
    path('M44 34L98 38Q101 40 98 42L44 46Z', deep, { transform: 'translate(0 1.6)' }) + path('M44 33L98 38Q101 40 98 41L44 45Z', main) + circle(18, 56, 17, gripDeep) + circle(18, 54, 17, grip) + circle(18, 54, 8.6, '#fff6ee') + soft('M30 46L48 38', grip, 10, { stroke: grip });
  return svg(
    '0 0 110 80',
    `<g class="tailor-lower"><g transform="translate(0 80) scale(1 -1)">${blade(palette.slate, '#c9c5e4', '#7fd8d6', '#59b9b8')}</g></g><g class="tailor-upper">${blade(palette.slate, '#dedbf0', '#f79ac0', '#db779f')}</g>` + circle(50, 40, 5.4, palette.slate) + circle(50, 39, 3.4, '#f1effa'),
  );
}
/** A big blunt needle standing in the cloth, its thread curling away; the tip is at (12, 78). */
export const needleSvg = (c: DyeColor): string =>
  svg('0 0 80 80', stroke('M59 17Q78 20 72 36Q66 50 78 58', dyeDeep(c), 5) + stroke('M59 16Q78 19 72 35Q66 49 78 57', DYE[c], 3.6) + path('M11 78L53 11Q60 3 66 9Q70 15 63 22Z', palette.slate, { transform: 'translate(1.4 1)' }) + path('M11 78L53 11Q60 3 66 9Q70 15 63 22Z', '#d9d6ee') + stroke('M20 63L52 17', '#ffffff', 2.6, { opacity: 0.8 }) + ellipse(60.6, 13.4, 3, 5, palette.slate, { transform: 'rotate(38 60.6 13.4)' }));
/** A little sewing machine that rides over the cloth; its needle meets the cloth at (28, 104). */
export const machineSvg = (c: DyeColor): string =>
  svg(
    '0 0 130 110',
    ellipse(80, 105, 46, 5, palette.shadow, { opacity: 0.12 }) + path('M10 30Q10 14 26 14H98Q118 14 118 34V92Q118 100 110 100H78Q70 100 70 92V50H44V58Q44 64 38 64H18Q10 64 10 56Z', '#8f76cc', { transform: 'translate(0 3)' }) + path('M10 30Q10 14 26 14H98Q118 14 118 34V92Q118 100 110 100H78Q70 100 70 92V50H44V58Q44 64 38 64H18Q10 64 10 56Z', '#b99aee') +
      rect(18, 20, 60, 6, 3, '#ffffff', { opacity: 0.5 }) + circle(120, 40, 14, '#e0a53c') + circle(119, 39, 13, palette.gold) + circle(119, 39, 5, '#fff3d6') + rect(50, 2, 16, 14, 4, dyeDeep(c)) + rect(50, 1, 16, 11, 4, DYE[c]) + stroke('M58 12Q40 6 28 24V56', DYE[c], 2.2) +
      `<g class="tailor-bob">${rect(23, 62, 10, 18, 4, palette.slateLight)}${rect(26, 78, 4, 26, 2, '#e3e0f3')}</g>` + rect(14, 96, 30, 6, 3, palette.slate) + circle(94, 70, 9, '#ffffff', { opacity: 0.45 }) + path('M94 75C87 70 88.6 65.4 91.6 65.8Q93.4 66 94 68Q94.6 66 96.4 65.8C99.4 65.4 101 70 94 75Z', '#f79ac0'),
  );
/** A warm iron, seen a little from above; it points to the left. */
export const ironSvg = (): string =>
  svg(
    '0 0 110 80',
    ellipse(54, 72, 48, 6, palette.shadow, { opacity: 0.13 }) + path('M4 66Q10 38 44 34H92Q104 34 104 46V66Q104 72 98 72H8Q3 72 4 66Z', palette.slate) + path('M4 62Q10 34 44 30H92Q104 30 104 42V62Q104 67 98 67H8Q3 67 4 62Z', '#dcd9ef') + path('M12 56Q18 38 46 35H90Q98 35 98 43V56Z', '#7fc7ee') +
      stroke('M46 32Q48 10 66 10H78Q92 10 92 32', '#e58a4e', 11, { transform: 'translate(0 2)' }) + stroke('M46 32Q48 10 66 10H78Q92 10 92 32', '#ffb070', 10) + stroke('M56 12Q62 8.6 74 9', '#ffffff', 3, { opacity: 0.6 }) + circle(74, 47, 6, '#fff6d6') + circle(74, 47, 3, '#ffb070') + rect(22, 58, 30, 3.4, 1.7, '#ffffff', { opacity: 0.6 }),
  );
export const steamSvg = (): string => svg('0 0 60 44', [[18, 26, 12], [32, 18, 14], [44, 28, 11]].map(([x, y, r]) => circle(x, y, r, '#ffffff', { opacity: 0.85 })).join(''));
/** Folds in the cloth, to be pressed away. */
export const creaseSvg = (c: DyeColor, turn: number): string =>
  svg('0 0 80 60', `<g transform="rotate(${turn} 40 30)">${[[12, 20], [6, 32], [18, 44]].map(([x, y], i) => stroke(`M${x} ${y}Q${x + 16} ${y - 8} ${x + 30} ${y}T${x + 54} ${y - 1}`, mix(dyeDeep(c), palette.ink, 0.22), 4.4 - i * 0.4, { opacity: 0.62 }) + stroke(`M${x + 2} ${y + 4}Q${x + 18} ${y - 4} ${x + 31} ${y + 4}T${x + 53} ${y + 3}`, dyeLight(c), 3, { opacity: 0.8 })).join('')}</g>`);

/** A bolt of cloth on its board, with an end hanging down (viewBox 0 0 84 84). */
export const boltSvg = (f: Fabric): string =>
  svg(
    '0 0 84 84',
    path('M16 34H68V72Q62 78 55 72T42 72T29 72T16 72Z', dyeDeep(f.color), { transform: 'translate(0 3)' }) + cloth((fill) => path('M16 34H68V72Q62 78 55 72T42 72T29 72T16 72Z', fill), f, { scale: 1.5 }) +
      rect(6, 12, 72, 30, 15, dyeDeep(f.color)) + cloth((fill) => rect(6, 9, 72, 30, 15, fill), f, { scale: 1.5 }) + circle(66, 24, 13, dyeDeep(f.color)) + circle(66, 24, 12, dyeLight(f.color)) + circle(66, 24, 6.4, '#e9cfb4') + circle(66, 24, 3, '#c9a27f'),
  );
/** A cutting mat with soft squares, `w` x `h`. */
export function matSvg(w: number, h: number): string {
  let grid = '';
  for (let x = 34; x < w - 12; x += 34) grid += `M${x} 12V${h - 16}`;
  for (let y = 34; y < h - 14; y += 34) grid += `M12 ${y}H${w - 12}`;
  return svg(`0 0 ${w} ${h}`, rect(0, 6, w, h - 6, 18, '#a9cdb8') + rect(0, 0, w, h - 6, 18, '#c8e6d3') + stroke(grid, '#b6dac4', 1.8));
}

/** Small pictures of the steps (viewBox 0 0 60 60). */
export const TAILOR_PICTURES = {
  measure: (): string => svg('0 0 60 60', rect(18, 4, 22, 50, 4, '#ffd968') + [10, 20, 30, 40].map((y) => rect(18, y, 10, 3, 1.5, palette.inkSoft)).join('') + rect(12, 44, 34, 13, 6, '#f7a0b2')),
  cloth: (f: Fabric): string => boltSvg(f),
  cut: (): string => scissorsSvg(),
  sew: (): string => needleSvg('red'),
  press: (): string => ironSvg(),
} as const;
