/**
 * The trip matrix opens every activity. No browser: the planner is pure, and
 * every trip in trips.spec.ts checks that the game drew exactly the plan
 * predicted here, so this coverage is the coverage of the trips that run.
 */
import { expect, test } from '@playwright/test';
import { activityDefs, predictPlan, tripCases } from './matrix';

test('the trip matrix opens all thirteen activities @quick', () => {
  const defs = activityDefs();
  expect(defs.map((d) => d.id).sort(), 'the activity defs on disk').toHaveLength(13);

  const seen = new Map<string, string[]>();
  for (const c of tripCases()) {
    for (const s of predictPlan(c).stars) seen.set(s.activityId, [...(seen.get(s.activityId) ?? []), c.name]);
  }
  const missing = defs.map((d) => d.id).filter((id) => !seen.has(id));
  expect(missing, 'activities no trip in the matrix opens').toEqual([]);

  // Every stop with wrong answers on offer is also played wrong-first somewhere in the matrix.
  const wrongTrips = tripCases().filter((c) => c.mode === 'wrong');
  const playedWrong = new Set(wrongTrips.flatMap((c) => predictPlan(c).stars.map((s) => s.activityId)));
  const choosers = defs.filter((d) => d.chooser).map((d) => d.id);
  expect(choosers.length, 'activities with wrong answers').toBeGreaterThanOrEqual(7);
  expect(choosers.filter((id) => !playedWrong.has(id)), 'chooser stops never played wrong-first').toEqual([]);
});

test('every matrix trip has a sound plan @quick', () => {
  for (const c of tripCases()) {
    const p = predictPlan(c);
    expect(p.spaces, c.name).toBeGreaterThanOrEqual(22);
    expect(p.spaces, c.name).toBeLessThanOrEqual(26);
    expect(p.rolls.length, c.name).toBeGreaterThanOrEqual(9);
    expect(p.rolls.length, c.name).toBeLessThanOrEqual(12);
  }
});
