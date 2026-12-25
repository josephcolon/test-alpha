/**
 * The railway (defs/track-builder.ts): the pieces of track, the engine and
 * its wagons, what they carry, the way the train rides, and every drawing.
 * Pure.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, bush, circle, cloud, coneTree, ellipse, flowers, group, mix, path, rect, roundTree, shadow, soft, starPath, stroke, svg } from '../art/toy';
import type { Rng } from '../core/rng';
import { shelf, type Shelf } from '../core/supplies';
import type { DyeColor, Fabric } from '../core/types';
import type { Point } from '../ui/hand';

/* ================================================================== */
/* What a visit is made of                                             */
/* ================================================================== */

export type PieceId = 'flat' | 'hill' | 'dip' | 'twin' | 'bridge' | 'tunnel' | 'wave' | 'big';
export const PIECES: Shelf<PieceId> = shelf('rail-piece', [
  { id: 'flat' }, { id: 'hill' }, { id: 'dip' },
  { id: 'twin', level: 2, trips: 2 }, { id: 'tunnel', level: 2, trips: 3 }, { id: 'bridge', level: 3, trips: 4 }, { id: 'wave', level: 4, trips: 6 }, { id: 'big', level: 5, trips: 8 },
]);
export type EngineId = 'puffer' | 'diesel' | 'tram';
export const ENGINES: Shelf<EngineId> = shelf('rail-engine', [{ id: 'puffer' }, { id: 'diesel', level: 2, trips: 3 }, { id: 'tram', level: 4, trips: 6 }]);
export type WagonKind = 'tub' | 'flat' | 'slats' | 'round';
export const WAGONS: Shelf<WagonKind> = shelf('rail-wagon', [{ id: 'tub' }, { id: 'round' }, { id: 'flat', level: 3, trips: 4 }, { id: 'slats', level: 3, trips: 4 }]);
export type CargoId = 'apples' | 'hay' | 'logs' | 'bricks' | 'flowers' | 'presents' | 'teddy';
export const CARGO: Shelf<CargoId> = shelf('rail-cargo', [{ id: 'apples' }, { id: 'hay' }, { id: 'logs' }, { id: 'flowers' }, { id: 'bricks', level: 3, trips: 4 }, { id: 'presents', level: 4, trips: 6 }, { id: 'teddy', level: 5, trips: 8 }]);

export interface Wagon {
  color: DyeColor;
  kind: WagonKind;
}
export const sameWagon = (a: Wagon, b: Wagon): boolean => a.color === b.color && a.kind === b.kind;
export interface RailPlan {
  /** Pieces to choose from: four, and three are laid. */
  tray: PieceId[];
  pins: number;
  engine: DyeColor;
  train: Wagon[];
  /** The last wagon is left open in the picture: the pattern tells which. */
  open: boolean;
  /** For each wagon the ones to choose from; exactly one is right. */
  choices: Wagon[][];
  /** What there is to load: one for each wagon. */
  cargo: CargoId[];
}

const WAGON_COLOURS: readonly DyeColor[] = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'];

