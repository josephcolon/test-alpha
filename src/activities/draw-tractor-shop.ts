/**
 * The tractor shop: what is wrong today, and every drawing of it. Pure.
 *
 * It grows by what sits under the bonnet (2, 3, 3, 4, 4 parts from a shelf of
 * six), by the jobs around it (one, later two) and by what the cart can carry.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, circle, ellipse, group, mix, n, path, rect, roundTree, shadow, soft, starPath, stroke, svg, tint } from '../art/toy';
import { shelf } from '../core/supplies';
import type { Rng } from '../core/rng';
import type { DyeColor, Level } from '../core/types';
import { STAGE_VIEWBOX, type Rect } from '../world/layout';
import { faceMarkup, inkFor, nest, riderHead, riderSvg, toneOf, wheelMarkup, type Rider, smiling } from './draw-big-fix';

/* ---------- The plan ---------- */

export type EnginePart = 'belt' | 'plug' | 'filter' | 'hose' | 'battery' | 'fan';
export const PARTS = shelf<EnginePart>('tractor-part', [{ id: 'belt' }, { id: 'plug' }, { id: 'filter' }, { id: 'hose', level: 2, trips: 2 }, { id: 'battery', level: 3, trips: 4 }, { id: 'fan', level: 4, trips: 6 }]);
export type Care = 'oil' | 'wipe' | 'bolts' | 'water';
export const CARES = shelf<Care>('tractor-care', [{ id: 'oil' }, { id: 'wipe' }, { id: 'bolts', level: 2, trips: 1 }, { id: 'water', level: 3, trips: 3 }]);
export type Load = 'hay' | 'apples' | 'pumpkins' | 'carrots' | 'milk' | 'ducks' | 'flowers' | 'pig';
export const LOADS = shelf<Load>('tractor-load', [
  { id: 'hay' }, { id: 'apples' }, { id: 'pumpkins' }, { id: 'carrots' },
  { id: 'milk', level: 2, trips: 2 }, { id: 'ducks', level: 3, trips: 3 }, { id: 'flowers', level: 4, trips: 5 }, { id: 'pig', level: 5, trips: 7 },
]);
export const TRACTOR_COLOURS: readonly DyeColor[] = ['green', 'red', 'blue', 'orange', 'aqua', 'purple'];
export const HOW_MANY: Record<Level, number> = { 1: 2, 2: 3, 3: 3, 4: 4, 5: 4 };

export interface TractorPlan {
  /** Left to right under the bonnet. */
  slots: EnginePart[];
  /** The tray's order: which slot each new part belongs to. */
  tray: number[];
  colours: DyeColor[];
  cares: Care[];
  loads: Load[];
  driver: Rider;
}
/** `lead` is the part and `care` the job drawn for this visit, so two visits running are never the same. */
export function planTractor(level: Level, rng: Rng, lead: EnginePart, care: Care, reach: { parts: readonly EnginePart[]; cares: readonly Care[]; loads: readonly Load[] }): TractorPlan {
  const slots = rng.shuffle([lead, ...rng.shuffle(reach.parts.filter((p) => p !== lead)).slice(0, HOW_MANY[level] - 1)]);
  const order: readonly Care[] = ['wipe', 'bolts', 'oil', 'water'];
  const more = level >= 4 ? rng.shuffle(reach.cares.filter((c) => c !== care)).slice(0, 1) : [];
  const cares = order.filter((c) => c === care || more.includes(c));
  // What is new on the shelf is always among the three.
  const newest = reach.loads[reach.loads.length - 1];
  const others = rng.shuffle(reach.loads.filter((l) => l !== newest)).slice(0, 2);
  return {
    slots,
    tray: rng.shuffle(slots.map((_, i) => i)),
    colours: rng.shuffle<DyeColor>(['yellow', 'red', 'aqua', 'pink', 'orange', 'green']).slice(0, slots.length),
    cares,
    loads: rng.shuffle([newest, ...others]),
    driver: rng.pick<Rider>(['bunny', 'bear', 'cat', 'duck']),
  };
}

/* ---------- Layout ---------- */

