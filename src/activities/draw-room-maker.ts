/**
 * The tower room (defs/room-maker.ts): who moves in, the beds, everything in
 * the room and the tower around it, plus what each visit brings. Pure.
 *
 * The room is 240 x 250 units: wall above y = 172, floor below. It is drawn
 * in layers, so that one thing can change without the others; `towerSvg` puts
 * the same layers together for the lawn.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { uid } from '../core/dom';
import { at, chunkyStar, circle, ellipse, flipAbout, mix, n, path, rect, shadow, soft, sparkle, starPath, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, HomePiece, Level } from '../core/types';
import type { Pt } from './place-free';

export const ROOM = { w: 240, h: 250, wall: 172 } as const;
const WOOD_LIGHT = '#f0d2b4';

/* ---------- What there is ---------- */

export type CritterId = 'bunny' | 'kitten' | 'bear' | 'fox' | 'owl' | 'penguin' | 'dragon';
export type BedId = 'heart' | 'cloud' | 'boat' | 'canopy' | 'moon' | 'shell';
export type ExtraId = 'star' | 'heart' | 'plant' | 'ball' | 'picture' | 'books' | 'balloon' | 'teddy' | 'rocket' | 'rainbow' | 'moon' | 'castle';

export const CRITTERS = shelf<CritterId>('critter', [
  { id: 'bunny' }, { id: 'kitten' }, { id: 'bear' }, { id: 'fox', level: 2, trips: 2 }, { id: 'owl', level: 3, trips: 4 }, { id: 'penguin', level: 4, trips: 6 }, { id: 'dragon', level: 5, trips: 8 },
]);
export const BEDS = shelf<BedId>('bed', [
  { id: 'heart' }, { id: 'cloud' }, { id: 'boat' }, { id: 'canopy', level: 2, trips: 2 }, { id: 'moon', level: 3, trips: 4 }, { id: 'shell', level: 4, trips: 6 },
]);
export const EXTRAS = shelf<ExtraId>('room', [
  { id: 'star' }, { id: 'plant' }, { id: 'heart' }, { id: 'ball' },
  { id: 'picture', level: 2, trips: 2 }, { id: 'teddy', level: 2, trips: 2 },
  { id: 'books', level: 3, trips: 4 }, { id: 'balloon', level: 3, trips: 4 },
  { id: 'rocket', level: 4, trips: 6 }, { id: 'rainbow', level: 4, trips: 6 },
  { id: 'castle', level: 5, trips: 8 }, { id: 'moon', level: 5, trips: 8 },
]);
const ALL = <T extends string>(s: { items: ReadonlyArray<{ id: T }> }): T[] => s.items.map((i) => i.id);

/* ---------- Rounds ---------- */

export type PieceId = 'bed' | 'rug' | 'lamp' | 'curtain';
/** What stands in boxes and has to go in. What is not in a box is there already. */
export const BOXES: Record<Level, readonly PieceId[]> = {
  1: ['bed', 'rug', 'lamp'],
  2: ['bed', 'rug', 'lamp'],
  3: ['bed', 'rug', 'lamp', 'curtain'],
  4: ['bed', 'rug', 'lamp', 'curtain'],
  5: ['bed', 'rug', 'lamp', 'curtain'],
};
/** How many little things the room wants before it may be done, and how many it holds. */
export const EXTRA_LEAST: Record<Level, number> = { 1: 2, 2: 3, 3: 3, 4: 4, 5: 4 };
export const EXTRA_MOST = 7;

export interface Guest {
  who: CritterId;
  bed: BedId;
}
/** Three friends who would like a room, each with a bed of their own. The first bed is the visit's job. */
export function planGuests(rng: Rng, first: BedId, critters: readonly CritterId[], beds: readonly BedId[]): Guest[] {
  const who = rng.sample(critters, 3);
  const rest = rng.shuffle(beds.filter((b) => b !== first));
  const bed = [first, ...rest];
  return rng.shuffle(who.map((w, i) => ({ who: w, bed: bed[i % bed.length] })));
}

/** The little things on the table: the newest kinds first, so that they are seen, the rest in an order of the visit's own. */
export const extraTray = (rng: Rng, inReach: readonly ExtraId[]): ExtraId[] => {
  const late = inReach.slice(4).reverse().slice(0, 2);
  return [...late, ...rng.shuffle(inReach.filter((e) => !late.includes(e)))];
};

/* ---------- A string of lights ---------- */