export function planRail(level: number, rng: Rng, pieces: readonly PieceId[], kinds: readonly WagonKind[], cargo: readonly CargoId[], newest?: PieceId): RailPlan {
  const lv = Math.min(5, Math.max(1, Math.round(level)));
  const first = newest && pieces.includes(newest) ? newest : rng.pick(pieces);
  const others = rng.shuffle(pieces.filter((p) => p !== first));
  const tray = rng.shuffle([first, ...others, first, ...others].slice(0, 4));

  const colours = rng.sample(WAGON_COLOURS, 4);
  const ks = rng.sample(kinds, Math.min(kinds.length, 3));
  const kindAt = (i: number): WagonKind => ks[(lv >= 3 ? i : 0) % ks.length];
  const a: Wagon = { color: colours[0], kind: kindAt(0) };
  const b: Wagon = { color: colours[1], kind: kindAt(1) };
  const c: Wagon = { color: colours[2], kind: kindAt(2) };
  const train = lv === 1 ? [a, b] : lv <= 3 ? [a, b, c] : [a, b, a, b];
  const count = lv === 1 ? 2 : lv >= 5 ? 4 : 3;
  // Later the same colour comes on another wagon too, so both have to be seen.
  const near: Wagon[] = lv >= 3 ? [{ color: a.color, kind: b.kind }, { color: b.color, kind: a.kind }] : [];
  const pool = [a, b, c, ...near, { color: colours[3], kind: a.kind }];
  const choices = train.map((right) => {
    const wrong: Wagon[] = [];
    for (const w of [lv >= 4 && !sameWagon(right, a) ? a : lv >= 4 ? b : pool[0], ...rng.shuffle(pool)]) if (wrong.length < count - 1 && !sameWagon(w, right) && !wrong.some((o) => sameWagon(o, w))) wrong.push(w);
    return rng.shuffle([right, ...wrong]);
  });
  const load = rng.shuffle(cargo);
  return {
    tray,
    pins: lv === 1 ? 2 : 3,
    engine: rng.pick(WAGON_COLOURS.filter((x) => !train.some((w) => w.color === x))),
    train,
    open: lv >= 4,
    choices,
    cargo: lv === 1 ? [] : Array.from({ length: train.length }, (_, i) => load[i % load.length]),
  };
}

/* ================================================================== */
/* The track                                                           */
/* ================================================================== */

/** Three pieces, `w` wide each; the top of the rail lies on `y` where they meet. */
export const TRACK = { x: 134, y: 232, w: 142, count: 3 } as const;
/** A piece's picture is a square of its width, with the rail's ends on this line. */
export const PIECE_LINE = 80;
export const jointX = (i: number): number => TRACK.x + TRACK.w * i;

/** How high the rail runs over its ends, `t` from 0 to 1 along the piece. Both ends lie level at 0. */
export function trackHeight(id: PieceId, t: number): number {
  const u = Math.min(1, Math.max(0, t));
  const hump = (1 - Math.cos(2 * Math.PI * u)) / 2;
  switch (id) {
    case 'hill':
      return 28 * hump;
    case 'big':
      return 36 * hump;
    case 'dip':
      return -18 * hump;
    case 'twin':
      return (13 * (1 - Math.cos(4 * Math.PI * u))) / 2;
    case 'wave':
      return 18 * Math.sin(2 * Math.PI * u) * hump;
    case 'bridge':
      return 20 * Math.sin((Math.PI / 2) * Math.min(1, hump * 1.6));
    default:
      return 0;
  }
}
/** The height of the whole line under a place in the field; level ground on both sides. */
export function lineHeight(pieces: readonly PieceId[], x: number): number {
  const i = Math.floor((x - TRACK.x) / TRACK.w);
  return i < 0 || i >= pieces.length ? 0 : trackHeight(pieces[i], (x - TRACK.x) / TRACK.w - i);
}

export interface Pose extends Point {
  /** Degrees. */
  tilt: number;
}
/** The way over the laid line, measured along the rail so that the wagons keep their distance. */
export function makeWay(pieces: readonly PieceId[], from = -420, to = 1180): (s: number) => Pose {
  const STEP = 4;
  const pts: Array<Point & { s: number }> = [];
  for (let x = from; x <= to; x += STEP) {
    const y = TRACK.y - lineHeight(pieces, x);
    const p = pts[pts.length - 1];
    pts.push({ x, y, s: p ? p.s + Math.hypot(STEP, y - p.y) : 0 });
  }
  // Counted so that `s` is x itself where the line begins.
  const zero = pts.find((p) => p.x >= TRACK.x) ?? pts[0];
  const shift = zero.x - zero.s;
  return (s) => {
    const goal = Math.min(pts[pts.length - 1].s, Math.max(0, s - shift));
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= goal) lo = mid;
      else hi = mid;
    }
    const [p, q] = [pts[lo], pts[hi]];
    const t = (goal - p.s) / Math.max(0.001, q.s - p.s);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, tilt: (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI };
  };
}
/** How long the line is from its beginning to its end, along the rail. */
export function wayLength(pieces: readonly PieceId[]): number {
  let sum = 0;
  let last = 0;
  for (let i = 1; i <= TRACK.w * pieces.length; i += 1) {
    const h = lineHeight(pieces, TRACK.x + Math.min(i, TRACK.w * pieces.length - 0.01));
    sum += Math.hypot(1, h - last);
    last = h;
  }
  return sum;
}

