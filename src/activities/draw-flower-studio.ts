/**
 * The flower studio (defs/flower-studio.ts): seeds, pots, growing plants,
 * flowers, what they are arranged in, and the greenhouse garden round it.
 * Pure.
 *
 * An arrangement is 240 x 250 units in four layers: what lies behind, the
 * stems, the flowers, and what is wrapped round the front.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, circle, ellipse, flipAbout, mix, path, rect, shadow, soft, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, FriendId, HomePiece, Level } from '../core/types';
import { STAGE_VIEWBOX } from '../world/layout';
import type { CritterId } from './draw-room-maker';
import { mixUp } from './makeover-plan';
import { within, type Pt } from './place-free';

export const BUNCH = { w: 240, h: 250 } as const;

/* ---------- What there is ---------- */

export type FlowerId = 'tulip' | 'daisy' | 'sunflower' | 'pansy' | 'rose' | 'bell' | 'dahlia' | 'lily';
/** Little things that go between the flowers; they need no planting. */
export type FillerId = 'fern' | 'berries' | 'puff';
export type FormId = 'bouquet' | 'basket' | 'wreath' | 'garland' | 'heart';
export type Receiver = 'truck' | FriendId | CritterId;

export const FLOWERS = shelf<FlowerId>('flower', [
  { id: 'tulip' }, { id: 'daisy' }, { id: 'sunflower' }, { id: 'pansy' }, { id: 'rose', level: 2, trips: 3 }, { id: 'bell', level: 3, trips: 4 }, { id: 'dahlia', level: 4, trips: 6 }, { id: 'lily', level: 5, trips: 8 },
]);
export const FILLERS = shelf<FillerId>('filler', [{ id: 'fern' }, { id: 'berries', level: 2, trips: 3 }, { id: 'puff', level: 3, trips: 4 }]);
export const FORMS = shelf<FormId>('bunch', [{ id: 'bouquet' }, { id: 'basket' }, { id: 'wreath' }, { id: 'garland', level: 3, trips: 4 }, { id: 'heart', level: 4, trips: 6 }]);
export const RECEIVERS = shelf<Receiver>('receiver', [
  { id: 'truck' }, { id: 'royal' }, { id: 'garden' }, { id: 'moon' }, { id: 'sea' }, { id: 'bunny' }, { id: 'kitten' }, { id: 'bear' }, { id: 'fox', level: 2, trips: 3 }, { id: 'owl', level: 3, trips: 4 },
]);
const ids = <T extends string>(s: { items: ReadonlyArray<{ id: T }> }): T[] => s.items.map((i) => i.id);
const isFiller = (id: string): id is FillerId => ids(FILLERS).includes(id as FillerId);

/* ---------- Rounds ---------- */

export interface Bloom {
  what: FlowerId | FillerId;
  color: DyeColor;
}
/** Pots on the bench. */
export const POTS: Record<Level, number> = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 4 };
/** How many flowers the arrangement wants, and how many it holds. */
export const BLOOM_LEAST: Record<Level, number> = { 1: 3, 2: 4, 3: 4, 4: 5, 5: 5 };
export const BLOOM_MOST = 9;
/** The hanging line and the basket are full sooner. */
export const roomFor = (form: FormId): number => (form === 'garland' ? 6 : form === 'basket' ? 7 : BLOOM_MOST);
export const BLOOM_GAP = 38;

/** Four packets of seeds, each a flower and a colour of its own. The newest flower in reach is always there. */
export function seedPackets(rng: Rng, first: FlowerId, inReach: readonly FlowerId[], colours: readonly DyeColor[]): Bloom[] {
  const newest = inReach[inReach.length - 1];
  const must = [...new Set([first, newest])];
  const kinds = rng.shuffle([...must, ...rng.shuffle(inReach.filter((f) => !must.includes(f)))].slice(0, 4));
  const tints = mixUp(rng, colours.filter((c) => c !== 'green' && c !== 'brown' && c !== 'silver' && c !== 'gold'));
  return kinds.map((what, i) => ({ what, color: tints[i % tints.length] }));
}
/** What lies ready to arrange: what grew, and greenery to go between. */
export function pickedTray(grown: readonly Bloom[], fillers: readonly FillerId[]): Bloom[] {
  const kinds = grown.filter((b, i) => grown.findIndex((o) => o.what === b.what && o.color === b.color) === i);
  const green = fillers.map((what): Bloom => ({ what, color: what === 'berries' ? 'red' : what === 'puff' ? 'white' : 'green' }));
  // Always whole handfuls of four, with greenery in the first one.
  const all = [...kinds.slice(0, 3), green[0], ...kinds.slice(3), ...green.slice(1)];
  const n = all.length <= 4 ? 4 : 8;
  return Array.from({ length: n }, (_, i) => all[i % all.length]);
}
/** Three who would love flowers. The teammate is always one of them. */
export function planReceivers(rng: Rng, first: Receiver, all: readonly Receiver[]): Receiver[] {
  const rest = rng.shuffle(all.filter((r) => r !== 'truck' && r !== first));
  return rng.shuffle([...new Set<Receiver>(['truck', first]), ...rest].slice(0, 3));
}

