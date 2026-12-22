/** The fix-it shop's planner: always one right part, fair choices, and gifts that never replace anything. */
import { describe, expect, it } from 'vitest';
import {
  BULBS, GEAR_R, LID_SCREWS, lately, PANEL_JOBS, planBulb, planEngine, planGears, planPatch, planReward, planRod, planTools, planWheel,
  readWheel, shapesFrom, TURNS, VISITORS, visitorKey, WHEEL_JOBS, type Level, type Option,
} from '../../src/activities/fix-it-plan';
import { emptyCreations, fabric, MAX_JOBS, piece, safeCreations, TRUCK_STYLES } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import type { TruckBuild } from '../../src/core/types';

const LEVELS: Level[] = [1, 2, 3];
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const KNOWN: string[][] = [[], ['circle'], ['star', 'heart'], ['circle', 'square', 'triangle', 'star', 'heart'], ['hexagon']];

function fair(options: Option<string>[], count: number): void {
  expect(options).toHaveLength(count);
  expect(new Set(options.map((o) => o.key)).size).toBe(count);
  expect(options.filter((o) => o.correct)).toHaveLength(1);
}
function every(run: (level: Level, seed: number, known: string[]) => void): void {
  for (const level of LEVELS) for (const seed of SEEDS) for (const known of KNOWN) run(level, seed, known);
}

describe('who comes in', () => {
  it('has at least four jobs in each activity, each with a visitor', () => {
    expect(WHEEL_JOBS.length).toBeGreaterThanOrEqual(4);
    expect(PANEL_JOBS.length).toBeGreaterThanOrEqual(4);
    for (const j of [...WHEEL_JOBS, ...PANEL_JOBS]) expect(VISITORS[j].length).toBeGreaterThan(0);
  });

  it('mends something for the teammate and for the own truck in both', () => {
    for (const jobs of [WHEEL_JOBS, PANEL_JOBS]) {
      expect(jobs.some((j) => VISITORS[j].includes('cart'))).toBe(true);
      expect(jobs.some((j) => VISITORS[j].includes('truck'))).toBe(true);
    }
  });

  it('reads the photos on the wall back from remembered draws', () => {
    expect(lately(undefined)).toEqual([]);
    expect(lately(['change', visitorKey('bus'), 'flat', visitorKey('truck'), 'v.ghost', 'x'])).toEqual(['bus', 'truck']);
    const many = Array.from({ length: MAX_JOBS }, () => visitorKey('digger'));
    expect(lately(many)).toHaveLength(3);
  });
});

describe('one right part among a few', () => {
  it('always offers exactly one that fits', () => {
    every((level, seed, known) => {
      const n = level === 1 ? 2 : 3;
      fair(planWheel(known, level, makeRng(seed)).options, n);
      fair(planRod(known, level, makeRng(seed)).options, n);
      fair(planPatch(known, level, makeRng(seed)).options, n);
      fair(planBulb(level, makeRng(seed)).options, n);
      fair(planTools('spanner', level, makeRng(seed)), n);
      fair(planTools('driver', level, makeRng(seed)), n);
    });
  });

  it('marks the part that matches the plan', () => {
    every((level, seed, known) => {
      const w = planWheel(known, level, makeRng(seed));
      expect(readWheel(w.options.find((o) => o.correct)!.key)).toEqual({ shape: w.shape, holes: w.holes });
      const r = planRod(known, level, makeRng(seed));
      expect(r.options.find((o) => o.correct)!.key).toBe(r.ends.join('-'));
      const p = planPatch(known, level, makeRng(seed));
      expect(p.options.find((o) => o.correct)!.key).toBe(p.shape);
      const b = planBulb(level, makeRng(seed));
      expect(b.options.find((o) => o.correct)!.key).toBe(b.bulb);
      expect(BULBS).toContain(b.bulb);
    });
  });

  it('makes the others more alike as the level goes up', () => {
    every((level, seed, known) => {
      const w = planWheel(known, level, makeRng(seed));
      const twin = w.options.some((o) => !o.correct && readWheel(o.key).shape === w.shape);
      expect(twin).toBe(level === 3);
      const r = planRod(known, level, makeRng(seed));
      expect(r.ends[0] !== r.ends[1]).toBe(level === 3);
      expect(r.options.some((o) => o.key === `${r.ends[1]}-${r.ends[0]}` && !o.correct)).toBe(level === 3);
      const tools = planTools('spanner', level, makeRng(seed)).map((o) => o.key);
      expect(tools.includes('driver')).toBe(level > 1);
    });
  });

  it('uses the shapes of the week first', () => {
    expect(shapesFrom(['star', 'heart', 'nonsense']).slice(0, 2).sort()).toEqual(['heart', 'star']);
    expect(shapesFrom([])).toHaveLength(5);
  });
});

describe('under the lid', () => {
  it('has every missing part on the tray, and one that is not needed only at the top level', () => {
    every((level, seed) => {
      for (const plan of [planGears(level, makeRng(seed)), planEngine(level, makeRng(seed))]) {
        const tray: string[] = [...plan.tray];
        expect(plan.places).toHaveLength(level === 1 ? 2 : 3);
        expect(new Set(tray).size).toBe(tray.length);
        for (const p of plan.places) expect(tray).toContain(p);
        expect(tray.length - plan.places.length).toBe(level === 3 ? 1 : 0);
      }
    });
  });

  it('keeps gear sizes clearly apart', () => {
    const sizes = Object.values(GEAR_R).sort((a, b) => a - b);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i] - sizes[i - 1]).toBeGreaterThanOrEqual(8);
  });

  it('adds screws, not much more work', () => {
    expect(LEVELS.map((l) => LID_SCREWS[l])).toEqual([2, 3, 4]);
    for (const l of LEVELS) expect(LID_SCREWS[l] * TURNS[l]).toBeLessThanOrEqual(9);
  });
});

describe('what the own truck keeps', () => {
  const jobs = [...WHEEL_JOBS, ...PANEL_JOBS];

  it('gives a sound part in a free place', () => {
    for (const job of jobs) for (const seed of SEEDS) {
      const truck: TruckBuild = { ...emptyCreations().truck, body: piece('plain', fabric('red')) };
      const r = planReward(job, truck, makeRng(seed))!;
      expect(truck[r.slot]).toBeFalsy();
      expect(TRUCK_STYLES[r.slot] as readonly string[]).toContain(r.piece.style);
      expect(r.piece.fabric.color).not.toBe('red');
      expect(safeCreations({ truck: { [r.slot]: r.piece } }).truck[r.slot]).toEqual(r.piece);
    }
  });

  it('matches the repair when it can', () => {
    const empty = emptyCreations().truck;
    expect(planReward('change', empty, makeRng(1))!.slot).toBe('wheels');
    expect(planReward('light', empty, makeRng(1))!.slot).toBe('light');
    expect(planReward('bumper', empty, makeRng(1))!.slot).toBe('bumper');
  });

  it('never replaces a part, and stops when the truck has everything', () => {
    let truck: TruckBuild = { ...emptyCreations().truck };
    for (let i = 0; i < 12; i++) {
      const r = planReward('change', truck, makeRng(i));
      if (!r) break;
      expect(truck[r.slot]).toBeFalsy();
      truck = { ...truck, [r.slot]: r.piece };
    }
    expect(planReward('change', truck, makeRng(1))).toBeNull();
  });
});

it('the same seed gives the same visit', () => {
  for (const level of LEVELS) expect(planWheel(['circle', 'star'], level, makeRng(7))).toEqual(planWheel(['circle', 'star'], level, makeRng(7)));
});