export const CARD: Rect = { x: 138, y: 122, w: 418, h: 246 };
/** Where the engine ends and the bench with the parts begins. */
export const SHELF_Y = 262;
export const SLOT = 84;
const PITCH: Record<number, number> = { 2: 150, 3: 124, 4: 102 };
export const slotX = (count: number, i: number): number => 347 + (i - (count - 1) / 2) * PITCH[count];
export const slotRect = (count: number, i: number): Rect => ({ x: slotX(count, i) - SLOT / 2, y: 152, w: SLOT, h: SLOT });
export const trayRect = (count: number, k: number): Rect => ({ x: slotX(count, k) - SLOT / 2, y: 278, w: SLOT, h: SLOT });

/* ---------- Under the bonnet ---------- */

const S = palette.slate;
const SL = palette.slateLight;
const SD = palette.slateDeep;

/** The engine block with a place for every part, and the bench below. In root units. */
export function engineSvg(slots: readonly EnginePart[], c: DyeColor): string {
  const xs = slots.map((_, i) => slotX(slots.length, i));
  const [a, b] = [xs[0] - 56, xs[xs.length - 1] + 56];
  const block =
    rect(a, 146, b - a, 106, 24, SD) + rect(a, 142, b - a, 104, 24, S) + rect(a + 12, 148, b - a - 24, 8, 4, SL, { opacity: 0.7 }) +
    [a + 12, b - 12].map((x) => circle(x, 236, 4, SL)).join('') +
    xs.slice(1).map((x, i) => rect((x + xs[i]) / 2 - 3, 166, 6, 62, 3, SD, { opacity: 0.5 })).join('');
  return svg(
    `${CARD.x} ${CARD.y} ${CARD.w} ${CARD.h}`,
    rect(138, 122, 418, 142, 0, mix(dyeDeep(c), '#4a4466', 0.32)) + rect(138, 122, 418, 12, 0, DYE[c]) +
      stroke(`M150 182H${n(a + 8)}M${n(b - 8)} 206H546`, SL, 9) + stroke(`M150 180H${n(a + 8)}M${n(b - 8)} 204H546`, '#efecf8', 3) +
      (slots.length < 4
        ? // a cooler on one side, a dial on the other
          rect(150, 152, 42, 84, 10, SD) + rect(150, 149, 42, 84, 10, S) + [160, 170, 180].map((x) => rect(x - 2, 158, 5, 66, 2.5, SL, { opacity: 0.8 })).join('') + circle(522, 200, 26, SD) + circle(522, 197, 26, S) + circle(522, 197, 19, '#fffaf0') + stroke('M510 203A14 14 0 0 1 534 203', '#8fd3a0', 5) + stroke('M522 201L528 190', palette.slateDeep, 4)
        : '') +
      block + xs.map((x, i) => at(x - 42, 152, slotMarkup(slots[i]))).join('') +
      // the bench
      rect(138, SHELF_Y, 418, 110, 0, '#e6c49c') + rect(138, SHELF_Y, 418, 9, 0, '#f4dcbb') + [286, 418].map((x) => rect(x, SHELF_Y + 9, 2, 100, 0, '#d3ab80', { opacity: 0.6 })).join('') + rect(138, 356, 418, 14, 0, '#cfa77c'),
  );
}
/** The empty place for a part: a soft hollow in its outline. */
function slotMarkup(p: EnginePart): string {
  const dark = '#716a94';
  switch (p) {
    case 'belt': return rect(10, 2, 64, 80, 26, dark, { opacity: 0.75 });
    case 'plug': return rect(24, 4, 36, 76, 16, dark, { opacity: 0.85 }) + ellipse(42, 70, 15, 8, '#5f5982');
    case 'filter': return rect(12, 8, 60, 68, 16, dark, { opacity: 0.85 });
    case 'hose': return stroke('M16 14Q16 42 42 42T68 70', dark, 26, { opacity: 0.85 });
    case 'battery': return rect(6, 16, 72, 60, 12, dark, { opacity: 0.85 });
    default: return circle(42, 42, 39, dark, { opacity: 0.85 });
  }
}
/** What stays in the engine at a place, drawn over the hollow: the wheels a belt runs round. */
export const pulleySvg = (r: number, c = '#fff3d8'): string =>
  svg('-22 -22 44 44', circle(0, 1.6, r, SD) + circle(0, 0, r, SL) + circle(0, 0, r * 0.68, c) + [0, 120, 240].map((d) => circle(r * 0.4 * Math.cos((d * Math.PI) / 180), r * 0.4 * Math.sin((d * Math.PI) / 180), r * 0.15, SD)).join('') + circle(0, 0, r * 0.16, SD));