export const LIGHT_KINDS = ['lanterns', 'stars', 'hearts'] as const;
export interface Lights {
  what: (typeof LIGHT_KINDS)[number];
  color: DyeColor;
}
/** The three hooks it hangs from. */
export const HOOKS = [22, 120, 218].map((x) => ({ x, y: 32 }));
export const planLights = (rng: Rng, colours: readonly DyeColor[]): Lights[] => {
  const tints = rng.sample(colours.filter((c) => c !== 'brown' && c !== 'white' && c !== 'silver'), 3);
  return rng.shuffle(LIGHT_KINDS).map((what, i) => ({ what, color: tints[i] }));
};
const lightsAt = (y0: number): Array<[number, number]> => [0, 1].flatMap((s) => [0.16, 0.39, 0.61, 0.84].map((t): [number, number] => [HOOKS[s].x + 98 * t, y0 + 72 * t * (1 - t)]));
/** One light, hanging from (x, y). */
function oneLight(l: Lights, x: number, y: number, i: number, lit: boolean): string {
  const [c, deep, light] = [DYE[l.color], dyeDeep(l.color), dyeLight(l.color)];
  const body =
    l.what === 'lanterns' ? rect(-7, 3, 14, 17, 6, i % 2 ? light : c) + rect(-5, 1, 10, 4, 2, deep) + rect(-5, 17, 10, 4, 2, deep)
    : l.what === 'stars' ? soft(starPath(0, 11, 8), i % 2 ? light : c, 3)
    : path('M0 21C-15 11 -11 1 -5 2Q-1 3 0 7Q1 3 5 2C11 1 15 11 0 21Z', i % 2 ? light : c);
  return at(x, y, (lit ? circle(0, 11, 17, '#fff0b0', { opacity: 0.5 }) : '') + body + (lit ? circle(0, 11, 4.6, '#fff8d8', { opacity: 0.9 }) : ''));
}
export function lightsLayer(l: Lights, lit = false): string {
  const y = HOOKS[0].y;
  return stroke(`M${HOOKS[0].x} ${y}Q${HOOKS[0].x + 49} ${y + 36} ${HOOKS[1].x} ${y}Q${HOOKS[1].x + 49} ${y + 36} ${HOOKS[2].x} ${y}`, '#9c8fc0', 2.6) + lightsAt(y).map(([x, q], i) => oneLight(l, x, q, i, lit)).join('') + HOOKS.map((h) => circle(h.x, h.y, 4, palette.goldDeep) + circle(h.x, h.y - 0.6, 3.4, palette.gold)).join('');
}
export const lightsCardSvg = (l: Lights): string => svg('0 0 110 74', rect(0, 0, 110, 74, 14, '#f4ecfb') + `<g transform="translate(-14 -10) scale(1.3)">${stroke('M17 20Q53 52 89 20', '#9c8fc0', 2.6)}${[[30, 28], [44, 33], [62, 33], [76, 28]].map(([x, y], i) => oneLight(l, x, y, i, true)).join('')}${[17, 89].map((x) => circle(x, 20, 4, palette.gold)).join('')}</g>`);
const lightsFrom = (what: unknown, color: unknown): Lights | null => (LIGHT_KINDS.includes(what as Lights['what']) && typeof color === 'string' && color in DYE ? { what: what as Lights['what'], color: color as DyeColor } : null);

export interface Extra {
  what: ExtraId;
  at: [number, number];
}
export interface RoomLook extends Guest {
  /** The wallpaper left and right of the middle. */
  wall: [Fabric, Fabric];
  curtain: Fabric;
  cover: Fabric;
  rug: Fabric;
  lamp: Fabric;
  extras: Extra[];
  /** A string of little lights under the ceiling (from the fourth level). */
  lights?: Lights;
}
/** Everything in plain cloth, waiting for colour. */
export const plainRoom = (g: Guest): RoomLook => {
  const f = (): Fabric => fabric('silver');
  return { ...g, wall: [f(), f()], curtain: f(), cover: f(), rug: f(), lamp: f(), extras: [] };
};

/** Where little things may go: anywhere in the room, a bit in from its edges. */
export const EXTRA_AREA: readonly Pt[] = [[20, 22], [220, 22], [220, 226], [20, 226]];
export const EXTRA_GAP = 32;
/** Nice places for the helping hand. */
export const EXTRA_NICE: readonly Pt[] = [[136, 96], [30, 190], [136, 40], [150, 222], [214, 104], [112, 206], [24, 140]];

/* ---------- Saving ---------- */

/** The room as pieces for home, the one that stands for it last. */
export function roomPieces(r: RoomLook): HomePiece[] {
  const p = (id: string, style: string, f: Fabric): HomePiece => ({ id: `room-maker.${id}`, style, fabric: f, trim: { kind: 'none', color: 'white' }, by: 'p1' });
  return [
    p('wall-1', 'paper', r.wall[0]), p('wall-2', 'paper', r.wall[1]), p('curtain', 'curtain', r.curtain), p('rug', 'rug', r.rug), p('lamp', 'lamp', r.lamp),
    ...r.extras.map((e, i) => p(`extra-${i + 1}`, `${e.what}.${Math.round(e.at[0])}.${Math.round(e.at[1])}`, fabric('gold'))),
    p('room', `${r.who}.${r.bed}.${r.extras.length}${r.lights ? `.${r.lights.what}.${r.lights.color}` : ''}`, r.cover),
  ];
}
/** And back again; null when the pieces do not make a room. */
export function roomOf(all: readonly HomePiece[]): RoomLook | null {
  const of = (id: string): HomePiece | undefined => all.find((q) => q.id === `room-maker.${id}`);
  const main = of('room');
  const [who, bed, count, hung, tint] = (main?.style ?? '').split('.');
  const lights = lightsFrom(hung, tint);
  if (!main || !ALL(CRITTERS).includes(who as CritterId) || !ALL(BEDS).includes(bed as BedId)) return null;
  const plain = plainRoom({ who: who as CritterId, bed: bed as BedId });
  const extras = Array.from({ length: Math.min(EXTRA_MOST, Number(count) || 0) }, (_, i): Extra | null => {
    const [what, x, y] = (of(`extra-${i + 1}`)?.style ?? '').split('.');
    const spot: [number, number] = [Number(x), Number(y)];
    return ALL(EXTRAS).includes(what as ExtraId) && spot.every((v) => v >= 0 && v <= 250) ? { what: what as ExtraId, at: spot } : null;
  });
  return {
    ...plain,
    ...(lights ? { lights } : {}),
    wall: [of('wall-1')?.fabric ?? plain.wall[0], of('wall-2')?.fabric ?? plain.wall[1]],
    curtain: of('curtain')?.fabric ?? plain.curtain,
    rug: of('rug')?.fabric ?? plain.rug,
    lamp: of('lamp')?.fabric ?? plain.lamp,
    cover: main.fabric,
    extras: extras.filter((e): e is Extra => e !== null),
  };
}