const BALLAST = '#d8cfe6';
const railLine = (id: PieceId, x0: number, x1: number, y: number, d = 0): string => {
  let out = '';
  for (let x = x0; x <= x1; x += 4) out += `${out ? 'L' : 'M'}${x} ${(y + d - trackHeight(id, (x - x0) / (x1 - x0))).toFixed(1)}`;
  return `${out}L${x1} ${y + d}`;
};
const sleepers = (id: PieceId, w: number, y: number): string =>
  Array.from({ length: Math.round(w / 14.2) }, (_, i) => {
    const t = (i + 0.5) / Math.round(w / 14.2);
    const slope = (Math.atan2(trackHeight(id, t - 0.01) - trackHeight(id, t + 0.01), 0.02 * w) * 180) / Math.PI;
    return rect(-3.6, 3, 7.2, 8.4, 2, i % 2 ? '#c39a7c' : '#b98d6e', { transform: `translate(${(t * w).toFixed(1)} ${(y - trackHeight(id, t)).toFixed(1)}) rotate(${slope.toFixed(1)})` });
  }).join('');
const rails = (id: PieceId, w: number, y: number): string => sleepers(id, w, y) + stroke(railLine(id, 0, w, y, 3.4), palette.slateDeep, 4, { 'stroke-linecap': 'butt' }) + stroke(railLine(id, 0, w, y, 2), palette.slateLight, 3.4, { 'stroke-linecap': 'butt' });

