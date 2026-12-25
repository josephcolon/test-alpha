/**
 * The beach workshop (defs/jewel-maker.ts): what is on the shelf, how a set of
 * jewels is remembered, and the drawings. Pure: no DOM.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { circle, ellipse, path, rect, shadow, soft, stroke, svg } from '../art/toy';
import { CHARM_IDS, CHARM_SHAPES, charm, charmPattern, treasure, type CharmShape } from '../art/treasures';
import { fabric, piece } from '../core/creations';
import { shelf } from '../core/supplies';
import type { DyeColor, HomePiece, Level, Piece } from '../core/types';
import { STAGE_VIEWBOX, type Rect } from '../world/layout';
import { ANIMALS, colorOf, crewSvg, letter, necklaceSvg, type Animal } from './draw-crew';
import { flatten, lineOf, stretch, type Line } from './wear-path';

/* ---------- What grows ---------- */

export const METALS = shelf<DyeColor>('jewel-metal', [{ id: 'gold' }, { id: 'silver' }, { id: 'pink', level: 2, trips: 2 }, { id: 'aqua', level: 4, trips: 6 }]);
export const SHAPES = shelf<CharmShape>('jewel-shape', [{ id: 'heart' }, { id: 'star' }, { id: 'shell' }, { id: 'drop', level: 2, trips: 2 }, { id: 'flower', level: 3, trips: 4 }, { id: 'fish', level: 4, trips: 6 }]);
/** Every colour is a sea treasure of its own: shell, sea star, glass, pearl ... */
export const TREASURES = shelf<DyeColor>('jewel-treasure', [
  { id: 'pink' }, { id: 'orange' }, { id: 'aqua' }, { id: 'white' }, { id: 'yellow' }, { id: 'purple', level: 2, trips: 1 }, { id: 'blue', level: 2, trips: 3 }, { id: 'green', level: 3, trips: 4 },
  { id: 'red', level: 3, trips: 5 }, { id: 'gold', level: 4, trips: 6 }, { id: 'silver', level: 5, trips: 9 },
]);
export type Wearer = 'unicorn' | Extract<Animal, 'seal' | 'otter' | 'penguin'>;
export const WEARERS = shelf<Wearer>('jewel-wearer', [{ id: 'unicorn' }, { id: 'seal' }, { id: 'otter' }, { id: 'penguin', level: 2, trips: 3 }]);

export const WORK: Record<Level, { shapes: number; metals: number; bends: number; dishes: number; stone: boolean; crown: boolean }> = {
  1: { shapes: 3, metals: 2, bends: 6, dishes: 4, stone: false, crown: false },
  2: { shapes: 3, metals: 2, bends: 6, dishes: 4, stone: true, crown: false },
  3: { shapes: 4, metals: 2, bends: 7, dishes: 5, stone: true, crown: true },
  4: { shapes: 4, metals: 2, bends: 7, dishes: 5, stone: true, crown: true },
  5: { shapes: 4, metals: 2, bends: 8, dishes: 5, stone: true, crown: true },
};
export const BEADS = 6;
/** The places on the string in the order they fill: from the charm outwards, one side and the other. */
export const ORDER = [2, 3, 1, 4, 0, 5] as const;
/** So many of a shelf, the newest always among them. */
export function offer<T>(all: readonly T[], count: number, shuffled: readonly T[]): T[] {
  const newest = all[all.length - 1];
  const rest = shuffled.filter((x) => x !== newest).slice(0, count - 1);
  return shuffled.filter((x) => x === newest || rest.includes(x));
}

/* ---------- How it is kept ---------- */