/* ---------- The friends who move in ---------- */

interface Coat {
  main: string;
  light: string;
  deep: string;
  cheek: string;
}
const COATS: Record<CritterId, Coat> = {
  bunny: { main: '#f3e3ee', light: '#fffafd', deep: '#dcc4dc', cheek: '#f7a8c4' },
  kitten: { main: '#fbbf86', light: '#fff0dc', deep: '#ef9f61', cheek: '#f58f7d' },
  bear: { main: '#cfa583', light: '#f1dcc6', deep: '#b58763', cheek: '#ef9a8a' },
  fox: { main: '#f49a6d', light: '#fff4e8', deep: '#dd7c51', cheek: '#ef7f74' },
  owl: { main: '#b9a4e2', light: '#f0e8fb', deep: '#9a83cb', cheek: '#f3a6c6' },
  penguin: { main: '#8194cc', light: '#fbfbff', deep: '#677ab4', cheek: '#f7a8b8' },
  dragon: { main: '#8fd3b0', light: '#e6f7dc', deep: '#69b892', cheek: '#f7a8a8' },
};
const INK = palette.eye;

/** A head about 64 wide round (0, 0). */
export function critterHead(id: CritterId, asleep = false): string {
  const c = COATS[id];
  const pair = (b: string): string => b + `<g transform="scale(-1 1)">${b}</g>`;
  let ears = '';
  if (id === 'bunny') ears = pair(ellipse(-13, -42, 9, 23, c.deep, { transform: 'rotate(-8 -13 -42)' }) + ellipse(-13, -43, 8, 21, c.main, { transform: 'rotate(-8 -13 -43)' }) + ellipse(-13, -41, 4, 14, '#f7bcd3', { transform: 'rotate(-8 -13 -41)' }));
  else if (id === 'kitten' || id === 'fox') ears = pair(soft('M-27 -12L-25 -36L-7 -26Z', id === 'fox' ? c.deep : c.main, 6) + soft('M-23 -18L-22 -30L-13 -25Z', id === 'fox' ? '#6d5a72' : '#f9b3a4', 4));
  else if (id === 'bear') ears = pair(circle(-22, -24, 11, c.deep) + circle(-22, -25, 10, c.main) + circle(-22, -24, 5.4, c.light));
  else if (id === 'owl') ears = pair(soft('M-27 -12L-26 -34L-8 -27Z', c.deep, 6));
  else if (id === 'dragon') ears = pair(stroke('M-15 -26Q-20 -36 -16 -42', '#ffe3a3', 8) + ellipse(-31, -8, 9, 6, c.deep, { transform: 'rotate(24 -31 -8)' })) + [-6, 5].map((x) => soft(`M${x - 4} -30L${x + 1} -40L${x + 6} -30Z`, '#f7a8c4', 4)).join('');
  let front = '';
  if (id === 'fox') front = pair(path('M0 26C-20 28 -31 14 -32 0Q-16 -2 0 14Z', c.light));
  else if (id === 'penguin') front = path('M0 -12C-8 -24 -28 -16 -27 4C-26 20 -12 27 0 27C12 27 26 20 27 4C28 -16 8 -24 0 -12Z', c.light);
  else if (id === 'owl') front = pair(circle(-12, -2, 13, c.light));
  else if (id !== 'bunny') front = ellipse(0, 13, 15, 11, c.light);
  if (id === 'kitten') front += stroke('M-6 -28V-19M0 -30V-19M6 -28V-19', c.deep, 3.4);
  const eye = (x: number): string => (asleep ? stroke(`M${x - 5} -1Q${x} 4 ${x + 5} -1`, INK, 2.8) : ellipse(x, -2, 4.4, 5.4, INK) + circle(x + 1.5, -4, 1.7, '#ffffff'));
  const beak = id === 'owl' || id === 'penguin';
  const nose = beak ? soft('M-4 8H4L0 14Z', '#ffb45e', 3) : ellipse(0, 7.6, id === 'bear' ? 5 : 3.6, id === 'bear' ? 3.6 : 2.7, id === 'bunny' || id === 'kitten' ? '#f0859f' : '#5d5470');
  const smile = beak ? '' : stroke('M-6 13Q-3 17 0 12.6Q3 17 6 13', mix(c.deep, INK, 0.55), 2.3);
  return ears + ellipse(0, 2, 33, 29.4, c.deep) + ellipse(0, 0, 33, 29, c.main) + front + ellipse(-22, 10, 5.6, 3.8, c.cheek, { opacity: 0.6 }) + ellipse(22, 10, 5.6, 3.8, c.cheek, { opacity: 0.6 }) + eye(-12) + eye(12) + nose + smile;
}

