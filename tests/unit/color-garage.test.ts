/**
 * Color garage round planning: every level, many seeds. The doors are
 * distinct curriculum colours, exactly one matches the car, level 1 keeps
 * the two colours far apart and never pairs look-alikes, level 3 uses the
 * car colour's neighbours.
 */
import { describe, expect, it } from 'vitest';
import {
  COLOR_WHEEL,
  confusable,
  garageColors,
  planGarage,
  wheelDistance,
  type GarageColor,
} from '../../src/activities/draw-jojo-a';
import { BASE_CURRICULUM } from '../../src/content/curriculum';
import { makeRng } from '../../src/core/rng';
import type { Curriculum } from '../../src/core/types';

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);
const withColors = (colors: string[]): Curriculum => ({
  ...BASE_CURRICULUM,
  playerTwo: { ...BASE_CURRICULUM.playerTwo, colors },
});

describe('color garage: planGarage', () => {
  for (const level of [1, 2, 3]) {
    it(`level ${level}: ${level === 1 ? 2 : 3} distinct curriculum colours, exactly one matches`, () => {
      const allowed = new Set(BASE_CURRICULUM.playerTwo.colors);
      for (const seed of SEEDS) {
        const r = planGarage(BASE_CURRICULUM, level, makeRng(seed));
        expect(r.doors).toHaveLength(level === 1 ? 2 : 3);
        expect(new Set(r.doors).size).toBe(r.doors.length);
        expect(r.doors.filter((d) => d === r.target)).toHaveLength(1);
        for (const d of r.doors) expect(allowed.has(d)).toBe(true);
      }
    });
  }

  it('level 1: the two colours are far apart and never a red-green look-alike pair', () => {
    for (const seed of SEEDS) {
      const r = planGarage(BASE_CURRICULUM, 1, makeRng(seed));
      const [a, b] = r.doors;
      expect(wheelDistance(a, b)).toBeGreaterThanOrEqual(2);
      expect(confusable(a, b)).toBe(false);
      expect([a, b].sort()).not.toEqual(['green', 'red']);
    }
  });

  it('level 2: the other doors are never a look-alike of the car', () => {
    for (const seed of SEEDS) {
      const r = planGarage(BASE_CURRICULUM, 2, makeRng(seed));
      for (const d of r.doors) if (d !== r.target) expect(confusable(d, r.target)).toBe(false);
    }
  });

  it('level 3: the other doors are the car colour\'s neighbours', () => {
    for (const seed of SEEDS) {
      const r = planGarage(BASE_CURRICULUM, 3, makeRng(seed));
      for (const d of r.doors) if (d !== r.target) expect(wheelDistance(d, r.target)).toBe(1);
    }
  });

  it('every colour is a target sometimes, and the right door moves around', () => {
    for (const level of [1, 2, 3]) {
      const targets = new Set<GarageColor>();
      const places = new Set<number>();
      for (const seed of SEEDS) {
        const r = planGarage(BASE_CURRICULUM, level, makeRng(seed));
        targets.add(r.target);
        places.add(r.doors.indexOf(r.target));
      }
      expect(targets.size).toBe(COLOR_WHEEL.length);
      expect(places.size).toBe(level === 1 ? 2 : 3);
    }
  });

  it('is deterministic for a seed', () => {
    expect(planGarage(BASE_CURRICULUM, 2, makeRng(42))).toEqual(planGarage(BASE_CURRICULUM, 2, makeRng(42)));
  });

  it('copes with a smaller or odd colour list', () => {
    expect(garageColors(withColors(['Red', ' blue ', 'pink']))).toEqual(['red', 'blue']);
    expect(garageColors(withColors(['pink']))).toEqual([...COLOR_WHEEL]);
    for (const colors of [['red', 'blue'], ['red', 'yellow', 'blue'], ['green', 'red', 'purple'], []]) {
      const c = withColors(colors);
      const usable = new Set(garageColors(c));
      for (const level of [1, 2, 3]) {
        for (const seed of SEEDS.slice(0, 60)) {
          const r = planGarage(c, level, makeRng(seed));
          expect(r.doors.length).toBe(Math.min(level === 1 ? 2 : 3, usable.size));
          expect(new Set(r.doors).size).toBe(r.doors.length);
          expect(r.doors.filter((d) => d === r.target)).toHaveLength(1);
          for (const d of r.doors) expect(usable.has(d)).toBe(true);
        }
      }
    }
  });
});
