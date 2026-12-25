import { describe, expect, it } from 'vitest';
import { BUILD, BUILD_DEFS, BUILDS, buildStyle, clods, colourSets, FILLS, FINDS, inOrder, lawnBuildSvg, partsOf, partSquare, PIT, pitDepth, planSite, type BuildId } from '../../src/activities/draw-digger-site';
import { along, easeInOut, reach } from '../../src/activities/reach';
import { fabric } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';

const LEVELS = [1, 2, 3, 4, 5];
const fills = FILLS.items.map((f) => f.id);
const finds = FINDS.items.map((f) => f.id);

describe('digger-site: the round', () => {
  it('has a plan that holds together at every level', () => {
    for (const level of LEVELS)
      for (let seed = 1; seed <= 60; seed += 1) {
        const p = planSite(level, makeRng(seed), fills, 'shell', finds);
        expect(p.clods).toEqual(clods(level));
        expect(p.clods.length).toBeGreaterThanOrEqual(3);
        expect(p.clods.length).toBeLessThanOrEqual(7);
        expect(p.loads).toBeLessThan(p.fills.length);
        expect(new Set(p.fills).size).toBe(p.fills.length);
        expect(p.hidden[0].find).toBe('shell');
        expect(new Set(p.hidden.map((h) => h.clod)).size).toBe(p.hidden.length);
        expect(new Set(p.hidden.map((h) => h.find)).size).toBe(p.hidden.length);
        for (const h of p.hidden) expect(p.clods[h.clod]).toBeDefined();
        expect(p.bumps).toBeGreaterThanOrEqual(3);
      }
  });
  it('works with the smallest shelf', () => {
    const p = planSite(1, makeRng(4), ['gravel', 'sand', 'brick'], 'marble', ['marble']);
    expect(p.fills).toHaveLength(3);
    expect(p.hidden).toHaveLength(1);
  });
  it('gets richer, never smaller', () => {
    const size = LEVELS.map((l) => planSite(l, makeRng(3), fills, 'shell', finds)).map((p) => [p.clods.length, p.loads, p.bumps, p.parts]);
    for (let i = 1; i < size.length; i += 1) size[i].forEach((v, k) => expect(v).toBeGreaterThanOrEqual(size[i - 1][k]));
  });
  it('fills the hole with lumps, without gaps, clear of the bottom edge', () => {
    for (const level of LEVELS) {
      expect(clods(level).reduce((sum, c) => sum + c.w * c.h, 0)).toBeCloseTo(PIT.w * pitDepth(level), 3);
      expect(PIT.y + pitDepth(level)).toBeLessThanOrEqual(366);
    }
  });
  it('offers sets of colours that all differ', () => {
    const sets = colourSets(makeRng(9), 3);
    expect(new Set(sets.map((s) => s.a)).size).toBe(3);
  });
});

describe('digger-site: what is built', () => {
  const ids = BUILDS.items.map((b) => b.id);
  it('has three to five parts, each inside its box', () => {
    for (const id of ids) {
      expect(BUILD_DEFS[id].parts).toHaveLength(5);
      for (const n of [3, 4, 5]) {
        const parts = partsOf(id, n);
        expect(new Set(parts).size).toBe(parts.length);
        expect(parts.length).toBeGreaterThanOrEqual(3);
        expect(parts.length).toBeLessThanOrEqual(5);
        expect(inOrder(id, parts)).toHaveLength(parts.length);
      }
      for (const p of BUILD_DEFS[id].parts) {
        expect(p.box.x).toBeGreaterThanOrEqual(0);
        expect(p.box.x + p.box.w).toBeLessThanOrEqual(BUILD.w);
        const q = partSquare(id, p.id);
        expect(q.w).toBe(Math.max(p.box.w, p.box.h));
      }
    }
  });
  it('is always tried out: three turns, and the friend never jumps', () => {
    for (const id of ids) {
      const { stages } = BUILD_DEFS[id];
      expect(stages).toHaveLength(3);
      let last: { x: number; y: number } | undefined;
      for (const s of stages) {
        expect(Boolean(s.walk ?? s.moves)).toBe(true);
        if (s.walk && last) expect(s.walk[0]).toEqual(last);
        if (s.walk) last = s.walk[s.walk.length - 1];
      }
    }
  });
  it('can be drawn on the lawn, and says so when it cannot', () => {
    for (const id of ids) for (const n of [3, 4, 5]) expect(lawnBuildSvg(buildStyle(id as BuildId, n), fabric('red', { accent: 'blue' }), 'green')).toContain('0 0 340 226');
    expect(lawnBuildSvg('castle.4', fabric('red'), 'green')).toBeNull();
    expect(lawnBuildSvg('', fabric('red'), 'green')).toBeNull();
  });
});

describe('the reach of the digger arm', () => {
  it('ends where it should, with two equal bars and the elbow up', () => {
    const pin = { x: 230, y: 193 };
    for (const to of [{ x: 300, y: 330 }, { x: 440, y: 260 }, { x: 495, y: 165 }, { x: 318, y: 200 }]) {
      const r = reach(pin, to, 50);
      const d = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
      expect(d(pin, r.elbow)).toBeCloseTo(r.bar, 3);
      expect(d(r.elbow, to)).toBeCloseTo(r.bar, 3);
      expect(r.elbow.y).toBeLessThan((pin.y + to.y) / 2);
    }
  });
  it('eases and walks along a line', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
    expect(along(line, 0.75)).toEqual({ x: 10, y: 5 });
  });
});
