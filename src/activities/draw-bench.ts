/**
 * Drawings for the carpentry bench: the six things that can be built, their
 * loose pieces, the plank, the saw, the friends who try them out. Pure SVG
 * strings. `benchThingSvg` draws a finished thing for any scene.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { circle, ellipse, group, mix, n, path, rect, soft, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import type { DyeColor, Fabric } from '../core/types';
import { BENCH_THINGS, GEOMETRY, RAMP, STOOL, THING, type BenchFriend, type BenchPiece, type BenchShape, type BenchThing } from './bench-plan';

/* ---------- Wood ---------- */

const WOOD = { main: '#efcd9f', light: '#f9e4c1', deep: '#cf9f70', grain: '#dfb583' } as const;
const METAL = { main: '#cfcfe2', light: '#ecebf6', deep: '#a9a8c6' } as const;

interface Tone {
  deep: string;
  light: string;
  /** Fill a shape: bare wood, or the chosen paint. */
  fill(draw: (fill: string) => string): string;
  bare: boolean;
}
function tone(f: Fabric | null): Tone {
  if (!f) return { deep: WOOD.deep, light: WOOD.light, bare: true, fill: (draw) => draw(WOOD.main) };
  return { deep: dyeDeep(f.color), light: dyeLight(f.color), bare: false, fill: (draw) => cloth(draw, f, { scale: 2.1 }) };
}
const grainLines = (x: number, y: number, w: number, h: number): string =>
  stroke(`M${n(x + w * 0.08)} ${n(y + h * 0.42)}H${n(x + w * 0.34)}M${n(x + w * 0.46)} ${n(y + h * 0.66)}H${n(x + w * 0.62)}M${n(x + w * 0.72)} ${n(y + h * 0.38)}H${n(x + w * 0.9)}`, WOOD.grain, Math.min(3.4, h * 0.12));

/** A board with a lip, a highlight and (while it is bare) a little grain. */
function board(t: Tone, x: number, y: number, w: number, h: number, r = 8): string {
  return (
    rect(x, y + 5, w, h, r, t.deep) + t.fill((f) => rect(x, y, w, h, r, f)) + rect(x + r, y + 2.5, w - 2 * r, Math.min(4, h * 0.16), 2, '#ffffff', { opacity: 0.38 }) + (t.bare ? grainLines(x, y, w, h) : '')
  );
}
/** Any other wooden shape. */
const slab = (t: Tone, d: string, round = 8): string =>
  soft(d, t.deep, round, { transform: 'translate(0 5)' }) + t.fill((f) => soft(d, f, round));

/* ---------- Loose pieces (drawn round 0,0) ---------- */

const SHAPE_COLOUR: Record<BenchShape, DyeColor> = { circle: 'blue', square: 'red', triangle: 'green', rectangle: 'purple' };

/** The outline of a shape `s` big, round (0, 0). */
export function shapePath(shape: BenchShape, s: number): string {
  const h = s / 2;
  if (shape === 'circle') return `M${-h} 0A${h} ${h} 0 1 1 ${h} 0A${h} ${h} 0 1 1 ${-h} 0Z`;
  if (shape === 'square') return `M${-h * 0.88} ${-h * 0.88}H${h * 0.88}V${h * 0.88}H${-h * 0.88}Z`;
  if (shape === 'rectangle') return `M${-h * 1.2} ${-h * 0.62}H${h * 1.2}V${h * 0.62}H${-h * 1.2}Z`;
  return `M0 ${-h * 0.98}L${h * 1.04} ${h * 0.82}H${-h * 1.04}Z`;
}

