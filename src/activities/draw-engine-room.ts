/**
 * The engine room of a city tram: which jobs it needs today, and every
 * drawing of it. Pure.
 *
 * Four things to work on: gears that wake one after the other, pipes to turn
 * until they join up, valves that bring a needle home, levers that light the
 * lamps. A visit has 2, 3, 3, 4, 4 of them, each a size bigger as it grows.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, circle, cloud, crescent, ellipse, group, mix, n, path, rect, roundTree, shadow, soft, stroke, svg } from '../art/toy';
import { shelf } from '../core/supplies';
import type { Rng } from '../core/rng';
import type { DyeColor, Level } from '../core/types';
import { STAGE_VIEWBOX, type Rect } from '../world/layout';
import { faceMarkup, inkFor, nest, riderHead, RIDERS, smiling, toneOf, type Rider } from './draw-big-fix';

/* ---------- The plan ---------- */

export type Module = 'gears' | 'pipes' | 'valves' | 'levers';
export const MODULES = shelf<Module>('engine-job', [{ id: 'gears' }, { id: 'pipes' }, { id: 'levers' }, { id: 'valves', level: 2, trips: 2 }]);
export type Vehicle = 'tram' | 'metro' | 'double' | 'monorail';
export const VEHICLES = shelf<Vehicle>('engine-vehicle', [{ id: 'tram' }, { id: 'metro' }, { id: 'double', level: 3, trips: 4 }, { id: 'monorail', level: 4, trips: 6 }]);
const COLOURS: readonly DyeColor[] = ['red', 'green', 'blue', 'orange', 'purple', 'aqua'];
const BRIGHT: readonly DyeColor[] = ['red', 'yellow', 'aqua', 'green', 'pink', 'orange'];

export interface Spot {
  x: number;
  y: number;
}
export interface Gear extends Spot {
  teeth: number;
  /** Where its first tooth points (radians), so that the teeth mesh. */
  turn: number;
  colour: DyeColor;
}
export interface PipeTile {
  col: number;
  row: number;
  kind: 'straight' | 'elbow';
  /** Its turn (quarters) when it is right: a straight one lies along (0) or stands (1); an elbow joins left and top at 0, clockwise from there. */
  right: number;
  /** Quarter turns it still needs. */
  needs: number;
}
export interface PipePlan {
  cols: number;
  tiles: PipeTile[];
  from: number;
  to: number;
}
export interface EnginePlan {
  modules: Module[];
  colour: DyeColor;
  gears: Gear[];
  gearTray: number[];
  pipes: PipePlan;
  valves: DyeColor[];
  levers: DyeColor[];
  riders: Rider[];
}
export const MODULE_COUNT: Record<Level, number> = { 1: 2, 2: 3, 3: 3, 4: 4, 5: 4 };
export const GEAR_COUNT: Record<Level, number> = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 4 };
export const VALVE_COUNT: Record<Level, number> = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 4 };
export const LEVER_COUNT: Record<Level, number> = { 1: 2, 2: 3, 3: 3, 4: 4, 5: 4 };
export const RIDER_COUNT: Record<Level, number> = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 4 };

export function planEngine(level: Level, rng: Rng, lead: Module, reach: readonly Module[]): EnginePlan {
  const rest = rng.shuffle(reach.filter((m) => m !== lead)).slice(0, MODULE_COUNT[level] - 1);
  const gears = planGears(GEAR_COUNT[level], rng);
  return {
    modules: [lead, ...rest],
    colour: rng.pick(COLOURS),
    gears,
    gearTray: rng.shuffle(gears.slice(1, -1).map((_, i) => i)),
    pipes: planPipes(level, rng),
    valves: rng.shuffle(BRIGHT).slice(0, VALVE_COUNT[level]),
    levers: rng.shuffle(BRIGHT).slice(0, LEVER_COUNT[level]),
    riders: rng.shuffle(RIDERS).slice(0, RIDER_COUNT[level]),
  };
}