/** What a piece is made of, behind the train: 142 x 142 with the rail's ends on PIECE_LINE. */
export function pieceSvg(id: PieceId): string {
  const [w, y] = [TRACK.w, PIECE_LINE];
  const bank = path(`${railLine(id, 0, w, y, 9)}V${y + 26}H0Z`, BALLAST);
  const land = path(`${railLine(id, 0, w, y, 15)}V${y + 34}H0Z`, palette.leaf);
  const body: Record<PieceId, () => string> = {
    flat: () => bank + land + flowers(38, y + 23, 4, 11) + at(104, y + 1, bush('leaf', 9)),
    hill: () => bank + land + path(`M26 ${y + 26}Q46 ${y - 2} 70 ${y - 6}Q56 ${y + 6} 50 ${y + 26}Z`, palette.leafLight) + flowers(92, y + 14, 4, 11),
    big: () => bank + land + path(`M22 ${y + 26}Q42 ${y - 8} 68 ${y - 18}Q54 ${y} 48 ${y + 26}Z`, palette.leafLight) + flowers(88, y + 6, 5, 12) + at(112, y + 26, bush('blossom', 9)),
    twin: () => bank + land + [36, 107].map((x) => path(`M${x - 16} ${y + 25}Q${x - 6} ${y + 4} ${x + 4} ${y + 2}Q${x - 4} ${y + 10} ${x - 4} ${y + 25}Z`, palette.leafLight)).join(''),
    dip: () => bank + land + ellipse(71, y + 40, 46, 8, palette.waterShade) + ellipse(71, y + 39, 43, 6.4, palette.water) + stroke(`M52 ${y + 36}Q60 ${y + 33} 68 ${y + 36}M78 ${y + 39}Q86 ${y + 36} 94 ${y + 39}`, palette.waterLight, 2.2),
    wave: () => bank + land + path(`M14 ${y + 25}Q26 ${y + 2} 44 ${y - 6}Q36 ${y + 8} 34 ${y + 25}Z`, palette.leafLight) + flowers(104, y + 28, 4, 11),
    tunnel: () => rect(18, y - 46, 106, 58, 26, '#8d83ad') + bank + land,
    bridge: () =>
      path(`M0 ${y + 14}H142V${y + 34}H0Z`, palette.leaf) + path(`M10 ${y + 24}Q30 ${y + 16} 71 ${y + 18}T132 ${y + 24}Q110 ${y + 40} 71 ${y + 40}T10 ${y + 24}Z`, palette.waterShade) + path(`M18 ${y + 25}Q40 ${y + 19} 71 ${y + 21}T124 ${y + 25}Q104 ${y + 37} 71 ${y + 37}T18 ${y + 25}Z`, palette.water) + stroke(`M56 ${y + 29}Q64 ${y + 26} 72 ${y + 29}`, palette.waterLight, 2.2) +
      path(`${railLine('bridge', 0, w, y, 7)}V${y + 26}H118A21 24 0 0 0 76 ${y + 26}H66A21 24 0 0 0 24 ${y + 26}H0Z`, '#f3cfa4') + path(`${railLine('bridge', 0, w, y, 7)}V${y + 13}${`L132 ${y + 11}Q116 ${y - 6} 100 ${y - 6}H42Q26 ${y - 6} 10 ${y + 11}`}H0Z`, '#fbe3c4'),
  };
  return svg('0 0 142 142', body[id]() + rails(id, w, y));
}
/** What stands before the train: the hill round a tunnel, the rail of a bridge. Same box; '' when there is none. */
export function pieceFrontSvg(id: PieceId): string {
  const y = PIECE_LINE;
  if (id === 'tunnel')
    return svg(
      '0 0 142 142',
      path(`M22 ${y + 30}V${y - 28}Q30 ${y - 66} 74 ${y - 64}Q116 ${y - 64} 120 ${y - 28}V${y + 30}Z`, palette.leafShade) + path(`M22 ${y + 30}V${y - 28}Q30 ${y - 66} 71 ${y - 66}Q106 ${y - 66} 112 ${y - 26}V${y + 30}Z`, palette.leaf) + path(`M34 ${y - 14}Q36 ${y - 52} 66 ${y - 57}Q48 ${y - 40} 48 ${y - 14}Z`, palette.leafLight) + flowers(78, y - 6, 5, 14) +
        [22, 120].map((x) => rect(x - 7, y - 47, 14, 78, 7, '#cbc3de') + rect(x - 7, y - 47, 9, 77, 4.5, '#e6e1f2') + [-32, -16, 0, 14].map((d) => rect(x - 7, y + d, 14, 2.6, 1.3, '#b7aed0')).join('')).join(''),
    );
  if (id === 'bridge') return svg('0 0 142 142', stroke(railLine('bridge', 0, 142, y, -7), '#e8ad72', 4.6) + [0.13, 0.32, 0.5, 0.68, 0.87].map((t) => stroke(`M${142 * t} ${y - trackHeight('bridge', t) + 4}v-11`, '#e8ad72', 4.6)).join(''));
  return '';
}
/** The whole piece, for its tile. */
export const pieceTileSvg = (id: PieceId): string => svg('0 0 142 142', [pieceSvg(id), pieceFrontSvg(id)].map((m) => m.replace('<svg', '<svg width="142" height="142"')).join(''));
/** An empty place in the line. */
export const gapSvg = (): string => svg('0 0 142 142', rect(6, PIECE_LINE - 4, 130, 26, 9, '#ffffff', { opacity: 0.45 }) + stroke(`M16 ${PIECE_LINE + 9}H126`, '#ffffff', 5, { 'stroke-dasharray': '9 12', opacity: 0.9 }));

/** Level track beyond the three pieces, 460 long: box of 460 x 40 with the rail on y = 6. */
export const sideTrackSvg = (): string => svg('0 0 460 40', rect(0, 12, 460, 28, 0, BALLAST) + rect(0, 21, 460, 19, 0, palette.leaf) + rails('flat', 460, 6));

/** The country the line runs through. The scene's box is '-90 0 874 400'. */
export const railCountrySvg = (): string =>
  svg(
    '-90 0 874 400',
    rect(-90, 0, 874, 260, 0, '#d3ecf7') + cloud(66, 80, 1.1, 0.9) + cloud(616, 62, 0.9, 0.85) + cloud(430, 94, 0.6, 0.7) + path('M-90 172Q30 116 190 158Q330 108 500 154Q640 116 784 160V260H-90Z', palette.hillFar) + path('M-90 196Q100 154 300 182Q520 152 784 188V262H-90Z', palette.hillFarLight) +
      at(-44, 226, coneTree('teal'), 1.3) + at(4, 228, roundTree('leaf'), 1.2) + at(48, 226, coneTree('leaf'), 1) + at(664, 228, roundTree('blossom'), 1.3) + at(716, 226, coneTree('teal'), 1.3) + at(618, 228, bush('teal', 14)) +
      path('M-90 220Q200 206 400 216T784 214V400H-90Z', palette.meadowA) + path('M-90 256Q160 250 400 258T784 254V400H-90Z', palette.meadowB) + path('M-90 356Q200 340 420 354T784 346V400H-90Z', palette.meadowC) + flowers(620, 330, 5, 20) + flowers(40, 330, 4, 16),
  );

