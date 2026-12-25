/**
 * The carpentry bench (player two track), the pure half: what can be built,
 * where everything sits, and what one visit asks for. No DOM.
 *
 * Lengths are "thing units": every thing is drawn in one 340 x 226 box and
 * stands on y = 216. At full size one thing unit is one design unit.
 */
import type { Rng } from '../core/rng';
import type { Curriculum, DyeColor, Fabric, PatternKind } from '../core/types';
import { fabric } from '../core/creations';
import { shelf } from '../core/supplies';

export type BenchThing = 'birdhouse' | 'boat' | 'stool' | 'wagon' | 'sign' | 'ramp' | 'racer' | 'castle';
export const BENCH_THINGS: readonly BenchThing[] = ['birdhouse', 'boat', 'stool', 'wagon', 'sign', 'ramp', 'racer', 'castle'];
/** What there is a plan for: two more once the player knows the bench. */
export const BENCH_SHELF = shelf<BenchThing>('bench', [{ id: 'birdhouse' }, { id: 'boat' }, { id: 'stool' }, { id: 'wagon' }, { id: 'sign' }, { id: 'ramp' }, { id: 'racer', level: 3, trips: 3 }, { id: 'castle', level: 4, trips: 6 }]);
export type BenchShape = 'circle' | 'square' | 'triangle' | 'rectangle';

export const THING = { w: 340, h: 226, ground: 216 } as const;

/** One loose piece. Shapes are matched by shape and size, wheels by size, posts by height. */
export type BenchPiece =
  | { kind: 'shape'; shape: BenchShape; size: number }
  | { kind: 'wheel'; size: number; square?: boolean }
  | { kind: 'post'; size: number };

/** An empty place: the piece it needs, and the middle of that piece in the thing. */
export interface BenchSocket {
  x: number;
  y: number;
  piece: BenchPiece;
}
interface Spot {
  x: number;
  y: number;
}

interface Geometry {
  match: 'shape' | 'wheel' | 'post';
  /** The two empty places. */
  sockets: ReadonlyArray<Spot & { size: number }>;
  /** The wood's surface where nails go, for 2 and for 3 nails. */
  nails: Record<2 | 3, readonly Spot[]>;
  /** The middles of the two holes for screws (or bolts, through the wheels). */
  screws: readonly [Spot, Spot];
  screwKind: 'screw' | 'bolt';
  /** The line between the two painted parts (thing units). */
  split: number;
  /** What the screws hold: one hinge between them, or a small plate each. */
  plate: 'hinge' | 'plates' | 'none';
}

const across = (y: number): Record<2 | 3, Spot[]> => ({
  2: [{ x: 96, y }, { x: 244, y }],
  3: [{ x: 54, y }, { x: 170, y }, { x: 286, y }],
});
/** The ramp's deck climbs to x = 176 and is flat from there on. */
export const RAMP = { x0: 6, y0: 206, x1: 176, y1: 104, x2: 334, thick: 24 } as const;
const rampTop = (x: number): number => (x >= RAMP.x1 ? RAMP.y1 : RAMP.y0 + ((RAMP.y1 - RAMP.y0) * (x - RAMP.x0)) / (RAMP.x1 - RAMP.x0));
export const rampAngle = (Math.atan2(RAMP.y1 - RAMP.y0, RAMP.x1 - RAMP.x0) * 180) / Math.PI;
const onRamp = (xs: number[]): Spot[] => xs.map((x) => ({ x, y: rampTop(x) + 12 }));

/** The steps of the stool: a low one on the left, a high one on the right. */
export const STOOL = { low: 134, high: 82, thick: 26 } as const;