/** Units of radius for one tooth: gears of any size mesh. */
export const PER_TOOTH = 3.3;
export const radius = (teeth: number): number => teeth * PER_TOOTH;
/** The motor's gear, `count` loose ones and the wheel's gear, touching in a row along the board. */
export function planGears(count: number, rng: Rng): Gear[] {
  const ends = count === 2 ? 12 : 9;
  const loose = rng.shuffle(count === 2 ? [15, 12] : count === 3 ? [14, 11, 12] : [13, 9, 12, 10]);
  const teeth = [ends, ...loose, ends];
  const gaps = teeth.slice(1).map((t, i) => radius(t) + radius(teeth[i]));
  const total = gaps.reduce((a, b) => a + b, 0);
  const span = Math.min(total, 334);
  const lean = Math.acos(span / total);
  const colours = rng.shuffle(BRIGHT);
  const out: Gear[] = [{ x: 347 - span / 2, y: 194 + (lean ? 10 : 0), teeth: teeth[0], turn: 0, colour: 'silver' }];
  for (let i = 1; i < teeth.length; i += 1) {
    const a = out[i - 1];
    const up = i % 2 ? -lean : lean;
    const [ta, tb] = [teeth[i - 1], teeth[i]];
    // A tooth of one stands in a gap of the next.
    const f = (((up - a.turn) * ta) / (2 * Math.PI)) % 1;
    out.push({
      x: a.x + gaps[i - 1] * Math.cos(up),
      y: a.y + gaps[i - 1] * Math.sin(up),
      teeth: tb,
      turn: up + Math.PI + ((f + 0.5) * 2 * Math.PI) / tb,
      colour: i === teeth.length - 1 ? 'gold' : colours[i - 1],
    });
  }
  return out;
}

/** A pipe from the left edge to the right one through a board of two rows. Every tile needs at least one turn. */
export function planPipes(level: Level, rng: Rng): PipePlan {
  const cols = level === 1 ? 3 : 4;
  const climbs = level <= 2 ? 1 : level <= 4 ? 2 : 3;
  const where = new Set(rng.shuffle(Array.from({ length: cols }, (_, i) => i)).slice(0, climbs));
  let r = rng.int(0, 1);
  const from = r;
  const tiles: PipeTile[] = [];
  for (let c = 0; c < cols; c += 1) {
    if (!where.has(c)) {
      tiles.push({ col: c, row: r, kind: 'straight', right: 0, needs: 1 });
      continue;
    }
    const down = r === 0;
    // In from the left, then down or up; then from there out to the right.
    tiles.push({ col: c, row: r, kind: 'elbow', right: down ? 3 : 0, needs: rng.int(1, 2) });
    r = 1 - r;
    tiles.push({ col: c, row: r, kind: 'elbow', right: down ? 1 : 2, needs: rng.int(1, 2) });
  }
  return { cols, tiles, from, to: r };
}
/** Which sides a tile opens to after `turns` quarters: left, top, right, bottom. */
export function opens(kind: PipeTile['kind'], turns: number): Set<'l' | 't' | 'r' | 'b'> {
  const round = ['l', 't', 'r', 'b'] as const;
  const base = kind === 'straight' ? [0, 2] : [0, 1];
  return new Set(base.map((i) => round[(((i + turns) % 4) + 4) % 4]));
}

/* ---------- Layout ---------- */

export const CARD: Rect = { x: 138, y: 122, w: 418, h: 246 };
export const TRAY_Y = 280;
export const spread = (count: number, i: number, wide = 128): number => 347 + (i - (count - 1) / 2) * (count === 4 ? 102 : wide);
export const TILE = 84;
export const pipeRect = (cols: number, col: number, row: number): Rect => ({ x: 347 + (col - (cols - 1) / 2) * 102 - 42, y: row === 0 ? 144 : 246, w: TILE, h: TILE });

/* ---------- The boards ---------- */

const S = palette.slate;
const SL = palette.slateLight;
const SD = palette.slateDeep;
const root = (body: string): string => svg(`${CARD.x} ${CARD.y} ${CARD.w} ${CARD.h}`, body);
const rivets = (): string => [152, 542].flatMap((x) => [136, 352].map((y) => circle(x, y + 1, 4.4, '#c3bcd8') + circle(x, y, 4, '#f3effa'))).join('');

/** The wall of the engine room, with a band in the tram's colour. */
const wall = (c: DyeColor): string => rect(138, 122, 418, 246, 0, '#dcd6ec') + rect(138, 122, 418, 246, 0, mix(DYE[c], '#ffffff', 0.55), { opacity: 0.35 }) + rect(138, 122, 418, 7, 0, DYE[c]) + rivets();

