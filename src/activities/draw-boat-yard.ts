/**
 * The boat yard: which boat is mended today, and every drawing of it. Pure.
 *
 * The boat is drawn once, at the size it is worked on (root units); the whole
 * layer moves and shrinks when it is painted, dressed and launched. It grows
 * by the planks (2, 3, 3, 4, 4), one more job from level 2, new boats, richer
 * paint, a third thing on deck and a bigger crew.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { cloth } from '../art/fabrics';
import { at, circle, cloud, ellipse, mix, n, path, rect, shadow, soft, starPath, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import { shelf } from '../core/supplies';
import type { Rng } from '../core/rng';
import type { DyeColor, Fabric, Level, PatternKind } from '../core/types';
import { STAGE_VIEWBOX, type Rect } from '../world/layout';
import { nest, RIDERS, type Rider } from './draw-big-fix';
import { birdSvg } from './draw-bench';

/* ---------- The plan ---------- */

export type Boat = 'tug' | 'sail' | 'ferry' | 'paddle' | 'swan';
export const BOATS = shelf<Boat>('boat', [{ id: 'tug' }, { id: 'sail' }, { id: 'ferry', level: 2, trips: 2 }, { id: 'paddle', level: 3, trips: 4 }, { id: 'swan', level: 4, trips: 6 }]);
export type Extra = 'fill' | 'scrub' | 'propeller';
export const EXTRAS = shelf<Extra>('boat-job', [{ id: 'fill' }, { id: 'scrub' }, { id: 'propeller', level: 3, trips: 3 }]);
export const PLANK_SHAPES = ['plain', 'round', 'wave', 'point'] as const;
export type PlankShape = (typeof PLANK_SHAPES)[number];
export const PLANKS: Record<Level, number> = { 1: 2, 2: 3, 3: 3, 4: 4, 5: 4 };
export const CREW: Record<Level, number> = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3 };

export interface BoatPlan {
  planks: PlankShape[];
  /** The tray's order: which gap each new plank fills. */
  tray: number[];
  /** Nobody waits for level 1: the extra job comes from level 2. */
  extra: Extra | null;
  paints: Fabric[];
  crew: Rider[];
  /** The gap somebody looks out of. */
  peek: number;
  /** What goes on deck, by index into TOPS[boat]. */
  tops: number[];
}
export function planBoat(level: Level, rng: Rng, boat: Boat, extra: Extra, reach: { colours: readonly DyeColor[]; patterns: readonly PatternKind[] }): BoatPlan {
  const count = PLANKS[level];
  const colours = rng.shuffle(reach.colours).slice(0, 3);
  const kinds = rng.shuffle(reach.patterns.filter((p) => p !== 'plain'));
  const accents: readonly DyeColor[] = ['white', 'yellow', 'pink', 'aqua'];
  const paints = colours.map((c, i) => fabric(c, { pattern: i < Math.min(2, Math.ceil(level / 2)) ? kinds[i] : 'plain', accent: rng.pick(accents.filter((a) => a !== c)) }));
  return {
    planks: rng.shuffle(PLANK_SHAPES).slice(0, count),
    tray: rng.shuffle(Array.from({ length: count }, (_, i) => i)),
    extra: level === 1 ? null : extra,
    paints: rng.shuffle(paints),
    crew: rng.shuffle(RIDERS).slice(0, CREW[level]),
    peek: rng.int(0, count - 1),
    tops: TOPS[boat].slice(0, level >= 4 ? 3 : 2).map((_, i) => i),
  };
}

/* ---------- Layout: the boat at the size it is worked on ---------- */

export const KEEL_Y = 268;
/** The seam between the upper and the lower boards: the paint changes here. */
export const SEAM_Y = 196;
const PITCH: Record<number, number> = { 2: 134, 3: 116, 4: 98 };
export const plankX = (count: number, i: number): number => 342 + (i - (count - 1) / 2) * PITCH[count];
export const PLANK_Y = 222;
export const plankRect = (count: number, i: number): Rect => ({ x: plankX(count, i) - 40, y: PLANK_Y - 40, w: 80, h: 80 });
export const plankTray = (count: number, k: number): Rect => ({ x: plankX(count, k) - 40, y: 284, w: 80, h: 80 });
export const PROP = { x: 184, y: 254 } as const;

