import { describe, expect, it } from 'vitest';
import type { Keepsake, KeepsakeKind, PlayerId, Progress, Settings } from '../../src/core/types';
import {
  REST_MS,
  SITTING_GAP_MS,
  applyTripLimit,
  canStartTrip,
  recordTripFinished,
  recordTripStarted,
  wakeRoad,
} from '../../src/engine';
import { deepFreeze, makePlan, progress, settings } from './helpers';

const T0 = 1_800_000_000_000;
const MIN = 60_000;
/** The settings of a grown-up who has asked for two trips in a row. */
const two = (): Settings => settings({ tripsPerSitting: 2 });

describe('trips per sitting', () => {
  it('constants', () => {
    expect(REST_MS).toBe(10 * MIN);
    expect(SITTING_GAP_MS).toBe(30 * MIN);
  });

  it('lowering the limit after a trip rests the road now; a new sitting is left alone', () => {
    const p = recordTripFinished(progress(), two(), T0);
    const one = { ...two(), tripsPerSitting: 1 };
    const rested = applyTripLimit(p, one, T0 + MIN);
    expect(rested.sitting).toEqual({ count: 0, lastEndedAt: T0, restUntil: T0 + MIN + REST_MS });
    expect(canStartTrip(rested, T0 + MIN + 1)).toBe(false);
    expect(applyTripLimit(p, two(), T0 + MIN)).toBe(p);
    expect(applyTripLimit(p, one, T0 + SITTING_GAP_MS + 1)).toBe(p);
    expect(applyTripLimit(progress(), one, T0)).toEqual(progress());
  });

  it('a rest set while the clock ran ahead ends once the clock is put right', () => {
    const ahead = T0 + 24 * 60 * MIN;
    const p = recordTripFinished(recordTripFinished(progress(), two(), ahead), two(), ahead + MIN);
    expect(canStartTrip(p, ahead + 2 * MIN)).toBe(false);
    expect(canStartTrip(p, T0)).toBe(true);
  });

  it('a new install may start a trip', () => {
    expect(canStartTrip(progress(), T0)).toBe(true);
    expect(canStartTrip(progress(), 0)).toBe(true);
  });

  it('by default the road never rests', () => {
    let p = progress();
    for (let i = 0; i < 12; i++) {
      p = recordTripFinished(p, settings(), T0 + i * 8 * MIN);
      expect(canStartTrip(p, T0 + i * 8 * MIN)).toBe(true);
    }
  });

  it('with a limit of two: two trips, then the road rests for ten minutes', () => {
    let p = recordTripFinished(progress(), two(), T0);
    expect(p.tripsCompleted).toBe(1);
    expect(p.sitting).toEqual({ count: 1, lastEndedAt: T0, restUntil: 0 });
    expect(canStartTrip(p, T0 + 1)).toBe(true);

    const end2 = T0 + 8 * MIN;
    p = recordTripFinished(p, two(), end2);
    expect(p.tripsCompleted).toBe(2);
    expect(p.sitting).toEqual({ count: 0, lastEndedAt: end2, restUntil: end2 + REST_MS });
    expect(canStartTrip(p, end2)).toBe(false);
    expect(canStartTrip(p, end2 + REST_MS - 1)).toBe(false);
  });

  it('the rest ends by itself after ten minutes, and a new sitting of two begins', () => {
    let p = recordTripFinished(recordTripFinished(progress(), two(), T0), two(), T0 + 8 * MIN);
    const restEnd = T0 + 8 * MIN + REST_MS;
    expect(canStartTrip(p, restEnd)).toBe(true);
    expect(canStartTrip(p, restEnd + 1)).toBe(true);
    p = recordTripFinished(p, two(), restEnd + 7 * MIN);
    expect(p.sitting.count).toBe(1);
    expect(canStartTrip(p, restEnd + 7 * MIN)).toBe(true);
    p = recordTripFinished(p, two(), restEnd + 15 * MIN);
    expect(canStartTrip(p, restEnd + 15 * MIN)).toBe(false);
    expect(p.tripsCompleted).toBe(4);
  });

  it('one trip per sitting rests after every trip', () => {
    const one = settings({ tripsPerSitting: 1 });
    const p = recordTripFinished(progress(), one, T0);
    expect(p.sitting).toEqual({ count: 0, lastEndedAt: T0, restUntil: T0 + REST_MS });
  });

  it('three per sitting rests after the third', () => {
    const three = settings({ tripsPerSitting: 3 });
    let p = progress();
    for (let i = 0; i < 2; i++) {
      p = recordTripFinished(p, three, T0 + i * 8 * MIN);
      expect(canStartTrip(p, T0 + i * 8 * MIN)).toBe(true);
    }
    p = recordTripFinished(p, three, T0 + 16 * MIN);
    expect(canStartTrip(p, T0 + 16 * MIN)).toBe(false);
  });

  it('a gap of more than 30 minutes starts a new sitting', () => {
    let p = recordTripFinished(progress(), two(), T0);
    p = recordTripFinished(p, two(), T0 + SITTING_GAP_MS + 1);
    expect(p.sitting).toEqual({ count: 1, lastEndedAt: T0 + SITTING_GAP_MS + 1, restUntil: 0 });
    expect(canStartTrip(p, T0 + SITTING_GAP_MS + 1)).toBe(true);
  });

  it('a gap of exactly 30 minutes is still the same sitting', () => {
    let p = recordTripFinished(progress(), two(), T0);
    p = recordTripFinished(p, two(), T0 + SITTING_GAP_MS);
    expect(p.sitting.restUntil).toBe(T0 + SITTING_GAP_MS + REST_MS);
    expect(p.sitting.count).toBe(0);
  });

  it('the very first trip counts as a new sitting whatever the clock says', () => {
    expect(recordTripFinished(progress(), two(), 5).sitting.count).toBe(1);
    expect(recordTripFinished(progress(), two(), T0).sitting.count).toBe(1);
  });

  it('0 trips per sitting never rests', () => {
    const noLimit = settings({ tripsPerSitting: 0 });
    let p = progress();
    for (let i = 0; i < 40; i++) {
      p = recordTripFinished(p, noLimit, T0 + i * 6 * MIN);
      expect(p.sitting.restUntil).toBe(0);
      expect(canStartTrip(p, T0 + i * 6 * MIN)).toBe(true);
    }
    expect(p.tripsCompleted).toBe(40);
    expect(p.sitting.count).toBe(40);
  });

  it('lowering the limit takes effect at the next arrival', () => {
    let p = progress();
    const noLimit = settings({ tripsPerSitting: 0 });
    for (let i = 0; i < 5; i++) p = recordTripFinished(p, noLimit, T0 + i * MIN);
    p = recordTripFinished(p, settings({ tripsPerSitting: 2 }), T0 + 6 * MIN);
    expect(canStartTrip(p, T0 + 6 * MIN)).toBe(false);
  });

  it('wakeRoad ends the rest and starts a new sitting', () => {
    let p = recordTripFinished(recordTripFinished(progress(), two(), T0), two(), T0 + MIN);
    expect(canStartTrip(p, T0 + 2 * MIN)).toBe(false);
    p = wakeRoad(p);
    expect(p.sitting).toEqual({ count: 0, lastEndedAt: T0 + MIN, restUntil: 0 });
    expect(canStartTrip(p, T0 + 2 * MIN)).toBe(true);
    expect(p.tripsCompleted).toBe(2);
    // Two more trips fit before the next rest.
    p = recordTripFinished(p, two(), T0 + 9 * MIN);
    expect(canStartTrip(p, T0 + 9 * MIN)).toBe(true);
    p = recordTripFinished(p, two(), T0 + 17 * MIN);
    expect(canStartTrip(p, T0 + 17 * MIN)).toBe(false);
  });

  it('wakeRoad mid-sitting also clears the count', () => {
    const p = wakeRoad(recordTripFinished(progress(), two(), T0));
    expect(p.sitting.count).toBe(0);
  });

  it('nothing is mutated and everything else is carried over', () => {
    const before = deepFreeze(progress({ nextStarter: 'p1', recent: { p1: ['rainbow'], p2: [] } }));
    const after = recordTripFinished(before, deepFreeze(two()), T0);
    expect(after).not.toBe(before);
    expect({ ...after, tripsCompleted: 0, sitting: before.sitting }).toEqual(before);
    expect(wakeRoad(before)).not.toBe(before);
    expect(before.sitting).toEqual({ count: 0, lastEndedAt: 0, restUntil: 0 });
  });
});