export function gearBoard(p: EnginePlan): string {
  const [a, b] = [p.gears[0], p.gears[p.gears.length - 1]];
  return root(
    wall(p.colour) + rect(150, 134, 394, 126, 22, '#8f88b0') + rect(150, 137, 394, 123, 22, '#a49dc4') +
      // the motor and the axle that goes to the wheels
      rect(138, a.y - 20, a.x - 138, 40, 10, SD) + rect(138, a.y - 22, a.x - 138, 38, 10, DYE.red) + rect(138, a.y - 17, Math.max(0, a.x - 150), 7, 3.5, dyeLight('red')) +
      rect(b.x, b.y - 9, 556 - b.x, 18, 5, SD) + rect(b.x, b.y - 9, 556 - b.x, 9, 4, SL) +
      p.gears.slice(1, -1).map((g) => circle(g.x, g.y, radius(g.teeth) - 1, '#7e769f', { opacity: 0.55 }) + circle(g.x, g.y + 1.4, 9, SD) + circle(g.x, g.y, 8.4, SL)).join('') +
      rect(138, 270, 418, 100, 0, '#e6c49c') + rect(138, 270, 418, 8, 0, '#f4dcbb') + rect(138, 356, 418, 14, 0, '#cfa77c'),
  );
}
/** A gear in a box of 52 round its middle; `turn` is part of the picture. */
export function gearSvg(teeth: number, c: DyeColor, turn = 0): string {
  const r = radius(teeth);
  let ring = '';
  for (let i = 0; i < teeth; i += 1) ring += `<g transform="rotate(${n((i * 360) / teeth)})">${path(`M${n(r - 6)} -6.2L${n(r + 3.6)} -3.3Q${n(r + 4.6)} 0 ${n(r + 3.6)} 3.3L${n(r - 6)} 6.2Z`, dyeDeep(c))}</g>`;
  const holes = r > 32 ? [0, 72, 144, 216, 288].map((d) => circle(r * 0.5 * Math.cos((d * Math.PI) / 180), r * 0.5 * Math.sin((d * Math.PI) / 180), r * 0.14, dyeDeep(c))).join('') : '';
  return svg('-54 -54 108 108', `<g transform="rotate(${n((turn * 180) / Math.PI)})">${ring}${circle(0, 0, r - 3, dyeDeep(c))}${circle(0, 0, r - 5.4, DYE[c])}${holes}${circle(0, 0, r * 0.24, '#fffaf0')}${circle(r * 0.72, 0, 2.6, '#ffffff', { opacity: 0.8 })}</g>` + path(crescent(0, 0, r - 6, 175, 285, 1.35), '#ffffff', { opacity: 0.3 }));
}

const PIPE = { edge: '#8f88b0', main: '#c5bedb', light: '#ece8f6' } as const;
/** Along the pipe: a dark edge, the pipe, a light. */
const tube = (d: string, w = 30): string => stroke(d, PIPE.edge, w, { 'stroke-linecap': 'butt' }) + stroke(d, PIPE.main, w - 6, { 'stroke-linecap': 'butt' }) + stroke(d, PIPE.light, 5, { 'stroke-linecap': 'butt', opacity: 0.8 });
const TILE_D = { straight: 'M-42 0H42', elbow: 'M-42 0H-14Q0 0 0 -14V-42' } as const;
export const FLOW = '#6fc9ee';
/** The turning picture of a tile, round (0, 0). `flow`: what runs through it. */
export const pipeSvg = (kind: PipeTile['kind'], flow = false): string =>
  svg('-42 -42 84 84', flow ? stroke(TILE_D[kind], FLOW, 18, { 'stroke-linecap': 'butt' }) + stroke(TILE_D[kind], '#d3f1fc', 4, { 'stroke-linecap': 'butt', 'stroke-dasharray': '10 9' }) : tube(TILE_D[kind]) + (kind === 'straight' ? [-33, 33].map((x) => rect(x - 5, -18, 10, 36, 4, PIPE.edge) + rect(x - 5, -18, 5, 36, 2.5, PIPE.light)).join('') : rect(-38, -18, 10, 36, 4, PIPE.edge) + rect(-38, -18, 5, 36, 2.5, PIPE.light) + rect(-18, -38, 36, 10, 4, PIPE.edge) + rect(-18, -38, 36, 5, 2.5, PIPE.light)));