export interface PlacedBloom {
  what: Bloom;
  at: [number, number];
}
export interface BunchLook {
  form: FormId;
  blooms: PlacedBloom[];
  /** Paper, basket, or the ring itself. */
  wrap: Fabric;
  ribbon: Fabric;
}
export const plainBunch = (form: FormId): BunchLook => ({ form, blooms: [], wrap: fabric(form === 'bouquet' ? 'white' : 'brown'), ribbon: fabric('white') });

/** A closed band along a line of points, `half` wide on either side. */
function band(line: readonly Pt[], half: number): Pt[] {
  const side = (s: 1 | -1): Pt[] =>
    line.map(([x, y], i) => {
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(line.length - 1, i + 1)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [x + (s * half * (b[1] - a[1])) / d, y - (s * half * (b[0] - a[0])) / d];
    });
  return [...side(1), ...side(-1).reverse()];
}
/** The ring, open at the bottom where the bow sits. */
const RING: readonly Pt[] = Array.from({ length: 25 }, (_, i) => {
  const a = ((115 + i * (310 / 24)) * Math.PI) / 180;
  return [120 + 76 * Math.cos(a), 116 + 76 * Math.sin(a)];
});
/** A heart, from beside its tip round and back. */
const HEART: readonly Pt[] = [[106, 200], [74, 170], [46, 136], [32, 100], [40, 66], [66, 50], [94, 56], [120, 82], [146, 56], [174, 50], [200, 66], [208, 100], [194, 136], [166, 170], [134, 200]];
const SWAG: readonly Pt[] = Array.from({ length: 13 }, (_, i) => {
  const t = i / 12;
  return [40 + 160 * t, 84 + 82 * 4 * t * (1 - t)];
});
export const LINE_OF: Record<'wreath' | 'heart' | 'garland', readonly Pt[]> = { wreath: RING, heart: HEART, garland: SWAG };
export function bloomArea(form: FormId): readonly Pt[] {
  switch (form) {
    case 'bouquet':
      return [[36, 92], [48, 56], [84, 28], [120, 20], [156, 28], [192, 56], [204, 92], [168, 124], [120, 134], [72, 124]];
    case 'basket':
      return [[38, 122], [44, 92], [80, 70], [120, 62], [160, 70], [196, 92], [202, 122], [160, 138], [80, 138]];
    default:
      return band(LINE_OF[form], 9);
  }
}
export function niceSpots(form: FormId): readonly Pt[] {
  if (form === 'bouquet') return [[120, 74], [78, 92], [162, 92], [100, 42], [146, 44], [120, 114], [56, 66], [186, 66], [122, 26]];
  if (form === 'basket') return [[120, 104], [78, 112], [162, 112], [98, 78], [144, 78], [52, 100], [190, 100]];
  const line = LINE_OF[form];
  const n = line.length - 1;
  return [0.5, 0.25, 0.75, 0.38, 0.62, 0.12, 0.88, 0, 1].map((t) => line[Math.round(t * n)]);
}
/** The two parts that take cloth: the paper (or basket, or ring) and the ribbon, inside x 4..231 and 18 apart. */
export function wrapParts(form: FormId): Record<'wrap' | 'ribbon', { x: number; y: number; w: number; h: number }> {
  switch (form) {
    case 'bouquet':
      return { wrap: { x: 40, y: 58, w: 160, h: 90 }, ribbon: { x: 70, y: 166, w: 100, h: 84 } };
    case 'basket':
      return { wrap: { x: 40, y: 134, w: 160, h: 104 }, ribbon: { x: 70, y: 4, w: 100, h: 94 } };
    case 'garland':
      return { wrap: { x: 50, y: 122, w: 140, h: 100 }, ribbon: { x: 4, y: 14, w: 100, h: 90 } };
    default:
      return { wrap: { x: 40, y: 14, w: 160, h: 130 }, ribbon: { x: 70, y: 166, w: 100, h: 84 } };
  }
}

/* ---------- Buds (from the fourth level) ---------- */