export const GEOMETRY: Record<BenchThing, Geometry> = {
  birdhouse: {
    match: 'shape',
    sockets: [{ x: 106, y: 152, size: 60 }, { x: 234, y: 152, size: 60 }],
    nails: across(106),
    screws: [{ x: 119, y: 207 }, { x: 221, y: 207 }],
    screwKind: 'screw',
    split: 112,
    plate: 'hinge',
  },
  boat: {
    match: 'shape',
    sockets: [{ x: 74, y: 172, size: 46 }, { x: 266, y: 172, size: 46 }],
    nails: across(138),
    screws: [{ x: 119, y: 207 }, { x: 221, y: 207 }],
    screwKind: 'screw',
    split: 122,
    plate: 'hinge',
  },
  sign: {
    match: 'shape',
    sockets: [{ x: 96, y: 66, size: 62 }, { x: 204, y: 66, size: 62 }],
    nails: { 2: [{ x: 70, y: 118 }, { x: 220, y: 118 }], 3: [40, 146, 252].map((x) => ({ x, y: 118 })) },
    screws: [{ x: 119, y: 207 }, { x: 221, y: 207 }],
    screwKind: 'screw',
    split: 132,
    plate: 'hinge',
  },
  wagon: {
    match: 'wheel',
    sockets: [{ x: 78, y: 186, size: 60 }, { x: 252, y: 170, size: 92 }],
    nails: across(108),
    screws: [{ x: 78, y: 186 }, { x: 252, y: 170 }],
    screwKind: 'bolt',
    split: 72,
    plate: 'none',
  },
  racer: {
    match: 'wheel',
    sockets: [{ x: 74, y: 170, size: 92 }, { x: 270, y: 186, size: 60 }],
    nails: { 2: [{ x: 172, y: 124 }, { x: 286, y: 138 }], 3: [{ x: 34, y: 112 }, { x: 166, y: 124 }, { x: 290, y: 138 }] },
    screws: [{ x: 74, y: 170 }, { x: 270, y: 186 }],
    screwKind: 'bolt',
    split: 100,
    plate: 'none',
  },
  castle: {
    match: 'shape',
    sockets: [{ x: 58, y: 128, size: 50 }, { x: 282, y: 128, size: 50 }],
    nails: { 2: [{ x: 118, y: 114 }, { x: 222, y: 114 }], 3: [{ x: 58, y: 92 }, { x: 170, y: 114 }, { x: 282, y: 92 }] },
    screws: [{ x: 119, y: 207 }, { x: 221, y: 207 }],
    screwKind: 'screw',
    split: 100,
    plate: 'hinge',
  },
  stool: {
    match: 'post',
    sockets: [{ x: 50, y: 188, size: 56 }, { x: 298, y: 162, size: 108 }],
    nails: {
      2: [{ x: 88, y: 147 }, { x: 264, y: 95 }],
      3: [{ x: 34, y: 147 }, { x: 134, y: 147 }, { x: 264, y: 95 }],
    },
    screws: [{ x: 50, y: 190 }, { x: 298, y: 160 }],
    screwKind: 'screw',
    split: 152,
    plate: 'plates',
  },
  ramp: {
    match: 'post',
    sockets: [{ x: 116, y: 191, size: 50 }, { x: 268, y: 172, size: 88 }],
    nails: { 2: onRamp([74, 256]), 3: onRamp([46, 146, 270]) },
    screws: [{ x: 116, y: 193 }, { x: 268, y: 172 }],
    screwKind: 'screw',
    split: 134,
    plate: 'plates',
  },
};

/* ---------- What one visit asks for ---------- */

export type BenchStep = 'saw' | 'sand' | 'fit' | 'hammer' | 'screw' | 'paint' | 'try';

export interface BenchPlan {
  thing: BenchThing;
  /** Five steps (from level 4 on six, at level 5 seven); the one beside fitting, hammering, painting and trying differs from visit to visit. */
  steps: BenchStep[];
  /** Where the plank is sawn: 0 near its left end, 1 near its right, and the slant of each cut (degrees). */
  cuts: Array<{ end: 0 | 1; slant: number }>;
  strokes: number;
  rough: number;
  sockets: [BenchSocket, BenchSocket];
  /** Everything on the tray, in order. Every place has exactly one piece that fits. */
  tray: BenchPiece[];
  nails: Spot[];
  screwTurns: number;
  /** Paint and paper to choose from. */
  paints: Fabric[];
  /** Who tries it out at the end. */
  friend: BenchFriend;
}
export type BenchFriend = 'bunny' | 'bear' | 'cat';
export const BENCH_FRIENDS: readonly BenchFriend[] = ['bunny', 'bear', 'cat'];

const KNOWN: readonly BenchShape[] = ['circle', 'square', 'triangle', 'rectangle'];
/** The taught shapes the bench can cut, at least two. */
export function benchShapes(c: Curriculum): BenchShape[] {
  const taught = c.playerTwo.shapes.map((s) => s.trim().toLowerCase());
  const own = KNOWN.filter((s) => taught.includes(s));
  return own.length >= 2 ? own : [...new Set<BenchShape>([...own, 'circle', 'square'])];
}

export const pieceKey = (p: BenchPiece): string => `${p.kind}/${p.kind === 'shape' ? p.shape : ''}${p.kind === 'wheel' && p.square ? 'square' : ''}/${p.size}`;
export const fits = (a: BenchPiece, b: BenchPiece): boolean => pieceKey(a) === pieceKey(b);