export const plateSvg = (joined = false): string => svg('-42 -42 84 84', rect(-42, -40, 84, 82, 18, '#a49dc4') + rect(-42, -42, 84, 81, 18, joined ? '#fff3cf' : '#fffaf0'));
/** The joints between the tiles, in and out, and the closed plates. */
export function pipeBoard(p: EnginePlan): string {
  const { cols, tiles, from, to } = p.pipes;
  const c = (col: number, row: number): Spot => {
    const r = pipeRect(cols, col, row);
    return { x: r.x + 42, y: r.y + 42 };
  };
  let joints = '';
  tiles.forEach((t, i) => {
    const next = tiles[i + 1];
    if (!next) return;
    const [a, b] = [c(t.col, t.row), c(next.col, next.row)];
    joints += tube(`M${a.x} ${a.y}L${b.x} ${b.y}`);
  });
  const [s, e] = [c(0, from), c(cols - 1, to)];
  let closed = '';
  for (let col = 0; col < cols; col += 1) for (const row of [0, 1]) {
    if (tiles.some((t) => t.col === col && t.row === row)) continue;
    const m = c(col, row);
    closed += rect(m.x - 38, m.y - 36, 76, 76, 16, '#a49dc4') + rect(m.x - 38, m.y - 38, 76, 75, 16, '#c9c2de') + [-26, 26].flatMap((x) => [-26, 25].map((y) => circle(m.x + x, m.y + y, 4, '#eeeaf7'))).join('') + [-10, 0, 10].map((x) => rect(m.x + x - 2, m.y - 15, 4, 30, 2, '#a49dc4')).join('');
  }
  return root(wall(p.colour) + closed + joints + tube(`M130 ${s.y}H${s.x}`) + tube(`M${e.x} ${e.y}H566`));
}
/** The way through as a line, for the flow between the tiles (root units). */
export function joint(p: PipePlan, i: number): { a: Spot; b: Spot } {
  const c = (t: PipeTile): Spot => {
    const r = pipeRect(p.cols, t.col, t.row);
    return { x: r.x + 42, y: r.y + 42 };
  };
  const a = i < 0 ? { x: 130, y: c(p.tiles[0]).y } : c(p.tiles[i]);
  const b = i + 1 < p.tiles.length ? c(p.tiles[i + 1]) : { x: 566, y: c(p.tiles[p.tiles.length - 1]).y };
  return { a, b };
}
export const flowLine = (a: Spot, b: Spot): string => root(stroke(`M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}`, FLOW, 18, { 'stroke-linecap': 'butt' }));

export function valveBoard(p: EnginePlan): string {
  const xs = p.valves.map((_, i) => spread(p.valves.length, i));
  return root(wall(p.colour) + tube('M130 318H566', 26) + xs.map((x) => tube(`M${x} 318V180`, 22)).join('') + xs.map((x) => circle(x, 182, 43, SD) + circle(x, 179, 43, S) + circle(x, 179, 35, '#fffaf0') + stroke(`M${n(x - 23)} 194A28 28 0 0 1 ${n(x + 6)} 152`, '#e3dcf0', 8) + stroke(`M${n(x + 14)} 155A28 28 0 0 1 ${n(x + 27)} 182`, '#8fd3a0', 9)).join(''));
}
export const needleSvg = (): string => svg('-36 -36 72 72', soft('M-3.4 4L0 -25L3.4 4Z', '#e0686f', 3) + circle(0, 0, 7, SD) + circle(-1.6, -1.8, 2.2, SL));
export const valveSvg = (c: DyeColor): string =>
  svg('-44 -44 88 88', [0, 60, 120].map((d) => rect(-37, -6, 74, 12, 6, dyeDeep(c), { transform: `rotate(${d})` })).join('') + circle(0, 2, 34, 'none', { stroke: dyeDeep(c), 'stroke-width': 13 }) + circle(0, 0, 34, 'none', { stroke: DYE[c], 'stroke-width': 12 }) + [0, 60, 120, 180, 240, 300].map((d) => circle(36 * Math.cos((d * Math.PI) / 180), 36 * Math.sin((d * Math.PI) / 180), 6.4, dyeLight(c))).join('') + circle(0, 1, 11, SD) + circle(0, 0, 11, '#fffaf0'));

