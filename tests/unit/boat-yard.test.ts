import { describe, expect, it } from 'vitest';
import { BOATS, CREW, CREW_X, EXTRAS, lawnBoatSvg, planBoat, PLANKS, plankRect, plankTray, TOPS, wholeBoat } from '../../src/activities/draw-boat-yard';
import { fabric } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import type { DyeColor, Level, PatternKind } from '../../src/core/types';

const LEVELS: Level[] = [1, 2, 3, 4, 5];
const colours: DyeColor[] = ['red', 'blue', 'green', 'white', 'yellow'];
const patterns: PatternKind[] = ['plain', 'dots', 'stripes', 'stars'];

describe('boat-yard', () => {
  it('plans every boat and job at every level', () => {
    for (const level of LEVELS) for (const boat of BOATS.items) for (const extra of EXTRAS.items) for (let seed = 1; seed <= 10; seed += 1) {
      const p = planBoat(level, makeRng(seed), boat.id, extra.id, { colours, patterns });
      expect(p.planks).toHaveLength(PLANKS[level]);
      expect(new Set(p.planks).size).toBe(p.planks.length);
      expect([...p.tray].sort()).toEqual(p.planks.map((_, i) => i));
      expect(p.extra).toBe(level === 1 ? null : extra.id);
      expect(p.paints).toHaveLength(3);
      expect(new Set(p.paints.map((f) => f.color)).size).toBe(3);
      expect(p.paints.some((f) => f.pattern !== 'plain')).toBe(true);
      for (const f of p.paints) expect(f.accent).not.toBe(f.color);
      expect(p.crew).toHaveLength(CREW[level]);
      expect(p.crew.length).toBeLessThanOrEqual(CREW_X[boat.id].length);
      expect(p.peek).toBeLessThan(p.planks.length);
      for (const t of p.tops) expect(TOPS[boat.id][t]).toBeDefined();
    }
  });
  it('keeps the planks apart and big enough', () => {
    for (const n of [2, 3, 4]) for (const at of [plankRect, plankTray]) for (let i = 0; i < n; i += 1) {
      const r = at(n, i);
      expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(80);
      expect(r.y + r.h).toBeLessThanOrEqual(366);
      if (i) expect(r.x - at(n, i - 1).x - at(n, i - 1).w).toBeGreaterThanOrEqual(18);
    }
  });
  it('draws every boat, and nothing it does not know', () => {
    for (const b of BOATS.items) {
      expect(wholeBoat(b.id, fabric('red'), fabric('white'))).not.toMatch(/undefined|NaN/);
      expect(lawnBoatSvg(b.id, fabric('white'), 'red')).toContain('<svg');
    }
    expect(lawnBoatSvg('raft', fabric('red'), 'red')).toBeNull();
  });
});
