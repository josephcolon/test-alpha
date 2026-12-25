import { describe, expect, it } from 'vitest';
import { CARES, HOW_MANY, lawnTractorSvg, LOADS, PARTS, planTractor, slotRect, trayRect } from '../../src/activities/draw-tractor-shop';
import { makeRng } from '../../src/core/rng';
import type { Level } from '../../src/core/types';

const LEVELS: Level[] = [1, 2, 3, 4, 5];
const reach = (level: Level) => ({
  parts: PARTS.items.filter((i) => (i.level ?? 1) <= level).map((i) => i.id),
  cares: CARES.items.filter((i) => (i.level ?? 1) <= level).map((i) => i.id),
  loads: LOADS.items.filter((i) => (i.level ?? 1) <= level).map((i) => i.id),
});

describe('tractor-shop', () => {
  it('plans a whole engine at every level', () => {
    for (const level of LEVELS) for (let seed = 1; seed <= 60; seed += 1) {
      const rng = makeRng(seed);
      const r = reach(level);
      const [lead, care] = [rng.pick(r.parts), rng.pick(r.cares)];
      const p = planTractor(level, rng, lead, care, r);
      expect(p.slots).toHaveLength(HOW_MANY[level]);
      expect(new Set(p.slots).size).toBe(p.slots.length);
      expect(p.slots).toContain(lead);
      expect(p.cares).toContain(care);
      expect(new Set(p.cares).size).toBe(p.cares.length);
      for (const s of p.slots) expect(r.parts).toContain(s);
      for (const c of p.cares) expect(r.cares).toContain(c);
      expect([...p.tray].sort()).toEqual(p.slots.map((_, i) => i));
      expect(new Set(p.loads).size).toBe(3);
      // open, pull, fit and start, with the cares: never more than six steps
      expect(4 + p.cares.length).toBeLessThanOrEqual(6);
    }
  });
  it('gives the same plan for the same seed', () => {
    const go = () => planTractor(5, makeRng(9), 'belt', 'oil', reach(5));
    expect(go()).toEqual(go());
  });
  it('keeps the places apart and big enough', () => {
    for (const n of [2, 3, 4]) for (const at of [slotRect, trayRect]) for (let i = 0; i < n; i += 1) {
      const r = at(n, i);
      expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(80);
      expect(r.y + r.h).toBeLessThanOrEqual(366);
      if (i) expect(r.x - at(n, i - 1).x - at(n, i - 1).w).toBeGreaterThanOrEqual(18);
    }
  });
  it('draws every load for the lawn, and nothing it does not know', () => {
    for (const l of LOADS.items) expect(lawnTractorSvg(l.id, 'red')).toContain('<svg');
    expect(lawnTractorSvg('nothing', 'red')).toBeNull();
  });
});