/** The whole friend, standing on y = 122 of a 100 x 128 box. */
export function critterBody(id: CritterId): string {
  const c = COATS[id];
  const pair = (b: string): string => b + flipAbout(50, b);
  const tail = id === 'fox' || id === 'kitten' ? stroke('M70 108Q92 108 88 86', c.main, 12) + (id === 'fox' ? stroke('M88 90V86', c.light, 12) : '') : id === 'dragon' ? soft('M66 112Q88 116 94 100Q84 104 72 96Z', c.main, 5) : '';
  return (
    shadow(50, 122, 28, 4, 0.13) + tail +
    pair(ellipse(37, 118, 11, 6.4, id === 'owl' || id === 'penguin' ? '#ffb45e' : c.deep)) +
    path('M50 72C74 72 77 98 75 110Q72 121 50 121Q28 121 25 110C23 98 26 72 50 72Z', c.deep, { transform: 'translate(0 1.6)' }) +
    path('M50 70C74 70 77 96 75 108Q72 119 50 119Q28 119 25 108C23 96 26 70 50 70Z', c.main) +
    ellipse(50, 100, 15, 17, c.light) +
    pair(ellipse(28, 92, 6.6, 13, c.deep, { transform: 'rotate(18 28 92)' })) +
    at(50, 50, critterHead(id))
  );
}
export const critterSvg = (id: CritterId): string => svg('0 -14 100 142', critterBody(id));

/* ---------- The bed: x 88..236, y 118..216 ---------- */

const PALE = '#fffaf2';
function bedBack(id: BedId): string {
  const legs = rect(100, 198, 11, 17, 5, palette.woodShade) + rect(218, 198, 11, 17, 5, palette.woodShade);
  const frame = rect(92, 184, 144, 21, 10, palette.woodShade) + rect(92, 182, 144, 19, 9.5, palette.wood) + rect(100, 185, 100, 4, 2, WOOD_LIGHT);
  const foot = rect(90, 160, 13, 48, 6.5, palette.woodShade) + rect(90, 160, 10, 48, 5, palette.wood);
  switch (id) {
    case 'heart':
      return legs + rect(222, 142, 13, 66, 6.5, palette.woodShade) + path('M208 184C176 160 182 132 198 134Q206 135 210 143Q214 135 222 134C240 132 240 160 208 184Z', '#e8839f') + path('M208 180C178 158 184 132 198 132Q206 133 210 141Q214 133 222 132C238 130 238 158 208 180Z', '#f79ab4') + frame + foot;
    case 'cloud':
      return ([[104, 192, 17], [130, 197, 17], [160, 198, 18], [190, 197, 18], [218, 190, 19], [226, 164, 17], [222, 142, 14], [96, 176, 12]] as const).map(([x, y, r]) => circle(x, y + 3, r, '#b9cdec')).join('') + ([[104, 192, 17], [130, 197, 17], [160, 198, 18], [190, 197, 18], [218, 190, 19], [226, 164, 17], [222, 142, 14], [96, 176, 12]] as const).map(([x, y, r]) => circle(x, y, r, '#e3eefc')).join('') + rect(100, 176, 124, 24, 12, '#e3eefc');
    case 'boat':
      return stroke('M214 180V108', palette.woodShade, 6) + path('M210 112V158H176Q198 142 210 112Z', '#ffe08a') + path('M218 118V158H236Q234 134 218 118Z', '#ffd065') + soft('M88 168Q160 184 236 162L222 206Q220 211 214 211H112Q106 211 104 206Z', '#5a9fda', 5, { transform: 'translate(0 2)' }) + soft('M88 166Q160 182 236 160L222 204Q220 208 214 208H112Q106 208 104 204Z', '#74b8ee', 5) + stroke('M97 186Q160 197 227 182', '#ffffff', 5);
    case 'canopy':
      return legs + rect(222, 88, 11, 118, 5.5, palette.woodShade) + rect(222, 88, 8, 118, 4, palette.wood) + rect(94, 88, 11, 118, 5.5, palette.woodShade) + rect(94, 88, 8, 118, 4, palette.wood) + frame;
    case 'moon':
      return path('M226 104A72 72 0 1 1 90 170Q96 200 134 200Q214 198 226 104Z', '#efb63c', { transform: 'translate(0 3)' }) + path('M226 104A72 72 0 1 1 90 170Q96 200 134 200Q214 198 226 104Z', '#ffd978') + circle(108, 204, 4, '#f4c04e') + circle(222, 180, 5, '#f4c04e') + chunkyStar(226, 106, 9, '#fff1c9', '#f4c04e', '#ffffff') + rect(110, 172, 104, 28, 14, '#ffe6a4');
    case 'shell':
      return legs + ([[-34, 28], [-12, 36], [12, 36], [34, 28]] as const).map(([dx, h]) => ellipse(208 + dx * 0.7, 172 - h, 12, 22, dx % 24 === 0 ? '#f4a9c4' : '#f9c0d6', { transform: `rotate(${dx * 0.7} ${208 + dx * 0.7} ${172 - h})` })).join('') + rect(180, 150, 56, 34, 14, '#f4a9c4') + rect(92, 184, 144, 21, 10, '#dd86a8') + rect(92, 182, 144, 19, 9.5, '#f4a9c4') + rect(100, 185, 100, 4, 2, '#fbd3e2') + foot;
  }
}
/** The bed with its cover; `sleeper` is tucked in. */
export function bedLayer(id: BedId, cover: Fabric, sleeper: CritterId | null = null): string {
  const quilt = 'M102 178Q101 163 118 163H170Q186 162 190 174L192 200Q184 206 175 201Q166 207 156 202Q147 208 137 202Q128 207 119 202Q110 206 102 200Z';
  const top =
    id === 'canopy'
      ? path('M90 96Q88 80 100 78H226Q238 80 236 96Q228 106 218 97Q209 107 199 98Q189 107 180 98Q170 107 161 98Q151 107 142 98Q132 107 123 98Q113 107 104 98Q96 106 90 96Z', dyeDeep(cover.color), { transform: 'translate(0 3)' }) + cloth((f) => path('M90 96Q88 80 100 78H226Q238 80 236 96Q228 106 218 97Q209 107 199 98Q189 107 180 98Q170 107 161 98Q151 107 142 98Q132 107 123 98Q113 107 104 98Q96 106 90 96Z', f), cover, { scale: 1.7 })
      : '';
  return (
    bedBack(id) +
    rect(102, 172, 124, 18, 9, '#e6dcef') + rect(102, 170, 124, 17, 8.5, '#fdf9ff') +
    ellipse(207, 169, 20, 11, '#ddd0ea') + ellipse(207, 166.6, 20, 11, '#ffffff') +
    (sleeper ? at(202, 154, critterHead(sleeper, true), 0.62) : '') +
    path(quilt, dyeDeep(cover.color), { transform: 'translate(0 3.4)' }) + cloth((f) => path(quilt, f), cover, { scale: 2.1 }) +
    (sleeper ? path('M112 164Q128 150 150 156Q170 160 184 166Q150 172 112 172Z', dyeLight(cover.color), { opacity: 0.4 }) : '') +
    path('M168 163H172Q186 162 190 174L192 197Q184 203 178 198Q174 176 168 163Z', PALE) + stroke('M172 166Q179 178 183 198', '#e6dcef', 2) +
    top
  );
}