export function leverBoard(p: EnginePlan): string {
  const xs = p.levers.map((_, i) => spread(p.levers.length, i, 118));
  return root(wall(p.colour) + rect(150, 136, 394, 58, 20, '#8f88b0') + rect(150, 139, 394, 55, 20, '#a49dc4') + rect(150, 206, 394, 150, 20, '#a49dc4') + rect(150, 206, 394, 146, 20, '#fffaf0') + xs.map((x) => rect(x - 11, 224, 22, 112, 11, '#716a94') + rect(x - 11, 224, 22, 8, 4, '#5f5982')).join(''));
}
export const knobSvg = (c: DyeColor): string => svg('0 0 80 52', rect(6, 12, 68, 38, 18, dyeDeep(c)) + rect(6, 5, 68, 38, 18, DYE[c]) + rect(18, 10, 34, 7, 3.5, dyeLight(c)) + rect(28, 26, 24, 4, 2, dyeDeep(c), { opacity: 0.6 }));
export const lampSvg = (c: DyeColor, on: boolean): string => svg('-28 -28 56 56', (on ? circle(0, 0, 27, dyeLight(c), { opacity: 0.6 }) : '') + circle(0, 2, 19, SD) + circle(0, 0, 19, on ? DYE[c] : '#c9c3dc') + ellipse(-6, -7, 6, 4, '#ffffff', { opacity: on ? 0.95 : 0.55 }) + (on ? circle(3, 4, 7, dyeLight(c), { opacity: 0.8 }) : ''));

/** The handle that makes it go: it slides along a slot to the right. */
export const slotSvg = (): string => svg('0 0 260 60', rect(0, 6, 260, 54, 27, SD) + rect(0, 0, 260, 54, 27, S) + rect(16, 14, 228, 26, 13, '#5f5982') + [70, 130, 190].map((x) => path(`M${x - 6} 19L${x + 4} 27L${x - 6} 35`, 'none', { stroke: '#8d86ae', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })).join(''));
export const gripSvg = (c: DyeColor): string => svg('0 0 84 84', rect(34, 34, 16, 40, 7, SD) + circle(42, 34, 30, dyeDeep(c)) + circle(42, 30, 30, DYE[c]) + ellipse(32, 18, 11, 7, dyeLight(c)) + soft('M34 22L48 30L34 38Z', '#fffaf0', 6));

/* ---------- The trams ---------- */

export const VEHICLE = { w: 300, h: 150, ground: 140 } as const;
/** Windows for the riders: x of their middles, y of the top edge. */
const WINDOWS: Record<Vehicle, { xs: readonly number[]; y: number }> = { tram: { xs: [46, 92, 138, 184], y: 44 }, metro: { xs: [40, 84, 128, 172], y: 50 }, double: { xs: [58, 104, 150, 196], y: 20 }, monorail: { xs: [62, 106, 150, 194], y: 50 } };
/** A small bogie wheel; it turns under `.is-rolling`. */
const wheel = (x: number, r = 13): string => circle(x, 126, r, palette.tyre) + group('rh-wheel', circle(x, 126, r * 1.02, '#ffffff', { opacity: 0 }) + circle(x, 126, r * 0.6, palette.rim) + [0, 120, 240].map((d) => circle(x + r * 0.33 * Math.cos((d * Math.PI) / 180), 126 + r * 0.33 * Math.sin((d * Math.PI) / 180), r * 0.12, S)).join('')) ;