/** Where buds still fit between the flowers: as many as there is room for, at most five. */
export function budSpots(look: BunchLook): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const area = bloomArea(look.form);
  const grid = Array.from({ length: 21 * 21 }, (_, i): [number, number] => [20 + (i % 21) * 10, 20 + Math.floor(i / 21) * 10]).filter((p) => within(area, p));
  const far = (p: readonly number[]): number => Math.min(...[...look.blooms.map((b) => b.at), ...out].map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])), 999);
  while (out.length < Math.min(5, roomFor(look.form) - look.blooms.length)) {
    const next = [...niceSpots(look.form).map(([x, y]): [number, number] => [x, y]), ...grid].reduce((a, b) => (far(b) > far(a) + 0.01 ? b : a));
    if (far(next) < 20) break;
    out.push([Math.round(next[0]), Math.round(next[1])]);
  }
  return out;
}
/** A closed bud with a tip of its colour (viewBox 0 0 50 50). */
export const budSvg = (b: Bloom): string =>
  svg('0 0 50 50', shadow(25, 41, 9, 2.4, 0.12) + path('M25 8C35 16 36 28 31 37H19C14 28 15 16 25 8Z', dyeDeep(b.color)) + path('M25 7C33 15 34 26 30 34H20C16 26 17 15 25 7Z', DYE[b.color]) + path('M12 24Q14 40 25 42Q36 40 38 24Q31 26 25 36Q19 26 12 24Z', '#6fbf8c') + path('M14 25Q17 36 25 39Q22 29 14 25Z', '#a8e0b0'));
/** A spray bottle with a fine rain at its nose. */
export const sprayerSvg = (): string =>
  svg('0 0 60 60', rect(24, 26, 26, 32, 9, '#5a9fda') + rect(24, 24, 26, 31, 9, '#86c4f2') + rect(28, 34, 5, 15, 2.5, '#ffffff', { opacity: 0.6 }) + rect(32, 14, 10, 13, 3, '#e4749f') + rect(20, 8, 26, 10, 5, '#f79ac0') + path('M24 17Q28 24 24 29', 'none', { stroke: '#e4749f', 'stroke-width': 4, 'stroke-linecap': 'round' }) + ([[12, 6], [6, 13], [13, 18], [2, 5], [3, 22]] as const).map(([x, y]) => circle(x, y, 2.4, '#8fd0f2')).join(''));

/* ---------- Saving ---------- */

export function bunchPieces(b: BunchLook): HomePiece[] {
  const p = (id: string, style: string, f: Fabric): HomePiece => ({ id: `flower-studio.${id}`, style, fabric: f, trim: { kind: 'none', color: 'white' }, by: 'p1' });
  return [p('ribbon', 'bow', b.ribbon), ...b.blooms.map((f, i) => p(`flower-${i + 1}`, `${f.what.what}.${Math.round(f.at[0])}.${Math.round(f.at[1])}`, fabric(f.what.color))), p('bunch', `${b.form}.${b.blooms.length}`, b.wrap)];
}
export function bunchOf(all: readonly HomePiece[]): BunchLook | null {
  const of = (id: string): HomePiece | undefined => all.find((q) => q.id === `flower-studio.${id}`);
  const main = of('bunch');
  const [form, count] = (main?.style ?? '').split('.');
  if (!main || !ids(FORMS).includes(form as FormId)) return null;
  const blooms = Array.from({ length: Math.min(BLOOM_MOST, Number(count) || 0) }, (_, i): PlacedBloom | null => {
    const q = of(`flower-${i + 1}`);
    const [what, x, y] = (q?.style ?? '').split('.');
    const spot: [number, number] = [Number(x), Number(y)];
    return q && (ids(FLOWERS).includes(what as FlowerId) || isFiller(what)) && spot.every((v) => v >= 0 && v <= 250) ? { what: { what: what as Bloom['what'], color: q.fabric.color }, at: spot } : null;
  });
  return { form: form as FormId, wrap: main.fabric, ribbon: of('ribbon')?.fabric ?? main.fabric, blooms: blooms.filter((b): b is PlacedBloom => b !== null) };
}

/* ---------- Flowers, about 40 round (0, 0) ---------- */

const LEAF = { light: '#a8e0b0', main: '#8fd3a0', deep: '#6fbf8c' } as const;
const petals = (count: number, r: number, rx: number, ry: number, fill: string, turn = 0): string =>
  Array.from({ length: count }, (_, i) => ellipse(0, -r, rx, ry, fill, { transform: `rotate(${turn + (360 / count) * i})` })).join('');