const HULL = 'M146 154Q344 168 560 138Q556 214 506 258Q496 268 480 268H190Q170 268 166 250Z';
const UPPER = `M146 154Q344 168 560 138Q557 170 547 ${SEAM_Y}H156Z`;

/* ---------- The hull ---------- */

const WOOD = { main: '#e9c39a', light: '#f6dcbc', deep: '#c99a70' } as const;
export interface HullLook {
  upper: Fabric | null;
  lower: Fabric | null;
  /** Which gaps are closed; `false` shows a hole. */
  closed: readonly boolean[];
  shapes: readonly PlankShape[];
  /** A dark open seam that wants filling. */
  open?: boolean;
}
const PLANK_D: Record<PlankShape, string> = {
  plain: 'M-33 -17H33V17H-33Z',
  round: 'M-20 -18H20Q36 -18 36 0T20 18H-20Q-36 18 -36 0T-20 -18Z',
  wave: 'M-34 -13Q-17 -23 0 -13T34 -13V13Q17 23 0 13T-34 13Z',
  point: 'M-24 -17H24L36 0L24 17H-24L-36 0Z',
};
export const boatSvg = (body: string): string => svg('0 0 694 390', body);

/** The hull in wood or paint, as root-unit markup. */
export function hullMarkup(o: HullLook): string {
  const count = o.shapes.length;
  const lines = (fill: string, opacity: number): string => stroke('M160 232Q340 238 536 224', fill, 2.6, { opacity }) + stroke(`M156 ${SEAM_Y}H547`, fill, 3, { opacity }) + stroke('M152 175Q344 186 555 162', fill, 2.2, { opacity: opacity * 0.8 });
  let out = path(HULL, o.lower ? dyeDeep(o.lower.color) : WOOD.deep, { transform: 'translate(0 5)' });
  out += o.lower ? cloth((fill) => path(HULL, fill), o.lower, { scale: 2.6 }) : path(HULL, WOOD.main);
  out += o.upper ? cloth((fill) => path(UPPER, fill), o.upper, { scale: 2.6 }) : path(UPPER, WOOD.light);
  out += lines(o.lower || o.upper ? '#4a4466' : WOOD.deep, o.lower || o.upper ? 0.13 : 0.7);
  o.shapes.forEach((s, i) => {
    const x = plankX(count, i);
    if (!o.closed[i]) out += at(x, PLANK_Y, soft(PLANK_D[s], '#ffffff', 9, { opacity: 0.35 }) + soft(PLANK_D[s], '#746a8f', 4));
    else if (!o.lower) out += at(x, PLANK_Y, plankMarkup(s));
    else out += at(x, PLANK_Y, `<path d="${PLANK_D[s]}" fill="none" stroke="#4a4466" stroke-width="2.4" stroke-linejoin="round" opacity="0.12"/>`);
  });
  if (o.open) out += stroke(`M172 ${SEAM_Y}H528`, '#746a8f', 6, { 'stroke-dasharray': '46 13' });
  // the rail
  return out + stroke('M146 153Q344 167 560 137', WOOD.deep, 12, { transform: 'translate(0 3)' }) + stroke('M146 153Q344 167 560 137', '#fff3e0', 10);
}
const plankMarkup = (s: PlankShape, old = false): string => {
  const [m, d, l] = old ? ['#b8a99f', '#8f8283', '#cbbfb6'] : ['#ffdca8', '#dda768', '#fff0d2'];
  return soft(PLANK_D[s], d, 5, { transform: 'translate(0 3)' }) + soft(PLANK_D[s], m, 5) + stroke('M-22 -9H8M14 -9H20', l, 3.4) + stroke('M-18 9H-6M2 9H22', d, 2.4, { opacity: 0.55 }) + (old ? soft('M4 -18L-3 -6L7 1L1 18', 'none', 3, { stroke: '#7e7280' }) : '');
};
export const plankSvg = (s: PlankShape, old = false): string => svg('-40 -40 80 80', old ? `<g transform="rotate(${s === 'wave' ? 7 : -6})">${plankMarkup(s, true)}</g>` : plankMarkup(s));
/** One end of a plank picture for the step strip. */
export const nailPicture = (): string => svg('0 0 40 40', `<g transform="rotate(35 20 20)">${path('M17.6 8H22.4V32L20 37L17.6 32Z', DYE.gold)}${rect(11, 4, 18, 6, 3, '#dd9a2c')}</g>`);