export function vehicleSvg(v: Vehicle, c: DyeColor, riders: readonly Rider[] = [], lit = false, viewBox = `0 0 ${VEHICLE.w} ${VEHICLE.h}`): string {
  const t = toneOf(c);
  const W = WINDOWS[v];
  const glass = lit ? palette.windowLit : palette.glass;
  const shine = lit ? palette.windowLitCore : palette.glassLight;
  const panes = W.xs.map((x, i) => rect(x - 20, W.y - 3, 40, 40, 11, '#fffaf0') + rect(x - 17, W.y, 34, 34, 9, glass) + path(`M${x - 17} ${W.y + 22}V${W.y + 9}Q${x - 17} ${W.y} ${x - 8} ${W.y}H${x + 7}Z`, shine) + (riders[i] ? nest(riderHead(riders[i]).replace('0 0 60 60', '3 3 54 54'), x - 17, W.y, 34, 34).replace('overflow="visible"', 'overflow="hidden" style="overflow:hidden"') : '')).join('');
  let body = '';
  const fx = v === 'double' ? 246 : v === 'monorail' ? 250 : 240;
  switch (v) {
    case 'tram':
      body = stroke('M112 28L138 8L160 26M120 4H158', S, 5) + rect(16, 24, 262, 98, 24, t.deep) + rect(16, 21, 262, 97, 24, '#fffaf0') + path('M16 84H278V96Q278 118 254 118H40Q16 118 16 96Z', t.main) + rect(16, 84, 262, 8, 0, t.light) + rect(28, 14, 238, 16, 8, t.deep) + rect(28, 11, 238, 15, 7.5, t.main) + panes + path('M214 40H252Q272 40 274 60V80H222Q214 80 214 72Z', glass) + path('M214 64V48Q214 40 222 40H250Z', shine);
      break;
    case 'metro':
      body = path('M14 40Q14 24 32 24H222Q262 26 282 74Q288 98 284 110Q282 120 268 120H32Q14 120 14 102Z', t.deep, { transform: 'translate(0 3)' }) + path('M14 40Q14 24 32 24H222Q262 26 282 74Q288 98 284 110Q282 120 268 120H32Q14 120 14 102Z', t.main) + path('M14 40Q14 24 32 24H222Q240 25 252 36H14Z', t.light) + rect(14, 98, 270, 9, 0, '#fffaf0', { opacity: 0.85 }) + panes + path('M206 44H234Q254 52 266 80H214Q206 80 206 72Z', glass) + path('M206 66V52Q206 44 214 44H232Z', shine);
      break;
    case 'double':
      body = rect(16, 8, 262, 114, 26, t.deep) + rect(16, 4, 262, 114, 26, t.main) + rect(34, 6, 214, 7, 3.5, t.light) + rect(16, 60, 262, 9, 0, '#fffaf0') + panes + [58, 104, 150].map((x) => rect(x - 17, 74, 34, 27, 8, glass) + path(`M${x - 17} 92V82Q${x - 17} 74 ${x - 9} 74H${x + 6}Z`, shine)).join('') + rect(176, 73, 26, 45, 8, '#fffaf0') + rect(180, 77, 18, 26, 5, glass) + path('M218 20H256Q272 22 274 40V52H218Z', glass) + path('M218 44V20H250Z', shine);
      break;
    default:
      body = path('M40 24H252Q278 26 286 62Q290 96 270 110H30Q8 104 12 66Q16 28 40 24Z', t.deep, { transform: 'translate(0 3)' }) + path('M40 24H252Q278 26 286 62Q290 96 270 110H30Q8 104 12 66Q16 28 40 24Z', '#fffaf0') + path('M11 82H287Q286 102 270 110H30Q12 104 11 82Z', t.main) + path('M40 24H252Q264 25 272 34H22Q28 25 40 24Z', t.main) + panes + path('M220 46H256Q272 50 276 72V78H220Z', glass) + path('M220 66V46H254Z', shine);
  }
  const mono = v === 'monorail';
  return svg(
    viewBox,
    group('rh-shadow', shadow(148, 141, 132, 5)) +
      group(
        'rh-body',
        (mono ? rect(70, 104, 40, 26, 8, S) + rect(190, 104, 40, 26, 8, S) : [54, 92, 200, 238].map((x) => wheel(x)).join('') + rect(36, 116, 74, 9, 4.5, S) + rect(182, 116, 74, 9, 4.5, S)) + body + faceMarkup(fx, v === 'double' ? 82 : 78, v === 'double' ? 1.1 : 1.15, inkFor(c), 16) + rect(275, 100, 9, 12, 4, palette.lamp),
      ),
    { className: 'rh-char bf-tram' },
  );
}
/** For the lawn: a toy tram on a bit of rail (340 x 226). */
export function lawnTramSvg(style: string, c: DyeColor): string | null {
  const v = VEHICLES.items.find((i) => i.id === style)?.id;
  if (!v) return null;
  return svg('0 0 340 226', rect(14, 212, 312, 9, 4.5, SD) + rect(14, 209, 312, 7, 3.5, SL) + nest(smiling(vehicleSvg(v, c, ['cat', 'bear', 'duck'])), 12, 56, 316, 158));
}