export function bloomMark({ what, color }: Bloom): string {
  const c = DYE[color];
  const d = dyeDeep(color);
  const l = dyeLight(color);
  const heart = color === 'yellow' || color === 'gold' ? '#f7a65c' : palette.gold;
  switch (what) {
    case 'tulip':
      return path('M-16 -10Q-17 17 0 18Q17 17 16 -10Q9 -8 7 -4Q3 -16 0 -18Q-3 -16 -7 -4Q-9 -8 -16 -10Z', d, { transform: 'translate(0 2)' }) + path('M-16 -11Q-17 16 0 17Q17 16 16 -11Q9 -9 7 -3Q3 -16 0 -19Q-3 -16 -7 -3Q-9 -9 -16 -11Z', c) + path('M-8 -4Q-10 14 0 16Q10 14 8 -4Q4 -16 0 -19Q-4 -16 -8 -4Z', l, { opacity: 0.7 });
    case 'daisy':
      return `<g transform="translate(0 2)">${petals(9, 12, 5, 8, d)}</g>` + petals(9, 12, 5, 8, c) + circle(0, 0, 7.6, mix(heart, '#c98a2e', 0.25)) + circle(0, -0.8, 7, heart) + ellipse(-2, -3, 2.4, 1.7, '#ffffff', { opacity: 0.6 });
    case 'sunflower':
      return petals(12, 14, 4.6, 8, d, 15) + petals(12, 13.4, 4.6, 8, c) + circle(0, 0, 10.4, '#a9785a') + circle(0, -0.8, 9.8, '#c4936f') + [[-4, -3], [3, -4], [0, 1], [-4, 4], [5, 3]].map(([x, y]) => circle(x, y, 1.3, '#a9785a')).join('');
    case 'pansy':
      return circle(-8, -8, 10.4, d) + circle(8, -8, 10.4, d) + circle(-10, 5, 9.4, c) + circle(10, 5, 9.4, c) + ellipse(0, 11, 11, 9, d, { transform: 'translate(0 1.6)' }) + ellipse(0, 11, 11, 9, c) + ellipse(0, 6, 6, 7, l) + circle(0, 0, 4.4, heart);
    case 'rose':
      return `<g transform="translate(0 1.8)">${petals(5, 9, 9.4, 9, d)}</g>` + petals(5, 9, 9.2, 8.6, c) + petals(5, 5.4, 7, 6.4, d, 36) + petals(5, 4.6, 6.6, 6, c, 36) + circle(0, 0.6, 6, d) + circle(0, -0.4, 5.6, l) + path('M-3.6 -1Q0 3.4 3.6 -1Q2 -4.4 0 -4.2Q-2 -4.4 -3.6 -1Z', c);
    case 'bell':
      return stroke('M-10 -4Q-9 -16 0 -17Q10 -16 10 -4', LEAF.deep, 3) + ([[-9, 4, 0.8], [9, 5, 0.8], [0, -7, 1]] as const).map(([x, y, s]) => at(x, y, path('M-9 9Q-8 -10 0 -10Q8 -10 9 9Q5 6 3 10Q0 6 -3 10Q-5 6 -9 9Z', d, { transform: 'translate(0 1.8)' }) + path('M-9 9Q-8 -10 0 -10Q8 -10 9 9Q5 6 3 10Q0 6 -3 10Q-5 6 -9 9Z', c) + ellipse(-3, -2, 1.8, 4, l), s)).join('');
    case 'dahlia':
      return petals(12, 13, 5.4, 7.6, d) + petals(10, 9, 5, 7, c, 12) + petals(8, 5, 4.2, 6, l, 0) + circle(0, 0, 4, heart);
    case 'lily':
      return `<g transform="translate(0 1.8)">${petals(6, 11, 5.6, 11, d)}</g>` + petals(3, 11, 5.6, 11, d, 60) + petals(3, 11, 6, 11, c) + petals(3, 9, 1.6, 6, '#ffffff', 0) + Array.from({ length: 5 }, (_, i) => circle(7 * Math.sin(i * 1.257), -7 * Math.cos(i * 1.257), 1.8, heart)).join('') + circle(0, 0, 3.4, l);
    case 'fern':
      return stroke('M0 18Q2 0 0 -17', LEAF.deep, 3) + [-10, -3, 4, 11].map((y, i) => ellipse(-7 - i * 0.7, y, 7, 3.6, i % 2 ? LEAF.main : LEAF.light, { transform: `rotate(28 ${-7 - i * 0.7} ${y})` }) + ellipse(7 + i * 0.7, y, 7, 3.6, i % 2 ? LEAF.light : LEAF.main, { transform: `rotate(-28 ${7 + i * 0.7} ${y})` })).join('') + ellipse(0, -17, 3.4, 5, LEAF.light);
    case 'berries':
      return stroke('M0 18Q1 6 -9 -6M0 14Q1 2 8 -9M0 10Q1 0 0 -14', LEAF.deep, 2.4) + ([[-10, -8], [9, -11], [0, -16], [-5, 3], [6, 2]] as const).map(([x, y]) => circle(x, y + 1.4, 5.6, d) + circle(x, y, 5.4, c) + circle(x - 1.6, y - 1.8, 1.4, '#ffffff', { opacity: 0.75 })).join('');
    case 'puff':
      return stroke('M0 18Q1 6 -8 -4M0 14Q2 4 8 -6M0 10V-12', LEAF.deep, 2.2) + ([[-9, -7, 6], [9, -8, 6], [0, -14, 7], [-3, 1, 5], [7, 3, 4.4]] as const).map(([x, y, r]) => circle(x, y + 1.4, r, '#dcd3ee') + circle(x, y, r, '#ffffff')).join('');
  }
}
export const bloomSvg = (b: Bloom): string => svg('-23 -22 46 46', bloomMark(b));