function wheelMark(s: number, square = false): string {
  const r = s / 2;
  if (square) return rect(-r * 0.88, -r * 0.88, s * 0.88, s * 0.88, r * 0.3, '#635c80') + rect(-r * 0.6, -r * 0.6, s * 0.6, s * 0.6, r * 0.2, DYE.yellow) + circle(0, 0, r * 0.16, dyeDeep('yellow'));
  return (
    circle(0, 0, r, '#635c80') + circle(0, 0, r * 0.66, dyeDeep('yellow')) + circle(0, -r * 0.03, r * 0.62, DYE.yellow) +
    [0, 72, 144, 216, 288].map((a) => rect(-r * 0.08, -r * 0.56, r * 0.16, r * 0.42, r * 0.08, '#fffaf2', { transform: `rotate(${a})` })).join('') + circle(0, 0, r * 0.16, dyeDeep('yellow'))
  );
}

/** Windows and doors are holes with a coloured frame; on the sign the shapes are solid badges. */
function pieceMark(p: BenchPiece, look: 'window' | 'badge', t: Tone): string {
  if (p.kind === 'wheel') return group('rh-wheel', circle(0, 0, p.size / 2, '#635c80', { opacity: 0 }) + wheelMark(p.size, p.square));
  if (p.kind === 'post') return board(t, -26, -p.size / 2, 52, p.size - 4, 7);
  const c = SHAPE_COLOUR[p.shape];
  const d = shapePath(p.shape, p.size);
  if (look === 'badge') return soft(d, '#fffaf2', 15) + soft(d, dyeDeep(c), 6, { transform: 'translate(0 3)' }) + soft(d, DYE[c], 6) + ellipse(-p.size * 0.14, p.shape === 'triangle' ? p.size * 0.02 : -p.size * 0.24, p.size * 0.13, p.size * 0.07, '#ffffff', { opacity: 0.55 });
  const k = p.shape === 'triangle' ? 0.56 : 0.66;
  const dy = p.shape === 'triangle' ? p.size * 0.07 : 0;
  return soft(d, '#fffaf2', 13) + soft(d, dyeDeep(c), 6, { transform: 'translate(0 3)' }) + soft(d, DYE[c], 6) + soft(shapePath(p.shape, p.size * k), '#7a6690', 4, { transform: `translate(0 ${n(dy)})` });
}
const lookOf = (thing: BenchThing): 'window' | 'badge' => (thing === 'sign' ? 'badge' : 'window');

/** Room round a piece on its own, in thing units. */
export function pieceBox(p: BenchPiece): { w: number; h: number } {
  if (p.kind === 'post') return { w: 56, h: p.size + 6 };
  if (p.kind === 'wheel') return { w: p.size, h: p.size };
  return p.shape === 'rectangle' ? { w: p.size * 1.32, h: p.size * 0.84 } : { w: p.size * 1.16, h: p.size * 1.16 };
}
export function pieceSvg(p: BenchPiece, thing: BenchThing): string {
  const b = pieceBox(p);
  return svg(`${n(-b.w / 2)} ${n(-b.h / 2)} ${n(b.w)} ${n(b.h)}`, pieceMark(p, lookOf(thing), tone(null)));
}

