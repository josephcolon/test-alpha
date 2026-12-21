import { describe, expect, it } from 'vitest';
import type { Keepsake, KeepsakeKind, PlayerId, Progress } from '../../src/core/types';
import {
  KEEPSAKE_KINDS,
  MAX_KEEPSAKES,
  REST_MS,
  SITTING_GAP_MS,
  addKeepsake,
  applyTripLimit,
  canStartTrip,
  keepsakeChoices,
  recordTripFinished,
  recordTripStarted,
  wakeRoad,
} from '../../src/engine';
import { deepFreeze, makePlan, progress, settings } from './helpers';

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const SLOTS: Record<KeepsakeKind, number> = { flowerBox: 3, flag: 3, tireSwing: 2, cone: 3, lantern: 3 };

describe('trips per sitting', () => {
  it('constants', () => {
    expect(REST_MS).toBe(10 * MIN);
    expect(SITTING_GAP_MS).toBe(30 * MIN);
    expect(MAX_KEEPSAKES).toBe(12);
  });

  it('lowering the limit after a trip rests the road now; a new sitting is left alone', () => {
    const p = recordTripFinished(progress(), settings(), T0);
    const one = { ...settings(), tripsPerSitting: 1 };
    const rested = applyTripLimit(p, one, T0 + MIN);
    expect(rested.sitting).toEqual({ count: 0, lastEndedAt: T0, restUntil: T0 + MIN + REST_MS });
    expect(canStartTrip(rested, T0 + MIN + 1)).toBe(false);
    expect(applyTripLimit(p, settings(), T0 + MIN)).toBe(p);
    expect(applyTripLimit(p, one, T0 + SITTING_GAP_MS + 1)).toBe(p);
    expect(applyTripLimit(progress(), one, T0)).toEqual(progress());
  });

  it('a rest set while the clock ran ahead ends once the clock is put right', () => {
    const ahead = T0 + 24 * 60 * MIN;
    const p = recordTripFinished(recordTripFinished(progress(), settings(), ahead), settings(), ahead + MIN);
    expect(canStartTrip(p, ahead + 2 * MIN)).toBe(false);
    expect(canStartTrip(p, T0)).toBe(true);
  });

  it('a new install may start a trip', () => {
    expect(canStartTrip(progress(), T0)).toBe(true);
    expect(canStartTrip(progress(), 0)).toBe(true);
  });

  it('by default: two trips, then the road rests for ten minutes', () => {
    let p = recordTripFinished(progress(), settings(), T0);
    expect(p.tripsCompleted).toBe(1);
    expect(p.sitting).toEqual({ count: 1, lastEndedAt: T0, restUntil: 0 });
    expect(canStartTrip(p, T0 + 1)).toBe(true);

    const end2 = T0 + 8 * MIN;
    p = recordTripFinished(p, settings(), end2);
    expect(p.tripsCompleted).toBe(2);
    expect(p.sitting).toEqual({ count: 0, lastEndedAt: end2, restUntil: end2 + REST_MS });
    expect(canStartTrip(p, end2)).toBe(false);
    expect(canStartTrip(p, end2 + REST_MS - 1)).toBe(false);
  });

  it('the rest ends by itself after ten minutes, and a new sitting of two begins', () => {
    let p = recordTripFinished(recordTripFinished(progress(), settings(), T0), settings(), T0 + 8 * MIN);
    const restEnd = T0 + 8 * MIN + REST_MS;
    expect(canStartTrip(p, restEnd)).toBe(true);
    expect(canStartTrip(p, restEnd + 1)).toBe(true);
    p = recordTripFinished(p, settings(), restEnd + 7 * MIN);
    expect(p.sitting.count).toBe(1);
    expect(canStartTrip(p, restEnd + 7 * MIN)).toBe(true);
    p = recordTripFinished(p, settings(), restEnd + 15 * MIN);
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
    let p = recordTripFinished(progress(), settings(), T0);
    p = recordTripFinished(p, settings(), T0 + SITTING_GAP_MS + 1);
    expect(p.sitting).toEqual({ count: 1, lastEndedAt: T0 + SITTING_GAP_MS + 1, restUntil: 0 });
    expect(canStartTrip(p, T0 + SITTING_GAP_MS + 1)).toBe(true);
  });

  it('a gap of exactly 30 minutes is still the same sitting', () => {
    let p = recordTripFinished(progress(), settings(), T0);
    p = recordTripFinished(p, settings(), T0 + SITTING_GAP_MS);
    expect(p.sitting.restUntil).toBe(T0 + SITTING_GAP_MS + REST_MS);
    expect(p.sitting.count).toBe(0);
  });

  it('the very first trip counts as a new sitting whatever the clock says', () => {
    expect(recordTripFinished(progress(), settings(), 5).sitting.count).toBe(1);
    expect(recordTripFinished(progress(), settings(), T0).sitting.count).toBe(1);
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
    let p = recordTripFinished(recordTripFinished(progress(), settings(), T0), settings(), T0 + MIN);
    expect(canStartTrip(p, T0 + 2 * MIN)).toBe(false);
    p = wakeRoad(p);
    expect(p.sitting).toEqual({ count: 0, lastEndedAt: T0 + MIN, restUntil: 0 });
    expect(canStartTrip(p, T0 + 2 * MIN)).toBe(true);
    expect(p.tripsCompleted).toBe(2);
    // Two more trips fit before the next rest.
    p = recordTripFinished(p, settings(), T0 + 9 * MIN);
    expect(canStartTrip(p, T0 + 9 * MIN)).toBe(true);
    p = recordTripFinished(p, settings(), T0 + 17 * MIN);
    expect(canStartTrip(p, T0 + 17 * MIN)).toBe(false);
  });

  it('wakeRoad mid-sitting also clears the count', () => {
    const p = wakeRoad(recordTripFinished(progress(), settings(), T0));
    expect(p.sitting.count).toBe(0);
  });

  it('nothing is mutated and everything else is carried over', () => {
    const before = deepFreeze(progress({ nextStarter: 'p1', recent: { p1: ['rainbow'], p2: [] } }));
    const after = recordTripFinished(before, deepFreeze(settings()), T0);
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

  it('a solo ride leaves the order alone', () => {
    for (const rider of ['p1', 'p2'] as const) {
      for (const firstRoller of ['p1', 'p2'] as const) {
        const before = progress({ nextStarter: 'p2' });
        expect(recordTripStarted(before, makePlan({ solo: rider, firstRoller }))).toBe(before);
      }
    }
  });

  it('finishing a trip does not touch the starter', () => {
    const p = recordTripFinished(progress({ nextStarter: 'p1' }), settings(), T0);
    expect(p.nextStarter).toBe('p1');
  });

  it('does not mutate', () => {
    const before = deepFreeze(progress());
    expect(recordTripStarted(before, makePlan()).nextStarter).toBe('p1');
    expect(before.nextStarter).toBe('p2');
  });
});

describe('keepsakes', () => {
  const keep = (kind: KeepsakeKind, slot: number, by: PlayerId = 'p1'): Keepsake => ({ kind, slot, by });
  const fill = (kind: KeepsakeKind, n: number): Keepsake[] => Array.from({ length: n }, (_, slot) => keep(kind, slot));

  it('there are five kinds', () => {
    expect([...KEEPSAKE_KINDS].sort()).toEqual(['cone', 'flag', 'flowerBox', 'lantern', 'tireSwing']);
  });

  it('offers three different kinds, the same three for the same seed', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const picks = keepsakeChoices(progress(), seed, SLOTS);
      expect(picks).toHaveLength(3);
      expect(new Set(picks).size).toBe(3);
      for (const k of picks) expect(KEEPSAKE_KINDS).toContain(k);
      expect(keepsakeChoices(progress(), seed, SLOTS)).toEqual(picks);
      seen.add([...picks].sort().join());
    }
    expect(seen.size).toBe(10); // every trio of the five kinds turns up
  });

  it('never offers a kind whose slots are all taken', () => {
    const p = progress({ keepsakes: [...fill('tireSwing', 2), ...fill('flag', 3)] });
    for (let seed = 0; seed < 100; seed++) {
      expect([...keepsakeChoices(p, seed, SLOTS)].sort()).toEqual(['cone', 'flowerBox', 'lantern']);
    }
  });

  it('offers fewer than three when fewer kinds are free', () => {
    const p = progress({ keepsakes: [...fill('tireSwing', 2), ...fill('flag', 3), ...fill('cone', 3)] });
    for (let seed = 0; seed < 20; seed++) expect([...keepsakeChoices(p, seed, SLOTS)].sort()).toEqual(['flowerBox', 'lantern']);
    const one = progress({ keepsakes: [...p.keepsakes, ...fill('lantern', 3)] });
    expect(keepsakeChoices(one, 1, SLOTS)).toEqual(['flowerBox']);
  });

  it('offers nothing once twelve keepsakes exist, even with slots free', () => {
    const roomy: Record<KeepsakeKind, number> = { flowerBox: 9, flag: 9, tireSwing: 9, cone: 9, lantern: 9 };
    const p = progress({ keepsakes: [...fill('flag', 6), ...fill('cone', 6)] });
    expect(p.keepsakes).toHaveLength(MAX_KEEPSAKES);
    expect(keepsakeChoices(p, 3, roomy)).toEqual([]);
    expect(addKeepsake(p, 'lantern', 'p1', roomy, false)).toBe(p);
  });

  it('offers nothing when no slot is free or none exist', () => {
    const none: Record<KeepsakeKind, number> = { flowerBox: 0, flag: 0, tireSwing: 0, cone: 0, lantern: 0 };
    expect(keepsakeChoices(progress(), 1, none)).toEqual([]);
    expect(keepsakeChoices(progress(), 1, {} as Record<KeepsakeKind, number>)).toEqual([]);
  });

  it('a keepsake takes the lowest free slot of its kind', () => {
    let p = progress();
    p = addKeepsake(p, 'flag', 'p1', SLOTS, false);
    p = addKeepsake(p, 'flag', 'p2', SLOTS, false);
    p = addKeepsake(p, 'cone', 'p1', SLOTS, false);
    expect(p.keepsakes).toEqual([keep('flag', 0, 'p1'), keep('flag', 1, 'p2'), keep('cone', 0, 'p1')]);
    // A gap is filled first.
    const gap = progress({ keepsakes: [keep('flag', 0), keep('flag', 2)] });
    expect(addKeepsake(gap, 'flag', 'p2', SLOTS, false).keepsakes[2]).toEqual(keep('flag', 1, 'p2'));
  });

  it('a full kind changes nothing', () => {
    const p = progress({ keepsakes: fill('tireSwing', 2) });
    expect(addKeepsake(p, 'tireSwing', 'p1', SLOTS, false)).toBe(p);
  });

  it('the picker alternates after each pick', () => {
    let p = progress({ nextKeepsakePicker: 'p1' });
    p = addKeepsake(p, 'flag', 'p1', SLOTS, false);
    expect(p.nextKeepsakePicker).toBe('p2');
    p = addKeepsake(p, 'cone', 'p2', SLOTS, false);
    expect(p.nextKeepsakePicker).toBe('p1');
  });

  it("a solo ride adds the keepsake without using up anybody's turn", () => {
    const p = addKeepsake(progress({ nextKeepsakePicker: 'p1' }), 'lantern', 'p2', SLOTS, true);
    expect(p.keepsakes).toEqual([keep('lantern', 0, 'p2')]);
    expect(p.nextKeepsakePicker).toBe('p1');
  });

  it('the house fills up to twelve and then stops', () => {
    let p: Progress = progress();
    for (let trip = 0; trip < 30; trip++) {
      const picks = keepsakeChoices(p, trip, SLOTS);
      if (picks.length === 0) break;
      p = addKeepsake(p, picks[0], p.nextKeepsakePicker, SLOTS, false);
    }
    expect(p.keepsakes).toHaveLength(MAX_KEEPSAKES);
    expect(keepsakeChoices(p, 99, SLOTS)).toEqual([]);
    // No slot is used twice, and none is out of range.
    expect(new Set(p.keepsakes.map((k) => `${k.kind}:${k.slot}`)).size).toBe(MAX_KEEPSAKES);
    for (const k of p.keepsakes) expect(k.slot).toBeLessThan(SLOTS[k.kind]);
    // Both players picked six each.
    expect(p.keepsakes.filter((k) => k.by === 'p1')).toHaveLength(6);
  });

  it('does not mutate', () => {
    const before = deepFreeze(progress({ keepsakes: [keep('flag', 0)] }));
    const after = addKeepsake(before, 'flag', 'p2', deepFreeze({ ...SLOTS }), false);
    expect(before.keepsakes).toHaveLength(1);
    expect(after.keepsakes).toHaveLength(2);
    expect(() => keepsakeChoices(before, 1, SLOTS)).not.toThrow();
  });
});