/* ---------- Seeds, pots and growing (a box of 100 x 200, the pot's rim at y = 138) ---------- */

export const seedSvg = (b: Bloom): string =>
  svg('0 0 60 60', rect(9, 5, 42, 53, 6, dyeDeep(b.color === 'white' ? 'silver' : b.color)) + rect(9, 3, 42, 52, 6, '#fffaf2') + path('M9 14V9Q9 3 15 3H45Q51 3 51 9V14Z', dyeLight(b.color)) + rect(13, 6, 34, 2.4, 1.2, '#ffffff', { opacity: 0.7 }) + at(30, 34, bloomMark(b), 0.86));

export const GROWN = 3;
/** A pot with what grows in it: 0 earth, 1 a sprout, 2 a bud, 3 in flower. `earth` alone when nothing is planted. */
export function potBody(i: number): string {
  const [c, d] = ([['#f4a391', '#dd8470'], ['#9fd4ee', '#7bb6d6'], ['#f9c98a', '#e3aa62'], ['#c8b2f0', '#a88fd6']] as const)[i % 4];
  return shadow(50, 194, 36, 5, 0.14) + soft('M18 148H82L75 190H25Z', d, 8) + soft('M18 146H82L75 187H25Z', c, 8) + rect(10, 135, 80, 17, 8.5, d) + rect(10, 133, 80, 16, 8, c) + ellipse(50, 137, 35, 5.4, '#9a7462') + stroke('M24 162L27 180', '#ffffff', 5, { opacity: 0.45 });
}
export function plantBody(b: Bloom, stage: number): string {
  if (stage <= 0) return ellipse(50, 135, 14, 5, '#b98e78') + ellipse(47, 133.4, 4, 2.6, '#f0d7a4');
  const leaf = (y: number, s: number): string => ellipse(50 - 13 * s, y, 13 * s, 6 * s, LEAF.main, { transform: `rotate(26 ${50 - 13 * s} ${y})` }) + ellipse(50 + 13 * s, y - 3, 13 * s, 6 * s, LEAF.light, { transform: `rotate(-26 ${50 + 13 * s} ${y - 3})` });
  if (stage === 1) return stroke('M50 136V112', LEAF.deep, 5) + leaf(112, 0.9);
  if (stage === 2) return stroke('M50 136Q47 104 50 82', LEAF.deep, 5) + leaf(118, 1.1) + ellipse(50, 74, 10.6, 14, dyeDeep(b.color)) + ellipse(50, 72, 10, 13.4, DYE[b.color]) + path('M39 76Q40 88 50 88Q60 88 61 76Q55 82 50 74Q45 82 39 76Z', LEAF.main);
  return stroke('M50 136Q46 96 50 56', LEAF.deep, 5.4) + leaf(118, 1.25) + leaf(94, 0.8);
}
export const potSvg = (i: number): string => svg('0 0 100 200', potBody(i));
export const plantSvg = (b: Bloom, stage: number): string => svg('0 0 100 200', plantBody(b, stage) + (stage >= GROWN ? at(50, 48, bloomMark(b), 1.75) : ''));
export const canSvg = (): string =>
  svg('0 0 90 70', stroke('M66 24Q88 16 84 40Q82 54 66 52', '#5a9fda', 7) + soft('M26 40L6 20L12 14L32 28Z', '#5a9fda', 4) + ellipse(8, 16, 9, 5, '#86c4f2', { transform: 'rotate(-45 8 16)' }) + rect(26, 18, 44, 46, 10, '#5a9fda') + rect(26, 16, 44, 45, 10, '#74b8ee') + ellipse(48, 19, 17, 4.6, '#4a8cc8') + rect(32, 28, 7, 24, 3.5, '#ffffff', { opacity: 0.45 }) + at(54, 42, path('M0 7C-11 0 -8 -8 -3.4 -7Q-1 -6 0 -3Q1 -6 3.4 -7C8 -8 11 0 0 7Z', '#ffe9a8')));
