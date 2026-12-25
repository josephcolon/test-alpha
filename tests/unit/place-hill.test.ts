/** The hill made at a stop finds a free piece of meadow beside the road in every place, wherever the stop was. */
import { describe, expect, it } from 'vitest';
import { FLAG_HILL, sceneryBoxes } from '../../src/art';
import { PLACE_IDS } from '../../src/core/types';
import { FIELD, scaleAtY, spacePoint, ZONES } from '../../src/world/layout';
import { PLACES } from '../../src/world/places';

/** The same rules as flagSpot in src/scenes/board.ts, before stars and rainbow. */
const SCALE = 0.8;
const HALF = 19;
const CEILING = ZONES.horizonY + 6;

describe.each(PLACE_IDS)('%s', (id) => {
  const { road } = PLACES[id];
  const keepOut = [...sceneryBoxes(id), ...[ZONES.house, ZONES.yard, ZONES.start, ZONES.goLeft, ZONES.goRight].map((r) => ({ l: r.x, r: r.x + r.w, t: r.y, b: r.y + r.h }))];

  it('leaves room for a new hill on at least two stretches of the road', () => {
    const free: number[] = [];
    for (let c = 1; c <= 23; c += 0.2) {
      const p = spacePoint(c, 24, road);
      const s = scaleAtY(p.y) * SCALE;
      const half = (FLAG_HILL.w * 0.5 * s) / (road.length / 24);
      if ([c - half, c + half].some((k) => Math.abs(spacePoint(k, 24, road).y - p.y) > 0.5)) continue;
      for (const below of [true, false]) {
        const y = below ? p.y + (HALF + 2) * p.scale + FLAG_HILL.h * s : p.y - (HALF - 3) * p.scale;
        const box = { l: p.x - FLAG_HILL.w * 0.5 * s, r: p.x + FLAG_HILL.w * 0.5 * s, t: y - FLAG_HILL.h * s, b: y };
        if (box.t < CEILING || box.b > FIELD.h - 4 || box.l < 4 || box.r > FIELD.w - 4) continue;
        if (keepOut.every((k) => box.r + 4 < k.l || box.l - 4 > k.r || box.b + 2 < k.t || box.t - 2 > k.b)) free.push(c);
      }
    }
    const stretches = free.sort((a, b) => a - b).filter((c, i) => i === 0 || c - (free[i - 1] as number) > 1).length;
    expect(stretches, `free at ${free.map((c) => c.toFixed(1)).join(' ')}`).toBeGreaterThanOrEqual(2);
  });
});