const blades = (c: DyeColor): string => [0, 90, 180, 270].map((d) => `<g transform="rotate(${d} 42 42)">${path('M42 42Q26 32 30 12Q42 2 54 14Q54 32 42 42Z', dyeDeep(c), { transform: 'translate(0 2)' })}${path('M42 42Q26 32 30 12Q42 2 54 14Q54 32 42 42Z', DYE[c])}${path('M36 14Q42 8 48 13Q42 14 38 26Z', dyeLight(c))}</g>`).join('') + circle(42, 43, 9, SD) + circle(42, 41, 9, SL) + circle(39.6, 38.6, 2.8, '#ffffff');

/** A part, new and bright or old and tired (viewBox 0 0 84 84). */
export function partSvg(p: EnginePart, c: DyeColor, old = false): string {
  const [m, d, l] = [DYE[c], dyeDeep(c), dyeLight(c)];
  let body = '';
  switch (p) {
    case 'belt': {
      const loop = 'M27 21A15 15 0 0 1 57 21L61 61A19 19 0 0 1 23 61Z';
      body = stroke(loop, d, 11, { transform: 'translate(0 2)' }) + stroke(loop, m, 10) + stroke(loop, l, 3, { 'stroke-dasharray': '5 8' });
      break;
    }
    case 'plug':
      body = rect(35, 4, 14, 12, 5, SD) + rect(33, 13, 18, 26, 7, '#fffaf0') + rect(33, 13, 6, 26, 3, '#ffffff') + rect(33, 20, 18, 4, 1, m) + rect(33, 28, 18, 4, 1, m) + rect(27, 38, 30, 14, 5, d) + rect(27, 36, 30, 13, 5, m) + rect(31, 38, 9, 9, 3, l) + rect(34, 50, 16, 20, 3, SL) + [54, 59, 64].map((y) => rect(33, y, 18, 2.4, 1.2, S)).join('') + stroke('M42 70V75H49V71', S, 3.4);
      break;
    case 'filter':
      body = rect(14, 14, 56, 62, 14, d) + rect(14, 11, 56, 62, 14, m) + [23, 32, 41, 50, 59].map((x) => rect(x - 1.8, 26, 4, 34, 2, d, { opacity: 0.55 })).join('') + rect(14, 11, 56, 13, 6.5, l) + rect(14, 60, 56, 10, 5, l, { opacity: 0.8 }) + rect(32, 4, 20, 11, 5, SL);
      break;
    case 'hose':
      body = stroke('M16 14Q16 42 42 42T68 70', d, 20, { transform: 'translate(0 2)' }) + stroke('M16 14Q16 42 42 42T68 70', m, 19) + stroke('M12 18Q13 37 38 37', l, 5) + rect(3, 12, 26, 9, 4, SD) + rect(3, 10, 26, 8, 4, SL) + rect(55, 62, 26, 9, 4, SD) + rect(55, 60, 26, 8, 4, SL);
      break;
    case 'battery':
      body = rect(16, 8, 15, 13, 4, SD) + rect(53, 8, 15, 13, 4, '#e58a4e') + rect(8, 20, 68, 56, 11, d) + rect(8, 17, 68, 54, 11, m) + rect(8, 17, 68, 13, 6, l) + soft('M46 34L33 51H41L38 64L52 46H44Z', '#fffaf0', 3.4);
      break;
    default:
      body = circle(42, 44, 39, d) + circle(42, 42, 39, m) + circle(42, 42, 31, '#fffaf0') + circle(42, 42, 31, l, { opacity: 0.5 }) + blades(c);
  }
  if (!old) return svg('0 0 84 84', body);
  const marks: Record<EnginePart, string> = {
    belt: stroke('M56 34L64 38M22 46L30 50', '#8d86a0', 4), plug: circle(38, 32, 5, '#8d7f86', { opacity: 0.7 }) + circle(47, 58, 5, '#8d7f86', { opacity: 0.6 }),
    filter: circle(32, 40, 9, '#8d7f7a', { opacity: 0.55 }) + circle(53, 53, 7, '#8d7f7a', { opacity: 0.55 }), hose: soft('M38 36L45 46', '#726b8c', 5) + circle(42, 41, 4, '#726b8c'),
    battery: circle(24, 60, 7, '#8d7f7a', { opacity: 0.5 }) + stroke('M60 38L66 46L60 52', '#8d86a0', 3.4), fan: stroke('M22 26L30 34M58 60L64 54', '#8d86a0', 4),
  };
  return svg('0 0 84 84', `<g transform="rotate(${p === 'belt' ? 4 : -3} 42 42)">${tint(body, '#a59c9c', 0.52)}${marks[p]}</g>`);
}
/** What turns in a fan once it runs. */
export const fanBladesSvg = (c: DyeColor): string => svg('0 0 84 84', circle(42, 42, 31, '#fffaf0') + circle(42, 42, 31, dyeLight(c), { opacity: 0.5 }) + blades(c));
/** The soft light round a spark plug or a battery that works. */
export const glowSvg = (c = '#fff0a8'): string => svg('0 0 84 84', circle(42, 42, 40, c, { opacity: 0.35 }) + circle(42, 42, 27, c, { opacity: 0.45 }));
export const zapSvg = (): string => svg('0 0 40 40', soft('M23 4L10 22H19L16 36L31 16H21Z', '#ffd65e', 3) + soft('M21 9L14 20H19', '#fff3c4', 1.6));

