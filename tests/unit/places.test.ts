/** Every place keeps the promises of the board: the same start, house and buttons, and a road of its own between them. */
import { describe, expect, it } from 'vitest';
import { PLACE_IDS, type PlaceId } from '../../src/core/types';
import { MAX_SPACES, MIN_SPACES } from '../../src/engine';
import { LINES } from '../../src/content/all-lines';
import { BLEED, FIELD, pointAtDistance, ROAD_HOME, ROAD_START, scaleAtY, spaceGap, spacePoint, TOKEN, ZONES, type Rect, type RoadPoint } from '../../src/world/layout';
import { isOpen, justOpened, openPlaces, PLACES, proposePlace, visit } from '../../src/world/places';

const SIZES = Array.from({ length: MAX_SPACES - MIN_SPACES + 1 }, (_, i) => MIN_SPACES + i);
const tokenBox = (p: RoadPoint): Rect => ({ x: p.x - (TOKEN.w * p.scale) / 2, y: p.y - TOKEN.h * p.scale, w: TOKEN.w * p.scale, h: TOKEN.h * p.scale });
const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** How far a point is from a box (0 inside). */
const away = (p: { x: number; y: number }, r: Rect): number => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));
/** Half the road with its kerb. */
const HALF = 20;

describe.each(PLACE_IDS)('%s', (id: PlaceId) => {
  const place = PLACES[id];
  const { road } = place;
  const steps = Array.from({ length: Math.floor(road.length / 2) + 1 }, (_, i) => i * 2);

  it('has the id of its key and a caption line', () => {
    expect(place.id).toBe(id);
    expect(LINES.some((l) => l.id === place.lineId)).toBe(true);
  });

  it('starts beside the start building and ends on the forecourt, heading right', () => {
    expect(pointAtDistance(0, road)).toMatchObject({ ...ROAD_START, dir: 1 });
    const home = pointAtDistance(road.length, road);
    expect(home.x).toBeCloseTo(ROAD_HOME.x, 1);
    expect(home.y).toBeCloseTo(ROAD_HOME.y, 1);
    expect(home.dir).toBe(1);
    expect(spacePoint(-1, 24, road).y).toBe(ROAD_START.y);
  });

  it('is long enough for two characters in a row, and about as long as the others', () => {
    for (const n of SIZES) expect(spaceGap(n, road)).toBeGreaterThan(44);
    expect(road.length).toBeLessThan(1340);
  });

  it('has no jumps and no kinks', () => {
    for (const d of steps) {
      if (d + 2 > road.length) break;
      const [a, b] = [pointAtDistance(d, road), pointAtDistance(d + 2, road)];
      const step = Math.hypot(a.x - b.x, a.y - b.y);
      expect(step, `at ${d}`).toBeGreaterThan(1.9);
      expect(step, `at ${d}`).toBeLessThan(2.01);
    }
  });

  it('turns round exactly twice, and never flickers on a straight way down', () => {
    let flips = 0;
    for (let d = 1; d <= road.length; d += 1) if (pointAtDistance(d, road).dir !== pointAtDistance(d - 1, road).dir) flips += 1;
    expect(flips).toBe(2);
  });

  it('keeps the characters in the field and clear of buttons, banners and rail', () => {
    for (const d of steps) {
      const p = pointAtDistance(d, road);
      const box = tokenBox(p);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(FIELD.w);
      expect(p.scale).toBeCloseTo(scaleAtY(p.y), 9);
      for (const go of [ZONES.goLeft, ZONES.goRight]) expect(overlap(grow(box, 18), go), `at ${d}`).toBe(false);
      for (const hud of [ZONES.bannerLeft, ZONES.bannerRight, ZONES.rail, ZONES.menu]) expect(overlap(box, hud), `at ${d}`).toBe(false);
    }
  });

  it('never runs through the house, the yard, the start or itself', () => {
    const points = steps.map((d) => ({ d, ...pointAtDistance(d, road) }));
    for (const p of points) {
      expect(away(p, ZONES.yard)).toBeGreaterThan(HALF - 4);
      if (p.d < road.length - 60) expect(away(p, ZONES.house)).toBeGreaterThan(HALF - 6);
      expect(away(p, ZONES.start)).toBeGreaterThan(13);
      for (const q of points) if (Math.abs(p.d - q.d) > 160) expect(Math.hypot(p.x - q.x, p.y - q.y), `${p.d} and ${q.d}`).toBeGreaterThan(2 * HALF + 18);
    }
  });

  it('has level stretches for the rainbow and the little hill', () => {
    let level = 0;
    for (const d of steps) if (Math.abs(pointAtDistance(d, road).y - pointAtDistance(d + 100, road).y) < 0.5) level += 2;
    expect(level).toBeGreaterThan(200);
  });

  it('has its water and its landmark beside the road, clear of each other and of every zone', () => {
    const pond: Rect = { x: place.water.x - 50, y: place.water.y - 20, w: 100, h: 41 };
    const zones = [ZONES.goLeft, ZONES.goRight, ZONES.house, ZONES.yard, ZONES.start, ZONES.bannerLeft, ZONES.bannerRight, ZONES.rail];
    const roadAway = (r: Rect): number => Math.min(...steps.map((d) => away(pointAtDistance(d, road), r)));
    expect(roadAway(grow(pond, -10))).toBeGreaterThan(HALF);
    const mark = place.landmark;
    expect(roadAway({ ...mark, y: mark.y + mark.h - 10, h: 10 })).toBeGreaterThan(HALF - 4);
    expect(overlap(mark, pond)).toBe(false);
    for (const z of zones) {
      expect(overlap(mark, z)).toBe(false);
      expect(overlap(pond, z)).toBe(false);
    }
    expect(mark.x).toBeGreaterThan(-BLEED);
  });
});

describe('the map', () => {
  it('opens three places at once, and one more after each of the next two trips', () => {
    expect(openPlaces(0)).toEqual(['valley', 'farm', 'seaside']);
    expect(openPlaces(1)).toEqual(['valley', 'farm', 'seaside', 'snow']);
    expect(openPlaces(2)).toEqual([...PLACE_IDS]);
    // A save with finished trips counts.
    expect(openPlaces(30)).toEqual([...PLACE_IDS]);
    expect([0, 1, 2, 3].map(justOpened)).toEqual([null, 'snow', 'city', null]);
  });

  it('proposes the valley first, then what has just opened, then what was never seen, then the longest ago', () => {
    let visited: PlaceId[] = [];
    const trips: PlaceId[] = [];
    for (let n = 0; n < 9; n += 1) {
      const next = proposePlace(visited, n);
      expect(isOpen(next, n)).toBe(true);
      trips.push(next);
      visited = visit(visited, next);
    }
    expect(trips).toEqual(['valley', 'snow', 'city', 'farm', 'seaside', 'valley', 'snow', 'city', 'farm']);
  });

  it('never proposes the place of the trip that has just ended', () => {
    for (const last of PLACE_IDS) for (const n of [2, 9]) expect(proposePlace(visit([...PLACE_IDS], last), n)).not.toBe(last);
  });
});
