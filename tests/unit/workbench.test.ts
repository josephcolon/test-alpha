/**
 * The carpentry bench: the plan of one visit is pure (curriculum + level + rng
 * + thing in, a plan out). Every thing, every level, many seeds: each empty
 * place has exactly one piece that fits, and everything to tap is far enough
 * apart and inside the play area.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BENCH_THINGS, benchShapes, fits, GEOMETRY, pieceKey, planBench, THING, type BenchPlan } from '../../src/activities/bench-plan';
import { BASE_CURRICULUM } from '../../src/content/curriculum';
import { applyCreations, emptyCreations } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import type { Curriculum } from '../../src/core/types';

const SEEDS = 200;
const withShapes = (shapes: string[]): Curriculum => ({ ...BASE_CURRICULUM, playerTwo: { ...BASE_CURRICULUM.playerTwo, shapes } });
/** Where the thing stands at full size (workbench.ts). */
const AT = { x: 177, y: 126 };

function check(plan: BenchPlan, level: number): void {
  // Preparing differs, the heart of it does not; five steps in a sensible order.
  expect(plan.steps).toHaveLength(5);
  const order = ['saw', 'sand', 'fit', 'hammer', 'screw', 'paint', 'try'];
  expect([...plan.steps].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(plan.steps);
  for (const s of ['fit', 'hammer', 'paint', 'try'] as const) expect(plan.steps).toContain(s);

  expect(plan.tray).toHaveLength(level + 1);
  expect(new Set(plan.tray.map(pieceKey)).size).toBe(plan.tray.length);
  for (const s of plan.sockets) expect(plan.tray.filter((p) => fits(p, s.piece))).toHaveLength(1);
  expect(pieceKey(plan.sockets[0].piece)).not.toBe(pieceKey(plan.sockets[1].piece));

  expect(plan.nails).toHaveLength(level === 1 ? 2 : 3);
  expect(plan.cuts).toHaveLength(level === 3 ? 2 : 1);
  expect(new Set(plan.paints.map((p) => p.color)).size).toBe(3);
}

/** Buttons at least 18 apart, 24 clear of the bottom, and room for the raised tool under the caption. */
function apart(boxes: Array<{ x: number; y: number; s: number }>, reach: number): void {
  boxes.forEach((a, i) => {
    expect(a.y - reach * a.s).toBeGreaterThanOrEqual(111);
    expect(a.y + a.s / 2).toBeLessThanOrEqual(366);
    expect(a.x - a.s / 2).toBeGreaterThanOrEqual(122 + 18 - 1);
    expect(a.x + a.s / 2).toBeLessThanOrEqual(554);
    for (const b of boxes.slice(i + 1)) {
      const gap = Math.max(Math.abs(a.x - b.x) - (a.s + b.s) / 2, Math.abs(a.y - b.y) - (a.s + b.s) / 2);
      expect(gap).toBeGreaterThanOrEqual(17.9);
    }
  });
}

describe('workbench', () => {
  it('is a player two learning activity', () => {
    const src = readFileSync(join(__dirname, '../../src/activities/defs/workbench.ts'), 'utf8');
    expect(src).toMatch(/id: 'workbench',\s*track: 'p2',\s*kind: 'learning'/);
  });

  for (const thing of BENCH_THINGS) {
    for (const level of [1, 2, 3]) {
      it(`${thing}, level ${level}: a sound plan`, () => {
        for (let seed = 1; seed <= SEEDS; seed += 1) check(planBench(BASE_CURRICULUM, level, makeRng(seed), thing), level);
      });
    }

    it(`${thing}: nails and screws have room`, () => {
      const g = GEOMETRY[thing];
      for (const n of [2, 3] as const) {
        expect(g.nails[n]).toHaveLength(n);
        apart(g.nails[n].map((p) => ({ x: AT.x + p.x, y: AT.y + p.y - 0.28 * 80, s: 80 })), 1.05);
      }
      apart(g.screws.map((p) => ({ x: AT.x + p.x, y: AT.y + p.y - 0.16 * 84, s: 84 })), 1.15);
      for (const s of g.sockets) expect(s.y + s.size / 2).toBeLessThanOrEqual(THING.ground + 1);
    });
  }

  it('every way of preparing turns up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed += 1) seen.add(planBench(BASE_CURRICULUM, 1, makeRng(seed), 'boat').steps.join());
    expect(seen.size).toBe(3);
  });

  it('uses the taught shapes, and copes with an unusual curriculum', () => {
    expect(benchShapes(BASE_CURRICULUM)).toEqual(['circle', 'square', 'triangle']);
    for (const shapes of [[], ['circle'], ['star'], ['square', 'rectangle'], ['circle', 'square', 'triangle', 'rectangle']]) {
      for (const level of [1, 2, 3]) for (let seed = 1; seed <= 60; seed += 1) check(planBench(withShapes(shapes), level, makeRng(seed), 'birdhouse'), level);
    }
  });

  it('puts square and rectangle side by side only at the top level', () => {
    const c = withShapes(['circle', 'square', 'triangle', 'rectangle']);
    const both = (p: BenchPlan): boolean => ['square', 'rectangle'].every((s) => p.tray.some((t) => t.kind === 'shape' && t.shape === s));
    for (const level of [1, 2]) for (let seed = 1; seed <= SEEDS; seed += 1) expect(both(planBench(c, level, makeRng(seed), 'sign'))).toBe(false);
  });

  it('is deterministic for a seed', () => {
    for (let seed = 1; seed <= 20; seed += 1) expect(planBench(BASE_CURRICULUM, 2, makeRng(seed), 'ramp')).toEqual(planBench(BASE_CURRICULUM, 2, makeRng(seed), 'ramp'));
  });

  it('what is built is a home piece that can be saved, one place for each thing', () => {
    let c = emptyCreations();
    for (const thing of [...BENCH_THINGS, ...BENCH_THINGS]) {
      const [fabric] = planBench(BASE_CURRICULUM, 1, makeRng(3), thing).paints;
      c = applyCreations(c, { home: [{ id: `bench.${thing}`, style: thing, by: 'p2', fabric, trim: { kind: 'none', color: fabric.color } }] });
    }
    expect(c.home.pieces.map((p) => p.style)).toEqual([...BENCH_THINGS]);
  });
});