/* ---------- Where it is: the depot, then the city going by ---------- */

const [X0, WIDE] = [-75.5, 845];
const rails = (x: number, w: number): string => rect(x, 336, w, 54, 0, '#b8b1cf') + rect(x, 336, w, 5, 0, '#cfc9e0') + rect(x, 344, w, 4, 0, SD) + rect(x, 342, w, 4, 0, '#efecf8') + rect(x, 372, w, 4, 0, SD) + rect(x, 370, w, 4, 0, '#efecf8');
export function depotSvg(): string {
  const arch = (x: number): string => path(`M${x} 210V140A46 46 0 0 1 ${x + 92} 140V210Z`, '#fffaf0') + path(`M${x + 7} 204V141A39 39 0 0 1 ${x + 85} 141V204Z`, palette.glass) + path(`M${x + 7} 176V141A39 39 0 0 1 ${x + 68} 111Z`, palette.glassLight) + rect(x + 43, 102, 6, 104, 0, '#fffaf0') + rect(x + 7, 150, 78, 6, 0, '#fffaf0');
  const pillar = (x: number): string => rect(x, 60, 22, 212, 4, '#c6b3e8') + rect(x, 60, 8, 212, 3, '#e4dcf3') + rect(x - 6, 256, 34, 16, 5, '#b29dda') + rect(x - 6, 60, 34, 12, 5, '#b29dda');
  return svg(
    STAGE_VIEWBOX,
    rect(X0, 0, WIDE, 272, 0, '#ddd0f3') + rect(X0, 0, WIDE, 62, 0, '#eee7fa') + rect(X0, 58, WIDE, 9, 0, '#b29dda') + [-60, 52, 188, 300, 412, 548, 660].map(arch).join('') + [160, 512].map(pillar).join('') + [-66, 750].map(pillar).join('') +
      [24, 670].map((x) => stroke(`M${x} 66V84`, SD, 4) + path(`M${x - 17} 98Q${x - 14} 82 ${x} 82T${x + 17} 98Z`, palette.gold) + ellipse(x, 98, 11, 4.4, palette.windowLitCore)).join('') +
      rect(X0, 266, WIDE, 72, 0, '#efe6d8') + rect(X0, 266, WIDE, 7, 0, '#d9c9b2') + rect(X0, 322, WIDE, 14, 0, palette.gold, { opacity: 0.75 }) + rails(X0, WIDE),
    { fit: 'slice' },
  );
}
/** The city that goes by, `CITY.w` long (its picture box starts at x = -76 of the field). */
export const CITY = { w: 1640, h: 390 } as const;
export function citySvg(): string {
  const tones: Array<[string, string, string]> = [['#f7c9b6', '#eaae99', palette.roofTeal], [palette.wall, palette.wallShade, palette.roofCoral], ['#c4dff2', '#a7cbe6', palette.gold], ['#ddd0f3', '#c6b3e8', palette.roofTeal], ['#d6efdb', '#b3d9bd', palette.roofOrchid]];
  let out = rect(0, 0, CITY.w, 300, 0, '#cfe9f5') + rect(0, 0, CITY.w, 62, 0, '#dff3fb') + [120, 470, 830, 1180, 1500].map((x, i) => cloud(x, 104 + (i % 2) * 16, 0.9, 0.95)).join('');
  for (let i = 0, x = 0; x < CITY.w; i += 1, x += 66) out += rect(x, 150 - ((i * 37) % 46), 60, 160, 6, ['#d9d6f0', '#e4dcf3', '#cfd8f0'][i % 3]);
  for (let i = 0, x = 14; x < CITY.w - 90; i += 1) {
    const w = [96, 78, 116, 84][i % 4];
    const h = [120, 146, 104, 134, 112][i % 5];
    const [m, d, roof] = tones[i % 5];
    const y = 288 - h;
    out += rect(x, y, w, h, 6, m) + rect(x + w - 12, y, 12, h, 4, d) + (i % 2 ? soft(`M${x + w / 2} ${y - 30}L${x + w + 3} ${y}H${x - 3}Z`, roof, 7) : rect(x - 5, y - 8, w + 10, 14, 7, roof));
    for (let yy = y + 18; yy < 236; yy += 38) for (let k = 0; k < (w > 90 ? 3 : 2); k += 1) {
      const wx = x + 12 + k * ((w - 24 - 18) / ((w > 90 ? 3 : 2) - 1));
      out += rect(wx - 2, yy - 2, 22, 28, 6, '#fffaf0') + rect(wx, yy, 18, 24, 5, palette.glass) + path(`M${n(wx)} ${yy + 14}V${yy + 5}Q${n(wx)} ${yy} ${n(wx + 5)} ${yy}H${n(wx + 11)}Z`, palette.glassLight);
    }
    out += rect(x + w / 2 - 10, 254, 20, 34, 6, d);
    x += w + (i % 3 === 2 ? 58 : 12);
    if (i % 3 === 2) out += at(x - 34, 290, roundTree(i % 2 ? 'leaf' : 'blossom'), 1.5);
  }
  return svg(`0 0 ${CITY.w} ${CITY.h}`, out + rect(0, 284, CITY.w, 54, 0, '#efe6d8') + rect(0, 284, CITY.w, 6, 0, '#d9c9b2') + Array.from({ length: 17 }, (_, i) => rect(40 + i * 98, 306, 46, 5, 2.5, '#dccdb6')).join('') + rails(0, CITY.w));
}

