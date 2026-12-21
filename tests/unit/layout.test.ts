import { describe, expect, it } from 'vitest';
import {
  BLEED,
  FIELD,
  ROAD_LENGTH,
  ROAD_PATH_D,
  ROAD_ROWS,
  STAGE_VIEWBOX,
  TOKEN,
  ZONES,
  pointAtDistance,
  scaleAtY,
  spaceGap,
  spacePoint,
  type Rect,
  type RoadPoint,
} from '../../src/world/layout';
import { MAX_SPACES, MIN_SPACES } from '../../src/engine';

/** Gap that children's targets keep from each other, in design units (CLAUDE.md). */
const MARGIN = 18;
const ROAD_SIZES = Array.from({ length: MAX_SPACES - MIN_SPACES + 1 }, (_, i) => MIN_SPACES + i);

/** The box a character token covers when it stands on `p` (anchored bottom-centre, scaled by perspective). */
const tokenBox = (p: RoadPoint): Rect => {
  const w = TOKEN.w * p.scale;
  const h = TOKEN.h * p.scale;
  return { x: p.x - w / 2, y: p.y - h, w, h };
};
const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
const dist = (a: RoadPoint, b: RoadPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

describe('the field', () => {
  it('is 694 x 390 with 75.5 units of bleed either side', () => {
    expect(FIELD).toEqual({ w: 694, h: 390 });
    expect(BLEED).toBe(75.5);
    expect(STAGE_VIEWBOX).toBe('-75.5 0 845 390');
  });

  it('the GO buttons are big enough, mirror each other and clear the bottom edge', () => {
    for (const go of [ZONES.goLeft, ZONES.goRight]) {
      expect(go.w).toBeGreaterThanOrEqual(104);
      expect(go.h).toBeGreaterThanOrEqual(104);
      expect(FIELD.h - (go.y + go.h)).toBeGreaterThanOrEqual(24);
      expect(inside(go, { x: 0, y: 0, w: FIELD.w, h: FIELD.h })).toBe(true);
    }
    expect(ZONES.goLeft.x).toBe(FIELD.w - (ZONES.goRight.x + ZONES.goRight.w));
    expect(ZONES.goLeft.y).toBe(ZONES.goRight.y);
  });

  it('the house and the yard sit between the two GO buttons without touching them', () => {
    for (const r of [ZONES.house, ZONES.yard]) {
      expect(overlap(r, ZONES.goLeft)).toBe(false);
      expect(overlap(r, ZONES.goRight)).toBe(false);
      expect(inside(r, { x: 0, y: 0, w: FIELD.w, h: FIELD.h })).toBe(true);
    }
    expect(overlap(ZONES.house, ZONES.yard)).toBe(false);
  });
});

describe('the road', () => {
  it('has the expected length: two long rows, two half-circle turns and the home stretch', () => {
    const rows = 604 - 128 + (604 - 232) + (300 - 232);
    const turns = 2 * Math.PI * ROAD_ROWS.radius;
    expect(ROAD_LENGTH).toBeCloseTo(rows + turns, 6);
    expect(ROAD_LENGTH).toBeCloseTo(1242.73, 1);
  });

  it('the rows are two turn-radii apart', () => {
    expect(ROAD_ROWS.middle - ROAD_ROWS.far).toBe(2 * ROAD_ROWS.radius);
    expect(ROAD_ROWS.near - ROAD_ROWS.middle).toBe(2 * ROAD_ROWS.radius);
  });

  it('the path data starts and ends where the road does', () => {
    expect(ROAD_PATH_D.startsWith('M128 120')).toBe(true);
    expect(ROAD_PATH_D.endsWith('L300 328')).toBe(true);
  });

  it('space 0 is the start and space n is home, for every road size', () => {
    for (const n of ROAD_SIZES) {
      const start = spacePoint(0, n);
      expect(start).toMatchObject({ x: 128, y: ROAD_ROWS.far, dir: 1 });
      const home = spacePoint(n, n);
      expect(home.x).toBeCloseTo(300, 6);
      expect(home.y).toBeCloseTo(ROAD_ROWS.near, 6);
      expect(home.dir).toBe(1);
    }
  });

  it('home is on the forecourt just left of the house, the start beside the start building', () => {
    const home = spacePoint(24, 24);
    expect(home.x).toBeLessThan(ZONES.house.x);
    expect(home.x).toBeGreaterThan(ZONES.house.x - 40);
    expect(home.y).toBeGreaterThanOrEqual(ZONES.house.y);
    expect(home.y).toBeLessThanOrEqual(ZONES.house.y + ZONES.house.h);
    expect(spacePoint(0, 24).x).toBeGreaterThanOrEqual(ZONES.start.x + ZONES.start.w);
  });

  it('the waiting spot (space -1) is one gap behind the start, on the same row', () => {
    for (const n of ROAD_SIZES) {
      const wait = spacePoint(-1, n);
      expect(wait.y).toBe(ROAD_ROWS.far);
      expect(wait.x).toBeCloseTo(128 - spaceGap(n), 6);
      expect(wait.dir).toBe(1);
    }
  });

  it('distances past the end stay at home', () => {
    const end = pointAtDistance(ROAD_LENGTH);
    const past = pointAtDistance(ROAD_LENGTH + 500);
    expect(past.x).toBeCloseTo(end.x, 6);
    expect(past.y).toBeCloseTo(end.y, 6);
  });

  it('the road is continuous: a small step along it is a small step on screen', () => {
    for (let d = 0; d + 2 <= ROAD_LENGTH; d += 2) {
      const step = dist(pointAtDistance(d), pointAtDistance(d + 2));
      expect(step).toBeLessThanOrEqual(2.0001);
      expect(step).toBeGreaterThan(1.9);
    }
  });

  it('neighbouring spaces are evenly spaced along the road', () => {
    for (const n of ROAD_SIZES) {
      const gap = spaceGap(n);
      expect(gap).toBeCloseTo(ROAD_LENGTH / n, 9);
      for (let i = 0; i < n; i++) {
        const a = spacePoint(i, n);
        const b = spacePoint(i + 1, n);
        const d = dist(a, b);
        // Straight-line distance equals the gap on the rows and is a little shorter across a turn.
        expect(d).toBeLessThanOrEqual(gap + 1e-6);
        expect(d).toBeGreaterThan(gap * 0.85);
        if (a.y === b.y) expect(d).toBeCloseTo(gap, 6);
      }
    }
  });

  it('spaces are far enough apart for two tokens to stand in a row', () => {
    for (const n of ROAD_SIZES) expect(spaceGap(n)).toBeGreaterThan(44);
  });

  it('every space keeps a token inside the field', () => {
    const field: Rect = { x: 0, y: 0, w: FIELD.w, h: FIELD.h };
    for (const n of ROAD_SIZES) {
      for (let i = -1; i <= n; i++) {
        const box = tokenBox(spacePoint(i, n));
        expect(inside(box, field), `space ${i} of ${n}`).toBe(true);
        // Below the sky band where the HUD lives (the far row's heads may reach just into it).
        expect(box.y + box.h).toBeGreaterThan(ZONES.horizonY);
      }
    }
  });

  it('every space keeps a token, with an 18 unit margin, out of both GO zones', () => {
    for (const n of ROAD_SIZES) {
      for (let i = -1; i <= n; i++) {
        const box = grow(tokenBox(spacePoint(i, n)), MARGIN);
        expect(overlap(box, ZONES.goLeft), `space ${i} of ${n} vs left GO`).toBe(false);
        expect(overlap(box, ZONES.goRight), `space ${i} of ${n} vs right GO`).toBe(false);
      }
    }
  });

  it('the whole road line, not just the spaces, stays clear of the GO zones', () => {
    for (let d = 0; d <= ROAD_LENGTH; d += 4) {
      const box = grow(tokenBox(pointAtDistance(d)), MARGIN);
      expect(overlap(box, ZONES.goLeft)).toBe(false);
      expect(overlap(box, ZONES.goRight)).toBe(false);
    }
  });

  it('tokens on the road never cover the turn banners or the star rail', () => {
    for (let d = 0; d <= ROAD_LENGTH; d += 4) {
      const box = tokenBox(pointAtDistance(d));
      for (const hud of [ZONES.bannerLeft, ZONES.bannerRight, ZONES.rail]) expect(overlap(box, hud)).toBe(false);
    }
  });
});

describe('facing and perspective', () => {
  it('faces right on the far row, left on the middle row, right again on the way home', () => {
    for (const n of ROAD_SIZES) {
      for (let i = 0; i <= n; i++) {
        const p = spacePoint(i, n);
        if (p.y === ROAD_ROWS.far) expect(p.dir, `space ${i} of ${n}`).toBe(1);
        if (Math.abs(p.y - ROAD_ROWS.middle) < 1e-9 && p.x > 232 && p.x < 604) expect(p.dir, `space ${i} of ${n}`).toBe(-1);
        if (Math.abs(p.y - ROAD_ROWS.near) < 1e-9 && p.x > 232) expect(p.dir, `space ${i} of ${n}`).toBe(1);
      }
    }
  });

  it('every road size has spaces on all three rows', () => {
    for (const n of ROAD_SIZES) {
      const dirs = Array.from({ length: n + 1 }, (_, i) => spacePoint(i, n));
      expect(dirs.some((p) => p.y === ROAD_ROWS.far && p.dir === 1)).toBe(true);
      expect(dirs.some((p) => Math.abs(p.y - ROAD_ROWS.middle) < 1e-9 && p.dir === -1)).toBe(true);
      expect(dirs.filter((p) => p.dir === -1).length).toBeGreaterThan(5);
    }
  });

  it('facing flips exactly twice along the road: into the middle row and out of it', () => {
    let flips = 0;
    let dir = pointAtDistance(0).dir;
    for (let d = 1; d <= ROAD_LENGTH; d += 1) {
      const next = pointAtDistance(d).dir;
      if (next !== dir) flips++;
      dir = next;
    }
    expect(flips).toBe(2);
    // Half way round each turn is where the flip happens.
    const firstTurnMid = 476 + (Math.PI * ROAD_ROWS.radius) / 2;
    expect(pointAtDistance(firstTurnMid - 5).dir).toBe(1);
    expect(pointAtDistance(firstTurnMid + 5).dir).toBe(-1);
    const secondTurnMid = 476 + Math.PI * ROAD_ROWS.radius + 372 + (Math.PI * ROAD_ROWS.radius) / 2;
    expect(pointAtDistance(secondTurnMid - 5).dir).toBe(-1);
    expect(pointAtDistance(secondTurnMid + 5).dir).toBe(1);
  });

  it('things are smaller far away and larger close by', () => {
    expect(scaleAtY(ROAD_ROWS.far)).toBeCloseTo(0.9, 9);
    expect(scaleAtY(ROAD_ROWS.middle)).toBeCloseTo(1.0, 9);
    expect(scaleAtY(ROAD_ROWS.near)).toBeCloseTo(1.1, 9);
    expect(scaleAtY(0)).toBeCloseTo(0.9, 9);
    expect(scaleAtY(999)).toBeCloseTo(1.1, 9);
    for (let d = 0; d <= ROAD_LENGTH; d += 10) {
      const p = pointAtDistance(d);
      expect(p.scale).toBeCloseTo(scaleAtY(p.y), 9);
    }
    // The convoy only ever comes closer.
    let last = 0;
    for (let d = 0; d <= ROAD_LENGTH; d += 5) {
      const s = pointAtDistance(d).scale;
      expect(s).toBeGreaterThanOrEqual(last - 1e-9);
      last = s;
    }
  });
});