/** The station: a platform behind the track. Same box. */
export const stationSvg = (): string => {
  const roof = '#f1837e';
  return svg(
    '-90 0 874 400',
    rect(-90, 0, 874, 260, 0, '#d3ecf7') + cloud(66, 84, 1.1, 0.9) + path('M-90 176Q60 126 240 160Q420 118 560 158Q680 130 784 166V262H-90Z', palette.hillFar) + at(-34, 226, roundTree('leaf'), 1.4) + at(28, 226, coneTree('teal'), 1.2) + at(662, 226, coneTree('teal'), 1.3) + at(720, 226, roundTree('leaf'), 1.4) + path('M-90 214Q200 204 784 212V400H-90Z', palette.meadowA) + rect(-90, 226, 874, 180, 0, palette.meadowB) +
      rect(126, 206, 446, 24, 6, '#d9cdbd') + rect(126, 203, 446, 13, 6, '#f3e6d2') + [156, 542].map((x) => rect(x, 126, 6, 80, 3, palette.slate)).join('') + rect(132, 121, 440, 13, 6.5, dyeDeep('red')) + rect(132, 117, 440, 13, 6.5, roof) + Array.from({ length: 11 }, (_, i) => path(`M${134 + i * 40} 128h36v6a18 9 0 0 1 -36 0Z`, i % 2 ? '#fffaf2' : roof)).join('') + rect(-90, 262, 874, 160, 0, palette.meadowC),
  );
};

/** Where the front of a train of `long` comes to rest: near the middle, and out of a tunnel as far as that goes, the engine first of all. */
export function restAt(pieces: readonly PieceId[], long: number, cars: number): number {
  const way = makeWay(pieces);
  const over = wayLength(pieces);
  const middle = TRACK.x + over / 2 + long / 2;
  const inside = (s: number): boolean => {
    const i = Math.floor((way(s).x - TRACK.x) / TRACK.w);
    const t = (way(s).x - TRACK.x) / TRACK.w - i;
    return pieces[i] === 'tunnel' && t > 0.06 && t < 0.94;
  };
  let best = middle;
  let least = Infinity;
  for (let s = TRACK.x + long; s <= TRACK.x + over + 4; s += 6) {
    let cost = Math.abs(s - middle) / 400;
    for (let i = 0; i < cars; i += 1) if (inside(s - ((i + 0.5) * long) / cars)) cost += i ? 1 : 6;
    if (cost < least) [least, best] = [cost, s];
  }
  return best;
}

/* ================================================================== */
/* The train                                                           */
/* ================================================================== */

/** Every car is 100 x 84 with the rail under y = 80, and couples at x = 2 and x = 98. */
export const CAR = { w: 100, h: 84, rail: 80 } as const;
const wheel = (x: number, r = 11, hub: string = palette.rim): string => circle(x, 79 - r, r, palette.tyre) + circle(x, 79 - r, r * 0.52, hub) + circle(x, 79 - r, r * 0.18, palette.slateDeep);
const coupling = (left: boolean, right: boolean): string => (left ? rect(-1, 60, 14, 5.6, 2.8, palette.slate) : '') + (right ? rect(87, 60, 14, 5.6, 2.8, palette.slate) : '');
const face = (x: number, y: number): string => ellipse(x - 7, y, 3.8, 5, palette.eye) + ellipse(x + 7, y, 3.8, 5, palette.eye) + circle(x - 5.6, y - 1.8, 1.4, palette.eyeShine) + circle(x + 8.4, y - 1.8, 1.4, palette.eyeShine);

