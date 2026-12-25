/** Every place's drawing keeps off the road, the buttons, the house and the HUD, and its map picture is whole. */
import { describe, expect, it } from 'vitest';
import { boardLightsSvg, boardSvg, placeArt, placePictureSvg, sceneryBoxes, todLayerSvg } from '../../src/art';
import type { Box } from '../../src/art/places/contract';
import { PLACE_IDS } from '../../src/core/types';
import { BLEED, FIELD, pointAtDistance, ZONES, type Rect } from '../../src/world/layout';
import { PLACES } from '../../src/world/places';

const meets = (b: Box, r: Rect): boolean => b.l < r.x + r.w && r.x < b.r && b.t < r.y + r.h && r.y < b.b;
/** Half the road with its kerb. */
const HALF = 20;

describe.each(PLACE_IDS)('%s', (id) => {
  const art = placeArt(id);
  const { road, landmark, hill } = PLACES[id];
  const points = Array.from({ length: Math.floor(road.length / 4) + 1 }, (_, i) => pointAtDistance(i * 4, road));

  it('keeps what stands on the ground off the road', () => {
    for (const p of art.props) {
      // Where it stands must be clear; a crown may lean over the far kerb.
      const foot = { x: (p.box.l + p.box.r) / 2, y: p.y };
      const half = Math.min(8, (p.box.r - p.box.l) / 2);
      for (const q of points) {
        const dx = Math.max(0, Math.abs(q.x - foot.x) - half);
        expect(Math.hypot(dx, q.y - foot.y), `foot ${foot.x},${foot.y} at road ${q.x.toFixed()},${q.y.toFixed()}`).toBeGreaterThanOrEqual(HALF - 4);
        const covers = q.x > p.box.l + 3 && q.x < p.box.r - 3 && q.y > p.box.t && q.y < p.y;
        expect(covers, `${foot.x},${foot.y} hides the road at ${q.x.toFixed()},${q.y.toFixed()}`).toBe(false);
      }
    }
  });

  it('keeps clear of the buttons, the house, the start and the landmark', () => {
    for (const p of art.props) {
      const at = `prop at ${((p.box.l + p.box.r) / 2).toFixed()},${p.y}`;
      for (const zone of [ZONES.goLeft, ZONES.goRight, ZONES.house, { ...ZONES.start, h: 40 }, ZONES.menu, ZONES.rail, landmark]) expect(meets(p.box, zone), at).toBe(false);
      expect(p.box.r).toBeGreaterThan(-BLEED);
      expect(p.box.l).toBeLessThan(FIELD.w + BLEED);
    }
  });

  it('leaves the old hill its room', () => {
    const room: Box = { l: hill.x - 20, r: hill.x + 20, t: hill.y - 30, b: hill.y };
    for (const b of sceneryBoxes(id)) expect(b.l < room.r && room.l < b.r && b.t < room.b && room.t < b.b, `${b.l},${b.t}`).toBe(false);
  });

  it('lets what moves travel clear of the road, and the zones, slowly', () => {
    for (const l of art.life ?? []) {
      const [dx, dy] = l.move.kind === 'glide' ? [l.move.dx, l.move.dy] : [0, 0];
      const swept: Box = { l: l.x + l.box.l + Math.min(0, dx), r: l.x + l.box.r + Math.max(0, dx), t: l.y + l.box.t + Math.min(0, dy), b: l.y + l.box.b + Math.max(0, dy) };
      const seen = `${l.move.kind} at ${l.x},${l.y}`;
      for (const zone of [ZONES.goLeft, ZONES.goRight, ZONES.house, ZONES.yard, { ...ZONES.start, h: 40 }]) expect(meets(swept, zone), seen).toBe(false);
      // The convoy is drawn over it; it may look over the kerb, but never lies on the road itself.
      for (const q of points) expect(q.x > swept.l && q.x < swept.r && q.y > swept.t && q.y < swept.b, `${seen} on the road at ${q.x.toFixed()},${q.y.toFixed()}`).toBe(false);
      expect(l.seconds).toBeGreaterThanOrEqual(3);
      // Nothing hurries: under 18 units a second at its quickest.
      expect((Math.hypot(dx, dy) / l.seconds) * 1.6, seen).toBeLessThan(18);
      expect(l.svg).not.toMatch(/<filter|<mask|NaN|undefined/);
    }
    expect((art.life ?? []).length).toBeLessThanOrEqual(2);
  });

  it('stays light: a still board of a sensible size', () => {
    const board = boardSvg({ place: id, start: 'school', mirrored: false });
    const shapes = board.match(/<(rect|circle|ellipse|path)\b/g)?.length ?? 0;
    expect(shapes).toBeLessThan(1100);
    expect(board.length).toBeLessThan(110_000);
  });

  it('draws the whole board, its lights and a picture, without filters or masks', () => {
    for (const start of ['school', 'park'] as const) {
      const all = boardSvg({ place: id, start, mirrored: false }) + boardLightsSvg({ place: id, start, mirrored: true }) + placePictureSvg(id) + todLayerSvg('golden', id) + todLayerSvg('dusk', id);
      expect(all).not.toMatch(/<filter|<mask|NaN|undefined|<text/);
      expect(all).toContain('</svg>');
    }
  });
});

it('gives every place a picture of its own', () => {
  expect(new Set(PLACE_IDS.map(placePictureSvg)).size).toBe(PLACE_IDS.length);
});