/** The empty place: a dashed outline the size and shape of its piece. */
function socketMark(p: BenchPiece, now: boolean): string {
  const line = { fill: now ? '#fff6d6' : '#ffffff', 'fill-opacity': now ? 0.95 : 0.5, stroke: now ? '#eda92f' : '#b98f68', 'stroke-width': now ? 5 : 3.4, 'stroke-dasharray': '9 7', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  if (p.kind === 'wheel') return circle(0, 0, p.size / 2 - 2, 'none', line);
  if (p.kind === 'post') return rect(-24, -p.size / 2 + 2, 48, p.size - 6, 7, 'none', line);
  return path(shapePath(p.shape, p.size), 'none', line);
}

/* ---------- The things ---------- */

export interface ThingLook {
  /** The two painted parts (null is bare wood): roof and house, sails and hull, planks and stand ... */
  a?: Fabric | null;
  b?: Fabric | null;
  sockets: ReadonlyArray<{ x: number; y: number; piece: BenchPiece }>;
  /** Which places are filled; default: all. */
  fitted?: readonly boolean[];
  /** The place that is being filled now. */
  now?: number;
}

type Draw = (a: Tone, b: Tone) => string;

const DRAW: Record<BenchThing, Draw> = {
  birdhouse: (a, b) =>
      board(b, 52, 104, 236, 88, 8) + board(b, 34, 192, 272, 22, 9) +
      slab(a, 'M170 10L306 90H34Z', 14) + stroke('M170 9L304 88M170 9L36 88', a.light, 7) + board(a, 0, 90, 340, 28, 12),
  boat: (a, b) =>
      rect(164, 4, 12, 130, 6, WOOD.deep) + rect(164, 4, 5, 130, 2.5, WOOD.light) +
      slab(a, 'M188 18Q272 62 286 114H188Z', 8) + slab(a, 'M152 34Q88 74 76 114H152Z', 8) +
      path('M170 2Q188 -6 204 4Q188 10 170 14Z', DYE.red) +
      slab(b, 'M12 144H328Q318 212 268 214H72Q22 212 12 144Z', 10) + board(b, 2, 126, 336, 26, 12),
  wagon: (a, b) =>
      stroke('M326 130Q354 118 360 84', METAL.deep, 9) + circle(361, 80, 9, DYE.red) +
      rect(24, 138, 292, 16, 8, METAL.deep) +
      rect(34, 16, 16, 100, 7, WOOD.deep) + rect(290, 16, 16, 100, 7, WOOD.deep) +
      board(a, 12, 24, 316, 40, 9) + board(b, 4, 80, 332, 50, 10),
  racer: (a, b) =>
      rect(30, 142, 284, 14, 7, METAL.deep) +
      // the seat's back, the bonnet, the long low body
      slab(a, 'M20 100V34Q20 22 34 22H52Q64 22 70 34L92 100Z', 8) + slab(a, 'M206 100Q212 66 240 66H270Q300 70 322 106V112H206Z', 8) +
      slab(b, 'M4 104Q4 98 12 98H300Q338 104 338 132Q338 150 322 150H16Q4 150 4 138Z', 10) +
      circle(306, 128, 9, '#fff3b0') + circle(306, 128, 5.4, '#ffffff') + stroke('M178 98L196 62', METAL.deep, 7) + rect(180, 50, 34, 12, 6, '#635c80', { transform: 'rotate(26 197 56)' }) +
      circle(48, 62, 17, '#fffaf2') + soft('M48 50L52 59L61 60L54 66L56 75L48 70L40 75L42 66L35 60L44 59Z', DYE.red, 2),
  castle: (a, b) =>
      board(b, 96, 100, 148, 92, 6) + board(b, 14, 58, 88, 134, 8) + board(b, 238, 58, 88, 134, 8) +
      // battlements over the gate, pointed roofs on the towers
      [100, 134, 168, 202].map((x) => board(b, x + 3, 82, 26, 22, 5)).join('') + slab(a, 'M58 2L110 62H6Z', 8) + slab(a, 'M282 2L334 62H230Z', 8) + stroke('M58 2L8 60M282 2L232 60', a.light, 5) +
      path('M138 192V152A32 32 0 0 1 202 152V192Z', WOOD.deep) + path('M145 192V154A25 25 0 0 1 195 154V192Z', '#7a6690') + rect(30, 192, 280, 22, 9, WOOD.deep) + rect(30, 190, 280, 20, 9, WOOD.main),
  stool: (a, b) =>
      board(b, 156, 104, 46, 108, 7) + board(a, 176, STOOL.high, 176, STOOL.thick, 10) + board(a, -8, STOOL.low, 194, STOOL.thick, 10),
  sign: (a, b) =>
      board(b, 154, 120, 34, 92, 6) + board(b, 74, 196, 192, 20, 9) +
      slab(a, 'M4 20H308L342 75L308 130H4Z', 12) + stroke('M10 22H304', a.light, 5) +
      // a little house, so the way it points is plain
      group(null, circle(0, 3, 27, DYE.white) + soft('M-17 0L0 -15L17 0Z', DYE.red, 3) + rect(-12, -1, 24, 18, 3, DYE.yellow) + rect(-4.5, 5, 9, 12, 2.5, '#8a6f9c'), { transform: 'translate(282 70)' }),
  ramp: (a, b) => {
    const d = `M${RAMP.x0} ${RAMP.y0}L${RAMP.x1} ${RAMP.y1}H${RAMP.x2}V${RAMP.y1 + RAMP.thick}H${RAMP.x1 + 6}L${RAMP.x0 + 32} ${RAMP.y0 + 8}H${RAMP.x0}Z`;
    return board(b, 178, 128, 26, 86, 6) + slab(a, d, 6) + stroke(`M${RAMP.x0 + 8} ${RAMP.y0 - 5}L${RAMP.x1} ${RAMP.y1}H${RAMP.x2 - 4}`, a.light, 5);
  },
};
/** Posts stand behind the planks they carry. */
const BEHIND: Partial<Record<BenchThing, boolean>> = { stool: true, ramp: true };

function thingBody(thing: BenchThing, look: ThingLook): string {
  const a = tone(look.a ?? null);
  const b = tone(look.b ?? null);
  const back = DRAW[thing](a, b);
  const places = look.sockets
    .map((s, i) => group(null, look.fitted && !look.fitted[i] ? socketMark(s.piece, look.now === i) : pieceMark(s.piece, lookOf(thing), b), { transform: `translate(${n(s.x)} ${n(s.y)})` }))
    .join('');
  const ground = ellipse(170, THING.ground + 3, 172, 7, palette.shadow, { opacity: 0.13 });
  return ground + (BEHIND[thing] ? places + back : back + places);
}

/** A thing on the bench, at any moment of the building. Its box is THING; a little may stick out. */
export const thingSvg = (thing: BenchThing, look: ThingLook): string => svg(`0 0 ${THING.w} ${THING.h}`, thingBody(thing, look));

const DEFAULT_SHAPES: readonly [BenchShape, BenchShape] = ['circle', 'square'];
/** The places of a thing with their usual pieces in them. */
export function usualSockets(thing: BenchThing): ThingLook['sockets'] {
  const g = GEOMETRY[thing];
  return g.sockets.map((s, i) => ({ x: s.x, y: s.y, piece: g.match === 'shape' ? { kind: 'shape', shape: DEFAULT_SHAPES[i], size: s.size } : { kind: g.match, size: s.size } }));
}

/**
 * A finished thing, for the yard, the board or home (viewBox 0 0 340 226,
 * standing on y = 216). `style` is the saved home piece's style; an unknown
 * one draws the birdhouse.
 */
export function benchThingSvg(style: string, f: Fabric, second: DyeColor = f.color): string {
  const thing = (BENCH_THINGS as readonly string[]).includes(style) ? (style as BenchThing) : 'birdhouse';
  return thingSvg(thing, { a: f, b: fabric(second), sockets: usualSockets(thing) });
}

/** The box of `benchThingSvg`. */
export const THING_BOX = { w: THING.w, h: THING.h } as const;

/** A hinge between two screws, or a small plate under one (drawn round 0,0). */
export const hingeSvg = (): string =>
  svg('0 0 160 34', rect(1, 5, 158, 28, 12, METAL.deep) + rect(1, 1, 158, 28, 12, METAL.main) + rect(12, 4, 60, 5, 2.5, METAL.light) + rect(73, -3, 14, 36, 7, METAL.deep) + rect(73, -5, 14, 36, 7, METAL.light));
export const plateSvg = (): string => svg('0 0 44 44', rect(1, 5, 42, 38, 11, METAL.deep) + rect(1, 1, 42, 38, 11, METAL.main) + rect(9, 4, 20, 5, 2.5, METAL.light));

/* ---------- The workshop ---------- */

/** The bench: a wide painted top seen a little from above, with a front edge and two legs. */
export function benchSvg(): string {
  return svg(
    '0 0 430 142',
    rect(26, 96, 34, 46, 6, '#8fa6c4') + rect(370, 96, 34, 46, 6, '#8fa6c4') +
      rect(2, 22, 426, 92, 18, '#86a0c2') + path('M34 2H396Q408 2 414 12L426 88Q428 100 414 100H16Q2 100 4 88L16 12Q22 2 34 2Z', '#c3d5e8') +
      stroke('M52 24H190M238 38H384M36 64H150M206 78H398', '#b1c7de', 4, { opacity: 0.8 }) + path('M34 2H396Q403 2 408 6H22Q27 2 34 2Z', '#ffffff', { opacity: 0.55 }),
  );
}

/** A shelf on the yard's fence for what was built on earlier trips. */
export const shelfSvg = (): string => svg('0 0 260 14', rect(0, 4, 260, 10, 5, '#c08d62') + rect(0, 0, 260, 9, 4.5, '#e6bd8f'));

/** A pinned-up plan: this is what it will be. */
export function planCardSvg(thing: BenchThing, sockets: ThingLook['sockets']): string {
  return svg(
    '0 0 104 100',
    rect(2, 9, 100, 89, 14, '#d7e2ee') + rect(2, 5, 100, 89, 14, '#eef6fc') +
      `<svg x="10" y="18" width="84" height="66" viewBox="-10 -10 380 240">${thingBody(thing, { sockets, a: null, b: null })}</svg>` +
      circle(52, 7, 6, dyeDeep('red')) + circle(52, 5.5, 5.4, DYE.red) + circle(50, 3.8, 1.6, '#ffffff', { opacity: 0.8 }),
  );
}

/* ---------- The plank and the saw ---------- */

/** The plank, W x H, with a straight or slanted end at each cut. */
export const PLANK = { w: 356, h: 84, off: 82 } as const;
/** How far the cut leans over the width of the plank (units). */
export const lean = (slant: number): number => Math.tan((slant * Math.PI) / 180) * PLANK.h;

/** x of a cut's middle on the plank. */
export const cutX = (end: 0 | 1): number => (end === 0 ? PLANK.off : PLANK.w - PLANK.off);
/** One piece of the plank between two cuts (null: the plank's own round end). */
export function plankSvg(left: { x: number; slant: number } | null, right: { x: number; slant: number } | null): string {
  const { w, h } = PLANK;
  const edge = (c: { x: number; slant: number } | null, own: number): [number, number] => (c ? [c.x + lean(c.slant) / 2, c.x - lean(c.slant) / 2] : [own, own]);
  const [lt, lb] = edge(left, 5);
  const [rt, rb] = edge(right, w - 5);
  const d = `M${n(lt)} 4H${n(rt)}L${n(rb)} ${h - 8}H${n(lb)}Z`;
  const round = 6;
  return svg(
    `0 0 ${w} ${h}`,
    soft(d, WOOD.deep, round, { transform: 'translate(0 6)' }) + soft(d, WOOD.main, round) +
      stroke(`M${n(Math.max(lt, lb) + 8)} 9H${n(Math.min(rt, rb) - 8)}`, WOOD.light, 6) +
      stroke(`M${n(Math.max(lt, lb) + 16)} 34H${n(Math.min(rt, rb) - 30)}M${n(Math.max(lt, lb) + 30)} 56H${n(Math.min(rt, rb) - 14)}`, WOOD.grain, 3.2),
  );
}
/** The dashed pencil line of a cut, in a box as high as the plank and 60 wide; it starts and ends a little beyond the wood. */
export function cutLineSvg(slant: number): string {
  const l = lean(slant) / 2;
  return svg(`0 0 60 ${PLANK.h}`, `<path d="M${n(30 + l * 1.3)} -13L${n(30 - l * 1.3)} ${PLANK.h + 13}" fill="none" stroke="#3f8fd0" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 11"/>`);
}
/** The open cut behind the saw. */
export function cutGapSvg(slant: number): string {
  const l = lean(slant) / 2;
  return svg(`0 0 60 ${PLANK.h}`, stroke(`M${n(30 + l)} 1L${n(30 - l)} ${PLANK.h - 2}`, '#a87850', 6));
}
/** A hand saw lying along the line, its grip towards the child (viewBox 0 0 56 150, teeth to the left at x = 14). */
export function sawSvg(): string {
  let teeth = '';
  for (let y = 4; y < 92; y += 8) teeth += `L9 ${y + 4}L15 ${y + 8}`;
  return svg(
    '0 0 56 150',
    path(`M15 4${teeth}L15 102H42L28 6Q27 2 22 2H18Q15 2 15 4Z`, METAL.deep, { transform: 'translate(3 0)' }) + path(`M15 4${teeth}L15 102H42L28 6Q27 2 22 2H18Q15 2 15 4Z`, METAL.light) + stroke('M22 12L30 92', '#ffffff', 3.4, { opacity: 0.9 }) +
      path('M10 98Q10 92 16 92H42Q52 94 52 108V130Q52 146 36 146H24Q8 146 8 130Z', '#e58a4e', { transform: 'translate(0 3)' }) + path('M10 98Q10 92 16 92H42Q52 94 52 108V130Q52 146 36 146H24Q8 146 8 130Z', '#ffb070') +
      rect(20, 110, 21, 22, 10, '#e58a4e') + rect(20, 112, 21, 20, 10, '#f7ece0'),
  );
}
export const sawIcon = (): string => svg('0 0 100 100', `<g transform="rotate(48 50 50)"><svg x="28" y="-12" width="46" height="124" viewBox="0 0 56 150">${sawSvg().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g>`);

/* ---------- Trying it out ---------- */

/** A pond: `front` is the water that laps over the hull. */
export function pondSvg(front: boolean): string {
  if (front) return svg('0 0 430 70', path('M2 20Q28 6 56 18T110 18T164 18T218 18T272 18T326 18T380 18T428 18V44Q400 70 215 70T2 44Z', palette.water) + stroke('M40 40H96M190 50H262M322 38H384', palette.waterLight, 5, { opacity: 0.9 }));
  return svg('0 0 430 110', ellipse(215, 60, 214, 50, palette.shore) + ellipse(215, 60, 202, 42, palette.waterShade) + ellipse(215, 64, 200, 40, palette.water));
}
/** A stretch of road with a soft kerb. */
export const roadSvg = (): string => svg('0 0 430 60', rect(0, 8, 430, 48, 22, palette.roadLip) + rect(0, 3, 430, 48, 22, palette.roadLight) + [44, 130, 216, 302].map((x) => rect(x, 24, 48, 6, 3, '#ffffff', { opacity: 0.75 })).join(''));
export const lawnSvg = (): string => svg('0 0 430 70', ellipse(215, 40, 214, 30, palette.lawnShade) + ellipse(215, 35, 214, 29, palette.lawn));
export const poleSvg = (): string => svg('0 0 30 120', rect(7, 0, 16, 120, 7, WOOD.deep) + rect(7, 0, 7, 120, 3.5, WOOD.main));

const FUR: Record<BenchFriend, [string, string, string]> = { bunny: ['#fff3e6', '#ecd9cc', '#f8b9c8'], bear: ['#d9ab84', '#c08d62', '#f3dcc0'], cat: ['#ffc98f', '#eba768', '#fff0dc'] };
/** A soft toy who tries things out (viewBox 0 0 60 80, standing on y = 76). */
export function friendSvg(kind: BenchFriend): string {
  const [main, deep, inner] = FUR[kind];
  const ears =
    kind === 'bunny'
      ? [20, 40].map((x) => ellipse(x, 14, 6.4, 14, main, { transform: `rotate(${x < 30 ? -8 : 8} ${x} 20)` }) + ellipse(x, 15, 2.8, 9, inner, { transform: `rotate(${x < 30 ? -8 : 8} ${x} 20)` })).join('')
      : kind === 'bear'
        ? [15, 45].map((x) => circle(x, 20, 8, main) + circle(x, 20, 4, inner)).join('')
        : soft('M12 26L14 10L26 18Z', main, 4) + soft('M48 26L46 10L34 18Z', main, 4);
  return svg(
    '0 0 60 80',
    ears + ellipse(19, 73, 8, 4.6, deep) + ellipse(41, 73, 8, 4.6, deep) + ellipse(30, 59, 17, 16, main) + ellipse(30, 61, 9.5, 10, inner) + circle(30, 34, 20, main) +
      ellipse(22.5, 33, 3.2, 4.2, palette.eye) + ellipse(37.5, 33, 3.2, 4.2, palette.eye) + circle(23.6, 31.4, 1.3, '#ffffff') + circle(38.6, 31.4, 1.3, '#ffffff') +
      ellipse(30, 40, 2.8, 2, mix(deep, '#6a4c86', 0.4)) + stroke('M25.6 43.6Q30 47.4 34.4 43.6', mix(deep, '#6a4c86', 0.4), 2) + circle(15.6, 41, 3.4, '#f8b9a8', { opacity: 0.75 }) + circle(44.4, 41, 3.4, '#f8b9a8', { opacity: 0.75 }) +
      ellipse(14, 56, 5, 8, main, { transform: 'rotate(24 14 56)' }) + ellipse(46, 56, 5, 8, main, { transform: 'rotate(-24 46 56)' }),
  );
}
/** A small round bird, facing left (viewBox 0 0 60 52, standing on y = 48). `wings` up while it flies. */
export function birdSvg(flying: boolean): string {
  const body = '#6fb4ee';
  const deep = '#4f97d6';
  return svg(
    '0 0 60 52',
    soft('M44 30L58 22L56 34Z', deep, 4) + (flying ? '' : stroke('M26 42V48M34 42V48', '#eda92f', 2.6)) +
      circle(28, 27, 17, body) + ellipse(24, 34, 11, 8.6, '#fff3dc') + soft('M12 25L3 28L12 31Z', '#ffb84d', 2.4) + ellipse(19, 23, 2.8, 3.7, palette.eye) + circle(18.2, 21.6, 1.2, '#ffffff') + circle(22, 30.4, 2.8, '#f8b9c8', { opacity: 0.8 }) +
      (flying ? soft('M30 24Q36 2 50 4Q50 20 40 30Z', deep, 4) : soft('M30 22Q44 20 48 32Q38 40 30 32Z', deep, 4)),
  );
}
/** The bird at home: its face looking out of a hole. */
export const birdFaceSvg = (): string =>
  svg('0 0 40 40', circle(20, 24, 15, '#6fb4ee') + ellipse(20, 32, 9, 6.6, '#fff3dc') + ellipse(13.6, 21, 2.7, 3.6, palette.eye) + ellipse(26.4, 21, 2.7, 3.6, palette.eye) + circle(14.4, 19.6, 1.1, '#ffffff') + circle(27.2, 19.6, 1.1, '#ffffff') + soft('M17 26.6H23L20 30.4Z', '#ffb84d', 2));
export const noteSvg = (): string => svg('0 0 30 34', ellipse(9, 27, 7, 5.4, '#b99aee', { transform: 'rotate(-16 9 27)' }) + stroke('M15 26V6Q24 7 25 15', '#b99aee', 3.6));
