/**
 * Board geometry in field design units (694 x 390, origin top-left of the play
 * field). Pure maths, no DOM: shared by the art, the board scene, the engine
 * tests and the automated layout checks.
 *
 * The board is a hillside seen from the front: far away at the top, close at
 * the bottom. The road starts far away at the top left, winds across twice and
 * comes home to the house at the bottom centre, between the two players.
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

const line = (x1: number, y1: number, x2: number, y2: number): Seg => ({
  kind: 'line',
  x1,
  y1,
  x2,
  y2,
  len: Math.hypot(x2 - x1, y2 - y1),
});
const DEG = Math.PI / 180;
const arc = (cx: number, cy: number, r: number, deg0: number, deg1: number): Seg => ({
  kind: 'arc',
  cx,
  cy,
  r,
  a0: deg0 * DEG,
  a1: deg1 * DEG,
  len: Math.abs(deg1 - deg0) * DEG * r,
});

/** Row heights (the line the characters stand on) and the turn radius. */
export const ROAD_ROWS = { far: 120, middle: 224, near: 328, radius: 52 } as const;

const SEGS: Seg[] = [
  line(128, 120, 604, 120), // far row, travelling right
  arc(604, 172, 52, -90, 90), // right-hand turn
  line(604, 224, 232, 224), // middle row, travelling left
  arc(232, 276, 52, -90, -270), // left-hand turn
  line(232, 328, 300, 328), // short home stretch to the house
];

export const ROAD_LENGTH = SEGS.reduce((sum, s) => sum + s.len, 0);

/** SVG path data for the road centre line (field units). */
export const ROAD_PATH_D =
  'M128 120 L604 120 A52 52 0 0 1 604 224 L232 224 A52 52 0 0 0 232 328 L300 328';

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

/** The point `dist` units along the road. Negative distances extend the first row backwards. */
export function pointAtDistance(dist: number): RoadPoint {
  if (dist <= 0) {
    return { x: 128 + dist, y: 120, dir: 1, scale: scaleAtY(120) };
  }
  let d = Math.min(dist, ROAD_LENGTH);
  for (const s of SEGS) {
    if (d <= s.len || s === SEGS[SEGS.length - 1]) {
      const t = s.len === 0 ? 0 : Math.min(1, d / s.len);
      if (s.kind === 'line') {
        const x = s.x1 + (s.x2 - s.x1) * t;
        const y = s.y1 + (s.y2 - s.y1) * t;
        return { x, y, dir: s.x2 >= s.x1 ? 1 : -1, scale: scaleAtY(y) };
      }
      const a = s.a0 + (s.a1 - s.a0) * t;
      const x = s.cx + s.r * Math.cos(a);
      const y = s.cy + s.r * Math.sin(a);
      // Tangent direction along increasing t.
      const sign = s.a1 >= s.a0 ? 1 : -1;
      const tx = -Math.sin(a) * sign;
      return { x, y, dir: tx >= 0 ? 1 : -1, scale: scaleAtY(y) };
    }
    d -= s.len;
  }
  return { x: 300, y: 328, dir: 1, scale: scaleAtY(328) };
}

/**
 * Where space `index` sits on a road of `spaces` spaces. Space 0 is the start,
 * space `spaces` is home. Index -1 is the waiting spot behind the start.
 */
export function spacePoint(index: number, spaces: number): RoadPoint {
  return pointAtDistance((index / spaces) * ROAD_LENGTH);
}

/** Distance between neighbouring spaces, in units. */
export const spaceGap = (spaces: number): number => ROAD_LENGTH / spaces;

/** Size of a character token on the board at scale 1 (width x height, anchored bottom-centre). */
export const TOKEN = { w: 62, h: 52 } as const;