/** The bonnet's lid, in the card's upper part (418 x 142). */
export const lidSvg = (c: DyeColor): string =>
  svg('0 0 418 142', rect(0, 0, 418, 142, 0, dyeDeep(c)) + rect(0, 0, 418, 133, 0, DYE[c]) + rect(0, 0, 418, 24, 0, dyeLight(c)) + [48, 66, 84, 102, 316, 334, 352, 370].map((x) => rect(x, 46, 9, 58, 4.5, dyeDeep(c), { opacity: 0.6 })).join('') + soft(starPath(209, 60, 19), dyeLight(c), 7));
export const handleSvg = (): string => svg('0 0 120 34', rect(4, 6, 112, 24, 12, SD) + rect(4, 3, 112, 23, 11.5, SL) + rect(18, 7, 60, 5, 2.5, '#ffffff', { opacity: 0.8 }));

/** The box for old parts (viewBox 0 0 120 84): open in front of the things that fall in. */
export const binSvg = (): string => svg('0 0 120 84', rect(8, 12, 104, 26, 8, '#8f6f55') + path('M4 22H116L108 78Q107 82 102 82H18Q13 82 12 78Z', '#b98f68') + path('M4 20H116L109 70Q108 75 102 75H18Q12 75 11 70Z', '#d9b48f') + rect(2, 16, 116, 12, 6, '#eccfae') + [34, 60, 86].map((x) => rect(x - 2, 34, 4, 36, 2, '#b98f68', { opacity: 0.6 })).join(''));

/* ---------- Pouring ---------- */

export const FLUID: Record<'oil' | 'water', { main: string; light: string }> = { oil: { main: '#f7c04a', light: '#ffe08a' }, water: { main: '#7cc4ef', light: '#c4e6fb' } };
/** The can, its spout to the left (viewBox 0 0 150 98). */
export function canSvg(kind: 'oil' | 'water'): string {
  const [m, d, l] = kind === 'oil' ? [DYE.red, dyeDeep('red'), dyeLight('red')] : [DYE.aqua, dyeDeep('aqua'), dyeLight('aqua')];
  return svg('0 0 150 98', stroke('M66 66L22 24', d, 13) + stroke('M66 63L22 21', l, 11) + (kind === 'water' ? soft('M10 24L26 8L32 16L18 32Z', d, 5) : circle(20, 20, 8, d)) + stroke('M124 38Q150 44 144 66Q138 84 122 78', d, 10) + rect(56, 30, 72, 64, 15, d) + rect(56, 26, 72, 64, 15, m) + rect(64, 31, 26, 7, 3.5, l) + rect(72, 14, 38, 15, 7, d) + rect(72, 12, 38, 14, 7, l) + (kind === 'oil' ? path('M92 44Q104 60 104 68A12 12 0 0 1 80 68Q80 60 92 44Z', '#ffd65e') : path('M92 44Q104 60 104 68A12 12 0 0 1 80 68Q80 60 92 44Z', '#ffffff', { opacity: 0.85 })));
}
/** The tank's rim and glass, over the liquid (viewBox 0 0 200 92): a funnel on the right, a mark where it is full. */
export const tankSvg = (): string =>
  svg('0 0 200 92', path('M0 40Q0 18 22 18H178Q200 18 200 40V70Q200 92 178 92H22Q0 92 0 70ZM12 42V68Q12 80 24 80H176Q188 80 188 68V42Q188 30 176 30H24Q12 30 12 42Z', S, { 'fill-rule': 'evenodd' }) + rect(12, 19, 120, 4, 2, SL) + rect(24, 37, 70, 6, 3, '#ffffff', { opacity: 0.75 }) + soft('M146 2H188L176 16H158Z', SD, 5) + soft('M146 0H188L177 13H157Z', SL, 5));