/* ---------- The other things ---------- */

/** Bare plaster, wooden floor. */
export function shellLayer(): string {
  let boards = '';
  for (const y of [194, 214, 234]) boards += rect(0, y, 240, 2.6, 0, '#d9b490', { opacity: 0.7 });
  return rect(0, 0, 240, 176, 0, '#f3ebf6') + rect(0, 172, 240, 78, 0, '#eccfae') + boards + [[60, 178], [150, 178], [34, 197], [120, 197], [206, 197], [80, 217], [176, 217]].map(([x, y]) => rect(x, y, 2.6, 17, 0, '#d9b490', { opacity: 0.6 })).join('');
}
export const skirtingLayer = (): string => rect(0, 166, 240, 11, 0, '#e4d6ec') + rect(0, 164, 240, 9, 0, '#fffaff');

/** One length of wallpaper (120 x 172), seen on its own. */
export const paperSvg = (f: Fabric): string => svg('0 0 120 172', cloth((fill) => rect(0, 0, 120, 172, 0, fill), f, { scale: 2.5 }) + rect(0, 0, 120, 172, 0, '#ffffff', { opacity: 0.22 }));
/** A roll of it for the table (60 x 60). */
export const rollSvg = (f: Fabric): string =>
  svg('0 0 60 60', rect(10, 14, 40, 44, 5, dyeDeep(f.color)) + cloth((fill) => rect(10, 14, 40, 41, 5, fill), f, { scale: 1.2 }) + rect(5, 3, 50, 17, 8.5, dyeDeep(f.color)) + cloth((fill) => rect(5, 2, 50, 15, 7.5, fill), f, { scale: 1.2 }) + rect(9, 4.4, 42, 3.4, 1.7, '#ffffff', { opacity: 0.55 }) + circle(54, 10, 6, dyeLight(f.color)) + circle(54, 10, 2.6, dyeDeep(f.color)));