/** A tube of white filling, its nose down on the seam at (20, 84) of a 90 x 90 box. */
export const tubeSvg = (): string => svg('0 0 90 90', `<g transform="rotate(38 20 84)">${soft('M14 78L17 62H23L26 78L20 86Z', '#fffaf0', 3)}${rect(6, 8, 28, 56, 8, dyeDeep('blue'))}${rect(6, 6, 28, 56, 8, DYE.blue)}${rect(6, 22, 28, 18, 0, '#fffaf0')}${rect(10, 9, 6, 48, 3, '#ffffff', { opacity: 0.5 })}${rect(4, 0, 32, 10, 5, palette.slate)}</g>`);
export const blobSvg = (i: number): string => svg('0 0 30 18', ellipse(15, 10, 14, 7, '#e3dccf') + ellipse(15, 8.6, 14, 6.6, '#fffaf0') + ellipse(9 + (i % 3) * 3, 6.4, 4, 1.8, '#ffffff'));

export const propellerSvg = (c: DyeColor): string =>
  svg('-42 -42 84 84', [0, 120, 240].map((d) => `<g transform="rotate(${d})">${path('M0 0Q-20 -14 -13 -34Q2 -44 13 -31Q18 -14 0 0Z', dyeDeep(c), { transform: 'translate(0 2.4)' })}${path('M0 0Q-20 -14 -13 -34Q2 -44 13 -31Q18 -14 0 0Z', DYE[c])}${path('M-8 -30Q0 -36 7 -30Q-2 -28 -5 -14Z', dyeLight(c))}</g>`).join('') + circle(0, 1.6, 12, palette.slateDeep) + circle(0, 0, 12, palette.slateLight));

/* ---------- What goes on deck ---------- */

export interface Top {
  /** Its box on the boat (root units at full size). */
  r: Rect;
  /** Drawn in front of the hull (default: behind the rail, in front of the crew). */
  front?: boolean;
  svg(a: Fabric, b: Fabric): string;
}
const pane = (x: number, y: number, r = 11): string => circle(x, y, r + 3.6, '#fffaf0') + circle(x, y, r, palette.glass) + path(`M${x - r} ${y + 2}A${r} ${r} 0 0 1 ${x + r * 0.5} ${y - r * 0.85}Z`, palette.glassLight);
const funnel = (c: DyeColor, h = 104): string => svg(`0 0 56 ${h}`, rect(6, 10, 44, h - 10, 8, dyeDeep(c)) + rect(6, 7, 38, h - 7, 8, DYE[c]) + rect(6, 26, 44, 17, 0, '#fffaf0') + rect(2, 2, 52, 15, 7.5, palette.slate) + rect(8, 4.6, 26, 4, 2, palette.slateLight));
const flagTop = (c: DyeColor): string => svg('0 0 70 96', rect(8, 4, 7, 92, 3.5, WOOD.deep) + circle(11.5, 6, 6, DYE.gold) + soft('M18 14Q36 6 62 18Q50 30 60 44Q36 36 18 46Z', dyeDeep(c), 4, { transform: 'translate(0 2.4)' }) + soft('M18 14Q36 6 62 18Q50 30 60 44Q36 36 18 46Z', DYE[c], 4) + soft(starPath(35, 27, 7.4), '#fffaf0', 2.4));
/** A colour that shows on the cream of cabins and sails. */
const bold = (f: Fabric): DyeColor => (f.color !== 'white' ? f.color : f.accent !== 'white' ? f.accent : 'aqua');
const FLAG: Top = { r: { x: 484, y: 58, w: 70, h: 96 }, svg: (a) => flagTop(bold(a)) };

