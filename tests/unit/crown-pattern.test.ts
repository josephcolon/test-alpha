/**
 * Crown pattern: round planning for every level over many seeds.
 * The pattern must be a true repetition, the empty sockets must be answerable,
 * the gems offered all different with exactly one right answer per socket.
 */
import { describe, expect, it } from 'vitest';
import curriculumJson from '../../src/content/curriculum.json';
import { makeRng } from '../../src/core/rng';
import {
  GEM_KINDS,
  isFarPair,
  PATTERN_UNITS,
  patternTypes,
  planPattern,
  SOCKETS,
  type PatternType,
} from '../../src/activities/draw-lina-b';

const CURRICULUM = curriculumJson.playerOne.math.patterns as string[];
const SEEDS = Array.from({ length: 400 }, (_, i) => i * 7919 + 1);
const LEVELS = [1, 2, 3] as const;

describe('crown pattern rounds', () => {
  for (const level of LEVELS) {
    it(`level ${level}: a true repeating pattern with answerable gaps`, () => {
      for (const seed of SEEDS) {
        const r = planPattern(level, CURRICULUM, makeRng(seed));
        const unit = PATTERN_UNITS[r.type];
        expect(r.sequence).toHaveLength(SOCKETS);
        // The letters A, B, C stand for different gems.
        expect(new Set(r.unit).size).toBe(r.unit.length);
        expect(r.unit.length).toBe(new Set(unit).size);
        r.sequence.forEach((g, i) => expect(g).toBe(r.unit[unit[i % unit.length]]));
        for (const g of [...r.sequence, ...r.choices]) expect(GEM_KINDS).toContain(g);
        // At least one whole unit is showing before the first gap.
        expect(Math.min(...r.blanks)).toBeGreaterThanOrEqual(unit.length);
        expect(new Set(r.blanks).size).toBe(r.blanks.length);
        for (const b of r.blanks) expect(b).toBeLessThan(SOCKETS);
      }
    });

    it(`level ${level}: choices are distinct, with exactly one right answer for every gap`, () => {
      for (const seed of SEEDS) {
        const r = planPattern(level, CURRICULUM, makeRng(seed));
        expect(new Set(r.choices).size).toBe(r.choices.length);
        expect(r.choices.length).toBe(level === 1 ? 2 : 3);
        for (const b of r.blanks) expect(r.choices.filter((c) => c === r.sequence[b])).toHaveLength(1);
        // Every gem in the pattern is on offer (a wrong pick is always a pattern gem or one spare).
        for (const g of r.unit) expect(r.choices).toContain(g);
      }
    });
  }

  it('level 1 is AB with two very different gems and the last socket empty', () => {
    for (const seed of SEEDS) {
      const r = planPattern(1, CURRICULUM, makeRng(seed));
      expect(r.type).toBe('AB');
      expect(isFarPair(r.unit[0], r.unit[1])).toBe(true);
      expect(r.blanks).toEqual([SOCKETS - 1]);
    }
  });

  it('level 2 uses only the curriculum patterns, last socket empty', () => {
    const seen = new Set<PatternType>();
    for (const seed of SEEDS) {
      const r = planPattern(2, CURRICULUM, makeRng(seed));
      expect(CURRICULUM).toContain(r.type);
      expect(r.blanks).toEqual([SOCKETS - 1]);
      seen.add(r.type);
    }
    expect([...seen].sort()).toEqual([...CURRICULUM].sort());
    // A curriculum with AB only keeps level 2 to AB.
    for (const seed of SEEDS.slice(0, 50)) expect(planPattern(2, ['AB'], makeRng(seed)).type).toBe('AB');
    expect(patternTypes(2, [])).toEqual(['AB']);
  });

  it('level 3 is AAB, ABB or ABC with one gap in the middle or the last two', () => {
    const types = new Set<PatternType>();
    const gaps = new Set<string>();
    for (const seed of SEEDS) {
      const r = planPattern(3, CURRICULUM, makeRng(seed));
      expect(['AAB', 'ABB', 'ABC']).toContain(r.type);
      const key = r.blanks.join(',');
      expect(['3', '4', `${SOCKETS - 2},${SOCKETS - 1}`]).toContain(key);
      types.add(r.type);
      gaps.add(key);
    }
    expect(types.size).toBe(3);
    expect(gaps.size).toBe(3);
  });

  it('puts the right answer in every position', () => {
    for (const level of LEVELS) {
      const at = new Set<number>();
      for (const seed of SEEDS) {
        const r = planPattern(level, CURRICULUM, makeRng(seed));
        at.add(r.choices.indexOf(r.sequence[r.blanks[0]]));
      }
      expect(at.size).toBe(level === 1 ? 2 : 3);
    }
  });

  it('is deterministic for a seed and survives odd levels', () => {
    expect(planPattern(3, CURRICULUM, makeRng(42))).toEqual(planPattern(3, CURRICULUM, makeRng(42)));
    expect(planPattern(0, CURRICULUM, makeRng(1)).type).toBe('AB');
    expect(['AAB', 'ABB', 'ABC']).toContain(planPattern(9, CURRICULUM, makeRng(1)).type);
  });
});