const HOLE = 'M28 112V66A34 34 0 0 1 96 66V112Z';
/** An arched window, morning or night outside. */
export function windowLayer(night = false): string {
  const id = uid('mkw');
  const out = night
    ? rect(24, 28, 80, 90, 0, '#6d74b8') + circle(76, 56, 11, '#ffeeb0') + circle(81, 52, 9.6, '#6d74b8') + sparkle(44, 58, 5, '#fff3c4') + sparkle(58, 78, 4, '#fff3c4') + path('M24 104Q46 88 68 98Q88 88 104 100V118H24Z', '#565d9c')
    : rect(24, 28, 80, 90, 0, '#cdeaf8') + circle(78, 54, 9, '#ffe08a') + ellipse(48, 62, 13, 5, '#ffffff') + circle(45, 58, 6, '#ffffff') + circle(53, 57, 7, '#ffffff') + path('M24 100Q46 82 68 94Q88 84 104 98V118H24Z', '#b9e2a8');
  return path('M20 118V66A42 42 0 0 1 104 66V118Z', '#dfcde9') + path('M20 116V64A42 42 0 0 1 104 64V116Z', '#ffffff') + `<clipPath id="${id}">${path(HOLE, '#fff')}</clipPath><g clip-path="url(#${id})">${out}</g>` + rect(59.6, 32, 4.8, 82, 0, '#ffffff') + rect(26, 74, 72, 4.8, 0, '#ffffff') + rect(12, 111, 100, 10, 5, '#dfcde9') + rect(12, 109, 100, 9, 4.5, '#ffffff');
}
/** Two curtains on a rod, open or closed. */
export function curtainLayer(f: Fabric, closed = false): string {
  const open = 'M8 26H44Q44 60 30 82Q24 92 26 124Q16 130 8 124Z';
  const shut = 'M8 26H63V124Q54 130 46 124Q36 130 27 124Q17 130 8 124Z';
  const d = closed ? shut : open;
  const one = (flip: boolean): string =>
    flipAbout(62, path(d, dyeDeep(f.color), { transform: 'translate(0 3)' }) + cloth((fill) => path(d, fill), f, { scale: 2 }) + (closed ? stroke('M26 32V120M44 32V120', dyeDeep(f.color), 2.4, { opacity: 0.35 }) : stroke('M18 32V84M28 32Q28 62 22 84', dyeDeep(f.color), 2.4, { opacity: 0.35 }) + stroke('M9 86Q18 92 30 83', '#ffd166', 5)), flip);
  return rect(0, 19, 124, 8, 4, palette.woodShade) + rect(0, 18, 124, 6, 3, palette.wood) + circle(3, 21, 6.4, palette.gold) + circle(121, 21, 6.4, palette.gold) + one(false) + one(true);
}
/** A lamp hanging from the ceiling. */
export function lampLayer(f: Fabric, lit = false): string {
  const d = 'M164 30Q178 22 192 30L208 62Q178 74 148 62Z';
  return (
    (lit ? circle(178, 74, 74, '#fff0b0', { opacity: 0.16 }) + circle(178, 72, 46, '#fff0b0', { opacity: 0.26 }) : '') +
    stroke('M178 0V26', palette.slate, 3.4) + circle(178, 68, 9, lit ? '#fff3b8' : '#f3eedd') +
    path(d, dyeDeep(f.color), { transform: 'translate(0 3)' }) + cloth((fill) => path(d, fill), f, { scale: 1.7 }) + (lit ? path(d, '#fff3b8', { opacity: 0.35 }) : '') + ellipse(178, 27, 10, 4, dyeDeep(f.color))
  );
}
export function rugLayer(f: Fabric): string {
  let fringe = '';
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * Math.PI * 2;
    fringe += circle(58 + 53 * Math.cos(a), 218 + 21 * Math.sin(a), 5, i % 2 ? dyeLight(f.color) : dyeDeep(f.color));
  }
  return fringe + ellipse(58, 219, 52, 21, dyeDeep(f.color)) + cloth((fill) => ellipse(58, 217, 52, 21, fill), f, { scale: 2 }) + ellipse(58, 217, 42, 15, 'none', { stroke: '#ffffff', 'stroke-width': 2.6, opacity: 0.6 });
}

/* ---------- Little things, about 34 round (0, 0) ---------- */