export interface Jewels {
  shape: CharmShape;
  metal: DyeColor;
  stone: DyeColor | null;
  /** Along the string from left to right. */
  beads: readonly DyeColor[];
  /** On the little crown: the middle first. Empty: there is none. */
  crown: readonly DyeColor[];
}
/** Who wears what, in one short word: "seal-heart-aabbcc-dea". */
export const jewelStyle = (who: Animal, j: Jewels): string => [who, j.shape, j.beads.map(letter).join(''), j.crown.map(letter).join('')].filter(Boolean).join('-');
export const jewelPiece = (who: Animal, j: Jewels): HomePiece => ({ id: 'jewel.wearer', style: jewelStyle(who, j), fabric: fabric(j.metal, { accent: j.stone ?? j.metal }), trim: { kind: 'none', color: j.metal }, by: 'p1' });
export function readJewels(p: Pick<HomePiece, 'style' | 'fabric'>): { who: Animal; jewels: Jewels } | null {
  const [a, s, b = '', c = ''] = p.style.split('-');
  const who = ANIMALS.find((x) => x === a);
  const shape = CHARM_IDS.find((x) => x === s);
  const beads = [...b].map(colorOf);
  const crown = [...c].map(colorOf);
  if (!who || !shape || beads.length !== BEADS || beads.includes(null) || crown.includes(null) || crown.length > 3) return null;
  return { who, jewels: { shape, metal: p.fabric.color, stone: p.fabric.accent === p.fabric.color ? null : p.fabric.accent, beads: beads as DyeColor[], crown: crown as DyeColor[] } };
}
export const wornBy = (who: Animal, j: Jewels | null, neck = true): string =>
  crewSvg(who, j ? { necklace: !neck ? null : { metal: j.metal, charm: j.shape, stone: j.stone, beads: j.beads }, tiara: j.crown.length ? { metal: j.metal, beads: j.crown } : null } : {});
/** The same jewels as the unicorn wears them. */
export function unicornJewels(j: Jewels): { neck: Piece; hat?: Piece } {
  const f = fabric(j.metal, { accent: j.stone ?? j.metal, pattern: charmPattern(j.shape) });
  return { neck: { ...piece('shells', f), gems: [...j.beads] }, ...(j.crown.length ? { hat: { ...piece('tiara', f), gems: [...j.crown] } } : {}) };
}
export const wornAlone = (j: Jewels): string => necklaceSvg({ metal: j.metal, charm: j.shape, stone: j.stone, beads: j.beads });

/* ---------- On the work board ---------- */

/** Everything is laid out from the middle of the board (field units). */
export const BOARD = { w: 236, h: 242 } as const;
export const charmLine = (shape: CharmShape, c: { x: number; y: number }, r: number): Line => lineOf(flatten(CHARM_SHAPES[shape], 16).map((p) => ({ x: c.x + (p.x * r) / 10, y: c.y + (p.y * r) / 10 })));
/** The string on the board: from one top corner down to the charm and up again, round (0, 0) at the top middle. */
export const STRING_D = 'M-88 14C-84 86 -48 124 0 128C48 124 84 86 88 14';
export const stringLine = (x: number, y: number): Line => lineOf(flatten(STRING_D, 24).map((p) => ({ x: p.x + x, y: p.y + y })));
/** Where each bead rests along the string. */
export const REST = [0.12, 0.23, 0.34, 0.66, 0.77, 0.88] as const;