export const TOPS: Record<Boat, readonly Top[]> = {
  tug: [
    { r: { x: 262, y: 44, w: 150, h: 122 }, svg: (a, b) => svg('0 0 150 122', rect(14, 26, 122, 96, 13, '#e9dcc8') + rect(14, 22, 122, 96, 13, '#fffaf0') + rect(4, 14, 142, 20, 10, dyeDeep(bold(a))) + rect(4, 9, 142, 20, 10, DYE[bold(a)]) + pane(46, 60, 15) + pane(100, 60, 15) + rect(14, 88, 122, 9, 0, DYE[bold(b)])) },
    { r: { x: 190, y: 62, w: 56, h: 104 }, svg: (a, b) => funnel(bold(b)) },
    FLAG,
  ],
  sail: [
    { r: { x: 318, y: 20, w: 170, h: 130 }, svg: (a, b) => svg('0 0 170 130', soft('M10 8Q112 36 158 112H10Z', dyeDeep(bold(b)), 9, { transform: 'translate(0 4)' }) + cloth((f) => path('M10 8Q112 36 158 112H10Z', f, { stroke: f, 'stroke-width': 9, 'stroke-linejoin': 'round' }), a, { scale: 2.4 }) + rect(-2, 118, 168, 9, 4.5, WOOD.deep)) },
    { r: { x: 188, y: 38, w: 118, h: 112 }, svg: (_, b) => svg('0 0 118 112', soft('M108 8Q46 44 12 102H108Z', dyeDeep(bold(b)), 9, { transform: 'translate(0 3)' }) + cloth((f) => path('M108 8Q46 44 12 102H108Z', f, { stroke: f, 'stroke-width': 9, 'stroke-linejoin': 'round' }), b, { scale: 2.2 })) },
    { ...FLAG, r: { x: 160, y: 62, w: 70, h: 96 } },
  ],
  ferry: [
    { r: { x: 200, y: 88, w: 290, h: 80 }, svg: (a) => svg('0 0 290 80', rect(4, 14, 282, 66, 14, '#e9dcc8') + rect(4, 10, 282, 66, 14, '#fffaf0') + rect(0, 2, 290, 16, 8, DYE[bold(a)]) + [36, 80, 124, 168, 212, 256].map((x) => rect(x - 15, 28, 30, 25, 8, palette.glass) + path(`M${x - 15} 46V36Q${x - 15} 28 ${x - 7} 28H${x + 6}Z`, palette.glassLight)).join('')) },
    { r: { x: 372, y: 22, w: 104, h: 74 }, svg: (_, b) => svg('0 0 104 74', rect(10, 20, 84, 54, 12, '#fffaf0') + rect(2, 6, 100, 17, 8.5, dyeDeep(bold(b))) + rect(2, 3, 100, 16, 8, DYE[bold(b)]) + rect(22, 30, 62, 25, 8, palette.glass) + path('M22 48V38Q22 30 30 30H62Z', palette.glassLight)) },
    { r: { x: 236, y: 18, w: 56, h: 80 }, svg: (a) => funnel(bold(a), 80) },
  ],
  paddle: [
    { r: { x: 268, y: 128, w: 130, h: 130 }, front: true, svg: (a) => svg('-65 -65 130 130', circle(0, 3, 61, dyeDeep('gold')) + circle(0, 0, 61, DYE.gold) + circle(0, 0, 50, '#fffaf0') + [0, 45, 90, 135].map((d) => rect(-6, -50, 12, 100, 5, DYE[bold(a)], { transform: `rotate(${d})` })).join('') + [0, 45, 90, 135, 180, 225, 270, 315].map((d) => rect(-12, -53, 24, 11, 5, dyeDeep(bold(a)), { transform: `rotate(${d})` })).join('') + circle(0, 0, 13, DYE.gold)) },
    { r: { x: 414, y: 40, w: 116, h: 116 }, svg: (a, b) => svg('0 0 116 116', rect(10, 34, 96, 82, 12, '#fffaf0') + rect(2, 24, 112, 17, 8.5, DYE[bold(b)]) + pane(40, 68, 13) + pane(78, 68, 13) + rect(48, 0, 6, 26, 3, WOOD.deep) + soft('M56 3L78 10L56 17Z', DYE[bold(a)], 4)) },
    { r: { x: 196, y: 44, w: 56, h: 116 }, svg: (_, b) => funnel(bold(b), 116) },
  ],
  swan: [
    { r: { x: 452, y: 36, w: 104, h: 124 }, svg: () => svg('0 0 128 152', stroke('M44 146Q22 100 46 66T70 26', '#ddd6ea', 32, { transform: 'translate(2 4)' }) + stroke('M44 146Q22 100 46 66T70 26', '#fffdf8', 31) + circle(74, 28, 23, '#fffdf8') + soft('M92 24L118 34L92 41Z', '#ffb35c', 7) + ellipse(80, 23, 4, 5.4, palette.eye) + circle(81.6, 20.8, 1.7, '#ffffff') + ellipse(68, 37, 5, 3.6, '#f8b9c8')) },
    { r: { x: 236, y: 104, w: 190, h: 112 }, front: true, svg: () => svg('0 0 190 112', soft('M14 36Q60 -6 126 14T178 50Q150 58 138 66Q118 80 102 82Q60 108 26 74Q8 56 14 36Z', '#ddd6ea', 8, { transform: 'translate(0 4)' }) + soft('M14 36Q60 -6 126 14T178 50Q150 58 138 66Q118 80 102 82Q60 108 26 74Q8 56 14 36Z', '#fffdf8', 8) + stroke('M44 38Q84 24 140 46M40 58Q76 48 112 64', '#e2dcef', 5)) },
    { r: { x: 484, y: 11, w: 48, h: 33 }, svg: () => svg('0 0 58 40', soft('M6 34L4 12L18 22L29 5L40 22L54 12L52 34Z', '#dd9a2c', 5, { transform: 'translate(0 2)' }) + soft('M6 34L4 12L18 22L29 5L40 22L54 12L52 34Z', DYE.gold, 5) + circle(29, 28, 4, DYE.pink)) },
  ],
};
/** What stays on the boat all the time behind its things. */
export const behindMarkup = (b: Boat): string => (b === 'sail' ? rect(307, 14, 11, 150, 5, WOOD.deep) + rect(307, 14, 5, 150, 2.5, WOOD.main) + circle(312, 14, 8, DYE.gold) : '');
/** Where the crew stands along the rail. */
export const CREW_X: Record<Boat, readonly number[]> = { tug: [440, 172, 520], sail: [250, 410, 500], ferry: [176, 516, 340], paddle: [340, 280, 176], swan: [410, 330, 250] };

