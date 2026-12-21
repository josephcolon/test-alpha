import { describe, expect, it } from 'vitest';
import { jewelSize, jewelSpots, planAddRound, sumLimit, totalRange } from '../../src/activities/draw-lina-a';
import { applyPatch, BASE_CURRICULUM, EMPTY_PATCH } from '../../src/content/curriculum';
import { makeRng } from '../../src/core/rng';

const SEEDS = Array.from({ length: 500 }, (_, i) => i * 104729 + 11);
const TO_TEN = applyPatch(BASE_CURRICULUM, { ...EMPTY_PATCH, sumsTo: 10 });

describe('royal add-up round planning', () => {
  for (const [label, c, limit] of [
    ['sums to 5', BASE_CURRICULUM, 5],
    ['sums to 10', TO_TEN, 10],
  ] as const) {
    it(`${label}: the limit comes from the curriculum`, () => {
      expect(sumLimit(c)).toBe(limit);
    });

    for (const level of [1, 2, 3]) {
      it(`${label}, level ${level}: well formed rounds`, () => {
        const [lo, hi] = totalRange(level, limit);
        const totals = new Set<number>();
        for (const s of SEEDS) {
          const r = planAddRound(c, level, makeRng(s));
          expect(r.a).toBeGreaterThanOrEqual(1);
          expect(r.b).toBeGreaterThanOrEqual(1);
          expect(r.a + r.b).toBe(r.total);
          expect(r.total).toBeGreaterThanOrEqual(lo);
          expect(r.total).toBeLessThanOrEqual(hi);
          expect(r.total).toBeLessThanOrEqual(limit);
          expect(r.choices).toHaveLength(3);
          expect(new Set(r.choices).size).toBe(3);
          expect(r.choices.filter((n) => n === r.total)).toHaveLength(1);
          for (const n of r.choices) {
            expect(Number.isInteger(n)).toBe(true);
            expect(n).toBeGreaterThanOrEqual(1);
            expect(n).toBeLessThanOrEqual(Math.max(6, limit));
          }
          expect([...r.choices].sort((x, y) => x - y)).toEqual(r.choices);
          const far = Math.max(...r.choices.map((n) => Math.abs(n - r.total)));
          if (level === 2) expect(far).toBeLessThanOrEqual(2);
          if (level === 3) expect(far).toBeLessThanOrEqual(2);
          totals.add(r.total);
        }
        // Every total in the range comes up.
        for (let t = lo; t <= hi; t += 1) expect(totals.has(t), `total ${t}`).toBe(true);
      });
    }
  }

  it('level 1 sums are 2 or 3, level 2 up to 5, level 3 up to the setting', () => {
    expect(totalRange(1, 5)).toEqual([2, 3]);
    expect(totalRange(2, 5)).toEqual([3, 5]);
    expect(totalRange(2, 10)).toEqual([3, 5]);
    expect(totalRange(3, 5)).toEqual([4, 5]);
    expect(totalRange(3, 10)).toEqual([4, 10]);
  });

  it('level 3 wrong numerals are the nearest numbers on each side', () => {
    for (const c of [BASE_CURRICULUM, TO_TEN]) {
      for (const s of SEEDS) {
        const r = planAddRound(c, 3, makeRng(s));
        const t = r.total;
        // Answer left: t, t+1, t+2. Middle: t-1, t, t+1. Right: t-2, t-1, t.
        expect([[t, t + 1, t + 2], [t - 1, t, t + 1], [t - 2, t - 1, t]]).toContainEqual(r.choices);
      }
    }
  });

  it('level 1 wrong numerals are clearly apart wherever the numbers allow it', () => {
    for (const c of [BASE_CURRICULUM, TO_TEN]) {
      for (const s of SEEDS) {
        const r = planAddRound(c, 1, makeRng(s));
        const below = r.choices.filter((n) => n < r.total);
        const above = r.choices.filter((n) => n > r.total);
        // Above the total there is always room to stay two away.
        for (const n of above) expect(n - r.total).toBeGreaterThanOrEqual(2);
        // Below it only where a numeral two away exists (a sum of 3 with the answer on the right is 1, 2, 3).
        if (below.length === 1 && r.total >= 3) expect(below[0]).toBe(r.total - 2);
        for (const n of r.choices) expect(n).toBeLessThanOrEqual(6);
      }
    }
  });

  it('the answer stands left, middle and right about equally often, at every level and limit', () => {
    for (const c of [BASE_CURRICULUM, TO_TEN]) {
      for (const level of [1, 2, 3]) {
        const at = [0, 0, 0];
        for (let i = 0; i < 3000; i += 1) {
          const r = planAddRound(c, level, makeRng(i * 7 + 1));
          at[r.choices.indexOf(r.total)] += 1;
        }
        for (const k of at) {
          expect(k / 3000).toBeGreaterThan(0.27);
          expect(k / 3000).toBeLessThan(0.4);
        }
      }
    }
  });

  it('is deterministic for a seed', () => {
    expect(planAddRound(TO_TEN, 3, makeRng(9))).toEqual(planAddRound(TO_TEN, 3, makeRng(9)));
  });

  it('lays out up to nine jewels on a cushion without overlap', () => {
    for (let n = 1; n <= 9; n += 1) {
      const spots = jewelSpots(n);
      expect(spots).toHaveLength(n);
      const size = jewelSize(n);
      for (let i = 0; i < n; i += 1) {
        for (let j = i + 1; j < n; j += 1) {
          const d = Math.max(Math.abs(spots[i].x - spots[j].x), Math.abs(spots[i].y - spots[j].y));
          expect(d * (164 / 160)).toBeGreaterThan(size * 0.85);
        }
        // Inside the cushion's top face.
        expect(spots[i].x).toBeGreaterThan(24);
        expect(spots[i].x).toBeLessThan(136);
        expect(spots[i].y).toBeGreaterThan(20);
        expect(spots[i].y).toBeLessThan(70);
      }
    }
  });
});