export const WIRE_BITS = 40;
/** The wire bent so far, in bits that show one after the other, over pegs and a soft guide. `r` is the charm's radius. */
export function wireSvg(line: Line, r: Rect, metal: DyeColor, pegs: number): string {
  const guide = `${stretch(line, 0, 1, 90)}Z`;
  const at = Array.from({ length: pegs }, (_, i) => line.at(i / pegs));
  const bits = Array.from({ length: WIRE_BITS }, (_, i) => {
    const d = stretch(line, i / WIRE_BITS, (i + 1.15) / WIRE_BITS, 4);
    return `<g class="jewel-bit" opacity="0">${stroke(d, dyeDeep(metal), 13, { transform: 'translate(0 3)' })}${stroke(d, DYE[metal], 12)}${stroke(d, dyeLight(metal), 3.6, { transform: 'translate(-1.4 -2)' })}</g>`;
  }).join('');
  return svg(
    `${r.x} ${r.y} ${r.w} ${r.h}`,
    stroke(guide, '#ffffff', 11, { 'stroke-dasharray': '1 19', opacity: 0.9 }) + bits +
      at.map((p) => circle(p.x, p.y + 2.4, 8, '#b98a70') + circle(p.x, p.y, 8, '#e9c9a6') + circle(p.x - 2, p.y - 2.4, 2.8, '#fff3e2')).join(''),
  );
}
export const charmSvg = (shape: CharmShape, metal: DyeColor, stone: DyeColor | null): string => svg('-13 -13 26 26', charm(shape, metal, stone, 0, 0, 10));
export const treasureSvg = (c: DyeColor): string => svg('0 0 40 40', treasure(c, 20, 20, 15.5));
export const stringSvg = (metal: DyeColor): string =>
  svg('-118 0 236 242', circle(-88, 14, 9, '#b98a70') + circle(-88, 12, 9, '#e9c9a6') + circle(88, 14, 9, '#b98a70') + circle(88, 12, 9, '#e9c9a6') + stroke(STRING_D, dyeDeep(metal), 4.4, { transform: 'translate(0 1.6)' }) + stroke(STRING_D, DYE[metal], 3.8));
/** Little round pliers with the wire in their nose; the nose is at (20, 72). */
export const pliersSvg = (): string =>
  svg('0 0 80 80', stroke('M41 45C50 30 52 20 66 8', '#db779f', 12, { transform: 'translate(0 2)' }) + stroke('M41 45C56 40 66 34 74 24', '#59b9b8', 12, { transform: 'translate(0 2)' }) + stroke('M41 45C50 30 52 20 66 8', '#f79ac0', 11) + stroke('M41 45C56 40 66 34 74 24', '#7fd8d6', 11) + path('M17 74L31 45Q40 36 49 46Q52 54 42 60Z', palette.slate, { transform: 'translate(0 1.6)' }) + path('M17 74L31 45Q40 36 49 46Q52 54 42 60Z', '#dcd9ef') + stroke('M20 71L40 50', palette.slate, 2.4) + circle(41, 48, 4.4, palette.slate) + circle(41, 47.2, 2.6, '#f4f2fb'));
/** A reel of wire. */
export const reelSvg = (c: DyeColor): string =>
  svg('0 0 60 60', circle(30, 32, 25, '#cfa17c') + circle(30, 30, 25, '#efd2b0') + circle(30, 30, 19.6, dyeDeep(c)) + circle(30, 30, 18.6, DYE[c]) + stroke('M17 27A14 14 0 0 1 43 27M19 36A13 13 0 0 0 41 36M14.6 31.4A16 16 0 0 0 16 36', dyeLight(c), 2.2, { opacity: 0.9 }) + circle(30, 30, 8, '#efd2b0') + circle(30, 30, 3.6, '#b98a70'));
/** A velvet tray to work on. */
export const boardSvg = (): string =>
  svg(`0 0 ${BOARD.w} ${BOARD.h}`, rect(0, 6, BOARD.w, BOARD.h - 6, 24, '#c39a80') + rect(0, 0, BOARD.w, BOARD.h - 6, 24, '#ecd0b0') + rect(9, 9, BOARD.w - 18, BOARD.h - 24, 18, '#8d9fd6') + rect(9, 12, BOARD.w - 18, BOARD.h - 27, 17, '#a3b4e6') + stroke('M24 26Q60 16 104 20', '#ffffff', 4, { opacity: 0.35 }));

export const JEWEL_PICTURES = {
  shape: (): string => charmSvg('heart', 'gold', null),
  bend: (): string => pliersSvg(),
  stone: (): string => treasureSvg('aqua'),
  string: (): string => necklaceSvg({ metal: 'gold', charm: 'heart', stone: 'pink', beads: ['pink', 'aqua', 'white', 'white', 'aqua', 'pink'] }),
  wear: (): string => svg('0 0 60 60', circle(30, 30, 20, '#ffd65e') + [0, 60, 120, 180, 240, 300].map((a) => soft('M30 2L33 9H27Z', '#ffe9a6', 3, { transform: `rotate(${a} 30 30)` })).join('')),
} as const;