export const dropsSvg = (): string => svg('0 0 40 60', ([[8, 10], [20, 4], [31, 12], [13, 28], [26, 26], [19, 44], [31, 42]] as const).map(([x, y]) => path(`M${x} ${y - 5}Q${x + 5} ${y + 3} ${x} ${y + 6}Q${x - 5} ${y + 3} ${x} ${y - 5}Z`, '#7cc3ef')).join(''));
export const trugSvg = (): string => svg('0 0 60 60', stroke('M12 30Q30 -8 48 30', palette.woodShade, 5) + soft('M8 30H52L46 52H14Z', palette.woodShade, 6) + soft('M8 28H52L46 49H14Z', palette.wood, 6) + stroke('M11 37H49M14 44H46', '#f0d2b4', 2.4));

/* ---------- The arrangement ---------- */

const bow = (f: Fabric, x: number, y: number, s = 1): string => {
  const d = dyeDeep(f.color);
  const loop = 'M0 0C-8 -20 -36 -22 -36 -3C-36 17 -10 15 0 0Z';
  const tail = 'M-3 3Q-16 20 -20 40L-10 37L-5 45Q0 24 3 4Z';
  const half = path(tail, d) + path(loop, d, { transform: 'translate(0 2.6)' }) + cloth((fill) => path(loop, fill), f, { scale: 1.2 }) + stroke('M-8 -2Q-18 -10 -27 -6', dyeLight(f.color), 3.4, { opacity: 0.7 });
  return at(x, y, half + `<g transform="scale(-1 1)">${half}</g>` + rect(-8, -7.4, 16, 17, 6, d) + rect(-8, -9, 16, 16, 6, dyeLight(f.color)), s);
};
/** A smooth line past the points (through the middles between them). */
function lineD(pts: readonly Pt[], closed = false): string {
  const mid = (a: Pt, b: Pt): string => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  const last = pts[pts.length - 1];
  if (closed) return `M${mid(last, pts[0])}${pts.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % pts.length])}`).join('')}Z`;
  return `M${pts[0].join(' ')}${pts.slice(1, -1).map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[i + 2])}`).join('')}L${last.join(' ')}`;
}
/** Little leaves all along a line. */
const leafy = (line: readonly Pt[], every: number): string =>
  line.filter((_, i) => i % every === 0).map(([x, y], i) => ellipse(x + (i % 2 ? 9 : -9), y + (i % 2 ? -8 : 8), 12, 6, i % 2 ? LEAF.light : LEAF.main, { transform: `rotate(${(i * 67) % 180} ${x + (i % 2 ? 9 : -9)} ${y + (i % 2 ? -8 : 8)})` })).join('');

