/**
 * The trip matrix opens every activity. No browser: the planner is pure, and
 * every trip in trips.spec.ts checks that the game drew exactly the plan
 * predicted here, so this coverage is the coverage of the trips that run.
 */
import { expect, test } from '@playwright/test';
import { PLACE_IDS } from '../../src/core/types';
import { activityDefs, predictPlan, tripCases } from './matrix';

test('the trip matrix opens every activity @quick', () => {
  const defs = activityDefs();
  expect(defs.length, 'the activity defs on disk').toBeGreaterThanOrEqual(20);

  const seen = new Map<string, string[]>();
  for (const c of tripCases()) {
    for (const s of predictPlan(c).stars) seen.set(s.activityId, [...(seen.get(s.activityId) ?? []), c.name]);
  }
  expect(new Set(tripCases().map((c) => c.place)).size, 'trips through every place').toBe(PLACE_IDS.length);
  expect(new Set(tripCases().filter((c) => c.quick).map((c) => c.place)).size, 'and in the quick run').toBe(PLACE_IDS.length);
  const missing = defs.map((d) => d.id).filter((id) => !seen.has(id));
  expect(missing, 'activities no trip in the matrix opens').toEqual([]);

  // Every stop with wrong answers on offer is also played wrong-first somewhere in the matrix.
  const wrongTrips = tripCases().filter((c) => c.mode === 'wrong');
  const playedWrong = new Set(wrongTrips.flatMap((c) => predictPlan(c).stars.map((s) => s.activityId)));
  const choosers = defs.filter((d) => d.chooser).map((d) => d.id);
  expect(choosers.length, 'activities with wrong answers').toBeGreaterThanOrEqual(10);
  expect(choosers.filter((id) => !playedWrong.has(id)), 'chooser stops never played wrong-first').toEqual([]);
});

test('every matrix trip has a sound plan @quick', () => {
  for (const c of tripCases()) {
    const p = predictPlan(c);
    expect(p.spaces, c.name).toBeGreaterThanOrEqual(24);
    expect(p.spaces, c.name).toBeLessThanOrEqual(27);
    expect(p.rolls.length, c.name).toBeGreaterThanOrEqual(10);
    expect(p.rolls.length, c.name).toBeLessThanOrEqual(13);
  }
});
