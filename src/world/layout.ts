/**
 * Board geometry in field design units (694 x 390, origin top-left of the play
 * field). Pure maths, no DOM: shared by the art, the board scene, the engine
 * tests and the automated layout checks.
 *
 * The board is a hillside seen from the front: far away at the top, close at
 * the bottom. The road starts far away at the top left, winds across twice and
 * comes home to the house at the bottom centre, between the two players. How
 * it winds in between is each place's own (src/world/places.ts).
 */

export const FIELD = { w: 694, h: 390 } as const;
/** Scenery may extend this far beyond each side of the field on wide screens. */
export const BLEED = 75.5;
/** viewBox for full-stage SVG backgrounds, in field units (includes the bleed). */
export const STAGE_VIEWBOX = `${-BLEED} 0 ${FIELD.w + 2 * BLEED} ${FIELD.h}`;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Reserved zones. Art keeps these readable; the road never enters the GO zones. */
export const ZONES = {
  /** The two big buttons, one per end. */
  goLeft: { x: 10, y: 254, w: 112, h: 112 } as Rect,
  goRight: { x: 572, y: 254, w: 112, h: 112 } as Rect,
  /** Turn banner slots (only the active side shows one). */
  bannerLeft: { x: 10, y: 8, w: 184, h: 44 } as Rect,
  bannerRight: { x: 500, y: 8, w: 184, h: 44 } as Rect,
  /** Grown-up lock (centre point) and the star rail below it. */
  lock: { x: 347, y: 15 },
  rail: { x: 252, y: 28, w: 190, h: 30 } as Rect,
  /** The menu button of a trip: between the star rail and the right-hand banner. 46 units is 44 px on the smallest screen. */
  menu: { x: 448, y: 8, w: 46, h: 46 } as Rect,
  /** The sky band holds the HUD; the hillside starts below it. */
  horizonY: 62,
  /** Footprint of the start building (school or park) at the far top left. */
  start: { x: 14, y: 54, w: 100, h: 72 } as Rect,
  /** Footprint of the small house on the board, bottom centre, just right of the road's end (300, 328) so the arriving convoy stands on a clear forecourt. */
  house: { x: 322, y: 258, w: 118, h: 114 } as Rect,
  /** Open yard beside the house (keepsakes live here on the board). */
  yard: { x: 448, y: 250, w: 114, h: 118 } as Rect,
} as const;

/* ---------- The road ---------- */

type Seg =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; len: number }
  | { kind: 'arc'; cx: number; cy: number; r: number; a0: number; a1: number; len: number };

/** The rows the valley's road runs on. Perspective is measured between the far and the near one, in every place. */
export const ROAD_ROWS = { far: 120, middle: 224, near: 328, radius: 52 } as const;
/** Every road leaves from here, heading right, and ends here, heading right: the start building and the house never move. */
export const ROAD_START = { x: 128, y: 120 } as const;
export const ROAD_HOME = { x: 300, y: 328 } as const;

/** One road, ready to walk along. Make one with `makeRoad`. */
export interface RoadShape {
  segs: readonly Seg[];
  length: number;
  /** SVG path data for the centre line (field units). */
  d: string;
  /** The same with the drawn ribbon's run-up behind the start, where the follower waits. */
  ribbonD: string;
}

/** The pieces a road is made of. Every piece begins and ends level, so any order joins smoothly. */
export interface RoadPen {
  /** Straight on, level, to this x. */
  along(x: number): RoadPen;
  /** An S-curve that comes out `dy` lower (negative: higher). A bigger radius is a longer, softer curve. */
  ease(dy: number, radius: number): RoadPen;
  /** Down by `dy` and back up in one soft swing (negative: a hump). */
  swing(dy: number, radius: number): RoadPen;
  /** Turn right round to the row at `y`: a half circle, or two rounded corners of `corner` units. */
  bend(y: number, corner?: number): RoadPen;
}

const num = (v: number): string => String(Math.round(v * 100) / 100);