/** The starter: a handle on a cord (viewBox 0 0 110 92). */
export const starterSvg = (): string => svg('0 0 110 92', rect(47, 0, 16, 60, 6, '#ffffff', { opacity: 0 }) + rect(8, 44, 94, 34, 17, dyeDeep('red')) + rect(8, 39, 94, 34, 17, DYE.red) + rect(20, 44, 50, 7, 3.5, dyeLight('red')) + circle(55, 56, 6, dyeDeep('red')));
export const cordSvg = (): string => svg('0 0 12 120', rect(3, 0, 6, 120, 3, '#fff3d8') + rect(3, 0, 2, 120, 1, '#e8cf9f'));
export const starterBoxSvg = (): string => svg('0 0 160 40', rect(0, 6, 160, 34, 14, SD) + rect(0, 2, 160, 34, 14, S) + rect(64, 14, 32, 16, 8, '#5f5982'));
export const pilotSvg = (on: boolean): string => svg('0 0 30 30', circle(15, 16, 13, SD) + circle(15, 15, 11, on ? '#8fd3a0' : '#c9c3dc') + ellipse(11.4, 10.6, 3.6, 2.6, '#ffffff', { opacity: on ? 0.9 : 0.5 }));
/** The bar that holds everything down (one tab under each part). */
export function barSvg(count: number): string {
  const xs = Array.from({ length: count }, (_, i) => slotX(count, i) - CARD.x);
  return svg('0 0 418 60', rect(xs[0] - 46, 12, xs[count - 1] - xs[0] + 92, 40, 16, '#dd9a2c') + rect(xs[0] - 46, 8, xs[count - 1] - xs[0] + 92, 38, 16, DYE.gold) + rect(xs[0] - 34, 12, xs[count - 1] - xs[0] + 40, 6, 3, '#ffe3a0'));
}

/* ---------- The tractor and its cart ---------- */

export const TRACTOR = { w: 240, h: 160, ground: 148 } as const;
export function tractorSvg(c: DyeColor, driver: Rider, viewBox = '0 0 240 160'): string {
  const t = toneOf(c);
  return svg(
    viewBox,
    group('rh-shadow', shadow(122, 149, 108, 6)) +
      group(
        'rh-body',
        // the pipe
        rect(168, 30, 10, 40, 5, S) + rect(164, 24, 18, 10, 5, SD) +
          // roof on posts, driver behind the wheel
          rect(54, 24, 6, 60, 3, t.deep) + rect(112, 24, 6, 60, 3, t.deep) + nest(riderHead(driver), 60, 21, 52, 52) +
          rect(44, 12, 86, 15, 7.5, t.deep) + rect(44, 8, 86, 15, 7.5, t.light) +
          stroke('M112 80L124 58', SD, 5) + stroke('M116 54L132 62', SD, 6) +
          // the body
          rect(40, 74, 90, 42, 14, t.deep) + rect(40, 70, 90, 42, 14, t.main) +
          rect(98, 66, 126, 56, 20, t.deep) + rect(98, 62, 126, 55, 20, t.main) + rect(108, 66, 100, 9, 4.5, t.light) + rect(116, 112, 104, 14, 7, S) +
          [126, 137, 148].map((x) => rect(x, 82, 5.4, 20, 2.7, t.deep, { opacity: 0.6 })).join('') +
          faceMarkup(190, 86, 1.05, inkFor(c)) +
          rect(219, 78, 9, 16, 4.5, palette.lamp) +
          path('M22 104A48 48 0 0 1 118 104H106A36 36 0 0 0 34 104Z', t.deep) + path('M22 101A48 48 0 0 1 118 101H107A37 37 0 0 0 33 101Z', t.main) +
          wheelMarkup(70, 106, 42, DYE.yellow, 14) + wheelMarkup(194, 126, 22, DYE.yellow, 11),
      ),
    { className: 'rh-char bf-tractor' },
  );
}