/** The workshop: an open hut on the sand, with the bay outside. */
export function workshopSvg(): string {
  const L = -80;
  const W = 860;
  let floor = '';
  for (let y = 300; y < 396; y += 30) floor += rect(L, y, W, 3, 0, '#dcb592', { opacity: 0.6 });
  const wave = (y: number, c: string, o: number): string => `${stroke(Array.from({ length: 22 }, (_, i) => `${i ? 'T' : `M${L} ${y}Q${L + 10} ${y - 5} `}${L + 20 + i * 40} ${y}`).join(''), c, 3, { opacity: o })}`;
  const post = (x: number): string => rect(x + 4, 0, 26, 290, 6, '#c79a78') + rect(x, 0, 24, 290, 6, '#e6c19c') + rect(x + 4, 6, 5, 278, 2.5, '#f4dabd');
  const strand = (x: number, list: readonly DyeColor[], len = 30): string => stroke(`M${x} 26V${26 + list.length * len}`, '#d9b996', 2.4) + list.map((c, i) => treasure(c, x, 26 + (i + 0.8) * len, 9)).join('');
  const jar = (x: number, c: DyeColor, d: DyeColor): string =>
    shadow(x + 22, 262, 24, 4, 0.12) + rect(x, 214, 44, 48, 12, '#ffffff', { opacity: 0.75 }) + rect(x + 5, 230, 34, 28, 8, DYE[c], { opacity: 0.8 }) + circle(x + 14, 234, 7, DYE[d]) + circle(x + 28, 236, 7, dyeLight(c)) + rect(x - 2, 207, 48, 11, 5.5, '#e0b48e');
  return svg(
    STAGE_VIEWBOX,
    rect(L, 0, W, 396, 0, '#d9f0fb') + ellipse(180, 70, 40, 12, '#ffffff') + circle(168, 60, 16, '#ffffff') + circle(192, 58, 19, '#ffffff') + ellipse(520, 58, 34, 10, '#ffffff', { opacity: 0.9 }) + circle(512, 50, 14, '#ffffff', { opacity: 0.9 }) + circle(534, 49, 11, '#ffffff', { opacity: 0.9 }) +
      rect(L, 138, W, 90, 0, '#9ad6f0') + rect(L, 138, W, 20, 0, '#86c9e8') + wave(166, '#c9ecf8', 0.8) + wave(186, '#d8f3fb', 0.8) +
      // a sail a long way off
      soft('M604 128V104L626 128Z', '#ffffff', 4) + soft('M600 128V110L588 128Z', '#f9c0d6', 4) + path('M580 132H634Q628 143 616 143H598Q586 143 580 132Z', '#e58a7a') +
      path(`M${L} 210Q120 196 300 208T${L + W} 202V290H${L}Z`, '#fbe9bd') + path(`M${L} 226Q160 214 340 226T${L + W} 220V290H${L}Z`, '#f8e2b0') +
      rect(L, 0, W, 20, 0, '#c79a78') + rect(L, 0, W, 15, 0, '#e6c19c') +
      strand(-42, ['pink', 'white', 'aqua', 'yellow']) + strand(-16, ['purple', 'yellow', 'white']) + strand(704, ['aqua', 'pink', 'white', 'orange']) + strand(732, ['white', 'purple', 'yellow']) +
      post(60) + post(606) + rect(L, 262, W, 12, 0, '#f4dabd') + rect(L, 272, W, 124, 0, '#ecc9a4') + floor + jar(-70, 'aqua', 'pink') + jar(-14, 'yellow', 'orange') + jar(700, 'pink', 'white') + jar(748, 'purple', 'aqua'),
    { fit: 'slice' },
  );
}