describe('who starts next', () => {
  it('a normal trip hands the next start to the other player, at the start of the trip', () => {
    let p = progress({ nextStarter: 'p2' });
    p = recordTripStarted(p, makePlan({ firstRoller: 'p2' }));
    expect(p.nextStarter).toBe('p1');
    p = recordTripStarted(p, makePlan({ firstRoller: 'p1' }));
    expect(p.nextStarter).toBe('p2');
  });

  it('an abandoned trip still alternates: finishing is not needed', () => {
    let p = progress({ nextStarter: 'p2' });
    const starters: PlayerId[] = [];
    for (let i = 0; i < 6; i++) {
      starters.push(p.nextStarter);
      p = recordTripStarted(p, makePlan({ seed: i, firstRoller: p.nextStarter }));
      if (i % 2 === 0) p = recordTripFinished(p, settings({ tripsPerSitting: 0 }), T0 + i * MIN);
    }
    expect(starters).toEqual(['p2', 'p1', 'p2', 'p1', 'p2', 'p1']);
  });

  it('it follows the plan, not the stored value', () => {
    const p = recordTripStarted(progress({ nextStarter: 'p1' }), makePlan({ firstRoller: 'p2' }));
    expect(p.nextStarter).toBe('p1');
  });

  it('a trip is remembered as the latest visit to its place', () => {
    let p = progress();
    for (const place of ['farm', 'valley', 'farm'] as const) p = recordTripStarted(p, makePlan({ place, solo: 'p1' }));
    expect(p.places).toEqual(['valley', 'farm']);
  });

  it('a solo ride leaves the order alone', () => {
    for (const rider of ['p1', 'p2'] as const) {
      for (const firstRoller of ['p1', 'p2'] as const) {
        const before = progress({ nextStarter: 'p2' });
        expect(recordTripStarted(before, makePlan({ solo: rider, firstRoller })).nextStarter).toBe('p2');
      }
    }
  });

  it('finishing a trip does not touch the starter', () => {
    const p = recordTripFinished(progress({ nextStarter: 'p1' }), two(), T0);
    expect(p.nextStarter).toBe('p1');
  });

  it('does not mutate', () => {
    const before = deepFreeze(progress());
    expect(recordTripStarted(before, makePlan()).nextStarter).toBe('p1');
    expect(before.nextStarter).toBe('p2');
  });
});