export const CART = { w: 180, h: 120, ground: 108 } as const;
export function cartSvg(c: DyeColor, load: Load | null): string {
  return svg(
    '0 0 180 120',
    shadow(84, 109, 76, 5) + stroke('M150 84H178', SD, 7) + (load ? at(18, 8, loadMarkup(load)) : '') +
      path('M10 54H158L152 88Q151 94 144 94H24Q17 94 16 88Z', dyeDeep(c)) + path('M10 50H158L152 83Q151 89 144 89H24Q17 89 16 83Z', mix(DYE[c], '#fff3d8', 0.35)) + rect(6, 46, 156, 11, 5.5, '#fff3d8') +
      [44, 78, 112].map((x) => rect(x, 62, 5, 22, 2.5, dyeDeep(c), { opacity: 0.45 })).join('') + wheelMarkup(48, 92, 17, DYE.yellow) + wheelMarkup(120, 92, 17, DYE.yellow),
    { className: 'rh-char' },
  );
}

const pumpkin = (x: number, y: number, r: number): string => at(x, y, ellipse(0, 2, r * 1.15, r * 0.92, '#e58a4e') + ellipse(0, 0, r * 1.15, r * 0.92, '#ffb070') + ellipse(0, 0, r * 0.5, r * 0.92, '#ffc891') + stroke(`M0 ${n(-r * 0.86)}Q1 ${n(-r * 1.2)} 5 ${n(-r * 1.3)}`, '#7dbb7f', r * 0.26));
const apple = (x: number, y: number, c = '#f1837e'): string => at(x, y, circle(0, 1.4, 10.5, mix(c, '#6a4c86', 0.24)) + circle(0, 0, 10.5, c) + ellipse(-3.6, -4, 3, 2.2, '#ffffff', { opacity: 0.6 }) + stroke('M0 -9Q1 -13 4 -14', '#b98f68', 2.4) + ellipse(6, -13, 4.4, 2.4, '#8fd3a0', { transform: 'rotate(-24 6 -13)' }));
const bale = (x: number, y: number): string => at(x, y, rect(-25, -14, 50, 30, 9, '#dcae4c') + rect(-25, -17, 50, 30, 9, '#f5d27c') + [-12, 12].map((d) => rect(d - 2, -17, 4, 30, 1, '#e58a4e', { opacity: 0.55 })).join('') + stroke('M-19 -9H-15M-4 -4H4M17 3H21', '#fff0bd', 2.6));
const flower = (x: number, y: number, c: string): string => at(x, y, stroke('M0 0V30', '#7dbb7f', 4) + [0, 72, 144, 216, 288].map((d) => circle(7.6 * Math.cos((d * Math.PI) / 180), 7.6 * Math.sin((d * Math.PI) / 180), 6, c)).join('') + circle(0, 0, 5, '#fff3c4'));
/** What lies in the cart, heaped over its rim (132 wide, standing on y = 48). */
function loadMarkup(l: Load): string {
  switch (l) {
    case 'hay': return bale(28, 32) + bale(80, 32) + bale(112, 34) + bale(54, 8);
    case 'apples': return [14, 36, 58, 80, 102, 120].map((x, i) => apple(x, 34, i % 3 === 1 ? '#a9d98a' : undefined)).join('') + [25, 47, 69, 91, 111].map((x, i) => apple(x, 18, i % 3 === 0 ? '#a9d98a' : undefined)).join('') + [48, 70].map((x) => apple(x, 3)).join('');
    case 'pumpkins': return pumpkin(24, 26, 19) + pumpkin(108, 27, 18) + pumpkin(66, 16, 27);
    case 'carrots': return [10, 28, 46, 64, 82, 100, 118].map((x, i) => at(x, 14 + (i % 2) * 5, `<g transform="rotate(${(i - 3) * 6})">${stroke('M-5 -10Q-4 -4 0 0M5 -10Q4 -4 0 0M0 -14V0', '#8fd3a0', 4.4)}${soft('M-7 2H7L2 34H-2Z', '#ffa35c', 5)}${stroke('M-5 9H1M0 17H5', '#e58a4e', 2)}</g>`)).join('');
    case 'milk': return [20, 66, 112].map((x) => rect(x - 17, 8, 34, 46, 10, '#a9a8c6') + rect(x - 17, 6, 34, 46, 10, '#dcdcec') + rect(x - 11, 12, 6, 34, 3, '#ffffff') + rect(x - 11, -6, 22, 15, 5, '#a9a8c6') + rect(x - 14, -11, 28, 9, 4.5, '#ececf6')).join('');
    case 'ducks': return [18, 66, 114].map((x, i) => nest(riderSvg('duck'), x - 24, -12 + (i % 2) * 6, 48, 64)).join('');
    case 'flowers': return [8, 28, 48, 68, 88, 108, 126].map((x, i) => flower(x, 6 + (i % 2) * 11, [DYE.pink, '#fffaf0', DYE.purple, DYE.yellow][i % 4])).join('');
    default: return nest(riderSvg('pig'), 34, -30, 66, 88) + ellipse(20, 40, 16, 9, '#f5d27c') + ellipse(114, 40, 18, 9, '#f5d27c');
  }
}
/** A load by itself, for a tile. */
export const loadSvg = (l: Load): string => svg('-4 -32 140 92', loadMarkup(l));