export function engineSvg(id: EngineId, c: DyeColor): string {
  const [m, d, l] = [DYE[c], dyeDeep(c), dyeLight(c)];
  const body: Record<EngineId, () => string> = {
    puffer: () =>
      rect(6, 56, 88, 11, 5, palette.slate) + rect(8, 14, 38, 46, 8, d) + rect(8, 12, 38, 44, 8, m) + rect(3, 6, 48, 10, 5, d) + rect(3, 4, 48, 10, 5, l) + rect(14, 20, 26, 20, 6, palette.glassLight) + face(27, 30) + rect(42, 32, 46, 28, 13, d) + rect(42, 30, 46, 27, 13, m) + rect(48, 34, 30, 4.4, 2.2, l) + rect(68, 10, 12, 22, 3, palette.slate) + rect(64, 6, 20, 8, 4, palette.slateDeep) + ellipse(56, 29, 6, 5, palette.gold) + circle(88, 43, 6, palette.gold) + circle(87, 42, 3, '#fffbe0') +
      wheel(24, 14, l) + wheel(56, 11, l) + wheel(80, 11, l) + rect(22, 64, 38, 4.4, 2.2, palette.slateLight),
    diesel: () =>
      rect(4, 58, 92, 10, 5, palette.slate) + path('M6 60V22Q6 12 16 12H64Q78 12 86 26L94 44Q96 60 88 60Z', d) + path('M6 57V20Q6 10 16 10H64Q78 10 86 24L94 42Q95 57 88 57Z', m) + rect(8, 42, 85, 7, 0, '#fffaf2') + path('M56 18H66Q74 18 79 28L83 37H56Z', palette.glassLight) + face(68, 29) + rect(14, 18, 34, 5, 2.5, l) + rect(14, 27, 34, 4, 2, d) + rect(14, 34, 34, 4, 2, d) + circle(90, 52, 4.6, palette.gold) + rect(20, 4, 14, 8, 3, palette.slate) + wheel(20, 11, l) + wheel(44, 11, l) + wheel(78, 11, l),
    tram: () =>
      stroke('M38 12L48 1H62', palette.slate, 3.6) + rect(4, 58, 92, 9, 4.5, palette.slate) + rect(6, 14, 88, 48, 14, d) + rect(6, 11, 88, 48, 14, m) + rect(6, 44, 88, 6, 0, '#fffaf2') + rect(14, 19, 18, 18, 5, palette.glassLight) + rect(36, 19, 18, 18, 5, palette.glassLight) + rect(60, 17, 28, 23, 7, palette.glassLight) + face(75, 28) + rect(18, 13, 60, 3.4, 1.7, l) + circle(90, 53, 4, palette.gold) + wheel(24, 11, l) + wheel(76, 11, l),
  };
  return svg('0 0 100 84', coupling(true, false) + body[id]());
}

export function wagonSvg(w: Wagon, cargo?: CargoId, bare = false): string {
  const [m, d, l] = [DYE[w.color], dyeDeep(w.color), dyeLight(w.color)];
  const body: Record<WagonKind, () => string> = {
    tub: () => soft('M10 36H90L84 60H16Z', d, 6) + soft('M10 34H90L85 56H15Z', m, 6) + rect(5, 30, 90, 8, 4, l) + [32, 50, 68].map((x) => rect(x - 2, 40, 4, 15, 2, d, { opacity: 0.55 })).join(''),
    round: () => path('M8 34H92Q90 64 66 64H34Q10 64 8 34Z', d) + path('M8 32H92Q90 60 66 60H34Q10 60 8 32Z', m) + rect(4, 28, 92, 9, 4.5, l) + [28, 50, 72].map((x) => circle(x, 47, 4.6, l)).join(''),
    flat: () => rect(6, 50, 88, 13, 5, d) + rect(6, 48, 88, 11, 5, m) + rect(10, 50, 60, 3, 1.5, l) + [12, 84].map((x) => rect(x - 1, 27, 6, 26, 3, d) + rect(x - 1, 26, 6, 25, 3, l)).join(''),
    slats: () => rect(8, 31, 84, 32, 5, mix(d, '#4a4466', 0.15)) + [31, 41, 51].map((y) => rect(6, y, 88, 7.6, 3.4, m) + rect(9, y + 1, 50, 2, 1, l)).join('') + [10, 47, 84].map((x) => rect(x, 28, 6.4, 35, 3, l)).join(''),
  };
  const low = w.kind === 'flat' ? 50 : 34;
  return svg('0 0 100 84', (bare ? '' : coupling(true, true)) + rect(12, 58, 76, 9, 4.5, palette.slate) + (cargo ? at(50, low, cargoArt(cargo), 1) : '') + body[w.kind]() + wheel(27) + wheel(73));
}

