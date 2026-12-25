import { describe, expect, it } from 'vitest';
import { GEAR_COUNT, lawnTramSvg, MODULE_COUNT, MODULES, opens, pipeRect, planEngine, radius, spread, TILE, VEHICLES, vehicleSvg, type Gear } from '../../src/activities/draw-engine-room';
import { makeRng } from '../../src/core/rng';
import type { Level } from '../../src/core/types';

const LEVELS: Level[] = [1, 2, 3, 4, 5];
const each = (fn: (level: Level, p: ReturnType<typeof planEngine>) => void) => {
  for (const level of LEVELS) for (let seed = 1; seed <= 80; seed += 1) {
    const rng = makeRng(seed);
    const reach = MODULES.items.filter((i) => (i.level ?? 1) <= level).map((i) => i.id);
    fn(level, planEngine(level, rng, rng.pick(reach), reach));
  }
};
/** How far round (0..1 of a tooth) a gear is, seen from `angle`. */
const phase = (g: Gear, angle: number): number => ((((angle - g.turn) * g.teeth) / (2 * Math.PI)) % 1 + 1) % 1;

describe('engine-room', () => {
  it('has the right number of different jobs', () => {
    each((level, p) => {
      expect(p.modules).toHaveLength(MODULE_COUNT[level]);
      expect(new Set(p.modules).size).toBe(p.modules.length);
      expect(p.gears).toHaveLength(GEAR_COUNT[level] + 2);
      expect([...p.gearTray].sort()).toEqual(Array.from({ length: GEAR_COUNT[level] }, (_, i) => i));
    });
  });
  it('lets the gears touch, mesh and stay on the board', () => {
    each((_, p) => {
      p.gears.forEach((g, i) => {
        expect(g.x - radius(g.teeth)).toBeGreaterThan(140);
        expect(g.x + radius(g.teeth)).toBeLessThan(554);
        expect(g.y - radius(g.teeth)).toBeGreaterThan(130);
        expect(g.y + radius(g.teeth)).toBeLessThan(266);
        const b = p.gears[i + 1];
        if (!b) return;
        expect(Math.hypot(b.x - g.x, b.y - g.y)).toBeCloseTo(radius(g.teeth) + radius(b.teeth), 6);
        const a = Math.atan2(b.y - g.y, b.x - g.x);
        // They turn opposite ways, so a tooth here is a gap there.
        const sum = phase(g, a) + phase(b, a + Math.PI);
        expect(Math.abs(((sum - 0.5) % 1) - Math.round((sum - 0.5) % 1))).toBeLessThan(1e-6);
        // Gears that are not neighbours stay clear of each other.
        const c = p.gears[i + 2];
        if (c) expect(Math.hypot(c.x - g.x, c.y - g.y)).toBeGreaterThan(radius(g.teeth) + radius(c.teeth) + 8);
      });
    });
  });
  it('joins the pipes from one side to the other when every tile is right, and none is right at first', () => {
    const across = { l: 'r', r: 'l', t: 'b', b: 't' } as const;
    each((_, p) => {
      const { tiles, cols, from, to } = p.pipes;
      expect(tiles[0]).toMatchObject({ col: 0, row: from });
      expect(tiles[tiles.length - 1]).toMatchObject({ col: cols - 1, row: to });
      expect(opens(tiles[0].kind, tiles[0].right).has('l')).toBe(true);
      expect(opens(tiles[tiles.length - 1].kind, tiles[tiles.length - 1].right).has('r')).toBe(true);
      expect(new Set(tiles.map((t) => `${t.col}.${t.row}`)).size).toBe(tiles.length);
      tiles.forEach((t, i) => {
        expect(t.needs).toBeGreaterThanOrEqual(1);
        expect([...opens(t.kind, t.right - t.needs)].sort()).not.toEqual([...opens(t.kind, t.right)].sort());
        const next = tiles[i + 1];
        if (!next) return;
        const side = next.col > t.col ? 'r' : next.row > t.row ? 'b' : 't';
        expect(opens(t.kind, t.right).has(side)).toBe(true);
        expect(opens(next.kind, next.right).has(across[side])).toBe(true);
      });
    });
  });
  it('keeps everything to touch apart', () => {
    expect(pipeRect(4, 1, 0).x - pipeRect(4, 0, 0).x - TILE).toBeGreaterThanOrEqual(18);
    expect(pipeRect(4, 0, 1).y - pipeRect(4, 0, 0).y - TILE).toBeGreaterThanOrEqual(18);
    for (const n of [2, 3, 4]) expect(spread(n, 1) - spread(n, 0) - 84).toBeGreaterThanOrEqual(18);
  });
  it('draws every vehicle, and nothing it does not know', () => {
    for (const v of VEHICLES.items) {
      expect(vehicleSvg(v.id, 'red', ['cat', 'duck'])).not.toMatch(/undefined|NaN/);
      expect(lawnTramSvg(v.id, 'white')).toContain('<svg');
    }
    expect(lawnTramSvg('rocket', 'red')).toBeNull();
  });
});