/** The finished boat, whole: for the step strip, the lawn. */
export function wholeBoat(b: Boat, a: Fabric, c: Fabric, tops = 3): string {
  const put = (front: boolean): string => TOPS[b].slice(0, tops).filter((t) => !!t.front === front).map((t) => nest(t.svg(a, c), t.r.x, t.r.y, t.r.w, t.r.h)).join('');
  return behindMarkup(b) + put(false) + hullMarkup({ upper: a, lower: c, closed: [], shapes: [] }) + put(true);
}
/** For the lawn: the boat on two blocks (340 x 226). */
export function lawnBoatSvg(style: string, a: Fabric, second: DyeColor): string | null {
  const b = BOATS.items.find((i) => i.id === style)?.id;
  if (!b) return null;
  return svg('0 0 340 226', shadow(170, 216, 130, 7) + rect(86, 190, 40, 28, 8, WOOD.deep) + rect(212, 190, 40, 28, 8, WOOD.deep) + `<g transform="translate(${n(170 - 352 * 0.62)} ${n(200 - KEEL_Y * 0.62)}) scale(0.62)">${wholeBoat(b, a, fabric(second), 2)}</g>`);
}

/* ---------- The beach ---------- */

const [X0, W] = [-75.5, 845];
export function yardSvg(): string {
  const hut = (x: number, c: DyeColor): string => rect(x, 132, 54, 74, 5, '#fffaf0') + [6, 18, 30, 42].map((d) => rect(x + d, 134, 6, 70, 0, DYE[c], { opacity: 0.55 })).join('') + soft(`M${x + 27} 104L${x + 58} 132H${x - 4}Z`, dyeDeep(c), 6) + soft(`M${x + 27} 103L${x + 55} 129H${x - 1}Z`, DYE[c], 6) + rect(x + 16, 162, 23, 44, 7, dyeDeep(c));
  return svg(
    STAGE_VIEWBOX,
    rect(X0, 0, W, 200, 0, '#cdebf8') + rect(X0, 0, W, 62, 0, '#dff3fb') + cloud(170, 104, 1, 0.95) + cloud(520, 92, 0.8, 0.9) + circle(-32, 88, 18, '#ffe9a8') +
      // the sea
      rect(X0, 148, W, 80, 0, '#8fd0ec') + rect(X0, 148, W, 5, 0, '#b6e6f6') + path(`M${X0} 176Q140 168 300 176T620 174T${X0 + W} 176V230H${X0}Z`, '#a8def3') + [[200, 164], [350, 160], [600, 166], [470, 170]].map(([x, y]) => rect(x, y, 34, 3.6, 1.8, '#d8f3fb')).join('') +
      // the beach
      path(`M${X0} 206Q80 192 260 204T560 200T${X0 + W} 196V396H${X0}Z`, '#f6e0b2') + path(`M${X0} 212Q80 198 260 210T560 206T${X0 + W} 202V396H${X0}Z`, '#fcecc8') + path(`M${X0} 330Q180 306 420 322T${X0 + W} 314V396H${X0}Z`, '#fff4d9') +
      hut(-52, 'red') + hut(18, 'yellow') +
      // the slip the boat stands on
      path('M196 262H508L560 372H144Z', '#e3c4a0') + [282, 306, 330].map((y, i) => rect(182 - i * 12, y, 340 + i * 24, 8, 4, '#cfa884')).join('') +
      // a post with somebody on it, some shells
      rect(716, 168, 15, 70, 7, '#cfa17c') + rect(716, 168, 6, 70, 3, '#e9c9a6') + nest(birdSvg(false), 700, 132, 46, 40) +
      [[92, 236], [624, 250], [-30, 300], [150, 382], [560, 380], [724, 330]].map(([x, y], i) => at(x, y, i % 2 ? soft(starPath(0, 0, 7), '#ffb8a0', 5) : path('M-9 5Q-9 -9 0 -9T9 5Q0 9 -9 5Z', '#f9c6d6') + stroke('M0 -6V4M-4 -4L-5 4M4 -4L5 4', '#ee9dbb', 1.6))).join(''),
    { fit: 'slice' },
  );
}
export const blocksSvg = (): string => boatSvg(shadow(344, 286, 196, 8) + [224, 440].map((x) => rect(x - 24, 258, 48, 28, 8, mix(WOOD.deep, '#6a4c86', 0.2)) + rect(x - 24, 254, 48, 26, 8, WOOD.deep)).join(''));

/** The open water that comes up at the launch: 846 x 210, its surface at y = 22. `front` is the clear part before the boat. */
export function waterSvg(front: boolean): string {
  const wave = (y: number, h: number): string => {
    let d = `M0 ${y}`;
    for (let x = 0; x < 846; x += 94) d += `Q${x + 23} ${y - h} ${x + 47} ${y}T${x + 94} ${y}`;
    return `${d}V210H0Z`;
  };
  return svg('0 0 846 210', front ? path(wave(24, 9), '#7fcbea', { opacity: 0.62 }) + stroke(wave(24, 9).replace('V210H0Z', ''), '#e6f8fe', 5) + [[120, 70], [300, 96], [520, 66], [700, 102], [420, 132], [210, 146], [620, 150]].map(([x, y]) => rect(x, y, 48, 5, 2.5, '#d8f3fb', { opacity: 0.8 })).join('') : path(wave(16, 9), '#93d5ef') + rect(0, 120, 846, 90, 0, '#7fcbea'));
}