export function extraMark(id: ExtraId): string {
  switch (id) {
    case 'star':
      return chunkyStar(0, 0, 14, palette.gold, palette.goldDeep, palette.goldSoft);
    case 'heart':
      return path('M0 14C-22 0 -16 -15 -7 -14Q-2 -13 0 -7Q2 -13 7 -14C16 -15 22 0 0 14Z', '#dd6f92', { transform: 'translate(0 2)' }) + path('M0 14C-22 0 -16 -15 -7 -14Q-2 -13 0 -7Q2 -13 7 -14C16 -15 22 0 0 14Z', '#f58fae') + ellipse(-7, -7, 3.6, 2.6, '#ffffff', { opacity: 0.6 });
    case 'moon':
      return path('M5 -16A17 17 0 1 0 16 8A14 14 0 0 1 5 -16Z', '#efb63c', { transform: 'translate(0 2)' }) + path('M5 -16A17 17 0 1 0 16 8A14 14 0 0 1 5 -16Z', '#ffdf8a');
    case 'plant':
      return stroke('M0 4Q-2 -8 -9 -14M0 4Q2 -6 10 -10M0 4V-16', '#6fbf8c', 3) + ellipse(-10, -14, 5, 8, '#8fd3a0', { transform: 'rotate(-34 -10 -14)' }) + ellipse(11, -10, 5, 8, '#8fd3a0', { transform: 'rotate(48 11 -10)' }) + ellipse(0, -18, 5, 8, '#a8e0b0') + soft('M-9 4H9L7 17H-7Z', '#e58474', 3) + rect(-12, 1, 24, 7, 3.5, '#f4a391');
    case 'ball':
      return shadow(0, 16, 13, 3) + circle(0, 1, 15, '#4f9fd8') + circle(0, 0, 15, '#6fb4ee') + path('M-15 0A15 15 0 0 1 15 0Q0 8 -15 0Z', '#fffaf2') + path('M-14 -5A15 15 0 0 1 14 -5Q0 2 -14 -5Z', '#f1837e') + ellipse(-6, -8, 3.4, 2.4, '#ffffff', { opacity: 0.7 });
    case 'picture':
      return rect(-19, -15, 38, 32, 6, palette.goldDeep) + rect(-19, -17, 38, 31, 6, palette.gold) + rect(-14, -12, 28, 21, 3, '#cdeaf8') + path('M-14 9V2Q-5 -5 2 1Q8 -3 14 1V9Z', '#a9d99a') + circle(6, -6, 4, '#ffb45e');
    case 'teddy':
      return at(0, -5, critterHead('bear'), 0.46) + ellipse(0, 11, 9, 7, '#b58763') + ellipse(0, 10, 9, 7, '#cfa583') + circle(-8, 14, 3.6, '#cfa583') + circle(8, 14, 3.6, '#cfa583');
    case 'books':
      return shadow(0, 17, 17, 3) + rect(-16, 8, 32, 8, 3, '#8a7fd0') + rect(-13, 0, 28, 8, 3, '#f1837e') + rect(-15, -8, 27, 8, 3, '#8fd3a0') + rect(-8, 9.6, 20, 2, 1, '#ffffff', { opacity: 0.6 }) + rect(-6, 1.6, 16, 2, 1, '#ffffff', { opacity: 0.6 }) + rect(-8, -6.4, 15, 2, 1, '#ffffff', { opacity: 0.6 });
    case 'balloon':
      return stroke('M0 6Q-5 12 0 19', '#b7aecb', 2) + ellipse(0, -5, 12, 14, '#e4749f') + ellipse(0, -6, 12, 14, '#f79ac0') + soft('M-2 8H2L0 5Z', '#e4749f', 2) + ellipse(-4, -12, 3, 4, '#ffffff', { opacity: 0.65 });
    case 'rocket':
      return soft('M-7 14H7L4 19H-4Z', '#ffb45e', 2) + soft('M-8 8L-14 16V6L-8 0Z', '#e06a72', 3) + soft('M8 8L14 16V6L8 0Z', '#e06a72', 3) + path('M0 -22C12 -12 11 4 8 13H-8C-11 4 -12 -12 0 -22Z', '#fbf7ff') + path('M0 -22C5 -18 8 -13 9 -9H-9C-8 -13 -5 -18 0 -22Z', '#f1837e') + circle(0, -1, 5, '#6fb4ee') + circle(-1.4, -2.4, 1.6, '#ffffff', { opacity: 0.8 });
    case 'rainbow':
      return ([['#f1837e', 17], ['#ffd65e', 12], ['#7fd8d6', 7]] as const).map(([c, r]) => stroke(`M${-r} 8A${r} ${r} 0 0 1 ${r} 8`, c, 5)).join('') + ([-15, -8, 8, 15] as const).map((x) => circle(x, 11, 5, '#ffffff')).join('');
    case 'castle':
      return shadow(0, 17, 18, 3) + rect(-17, -6, 11, 23, 2, '#c9b7ee') + rect(6, -6, 11, 23, 2, '#c9b7ee') + rect(-9, 0, 18, 17, 2, '#ddd0f6') + soft('M-18 -8H-5L-11.5 -18Z', '#f79ac0', 2) + soft('M5 -8H18L11.5 -18Z', '#f79ac0', 2) + path('M-4 17V10A4 4 0 0 1 4 10V17Z', '#8a6fc4');
  }
}
export const extraSvg = (id: ExtraId): string => svg('-20 -22 40 44', extraMark(id));
export const extrasLayer = (extras: readonly Extra[]): string => extras.map((e) => at(e.at[0], e.at[1], extraMark(e.what))).join('');

/** One layer as a picture lying exactly over the room. */
export const layerSvg = (body: string): string => svg(`0 0 ${ROOM.w} ${ROOM.h}`, body);

/* ---------- Pictures for the boxes and the cards ---------- */