/** Draw a road from the start to the house. The last straight home is added by itself. */
export function makeRoad(draw: (pen: RoadPen) => unknown): RoadShape {
  const segs: Seg[] = [];
  let { x, y } = ROAD_START as { x: number; y: number };
  /** Heading in radians on the screen (y grows downwards): 0 is right, a quarter turn is down. */
  let h = 0;
  let d = `M${num(x)} ${num(y)}`;
  const go = (len: number): void => {
    if (len < 1e-9) return;
    const x2 = x + len * Math.cos(h);
    const y2 = y + len * Math.sin(h);
    segs.push({ kind: 'line', x1: x, y1: y, x2, y2, len });
    [x, y] = [x2, y2];
    d += ` L${num(x)} ${num(y)}`;
  };
  /** Turn by `by` radians (positive: clockwise on the screen) on a circle of radius r. */
  const turn = (r: number, by: number): void => {
    const side = Math.sign(by);
    const cx = x - Math.sin(h) * r * side;
    const cy = y + Math.cos(h) * r * side;
    const a0 = h - (side * Math.PI) / 2;
    segs.push({ kind: 'arc', cx, cy, r, a0, a1: a0 + by, len: Math.abs(by) * r });
    h += by;
    x = cx + r * Math.cos(a0 + by);
    y = cy + r * Math.sin(a0 + by);
    d += ` A${num(r)} ${num(r)} 0 0 ${side > 0 ? 1 : 0} ${num(x)} ${num(y)}`;
  };
  const facing = (): 1 | -1 => (Math.cos(h) >= 0 ? 1 : -1);
  const level = (): void => {
    // Rounding never adds up: a piece that ends level ends exactly level.
    h = facing() === 1 ? 0 : Math.PI;
  };
  const pen: RoadPen = {
    along(to) {
      go((to - x) * facing());
      return pen;
    },
    ease(dy, r) {
      const a = Math.acos(1 - Math.abs(dy) / (2 * r)) * Math.sign(dy) * facing();
      const y2 = y + dy;
      turn(r, a);
      turn(r, -a);
      level();
      y = y2;
      return pen;
    },
    swing(dy, r) {
      const a = Math.acos(1 - Math.abs(dy) / (2 * r)) * Math.sign(dy) * facing();
      const y0 = y;
      turn(r, a);
      turn(r, -2 * a);
      turn(r, a);
      level();
      y = y0;
      return pen;
    },
    bend(to, corner) {
      const r = corner ?? Math.abs(to - y) / 2;
      const quarter = (Math.PI / 2) * Math.sign(to - y) * facing();
      if (corner === undefined) turn(r, 2 * quarter);
      else {
        turn(r, quarter);
        go(Math.abs(to - y) - r);
        turn(r, quarter);
      }
      level();
      y = to;
      return pen;
    },
  };
  draw(pen);
  pen.along(ROAD_HOME.x);
  return { segs, length: segs.reduce((sum, s) => sum + s.len, 0), d, ribbonD: d.replace(/^M\S+/, 'M32') };
}

/** The road of the first trips: two long rows and two round turns. */
export const VALLEY_ROAD: RoadShape = makeRoad((pen) => pen.along(604).bend(224).along(232).bend(328));
export const ROAD_LENGTH = VALLEY_ROAD.length;
export const ROAD_PATH_D = VALLEY_ROAD.d;

export interface RoadPoint {
  x: number;
  y: number;
  /** Facing: 1 when travelling right, -1 when travelling left. */
  dir: 1 | -1;
  /** Perspective scale for things standing here (smaller far away). */
  scale: number;
}

/** Perspective scale by height on the hillside: 0.9 on the far row, 1.1 on the near row. */
export function scaleAtY(y: number): number {
  const t = Math.min(1, Math.max(0, (y - ROAD_ROWS.far) / (ROAD_ROWS.near - ROAD_ROWS.far)));
  return 0.9 + 0.2 * t;
}

/** Which way a piece of road faces at its fraction t; 0 where it runs straight up or down. */
function facingAt(s: Seg, t: number): 1 | -1 | 0 {
  const dx = s.kind === 'line' ? (s.x2 - s.x1) / s.len : -Math.sin(s.a0 + (s.a1 - s.a0) * t) * Math.sign(s.a1 - s.a0);
  return dx > 1e-6 ? 1 : dx < -1e-6 ? -1 : 0;
}

/** The point `dist` units along the road. Negative distances extend the first row backwards. */
export function pointAtDistance(dist: number, road: RoadShape = VALLEY_ROAD): RoadPoint {
  if (dist <= 0) return { x: ROAD_START.x + dist, y: ROAD_START.y, dir: 1, scale: scaleAtY(ROAD_START.y) };
  const { segs } = road;
  let d = Math.min(dist, road.length);
  let i = 0;
  while (i < segs.length - 1 && d > segs[i].len) {
    d -= segs[i].len;
    i += 1;
  }
  const s = segs[i];
  const t = Math.min(1, d / s.len);
  const a = s.kind === 'arc' ? s.a0 + (s.a1 - s.a0) * t : 0;
  const x = s.kind === 'line' ? s.x1 + (s.x2 - s.x1) * t : s.cx + s.r * Math.cos(a);
  const y = s.kind === 'line' ? s.y1 + (s.y2 - s.y1) * t : s.cy + s.r * Math.sin(a);
  // On a stretch straight down the characters face the way the road is going to turn.
  let dir = facingAt(s, t);
  for (let k = i + 1; dir === 0 && k < segs.length; k += 1) dir = facingAt(segs[k], 1);
  return { x, y, dir: dir || 1, scale: scaleAtY(y) };
}

/**
 * Where space `index` sits on a road of `spaces` spaces. Space 0 is the start,
 * space `spaces` is home. Index -1 is the waiting spot behind the start.
 */
export function spacePoint(index: number, spaces: number, road: RoadShape = VALLEY_ROAD): RoadPoint {
  return pointAtDistance((index / spaces) * road.length, road);
}

/** Distance between neighbouring spaces, in units. */
export const spaceGap = (spaces: number, road: RoadShape = VALLEY_ROAD): number => road.length / spaces;

/** Size of a character token on the board at scale 1 (width x height, anchored bottom-centre). */
export const TOKEN = { w: 62, h: 52 } as const;