/** Standing on (0, 0), up to 72 wide and 34 high. */
function cargoArt(id: CargoId): string {
  const body: Record<CargoId, () => string> = {
    apples: () => [[-24, 0], [-8, 0], [8, 0], [24, 0], [-16, -11], [0, -12], [16, -11], [0, -23]].map(([x, y], i) => circle(x, y - 4, 9, i % 3 ? '#ef7d77' : '#a5d66f') + ellipse(x - 3, y - 7, 2.6, 2, '#ffffff', { opacity: 0.6 }) + stroke(`M${x} ${y - 12}q1 -4 3 -5`, '#a97f63', 1.8)).join(''),
    hay: () => rect(-31, -26, 62, 32, 9, '#e0b354') + rect(-31, -28, 62, 31, 9, '#f8d77e') + stroke('M-22 -18H-6M4 -20H20M-14 -8H8M14 -9H24', '#e0b354', 2.8) + rect(-15, -28, 5, 32, 2, '#f1837e') + rect(11, -28, 5, 32, 2, '#f1837e'),
    logs: () => [[-20, -5], [0, -5], [20, -5], [-10, -19], [10, -19]].map(([x, y]) => circle(x, y, 10.5, '#b98d6e') + circle(x, y - 0.6, 8, '#ecd0b2') + circle(x, y - 0.6, 3.6, '#d9b18c')).join(''),
    flowers: () => rect(-28, -10, 56, 16, 5, palette.leafShade) + ([[-22, '#f79ac0'], [-8, '#ffd65e'], [7, '#b99aee'], [21, '#f79ac0']] as const).map(([x, c], i) => { const y = i % 2 ? -23 : -17; return stroke(`M${x} -4V${y}`, palette.leafShade, 3) + [0, 72, 144, 216, 288].map((a) => circle(x, y - 5, 4.4, c, { transform: `rotate(${a} ${x} ${y})` })).join('') + circle(x, y, 3, '#fffaf2'); }).join(''),
    bricks: () => [[-31, -10], [-10, -10], [11, -10], [-20, -22], [1, -22]].map(([x, y], i) => rect(x, y + 1.6, 20, 11, 2.6, '#d87f70') + rect(x, y, 20, 10.4, 2.6, i % 2 ? '#f0a08e' : '#f5b3a2')).join(''),
    presents: () => ([[-30, 26, 28, '#6fb4ee', '#fff0b8'], [0, 20, 30, '#f79ac0', '#ffffff']] as const).map(([X, H, W, c, r]) => { return rect(X, -H, W, H + 6, 4, c) + rect(X + W / 2 - 2.6, -H, 5.2, H + 6, 0, r) + stroke(`M${X + W / 2} ${-H}q-9 -9 -9 -2t9 2q9 -9 9 -2t-9 2`, r, 3); }).join(''),
    teddy: () => [-9, 9].map((x) => circle(x, -28, 5.6, '#c79a78')).join('') + ellipse(0, -2, 15, 12, '#d6ab84') + circle(0, -19, 13, '#d6ab84') + ellipse(0, -15, 6, 4.4, '#ecd0b2') + ellipse(-5, -21, 1.9, 2.5, palette.eye) + ellipse(5, -21, 1.9, 2.5, palette.eye) + ellipse(0, -16.500, 2.2, 1.6, '#7a5f6e') + soft('M0 -6L-9 -10V-2ZM0 -6L9 -10V-2Z', '#6fb4ee', 2),
  };
  return body[id]();
}
export const cargoSvg = (id: CargoId): string => svg('-40 -44 80 60', cargoArt(id));