/** Square and rectangle look alike: only the top level puts them side by side. */
const alike = (a: BenchShape, b: BenchShape): boolean => a !== b && [a, b].every((s) => s === 'square' || s === 'rectangle');

function shapePieces(shapes: readonly BenchShape[], level: number, size: number, rng: Rng): { need: BenchPiece[]; extra: BenchPiece[] } {
  const first = rng.pick(shapes);
  const others = rng.shuffle(shapes.filter((s) => s !== first));
  const second = (level < 3 ? others.find((s) => !alike(s, first)) : others[0]) ?? others[0];
  const need = [first, second];
  const extra: BenchPiece[] = [];
  if (level >= 2) {
    const third = others.find((s) => s !== second && (level >= 3 || need.every((t) => !alike(s, t))));
    // Without a third shape: one of the two again, clearly too small.
    extra.push(third ? { kind: 'shape', shape: third, size } : { kind: 'shape', shape: second, size: Math.round(size * 0.6) });
  }
  if (level >= 3) extra.push({ kind: 'shape', shape: first, size: Math.round(size * 0.6) });
  return { need: need.map((shape) => ({ kind: 'shape', shape, size })), extra };
}

function sizedPieces(kind: 'wheel' | 'post', sizes: readonly [number, number], level: number): { need: BenchPiece[]; extra: BenchPiece[] } {
  const [small, big] = sizes;
  const extra: BenchPiece[] = [];
  // Level 2 adds one that is wrong in an obvious way, level 3 one that lies between.
  if (level >= 2) extra.push(kind === 'wheel' ? { kind, size: Math.round((small + big) / 2), square: true } : { kind, size: Math.round(small * 0.5) });
  if (level >= 3) extra.push({ kind, size: Math.round((small + big) / 2) });
  return { need: [{ kind, size: small }, { kind, size: big }], extra };
}

const PATTERNS: readonly PatternKind[] = ['stripes', 'dots', 'stars', 'checks', 'waves', 'zigzag'];
/** From level 4 on there are richer papers, and one that shimmers or feels soft. */
const RICH: readonly PatternKind[] = [...PATTERNS, 'hearts', 'flowers', 'scales'];

export function planBench(c: Curriculum, level: number, rng: Rng, thing: BenchThing, making: number = level): BenchPlan {
  const lv = Math.min(3, Math.max(1, Math.round(level) || 1)) as 1 | 2 | 3;
  const g = GEOMETRY[thing];
  const { need, extra } =
    g.match === 'shape'
      ? shapePieces(benchShapes(c), lv, g.sockets[0].size, rng)
      : sizedPieces(g.match, [g.sockets[0].size, g.sockets[1].size], lv);

  // Always fitting, hammering, painting and trying out, and one of the other three: another every visit.
  const jobs = ['saw', 'sand', 'screw'] as const;
  const first = rng.pick(jobs);
  // From level 4 on two of them, at level 5 all three: more to do, none of it harder.
  const extraJobs = making < 4 ? [first] : making < 5 ? [first, rng.pick(jobs.filter((j) => j !== first))] : [...jobs];
  const steps = (['saw', 'sand', 'fit', 'hammer', 'screw', 'paint', 'try'] as const).filter((s) => extraJobs.some((j) => j === s) || !['saw', 'sand', 'screw'].includes(s));

  const ends: Array<0 | 1> = lv === 3 ? [0, 1] : [rng.pick([0, 1] as const)];
  const colours = rng.sample<DyeColor>(['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'pink'], 3);
  return {
    thing,
    steps,
    cuts: ends.map((end) => ({ end, slant: rng.pick([-14, 0, 14]) })),
    strokes: making >= 5 ? 3 : 4,
    rough: lv === 1 ? 2 : 3,
    sockets: [
      { x: g.sockets[0].x, y: g.sockets[0].y, piece: need[0] },
      { x: g.sockets[1].x, y: g.sockets[1].y, piece: need[1] },
    ],
    tray: rng.shuffle([...need, ...extra]),
    nails: [...g.nails[lv === 1 ? 2 : 3]],
    screwTurns: 3,
    // One plain paint, two with a pattern: three easy ways to make it one's own.
    paints: colours.map((color, i) => fabric(color, i === 0 ? {} : { pattern: rng.pick(making >= 4 ? RICH : PATTERNS), ...(making >= 4 && i === 2 ? { texture: rng.pick(['sparkle', 'velvet', 'satin'] as const) } : {}), accent: color === 'yellow' || rng.chance(0.6) ? 'white' : 'yellow' })),
    friend: rng.pick(BENCH_FRIENDS),
  };
}