export function backLayer(b: BunchLook): string {
  const deep = dyeDeep(b.wrap.color);
  switch (b.form) {
    case 'bouquet':
      return path('M22 98Q34 40 78 24L98 34L120 12L142 34L162 24Q206 40 218 98L142 196H98Z', deep, { opacity: 0.75 }) + path('M30 100Q42 48 82 32L102 42L120 22L138 42L158 32Q198 48 210 100L140 192H100Z', dyeLight(b.wrap.color));
    case 'basket':
      return stroke('M44 142C44 -2 196 -2 196 142', deep, 13) + stroke('M44 140C44 -4 196 -4 196 140', DYE[b.wrap.color], 8) + ellipse(120, 140, 84, 18, deep);
    default: {
      const line = LINE_OF[b.form];
      const closed = b.form !== 'garland';
      const hang = b.form === 'garland' ? circle(34, 78, 7, palette.goldDeep) + circle(34, 76, 7, palette.gold) + circle(206, 78, 7, palette.goldDeep) + circle(206, 76, 7, palette.gold) : '';
      const d = b.form === 'garland' ? lineD([[34, 78], ...line, [206, 78]]) : lineD([...line, b.form === 'wreath' ? [120, 192] : [120, 212]], closed);
      return leafy(line, 2) + stroke(d, deep, 19) + cloth((fill) => stroke(d, fill, 15), b.wrap, { scale: 1.6 }) + stroke(d, dyeLight(b.wrap.color), 3, { opacity: 0.45, 'stroke-dasharray': '2 13' }) + hang;
    }
  }
}
export function stemsLayer(b: BunchLook): string {
  if (b.form === 'bouquet') return b.blooms.map(({ at: [x, y] }) => stroke(`M${x} ${y}Q${120 + (x - 120) * 0.35} ${y + (184 - y) * 0.6} 120 184L${120 - (x - 120) * 0.2} 244`, LEAF.deep, 4.4)).join('');
  if (b.form === 'basket') return b.blooms.map(({ at: [x, y] }) => stroke(`M${x} ${y}Q${x} ${y + 24} ${120 + (x - 120) * 0.7} 150`, LEAF.deep, 4.4)).join('');
  return '';
}
/** Those lower down lie in front. */
export const bloomsLayer = (b: BunchLook): string => [...b.blooms].sort((p, q) => p.at[1] - q.at[1]).map((p) => at(p.at[0], p.at[1], bloomMark(p.what), 1.34)).join('');
export function frontLayer(b: BunchLook): string {
  const deep = dyeDeep(b.wrap.color);
  switch (b.form) {
    case 'bouquet': {
      const d = 'M34 106Q76 150 120 138Q164 150 206 106L144 190Q120 197 96 190Z';
      const skirt = 'M98 190Q120 197 142 190L160 226Q120 238 80 226Z';
      return path(skirt, deep, { transform: 'translate(0 3)' }) + cloth((f) => path(skirt, f), b.wrap, { scale: 2 }) + path(d, deep, { transform: 'translate(0 3)' }) + cloth((f) => path(d, f), b.wrap, { scale: 2 }) + path('M34 106L120 178L98 188Q60 150 34 106Z', '#ffffff', { opacity: 0.25 }) + bow(b.ribbon, 120, 192);
    }
    case 'basket': {
      const d = 'M34 142H206L188 226Q186 236 176 236H64Q54 236 52 226Z';
      return path(d, deep, { transform: 'translate(0 4)' }) + cloth((f) => path(d, f), b.wrap, { scale: 2.2 }) + stroke('M44 170H196M50 198H190', deep, 3, { opacity: 0.35 }) + rect(26, 134, 188, 18, 9, deep) + rect(26, 131, 188, 17, 8.5, dyeLight(b.wrap.color)) + bow(b.ribbon, 120, 34, 0.9);
    }
    case 'garland':
      return bow(b.ribbon, 34, 76, 0.86) + bow(b.ribbon, 206, 76, 0.86);
    default:
      return bow(b.ribbon, 120, 196, 1.05);
  }
}
export const layerSvg = (body: string): string => svg(`0 0 ${BUNCH.w} ${BUNCH.h}`, body);
export const bunchBody = (b: BunchLook): string => backLayer(b) + stemsLayer(b) + bloomsLayer(b) + frontLayer(b);
export const bunchSvg = (b: BunchLook): string => layerSvg(bunchBody(b));
/** A card with an example, so that the shape is clear. */
export function formCardSvg(form: FormId, tray: readonly Bloom[]): string {
  const spots = niceSpots(form).slice(0, 5);
  return svg('0 0 240 250', bunchBody({ form, blooms: spots.map(([x, y], i) => ({ what: tray[i % tray.length], at: [x, y] })), wrap: fabric(form === 'basket' ? 'yellow' : form === 'bouquet' ? 'pink' : 'green'), ribbon: fabric('purple') }));
}
export const spoolSvg = (f: Fabric): string => svg('-44 -32 88 88', bow(f, 0, 0, 1.05));

/** On the lawn: standing on a little table, or hanging from a wooden arch (340 x 226, on y = 216). */
export function bunchOnLawnSvg(b: BunchLook): string {
  if (b.form === 'bouquet' || b.form === 'basket') {
    const table = shadow(170, 216, 66, 5, 0.14) + stroke('M132 178L120 214M208 178L220 214', palette.woodShade, 9) + rect(98, 170, 144, 14, 7, palette.woodShade) + rect(98, 167, 144, 13, 6.5, palette.wood);
    return svg('0 0 340 226', table + `<g transform="translate(${170 - 120 * 0.7} ${168 - (b.form === 'basket' ? 239 : 246) * 0.7}) scale(0.7)">${bunchBody(b)}</g>`);
  }
  const arch = shadow(170, 216, 96, 5, 0.14) + stroke('M78 214V66Q78 14 130 14H210Q262 14 262 66V214', palette.woodShade, 13) + stroke('M77 212V66Q77 12 130 12H210Q261 12 261 66V212', palette.wood, 8);
  // The line of flowers hangs from post to post, a ring from a ribbon in the middle.
  if (b.form === 'garland') return svg('0 0 340 226', arch + at(50, -30, bunchBody(b)));
  return svg('0 0 340 226', arch + stroke(b.form === 'heart' ? 'M170 16L138 50M170 16L202 50' : 'M170 16V42', '#cbbbe4', 4) + at(170 - 120 * 0.76, 8, bunchBody(b), 0.76));
}

/* ---------- The garden ---------- */