/** The picture of the train to couple: `w` = 58 for each car, 50 high. The open wagon is only an outline. */
export function orderSvg(engine: EngineId, c: DyeColor, train: readonly Wagon[], open: boolean): string {
  const k = 0.56;
  const one = 58;
  const cars = [...train].reverse().map((w, i) => {
    const x = 8 + i * one;
    return open && i === 0 ? rect(x + 3, 13, 50, 26, 8, 'none', { stroke: '#a79fc4', 'stroke-width': 3, 'stroke-dasharray': '6 6' }) + [17, 39].map((dx) => circle(x + dx, 43, 5, '#cbc3de')).join('') : inner(wagonSvg(w), x, 2, k);
  });
  const w = 16 + one * (train.length + 1);
  return svg(`0 0 ${w} 56`, rect(0, 3, w, 53, 17, '#dccfbc') + rect(0, 0, w, 53, 17, '#fffaf2') + cars.join('') + inner(engineSvg(engine, c), 8 + one * train.length, 2, k));
}
const inner = (markup: string, x: number, y: number, k: number): string => markup.replace('<svg', `<svg x="${x}" y="${y}" width="${CAR.w * k}" height="${CAR.h * k}"`);

export const puffSvg = (): string => svg('0 0 40 40', circle(14, 24, 11, '#ffffff') + circle(26, 22, 12, '#ffffff') + circle(20, 14, 10, '#ffffff'));

/* ---------- Kept on the lawn ---------- */

export const railStyle = (engine: EngineId, pieces: readonly PieceId[], wagons: number): string => `${engine}.${pieces.join('-')}.${wagons}`;
/** The line with a small train on it, 340 x 226 and standing on y = 216; null when the save says nothing we know. */
export function lawnRailSvg(style: string, f: Fabric, second: DyeColor): string | null {
  const [e, p = '', n = '2'] = style.split('.');
  const engine = ENGINES.items.find((x) => x.id === e)?.id;
  const pieces = p.split('-').map((id) => PIECES.items.find((x) => x.id === id)?.id);
  if (!engine || pieces.length !== TRACK.count || pieces.some((x) => !x)) return null;
  // Small on the lawn, so only two of the pieces (those that are not flat, and no tunnel to hide the train, if it can be) and a bigger train.
  const plain = (id: PieceId): number => (id === 'flat' ? 1 : id === 'tunnel' ? 2 : 0);
  const keep = (pieces as PieceId[]).map((id, at) => ({ id, at })).sort((a, b) => plain(a.id) - plain(b.id)).slice(0, 2).sort((a, b) => a.at - b.at);
  const line = keep.map((k) => k.id);
  const way = makeWay(line);
  const count = Math.min(2, Math.max(1, Number(n) || 2));
  const size = 0.74;
  const head = restAt(line, (count + 1) * CAR.w * size, count + 1);
  const cars = Array.from({ length: count + 1 }, (_, i) => {
    const at = way(head - (i + 0.5) * CAR.w * size);
    const art = i === 0 ? engineSvg(engine, f.color) : wagonSvg({ color: i % 2 ? f.accent : second, kind: 'tub' });
    return group(null, inner(art, (-CAR.w * size) / 2, -CAR.rail * size, size), { transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${at.tilt.toFixed(1)})` });
  });
  const layer = (draw: (id: PieceId) => string): string => line.map((id, i) => draw(id).replace('<svg', `<svg x="${jointX(i)}" y="${TRACK.y - PIECE_LINE}" width="142" height="142"`)).join('');
  const k = 340 / (TRACK.w * line.length);
  return svg('0 0 340 226', shadow(170, 216, 166, 6, 0.12) + group(null, layer(pieceSvg) + cars.join('') + layer(pieceFrontSvg), { transform: `translate(${(-TRACK.x * k).toFixed(2)} ${(174 - TRACK.y * k).toFixed(2)}) scale(${k.toFixed(4)})` }));
}
export const flagIcon = (): string => svg('0 0 60 60', rect(15, 8, 6, 46, 3, palette.wood) + soft('M21 11H50L43 22L50 33H21Z', '#5fbd84', 5) + soft(starPath(34, 22, 6), '#fff6d8', 2));