/** The driver's place: the last board, with the way ahead in the window. */
export const WINDOW: Rect = { x: 156, y: 136, w: 382, h: 122 };
export function goBoard(p: EnginePlan): string {
  return root(wall(p.colour) + rect(WINDOW.x - 9, WINDOW.y - 6, WINDOW.w + 18, WINDOW.h + 18, 26, '#8f88b0') + rect(WINDOW.x - 9, WINDOW.y - 9, WINDOW.w + 18, WINDOW.h + 18, 26, '#fffaf0') + rect(138, 270, 418, 110, 0, dyeDeep(p.colour)) + rect(138, 270, 418, 9, 0, DYE[p.colour]) + [168, 526].map((x) => circle(x, 322, 11, SD) + circle(x, 320, 11, dyeLight(p.colour))).join(''));
}
/** The track ahead, seen from the front (WINDOW's size, drawn larger so that it can come nearer). */
export function aheadSvg(): string {
  const house = (x: number, w: number, h: number, c: string, roof: string): string => rect(x, 74 - h, w, h, 3, c) + soft(`M${x + w / 2} ${74 - h - 13}L${x + w + 2} ${74 - h}H${x - 2}Z`, roof, 4) + [0.2, 0.6].map((f) => rect(x + w * f, 80 - h, w * 0.22, 9, 2, palette.glass)).join('');
  return svg(
    '0 0 382 122',
    rect(0, 0, 382, 122, 0, '#cfe9f5') + cloud(70, 26, 0.55, 0.95) + cloud(312, 22, 0.5, 0.95) + rect(0, 72, 382, 50, 0, '#cfe3b4') + house(20, 44, 32, palette.wall, palette.roofCoral) + house(74, 36, 42, '#c4dff2', palette.roofTeal) + house(122, 34, 26, '#ddd0f3', palette.gold) + house(228, 38, 30, '#f7c9b6', palette.roofTeal) + house(276, 34, 44, palette.wall, palette.roofOrchid) + house(322, 44, 32, '#d6efdb', palette.roofCoral) +
      path('M182 72H200L304 122H78Z', '#c9c2de') + [[78, 28], [87, 48], [99, 74], [114, 106]].map(([y, w]) => rect(191 - w / 2, y, w, 3 + (y - 74) / 9, 2, '#a07f6c')).join('') + path('M185 72H188L144 122H130Z', SD) + path('M194 72H197L252 122H238Z', SD),
  );
}
/** A small picture for each job, for the step strip and as the gift. */
export const moduleIcon = (m: Module, p: EnginePlan): string => {
  switch (m) {
    case 'gears':
      return gearSvg(12, 'yellow');
    case 'pipes':
      return pipeSvg('elbow');
    case 'valves':
      return valveSvg(p.valves[0]);
    default:
      return knobSvg(p.levers[0]);
  }
};