export function pieceSvg(id: PieceId, look: RoomLook): string {
  // Each lies in the square that `PIECE_AT` gives, so that it lands exactly where it belongs.
  const r = PIECE_AT[id];
  const body = id === 'bed' ? bedLayer(look.bed, look.cover) : id === 'rug' ? rugLayer(look.rug) : id === 'lamp' ? lampLayer(look.lamp) : curtainLayer(look.curtain);
  return svg(`${r.x} ${r.y} ${r.w} ${r.h}`, body);
}
/** Squares round the furniture, in room units. */
export const PIECE_AT: Record<PieceId, { x: number; y: number; w: number; h: number }> = {
  bed: { x: 84, y: 78, w: 156, h: 156 },
  rug: { x: 0, y: 160, w: 116, h: 116 },
  lamp: { x: 137, y: 0, w: 82, h: 82 },
  curtain: { x: -4, y: 6, w: 132, h: 132 },
};
/** A friend beside the bed they would like. */
export function guestCardSvg(g: Guest): string {
  const look = plainRoom(g);
  const dream: Record<CritterId, DyeColor> = { bunny: 'pink', kitten: 'yellow', bear: 'green', fox: 'aqua', owl: 'purple', penguin: 'blue', dragon: 'orange' };
  return svg('0 0 120 160', `<g transform="translate(-70 -44) scale(0.8)">${bedLayer(look.bed, fabric(dream[g.who], { accent: 'white', pattern: 'dots' }))}</g>` + at(16, 68, critterBody(g.who), 0.74));
}

/* ---------- The tower ---------- */

/** Stone wall and roof round the room: the room's top left corner is at (14, 56) of a 268 x 330 box. */
export const TOWER = { w: 268, h: 330, x: 14, y: 56 } as const;
export function towerBody(): string {
  const stone = '#e3d8f3';
  const deep = '#cbbbe4';
  let bricks = '';
  for (const [x, y] of [[3, 92], [-1, 150], [3, 214], [0, 268], [257, 118], [254, 176], [257, 238], [254, 292]] as const) bricks += rect(x, y, 12, 9, 4, deep, { opacity: 0.8 });
  return (
    rect(-2, 54, 272, 274, 26, deep) + rect(-2, 50, 272, 274, 26, stone) + bricks +
    soft('M134 -2L274 46Q206 66 134 66T-6 46Z', palette.roofOrchidShade, 8) + soft('M134 -6L272 40Q206 58 134 58T-4 40Z', palette.roofOrchid, 8) + path('M134 -8L62 18Q38 28 6 38Q62 30 134 -8Z', palette.roofOrchidLight, { opacity: 0.8 }) +
    rect(8, 50, 252, 262, 26, deep) + rect(10, 52, 248, 258, 24, '#fffaff')
  );
}
export const towerSvg = (): string => svg(`0 0 ${TOWER.w} ${TOWER.h}`, towerBody());

/** The whole room in its tower, small: what stands on the lawn (340 x 226, on y = 216). */
export function towerOnLawnSvg(r: RoomLook): string {
  const id = uid('mkr');
  const inside =
    shellLayer() + cloth((f) => rect(0, 0, 120, 172, 0, f), r.wall[0], { scale: 2.5 }) + cloth((f) => rect(120, 0, 120, 172, 0, f), r.wall[1], { scale: 2.5 }) + rect(0, 0, 240, 172, 0, '#ffffff', { opacity: 0.22 }) +
    skirtingLayer() + windowLayer() + curtainLayer(r.curtain) + (r.lights ? lightsLayer(r.lights, true) : '') + lampLayer(r.lamp, true) + rugLayer(r.rug) + bedLayer(r.bed, r.cover, r.who) + extrasLayer(r.extras);
  const k = 0.64;
  return svg(
    '0 0 340 226',
    shadow(170, 216, 104, 6, 0.14) +
      `<g transform="translate(${n(170 - (TOWER.w * k) / 2)} 6) scale(${k})">${towerBody()}<clipPath id="${id}">${rect(0, 0, 240, 250, 18, '#fff')}</clipPath><g transform="translate(${TOWER.x} ${TOWER.y})"><g clip-path="url(#${id})">${inside}</g></g></g>`,
  );
}

/** Any saved draft into a sound look, or null. */
export function safeRoom(v: unknown, clean: (f: unknown) => Fabric | null): RoomLook | null {
  const o = (v ?? {}) as Partial<Record<keyof RoomLook, unknown>>;
  if (!ALL(CRITTERS).includes(o.who as CritterId) || !ALL(BEDS).includes(o.bed as BedId)) return null;
  const wall = Array.isArray(o.wall) ? o.wall.map(clean) : [];
  const [curtain, cover, rug, lamp] = [clean(o.curtain), clean(o.cover), clean(o.rug), clean(o.lamp)];
  if (!wall[0] || !wall[1] || !curtain || !cover || !rug || !lamp) return null;
  const extras = (Array.isArray(o.extras) ? o.extras : []).filter((e): e is Extra => {
    const x = (e ?? {}) as Partial<Extra>;
    return ALL(EXTRAS).includes(x.what as ExtraId) && Array.isArray(x.at) && x.at.length === 2 && x.at.every((q) => typeof q === 'number' && q >= 0 && q <= 250);
  });
  const hung = (o.lights ?? {}) as Partial<Lights>;
  const lights = lightsFrom(hung.what, hung.color);
  return { ...(lights ? { lights } : {}), who: o.who as CritterId, bed: o.bed as BedId, wall: [wall[0], wall[1]], curtain, cover, rug, lamp, extras: extras.slice(0, EXTRA_MOST) };
}
