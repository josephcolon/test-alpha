/**
 * Fix the truck: the round planning is pure (curriculum + level + rng in, a
 * round out). Every level, many seeds: the right number of distinct choices,
 * exactly one that fits, and only shapes the curriculum teaches.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fixShapes, planFix, shapeExtent, SIZE_FACTOR, type FixRound } from '../../src/activities/draw-jojo-b';
import lines from '../../src/content/voice-lines.json';
import { BASE_CURRICULUM } from '../../src/content/curriculum';
import { makeRng } from '../../src/core/rng';
import type { Curriculum } from '../../src/core/types';

const SEEDS = 400;
const withP2 = (patch: Partial<Curriculum['playerTwo']>): Curriculum => ({
  ...BASE_CURRICULUM,
  playerTwo: { ...BASE_CURRICULUM.playerTwo, ...patch },
});
const key = (c: { shape: string; size: string }): string => `${c.shape}/${c.size}`;

function check(round: FixRound, level: number, shapes: string[]): void {
  expect(round.choices).toHaveLength(level === 1 ? 2 : 3);
  const right = round.choices.filter((c) => c.correct);
  expect(right).toHaveLength(1);
  expect(right[0]).toEqual({ shape: round.shape, size: 'same', correct: true });
  expect(new Set(round.choices.map(key)).size).toBe(round.choices.length);
  for (const c of round.choices) expect(shapes).toContain(c.shape);
  if (round.spot === 'wheel') {
    expect(round.shape).toBe('circle');
    // The truck's own window never shows a shape that is on offer.
    expect(round.choices.map((c) => c.shape)).not.toContain(round.windowShape);
  } else expect(round.windowShape).toBe(round.shape);
  // Wrong sizes only at level 3, and only of the answer's own shape.
  for (const c of round.choices) {
    if (c.size !== 'same') {
      expect(level).toBe(3);
      expect(c.shape).toBe(round.shape);
    }
  }
}

describe('fix-truck', () => {
  it('is a player two learning activity with a short caption', () => {
    // The def itself pulls in audio and the DOM, so read its source.
    const src = readFileSync(join(__dirname, '../../src/activities/defs/fix-truck.ts'), 'utf8');
    expect(src).toMatch(/id: 'fix-truck',\s*track: 'p2',\s*kind: 'learning'/);
    const caption = (lines as Array<{ id: string; text: string }>).find((l) => l.id === 'act_fix_truck');
    expect(caption).toBeDefined();
    expect(src).toContain("ctx.caption('act_fix_truck')");
    expect(caption?.text.split(/\s+/).length).toBeLessThanOrEqual(6);
  });

  for (const level of [1, 2, 3] as const) {
    it(`level ${level}: distinct choices, one that fits, curriculum shapes only`, () => {
      const shapes = fixShapes(BASE_CURRICULUM);
      const spots = new Set<string>();
      const answers = new Set<string>();
      let sized = 0;
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const round = planFix(BASE_CURRICULUM, level, makeRng(seed));
        check(round, level, shapes);
        spots.add(round.spot);
        answers.add(round.shape);
        if (round.choices.some((c) => c.size !== 'same')) sized += 1;
      }
      // Both kinds of empty place, and every taught shape as an answer.
      expect([...spots].sort()).toEqual(['wheel', 'window']);
      expect([...answers].sort()).toEqual([...shapes].sort());
      if (level === 3) expect(sized).toBe(SEEDS);
      else expect(sized).toBe(0);
    });
  }

  it('spreads the answer evenly over the taught shapes, so no one shape is a safe bet', () => {
    const N = 3000;
    for (const c of [BASE_CURRICULUM, withP2({ shapes: ['circle', 'square', 'triangle', 'rectangle'] })]) {
      const shapes = fixShapes(c);
      for (const level of [1, 2, 3]) {
        const count = new Map<string, number>();
        let wheels = 0;
        for (let seed = 1; seed <= N; seed += 1) {
          const round = planFix(c, level, makeRng(seed * 7919 + level));
          count.set(round.shape, (count.get(round.shape) ?? 0) + 1);
          if (round.spot === 'wheel') wheels += 1;
        }
        for (const s of shapes) {
          const share = (count.get(s) ?? 0) / N;
          expect(Math.abs(share - 1 / shapes.length)).toBeLessThan(0.1 / shapes.length + 0.02);
        }
        // Wheel rounds are a part of the round answers, never most of the game.
        expect(wheels / N).toBeLessThan(1 / shapes.length);
        expect(wheels).toBeGreaterThan(0);
      }
    }
  });

  it('the curriculum shapes are circle, square and triangle by default', () => {
    expect(fixShapes(BASE_CURRICULUM)).toEqual(['circle', 'square', 'triangle']);
  });

  it('is deterministic for a seed', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      expect(planFix(BASE_CURRICULUM, 2, makeRng(seed))).toEqual(planFix(BASE_CURRICULUM, 2, makeRng(seed)));
    }
  });

  it('keeps square and rectangle apart below level 3', () => {
    const c = withP2({ shapes: ['circle', 'square', 'triangle', 'rectangle'] });
    for (const level of [1, 2]) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const round = planFix(c, level, makeRng(seed));
        check(round, level, ['circle', 'square', 'triangle', 'rectangle']);
        const names = round.choices.map((x) => x.shape);
        expect(names.includes('square') && names.includes('rectangle')).toBe(false);
      }
    }
  });

  it('never offers a big rectangle (it would not fit its tile)', () => {
    const c = withP2({ shapes: ['rectangle', 'circle'] });
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const round = planFix(c, 3, makeRng(seed));
      expect(round.choices.some((x) => x.shape === 'rectangle' && x.size === 'big')).toBe(false);
    }
  });

  it('copes with a tiny or unusual curriculum', () => {
    // Only circles: every round is a wheel or a round window; the wrong pieces are other sizes.
    const one = withP2({ shapes: ['Circle'], sizes: [] });
    for (let seed = 1; seed <= 100; seed += 1) {
      for (const level of [1, 2, 3]) {
        const round = planFix(one, level, makeRng(seed));
        expect(round.choices.filter((x) => x.correct)).toHaveLength(1);
        expect(new Set(round.choices.map(key)).size).toBe(round.choices.length);
        expect(round.choices.length).toBeGreaterThanOrEqual(2);
        for (const x of round.choices) expect(x.shape).toBe('circle');
      }
    }
    // No circle: no wheel rounds. Unknown names are ignored; nothing drawable falls back to the defaults.
    const noCircle = withP2({ shapes: ['square', 'triangle', 'star'] });
    for (let seed = 1; seed <= 100; seed += 1) {
      const round = planFix(noCircle, 2, makeRng(seed));
      expect(round.spot).toBe('window');
      expect(round.choices.filter((x) => x.correct)).toHaveLength(1);
      expect(new Set(round.choices.map(key)).size).toBe(3);
      // Two shapes only: the third piece is the answer's shape in another size.
      for (const x of round.choices) expect(['square', 'triangle']).toContain(x.shape);
    }
    expect(fixShapes(withP2({ shapes: ['star', 'heart'] }))).toEqual(['circle', 'square', 'triangle']);
  });

  it('pieces of one size look about as big as each other, and sizes differ clearly', () => {
    const areas = (['circle', 'square', 'triangle'] as const).map((s) => {
      const e = shapeExtent(s, 40);
      return e.w * e.h;
    });
    expect(Math.max(...areas) / Math.min(...areas)).toBeLessThan(1.4);
    expect(SIZE_FACTOR.big).toBeGreaterThanOrEqual(1.25);
    expect(SIZE_FACTOR.small).toBeLessThanOrEqual(0.7);
  });
});