export function gardenSvg(mirrored = false): string {
  const L = -80;
  const W = 860;
  const glass = (x: number, y: number, w: number, h: number): string => rect(x, y, w, h, 5, '#e4f6fb', { opacity: 0.9 }) + path(`M${x + 6} ${y + h - 8}L${x + w * 0.55} ${y + 6}H${x + w * 0.8}L${x + 6} ${y + h - 2}Z`, '#ffffff', { opacity: 0.6 });
  let house = soft('M-66 96L42 34L150 96Z', '#ffffff', 8) + soft('M-52 92L42 40L136 92Z', '#dff3f9', 4) + rect(-66, 94, 216, 150, 8, '#ffffff');
  for (let i = 0; i < 4; i += 1) house += glass(-58 + i * 52, 104, 46, 62) + glass(-58 + i * 52, 172, 46, 66);
  house += stroke('M42 40V94', '#ffffff', 5) + stroke('M-6 64V94M90 64V94', '#ffffff', 5);
  const bed = (x: number, y: number, c: DyeColor, k: FlowerId): string => stroke(`M${x} ${y}V${y - 22}`, LEAF.deep, 3.4) + ellipse(x - 7, y - 7, 7, 3.6, LEAF.main, { transform: `rotate(24 ${x - 7} ${y - 7})` }) + at(x, y - 28, bloomMark({ what: k, color: c }), 0.6);
  let fence = rect(L, 206, W, 9, 4.5, '#f0e3f3') + rect(L, 232, W, 9, 4.5, '#f0e3f3');
  for (let x = L + 6; x < L + W; x += 36) fence += path(`M${x} 256V198L${x + 10} 188L${x + 20} 198V256Z`, '#fffaff') + rect(x + 16, 200, 4, 56, 0, '#ecdff0');
  const right = ([[566, 'pink', 'tulip'], [600, 'yellow', 'daisy'], [634, 'purple', 'pansy'], [668, 'red', 'tulip'], [702, 'white', 'daisy'], [-52, 'yellow', 'tulip'], [-18, 'pink', 'daisy'], [16, 'purple', 'tulip'], [50, 'red', 'pansy']] as const).map(([x, c, k]) => bed(x, 262, c, k)).join('');
  const body =
    rect(L, 0, W, 396, 0, '#d5ecfa') + rect(L, 110, W, 120, 0, '#e8f4f7') + ellipse(560, 60, 46, 15, '#ffffff', { opacity: 0.9 }) + circle(546, 50, 18, '#ffffff', { opacity: 0.9 }) + circle(574, 48, 21, '#ffffff', { opacity: 0.9 }) + ellipse(250, 44, 34, 11, '#ffffff', { opacity: 0.8 }) + circle(246, 36, 14, '#ffffff', { opacity: 0.8 }) +
    ellipse(620, 250, 300, 92, '#bfe5c3') + ellipse(240, 262, 340, 86, '#cdebc4') +
    // a round tree
    rect(642, 150, 16, 90, 7, '#c79f82') + circle(650, 126, 46, '#92cfa2') + circle(622, 144, 28, '#9fd8ab') + circle(676, 142, 28, '#9fd8ab') + circle(640, 112, 24, '#b1e2b8') +
    house + fence + rect(L, 250, W, 146, 0, '#c4e7b1') + ellipse(347, 262, 480, 14, '#b4dda3') + right +
    // the potting bench
    rect(L, 296, W, 12, 0, '#d3ab88') + rect(L, 288, W, 12, 0, '#f3d8bb') + rect(L, 304, W, 92, 0, '#e8c6a4') + [L + 100, 180, 360, 540, 700].map((x) => rect(x, 306, 3, 90, 0, '#d9b490')).join('') + stroke(`M${L} 344H${L + W}`, '#d9b490', 3, { opacity: 0.7 });
  return svg(STAGE_VIEWBOX, mirrored ? flipAbout(347, body) : body, { fit: 'slice' });
}

export function safeGarden(v: unknown, clean: (f: unknown) => Fabric | null): { grown: Bloom[]; look: BunchLook } | null {
  const o = (v ?? {}) as { grown?: unknown; look?: { form?: unknown; blooms?: unknown; wrap?: unknown; ribbon?: unknown } };
  const flower = (b: unknown): b is Bloom => {
    const x = (b ?? {}) as Partial<Bloom>;
    return (ids(FLOWERS).includes(x.what as FlowerId) || isFiller(String(x.what))) && clean({ ...fabric('white'), color: x.color }) !== null;
  };
  const grown = (Array.isArray(o.grown) ? o.grown : []).filter(flower).slice(0, 4);
  const wrap = clean(o.look?.wrap);
  const ribbon = clean(o.look?.ribbon);
  if (!grown.length || !wrap || !ribbon || !ids(FORMS).includes(o.look?.form as FormId)) return null;
  const blooms = (Array.isArray(o.look?.blooms) ? o.look.blooms : []).filter((p): p is PlacedBloom => {
    const q = (p ?? {}) as Partial<PlacedBloom>;
    return flower(q.what) && Array.isArray(q.at) && q.at.length === 2 && q.at.every((n) => typeof n === 'number' && n >= 0 && n <= 250);
  });
  return { grown, look: { form: o.look?.form as FormId, blooms: blooms.slice(0, BLOOM_MOST), wrap, ribbon } };
}