/** For the lawn: the tractor with its cart, as a toy (the box of the workbench's things, 340 x 226). */
export function lawnTractorSvg(style: string, c: DyeColor): string | null {
  const load = LOADS.items.find((i) => i.id === style)?.id;
  if (!load) return null;
  return svg('0 0 340 226', nest(cartSvg(c, load), 4, 118, 150, 100) + nest(smiling(tractorSvg(c, 'bear')), 132, 80, 204, 136));
}

/* ---------- The barn ---------- */

export function barnSvg(): string {
  const [X0, W] = [-75.5, 845];
  let boards = '';
  for (let x = X0 + 20; x < X0 + W; x += 46) boards += rect(x, 66, 2.4, 206, 0, '#dfa68f', { opacity: 0.5 });
  const hay = (x: number, y: number): string => bale(x, y);
  return svg(
    STAGE_VIEWBOX,
    rect(X0, 0, W, 275, 0, '#f3c6b2') + rect(X0, 0, W, 64, 0, '#fbe5d8') + boards + rect(X0, 60, W, 10, 0, '#d99d86') + rect(X0, 58, W, 8, 0, '#fff3e3') +
      // the way out to the fields
      rect(572, 84, 210, 190, 0, '#cfe9f5') + ellipse(640, 112, 20, 8, '#ffffff', { opacity: 0.9 }) + ellipse(653, 106, 14, 9, '#ffffff', { opacity: 0.9 }) +
      path('M572 204Q640 178 700 196T782 190V274H572Z', '#d8eeb4') + path('M572 224Q650 204 782 222V274H572Z', '#c3e6a0') + [596, 620, 644, 668, 692, 716, 740, 764].map((x) => stroke(`M${x} 270L${660 + (x - 660) * 0.62} 226`, '#a9d488', 4)).join('') +
      at(738, 206, roundTree('leaf'), 0.8) +
      rect(562, 76, 14, 200, 6, '#d99d86') + rect(562, 76, 6, 200, 3, '#fff3e3') + rect(562, 74, 220, 13, 6, '#d99d86') + rect(562, 72, 220, 9, 4.5, '#fff3e3') +
      // hay on the other side, a lantern above it
      hay(-46, 252) + hay(6, 252) + hay(-20, 224) + stroke('M44 66V92', '#b98f68', 4) + rect(33, 92, 22, 26, 8, palette.lamp) + rect(31, 88, 26, 7, 3.5, '#dd9a2c') + rect(31, 114, 26, 6, 3, '#dd9a2c') +
      // the floor, with straw
      rect(X0, 266, W, 130, 0, '#ecd3ac') + rect(X0, 266, W, 8, 0, '#d9b88b') + path(`M${X0} 336Q200 312 420 326T${X0 + W} 318V396H${X0}Z`, '#f3dfbf') +
      [[-40, 300], [36, 292], [560, 296], [716, 330], [600, 372], [130, 378], [-20, 366]].map(([x, y]) => stroke(`M${x} ${y}l14 -5M${x + 8} ${y + 4}l12 2`, '#dcb566', 3)).join(''),
    { fit: 'slice' },
  );
}
