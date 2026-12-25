import { describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng';
import { PLACE_IDS, type PlaceId, type PlayerId, type RideStyle, type TripPlan } from '../../src/core/types';
import {
  MAX_ROLLS,
  MAX_SPACES,
  MIN_ROLLS,
  MIN_SPACES,
  OVERDUE_AFTER,
  STAR_COUNT,
  drawRoll,
  isWeekend,
  placeStars,
  planRolls,
  planTrip,
  recordActivity,
  rollAt,
  rollerAt,
  simulate,
  starOwners,
  type ActivityPools,
} from '../../src/engine';
import { proposePlace, visit } from '../../src/world/places';
import { activityPools } from '../e2e/matrix';
import { PLAYER_IDS, POOLS, RIDERS, STYLES, deepFreeze, handPlan, makePlan, planInput, progress, roll, settings, star, viaJson } from './helpers';

const SEEDS = 2000;

/** Throws with a readable message; much faster than one expect() per checked value in the big sweeps. */
function check(ok: boolean, what: string, plan: TripPlan): asserts ok {
  if (!ok) throw new Error(`${what} (seed ${plan.seed}, ${plan.style}, solo ${plan.solo}, first ${plan.firstRoller})`);
}

/** Everything that must hold for any plan, whatever the style or riders. */
function checkPlan(plan: TripPlan, pools: Required<ActivityPools> = POOLS, recent: Record<PlayerId, string[]> = { p1: [], p2: [] }): void {
  check(Number.isInteger(plan.spaces) && plan.spaces >= MIN_SPACES && plan.spaces <= MAX_SPACES, 'spaces out of range', plan);

  // Stars: six, in order, clear of the start and of each other, the last close to home.
  const at = plan.stars.map((s) => s.space);
  check(at.length === STAR_COUNT, 'not six stars', plan);
  check(at.every(Number.isInteger), 'star off the grid', plan);
  check(at[0] >= 3, 'first star too close to the start', plan);
  for (let i = 1; i < at.length; i++) check(at[i] - at[i - 1] >= 3, 'stars crowded', plan);
  check(at[5] === plan.spaces - 3 || at[5] === plan.spaces - 2, 'last star not close to home', plan);
  // Roughly even: no star strays more than three spaces from its even share of the road.
  for (let i = 0; i < 5; i++) check(Math.abs(at[i] - ((i + 1) * at[5]) / 6) <= 3, 'stars unevenly spread', plan);

  // Rolls: the right number, legal values, alternating players (or all the rider's).
  check(plan.rolls.length >= MIN_ROLLS && plan.rolls.length <= MAX_ROLLS, `takes ${plan.rolls.length} rolls`, plan);
  plan.rolls.forEach((r, i) => {
    check(r.player === (plan.solo ?? (i % 2 === 0 ? plan.firstRoller : plan.firstRoller === 'p1' ? 'p2' : 'p1')), 'wrong roller', plan);
    if (r.player === 'p2') {
      check([1, 2, 3].includes(r.value) && r.parts === undefined, 'bad p2 roll', plan);
    } else {
      check([2, 3, 4].includes(r.value), 'bad p1 roll', plan);
      check(Array.isArray(r.parts) && r.parts.length === 2, 'p1 roll without parts', plan);
      const [a, b] = r.parts!;
      check(Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b >= 1 && a + b === r.value, 'bad p1 parts', plan);
    }
  });

  // The walk: every roll is used, and home is reached on the last one and not before.
  const walk = simulate(plan);
  check(walk.rollsUsed === plan.rolls.length, 'unused rolls', plan);
  check(walk.finalPos === plan.spaces, 'does not end at home', plan);
  check(walk.stops.length === plan.rolls.length, 'stops do not match rolls', plan);
  check(walk.stops.slice(0, -1).every((p) => p < plan.spaces), 'home reached early', plan);
  for (let i = 0; i < walk.stops.length; i++) {
    const moved = walk.stops[i] - (i === 0 ? 0 : walk.stops[i - 1]);
    check(moved >= 1 && moved <= plan.rolls[i].value, 'moved further than the roll', plan);
  }
  // The convoy stops on every star.
  for (const s of at) check(walk.stops.includes(s), 'a star was passed', plan);

  // Owners and seeds.
  const owners = starOwners(plan.solo);
  plan.stars.forEach((s, i) => {
    check(s.owner === owners[i], 'wrong owner', plan);
    check(Number.isInteger(s.seed) && s.seed >= 0 && s.seed <= 0xffffffff, 'bad star seed', plan);
  });
  check(new Set(plan.stars.map((s) => s.seed)).size === STAR_COUNT, 'stars share a seed', plan);
  check(plan.stars[5].activityId === 'breath' && plan.stars[5].kind === 'both', 'the last star is not the breath', plan);
  check(pools.together.includes(plan.stars[4].activityId) && plan.stars[4].kind === 'both', 'the fifth star is not a game done together', plan);

  // Style mix, and activities drawn from the right pool.
  const four = plan.stars.slice(0, 4);
  for (const s of four) {
    const owner = s.owner as PlayerId;
    check(s.kind === 'learning' || s.kind === 'delight', 'bad kind', plan);
    check(pools[owner][s.kind as 'learning' | 'delight'].includes(s.activityId), 'activity from the wrong pool', plan);
  }
  const kinds = four.map((s) => s.kind);
  // Cozy is delights, and the learning stops that are making first.
  if (plan.style === 'cozy') check(four.every((s) => s.kind === 'delight' || pools.cozy[s.owner as PlayerId].includes(s.activityId)), 'cozy opened a questions stop', plan);
  // Everybody finds one of the stops they look forward to, or one that was left out for long.
  for (const p of PLAYER_IDS) {
    const mine = four.filter((s) => s.owner === p).map((s) => s.activityId);
    const liked = [...pools.favourites[p], ...(plan.style === 'school' ? pools.nearFavourites[p] : [])];
    check(mine.length === 0 || mine.some((id) => liked.includes(id) || (recent[p].length >= OVERDUE_AFTER && !recent[p].includes(id))), `no favourite for ${p}`, plan);
  }
  if (plan.style === 'school') check(kinds.every((k) => k === 'learning'), 'school is learning only', plan);
  if (plan.style === 'mixed') {
    if (plan.solo) {
      check(kinds[0] !== kinds[1] && kinds[0] === kinds[2] && kinds[1] === kinds[3], 'solo mixed does not alternate', plan);
    } else {
      check(kinds[0] !== kinds[2], 'p2 does not get one of each', plan);
      check(kinds[1] !== kinds[3], 'p1 does not get one of each', plan);
    }
  }
  // No activity twice in one trip.
  check(new Set(four.map((s) => s.activityId)).size === 4, 'an activity repeats', plan);
}

describe('planTrip: every seed, style, rider and first roller', () => {
  for (const style of STYLES) {
    for (const [label, solo] of RIDERS) {
      for (const firstRoller of PLAYER_IDS) {
        it(`${style}, ${label}, ${firstRoller} first: ${SEEDS} sound plans`, () => {
          const lengths = new Set<number>();
          const spaces = new Set<number>();
          for (let seed = 0; seed < SEEDS; seed++) {
            const plan = planTrip(planInput({ seed, style, solo, firstRoller }));
            checkPlan(plan);
            expect(plan.firstRoller).toBe(solo ?? firstRoller);
            lengths.add(plan.rolls.length);
            spaces.add(plan.spaces);
          }
          // The whole range of trip lengths and road lengths turns up.
          expect([...spaces].sort()).toEqual([24, 25, 26, 27]);
          expect([...lengths].sort((a, b) => a - b)).toEqual([10, 11, 12, 13]);
        });
      }
    }
  }
});

describe('planTrip: determinism', () => {
  it('gives a deep-equal plan for the same input and never mutates it', () => {
    for (let seed = 0; seed < 200; seed++) {
      const input = deepFreeze(planInput({ seed, recent: { p1: ['rainbow', 'sound-gems'], p2: ['car-wash'] } }));
      const a = planTrip(input);
      const b = planTrip(input);
      expect(a).toEqual(b);
      expect(a).not.toBe(b);
    }
  });

  it('has no hidden state: other plans in between change nothing', () => {
    const before = makePlan({ seed: 77 });
    for (let seed = 0; seed < 50; seed++) makePlan({ seed, style: 'cozy', solo: 'p1' });
    expect(makePlan({ seed: 77 })).toEqual(before);
  });

  it('is plain data that survives a save', () => {
    const plan = makePlan({ seed: 5 });
    expect(viaJson(plan)).toEqual(plan);
  });

  it('different seeds give different trips', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) seen.add(JSON.stringify(makePlan({ seed })));
    expect(seen.size).toBe(200);
  });

  it('records the seed, style, rider and first roller', () => {
    const plan = makePlan({ seed: 1234, style: 'school', solo: 'p1', firstRoller: 'p1' });
    expect(plan).toMatchObject({ seed: 1234, style: 'school', solo: 'p1', firstRoller: 'p1' });
  });

  it('each star gets its own seed, different from trip to trip', () => {
    const a = makePlan({ seed: 1 }).stars.map((s) => s.seed);
    const b = makePlan({ seed: 2 }).stars.map((s) => s.seed);
    expect(new Set([...a, ...b]).size).toBe(12);
  });
});

describe('start place and weekend', () => {
  it('weekday trips start at the school, weekend trips at the park', () => {
    expect(makePlan({ weekend: false }).start).toBe('school');
    expect(makePlan({ weekend: true }).start).toBe('park');
  });

  it('the weekend flag changes nothing else', () => {
    const { start: _a, ...weekday } = makePlan({ seed: 9, weekend: false });
    const { start: _b, ...weekend } = makePlan({ seed: 9, weekend: true });
    expect(weekend).toEqual(weekday);
  });

  it('isWeekend is Saturday or Sunday by the local date', () => {
    // 14 December 2026 is a Monday.
    const days = [14, 15, 16, 17, 18, 19, 20].map((d) => isWeekend(new Date(2026, 11, d, 12)));
    expect(days).toEqual([false, false, false, false, false, true, true]);
    expect(isWeekend(new Date(2026, 11, 19, 0, 0, 1))).toBe(true); // just after midnight on Saturday
    expect(isWeekend(new Date(2026, 11, 20, 23, 59, 59))).toBe(true); // late on Sunday
    expect(isWeekend(new Date(2026, 11, 18, 23, 59, 59))).toBe(false); // late on Friday
  });
});

describe('star owners', () => {
  it('a normal trip goes p2, p1, p2, p1, both, both', () => {
    expect(starOwners(null)).toEqual(['p2', 'p1', 'p2', 'p1', 'both', 'both']);
  });
  it('a solo ride gives all six to the rider', () => {
    expect(starOwners('p1')).toEqual(['p1', 'p1', 'p1', 'p1', 'p1', 'p1']);
    expect(starOwners('p2')).toEqual(['p2', 'p2', 'p2', 'p2', 'p2', 'p2']);
  });
  it('the first roller does not change the owner order', () => {
    expect(makePlan({ firstRoller: 'p1' }).stars.map((s) => s.owner)).toEqual(['p2', 'p1', 'p2', 'p1', 'both', 'both']);
  });
});

describe('star placement', () => {
  it('every road length gives varied, legal places', () => {
    for (let spaces = MIN_SPACES; spaces <= MAX_SPACES; spaces++) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 500; seed++) {
        const at = placeStars(spaces, makeRng(seed));
        expect(at[0]).toBeGreaterThanOrEqual(3);
        for (let i = 1; i < 6; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(3);
        expect([spaces - 3, spaces - 2]).toContain(at[5]);
        seen.add(at.join());
      }
      expect(seen.size).toBeGreaterThan(10); // a little jitter
    }
  });
});

describe('ride style mix', () => {
  it('mixed: both orders turn up, with two players and alone', () => {
    for (const solo of [null, 'p1', 'p2'] as const) {
      const firsts = new Set<string>();
      for (let seed = 0; seed < 100; seed++) firsts.add(makePlan({ seed, solo, style: 'mixed' }).stars[0].kind);
      expect([...firsts].sort()).toEqual(['delight', 'learning']);
    }
  });

  it('mixed solo: two learning and two delight', () => {
    for (let seed = 0; seed < 100; seed++) {
      const kinds = makePlan({ seed, solo: 'p2', style: 'mixed' }).stars.slice(0, 4).map((s) => s.kind);
      expect(kinds.filter((k) => k === 'learning')).toHaveLength(2);
      expect(kinds.filter((k) => k === 'delight')).toHaveLength(2);
    }
  });

  it('a game done together, then the breath, in every style, also alone', () => {
    for (const style of STYLES) {
      for (const [, solo] of RIDERS) {
        const [together, last] = makePlan({ style, solo }).stars.slice(4);
        expect(together).toMatchObject({ activityId: 'garland', kind: 'both', owner: solo ?? 'both' });
        expect(last).toMatchObject({ activityId: 'breath', kind: 'both', owner: solo ?? 'both' });
      }
    }
  });
});

/** The ids at the given stars, sorted: a player's stops are chosen together, their order is the rng's. */
const idsAt = (plan: TripPlan, ...at: number[]): string[] => at.map((i) => plan.stars[i].activityId).sort();

describe('least recently used activities', () => {
  it('an activity never played comes before one that was', () => {
    const fresh = { p1: ['rainbow', 'print-shop', 'crown-pattern'], p2: ['car-wash', 'fix-it-panel', 'workbench', 'truck-shop'] };
    for (let seed = 0; seed < 100; seed++) {
      const plan = makePlan({ seed, style: 'cozy', recent: fresh });
      expect(idsAt(plan, 0, 2)).toEqual(['dump-it', 'fix-it-wheel']);
      expect(idsAt(plan, 1, 3)).toEqual(['outfit-studio', 'paint-mix']);
    }
  });

  it('among played ones the oldest come first', () => {
    for (let seed = 0; seed < 100; seed++) {
      const plan = makePlan({
        seed,
        style: 'school',
        recent: {
          p1: ['crown-pattern', 'sound-gems', 'royal-add-up', 'word-bridge', 'paint-mix'],
          p2: ['fix-truck', 'load-truck', 'find-name', 'color-garage', 'fix-it-wheel', 'workbench'],
        },
      });
      expect(idsAt(plan, 0, 2)).toEqual(['fix-truck', 'load-truck']);
      expect(idsAt(plan, 1, 3)).toEqual(['crown-pattern', 'sound-gems']);
    }
  });

  it('only the last use counts', () => {
    // sound-gems was played long ago and again just now.
    const recent = { p1: ['sound-gems', 'royal-add-up', 'crown-pattern', 'word-bridge', 'paint-mix', 'sound-gems'], p2: [] };
    expect(idsAt(makePlan({ style: 'school', recent }), 1, 3)).toEqual(['crown-pattern', 'royal-add-up']);
  });

  it('a favourite is found even when others have waited longer', () => {
    const recent = { p1: [], p2: ['fix-it-panel', 'truck-shop', 'workbench', 'fix-truck', 'fix-it-wheel'] };
    for (let seed = 0; seed < 100; seed++) {
      const ids = idsAt(makePlan({ seed, recent }), 0, 2);
      expect(ids.filter((id) => POOLS.favourites.p2.includes(id))).toHaveLength(1);
      // And it is the one that rested longest among its kind.
      expect(ids.some((id) => id === 'fix-it-panel' || id === 'workbench')).toBe(true);
    }
  });

  it('ties are settled by the rng', () => {
    const firsts = new Set<string>();
    for (let seed = 0; seed < 200; seed++) firsts.add(makePlan({ seed, style: 'school' }).stars[0].activityId);
    expect([...firsts].sort()).toEqual([...POOLS.p2.learning].sort());
  });

  it("the other player's history does not matter", () => {
    const a = makePlan({ seed: 3, style: 'cozy', recent: { p1: [], p2: ['car-wash'] } });
    const b = makePlan({ seed: 3, style: 'cozy', recent: { p1: ['car-wash', 'dump-it'], p2: ['car-wash'] } });
    expect(a.stars.map((x) => x.activityId)).toEqual(b.stars.map((x) => x.activityId));
  });

  it('a pool that is too small repeats as little as it can', () => {
    const pools = { ...POOLS, p2: { learning: [], delight: ['car-wash', 'dump-it'] } };
    for (let seed = 0; seed < 50; seed++) expect(idsAt(makePlan({ seed, style: 'cozy', solo: 'p2', pools }), 0, 1, 2, 3)).toEqual(['car-wash', 'car-wash', 'dump-it', 'dump-it']);
  });

  it('a pool of one is simply used again', () => {
    const pools = { ...POOLS, p2: { learning: ['load-truck'], delight: ['car-wash'] } };
    const ids = makePlan({ style: 'school', pools }).stars.map((s) => s.activityId);
    expect([ids[0], ids[2]]).toEqual(['load-truck', 'load-truck']);
  });

  it('a missing recent list is treated as empty', () => {
    const recent = {} as Record<PlayerId, string[]>;
    expect(() => makePlan({ recent })).not.toThrow();
  });
});

describe('variety from trip to trip', () => {
  /** `trips` trips in a row in one saved game, remembering as the game does. */
  const run = (style: RideStyle, seed: number, trips: number): string[][] => {
    let p = progress();
    const out: string[][] = [];
    for (let t = 0; t < trips; t++) {
      const plan = makePlan({ seed: seed * 1000 + t, style, firstRoller: t % 2 ? 'p1' : 'p2', recent: p.recent });
      checkPlan(plan, POOLS, p.recent);
      out.push(plan.stars.slice(0, 4).map((x) => x.activityId));
      for (const x of plan.stars) p = recordActivity(p, settings(), x.owner, x.activityId, x.kind, false);
    }
    return out;
  };
  const RUNS = 200;

  it.each(STYLES)('%s: a favourite (or something long left out) for each player on every one of 2400 trips', (style) => {
    // checkPlan holds the promise; this plays it through real histories.
    for (let r = 0; r < RUNS; r++) run(style, r, 12);
  });

  it('mixed: no stop comes back on the next trip, and five trips open at least twelve different ones', () => {
    for (let r = 0; r < RUNS; r++) {
      const trips = run('mixed', r, 12);
      for (let t = 1; t < trips.length; t++) expect(trips[t].filter((id) => trips[t - 1].includes(id)), `run ${r}, trip ${t + 1}`).toEqual([]);
      for (let t = 0; t + 5 <= trips.length; t++) expect(new Set(trips.slice(t, t + 5).flat()).size, `run ${r}, from trip ${t + 1}`).toBeGreaterThanOrEqual(12);
    }
  });

  it.each(['cozy', 'school'] as const)('%s: hardly anything comes back on the next trip', (style) => {
    let back = 0;
    let n = 0;
    for (let r = 0; r < RUNS; r++) {
      const trips = run(style, r, 12);
      for (let t = 1; t < trips.length; t++) {
        back += trips[t].filter((id) => trips[t - 1].includes(id)).length;
        n += 1;
      }
    }
    expect(back / n).toBeLessThanOrEqual(0.1);
  });

  it('every stop has its turn within ten mixed trips', () => {
    const all = [...POOLS.p1.learning, ...POOLS.p1.delight, ...POOLS.p2.learning, ...POOLS.p2.delight].sort();
    for (let r = 0; r < RUNS; r++) expect([...new Set(run('mixed', r, 10).flat())].sort(), `run ${r}`).toEqual(all);
  });
});

describe('pool fallbacks', () => {
  it("an empty pool falls back to the owner's other kind", () => {
    const noDelight = { ...POOLS, p2: { learning: POOLS.p2.learning, delight: [] } };
    const cozy = makePlan({ style: 'cozy', pools: noDelight });
    for (const i of [0, 2]) {
      expect(cozy.stars[i].kind).toBe('learning');
      expect(POOLS.p2.learning).toContain(cozy.stars[i].activityId);
    }
    expect(cozy.stars[1].kind).toBe('delight'); // the other player is untouched

    const noLearning = { ...POOLS, p1: { learning: [], delight: POOLS.p1.delight } };
    const school = makePlan({ style: 'school', pools: noLearning });
    for (const i of [1, 3]) {
      expect(school.stars[i].kind).toBe('delight');
      expect(POOLS.p1.delight).toContain(school.stars[i].activityId);
    }
  });

  it('with both pools empty the star is a game done together', () => {
    const none = { ...POOLS, p2: { learning: [], delight: [] } };
    for (const style of STYLES) {
      const plan = makePlan({ style, pools: none });
      for (const i of [0, 2]) expect(plan.stars[i]).toMatchObject({ owner: 'p2', activityId: 'garland', kind: 'both' });
      expect(plan.stars[1].owner).toBe('p1');
      expect(plan.stars[1].kind).not.toBe('both');
    }
  });

  it('the last stop is the first of the both pool', () => {
    const plan = makePlan({ pools: { ...POOLS, both: ['lantern', 'breath'] } });
    expect(plan.stars[5].activityId).toBe('lantern');
  });

  it('fallbacks still make a sound trip', () => {
    const empty = { p1: { learning: [], delight: [] }, p2: { learning: [], delight: [] }, both: ['breath'] };
    for (let seed = 0; seed < 100; seed++) {
      const plan = makePlan({ seed, pools: empty });
      expect(plan.stars.every((s) => s.activityId === 'breath' && s.kind === 'both')).toBe(true);
      expect(simulate(plan).finalPos).toBe(plan.spaces);
    }
  });
});

describe('rolls', () => {
  it('drawRoll follows the weights 25 / 40 / 35', () => {
    for (const player of PLAYER_IDS) {
      const low = player === 'p1' ? 2 : 1;
      const counts = [0, 0, 0];
      const rng = makeRng(42);
      const n = 30000;
      for (let i = 0; i < n; i++) counts[drawRoll(player, rng).value - low]++;
      expect(counts[0] / n).toBeCloseTo(0.25, 1);
      expect(counts[1] / n).toBeCloseTo(0.4, 1);
      expect(counts[2] / n).toBeCloseTo(0.35, 1);
    }
  });

  it("player one's splits are spread evenly over the possible ones", () => {
    const seen: Record<string, number> = {};
    const rng = makeRng(7);
    for (let i = 0; i < 30000; i++) {
      const r = drawRoll('p1', rng);
      const key = `${r.value}=${r.parts![0]}+${r.parts![1]}`;
      seen[key] = (seen[key] ?? 0) + 1;
    }
    expect(Object.keys(seen).sort()).toEqual(['2=1+1', '3=1+2', '3=2+1', '4=1+3', '4=2+2', '4=3+1']);
    expect(seen['3=1+2'] / seen['3=2+1']).toBeCloseTo(1, 0);
    expect(seen['4=1+3'] / seen['4=2+2']).toBeCloseTo(1, 0);
    expect(seen['4=3+1'] / seen['4=2+2']).toBeCloseTo(1, 0);
  });

  it("player two's rolls carry no parts", () => {
    const rng = makeRng(1);
    for (let i = 0; i < 100; i++) expect(drawRoll('p2', rng)).not.toHaveProperty('parts');
  });

  it('rollerAt alternates from the first roller', () => {
    expect([0, 1, 2, 3].map((i) => rollerAt('p2', i))).toEqual(['p2', 'p1', 'p2', 'p1']);
    expect([0, 1, 2, 3].map((i) => rollerAt('p1', i))).toEqual(['p1', 'p2', 'p1', 'p2']);
    for (const p of PLAYER_IDS) for (const first of PLAYER_IDS) expect([0, 1, 2, 3].map((i) => rollerAt(first, i, p))).toEqual([p, p, p, p]);
  });

  it('on a one-player trip the rider makes every roll, and there are no more of them than for two', () => {
    for (const solo of PLAYER_IDS) {
      for (const firstRoller of PLAYER_IDS) {
        for (let seed = 0; seed < 200; seed++) {
          const plan = makePlan({ seed, solo, firstRoller });
          expect(plan.firstRoller).toBe(solo);
          expect(plan.rolls.every((r) => r.player === solo)).toBe(true);
          expect(plan.rolls.length).toBeGreaterThanOrEqual(MIN_ROLLS);
          expect(plan.rolls.length).toBeLessThanOrEqual(MAX_ROLLS);
        }
      }
    }
  });

  it('a one-player trip has six stops with no two alike', () => {
    for (const solo of PLAYER_IDS) {
      for (const style of STYLES) {
        for (let seed = 0; seed < 60; seed++) {
          const ids = makePlan({ seed, solo, style }).stars.map((s) => s.activityId);
          expect(new Set(ids).size).toBe(6);
        }
      }
    }
  });

  it('the guided draw alone always finds a trip of the right length', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const [firstRoller, solo] of [['p1', null], ['p2', null], ['p1', 'p1'], ['p2', 'p2']] as const) {
        const rng = makeRng(seed);
        const spaces = rng.int(MIN_SPACES, MAX_SPACES);
        const stars = placeStars(spaces, rng).map((space) => ({ space }));
        const rolls = planRolls({ spaces, stars }, firstRoller, rng, 0, solo); // no free attempts at all
        const plan = handPlan({ spaces, rolls, firstRoller, stars: stars.map((s) => star(s.space)) });
        expect(rolls.length).toBeGreaterThanOrEqual(MIN_ROLLS);
        expect(rolls.length).toBeLessThanOrEqual(MAX_ROLLS);
        expect(simulate(plan)).toMatchObject({ rollsUsed: rolls.length, finalPos: spaces });
        rolls.forEach((r, i) => expect(r.player).toBe(rollerAt(firstRoller, i, solo)));
      }
    }
  });

  it('rollAt returns planned rolls, then deterministic legal ones for ever', () => {
    const plan = makePlan({ seed: 11 });
    plan.rolls.forEach((r, i) => expect(rollAt(plan, i)).toBe(r));
    for (let i = plan.rolls.length; i < plan.rolls.length + 200; i++) {
      const extra = rollAt(plan, i);
      expect(extra).toEqual(rollAt(viaJson(plan), i));
      expect(extra.player).toBe(rollerAt(plan.firstRoller, i));
      if (extra.player === 'p1') {
        expect([2, 3, 4]).toContain(extra.value);
        expect(extra.parts![0] + extra.parts![1]).toBe(extra.value);
      } else {
        expect([1, 2, 3]).toContain(extra.value);
      }
    }
  });
});

describe('simulate', () => {
  it('walks a hand-made plan hop by hop', () => {
    // 12 spaces, stars on 2, 4, 6, 8, 10; rolls 2, 3, 1, 2, 3, 2, 1, 4.
    expect(simulate(handPlan())).toEqual({ rollsUsed: 8, stops: [2, 4, 5, 6, 8, 10, 11, 12], finalPos: 12 });
  });

  it('a star stops the roll and drops the leftover hops', () => {
    const plan = handPlan({ rolls: [roll('p2', 3)] });
    expect(simulate(plan)).toEqual({ rollsUsed: 1, stops: [2], finalPos: 2 });
  });

  it('an earned star is not a stop any more', () => {
    const plan = handPlan({ stars: handPlan().stars.slice(0, 1), rolls: [roll('p2', 2), roll('p1', 4)] });
    expect(simulate(plan).stops).toEqual([2, 6]);
  });

  it('home ends the walk; rolls after it are not used', () => {
    const plan = handPlan({ rolls: [...handPlan().rolls, roll('p2', 3), roll('p1', 2)] });
    expect(simulate(plan)).toMatchObject({ rollsUsed: 8, finalPos: 12 });
  });

  it('too few rolls stop short of home', () => {
    const plan = handPlan({ rolls: handPlan().rolls.slice(0, 3) });
    expect(simulate(plan)).toEqual({ rollsUsed: 3, stops: [2, 4, 5], finalPos: 5 });
  });

  it('no rolls, no movement', () => {
    expect(simulate(handPlan({ rolls: [] }))).toEqual({ rollsUsed: 0, stops: [], finalPos: 0 });
  });
});

describe('places', () => {
  /** Two games for each child and one for both that are met only at the farm, and one shared by farm and city. */
  const FARM = {
    ...POOLS,
    p1: { ...POOLS.p1, delight: [...POOLS.p1.delight, 'farm-a', 'farm-b'] },
    p2: { learning: [...POOLS.p2.learning, 'farm-c'], delight: [...POOLS.p2.delight, 'farm-city'] },
    together: ['garland', 'farm-both'],
    places: { 'farm-a': ['farm'], 'farm-b': ['farm'], 'farm-c': ['farm'], 'farm-city': ['farm', 'city'], 'farm-both': ['farm'] } as Record<string, PlaceId[]>,
  };
  const ids = (plan: TripPlan, owner: PlayerId): string[] => plan.stars.slice(0, 4).filter((s) => s.owner === owner).map((s) => s.activityId);

  it("every trip gives each child one of the place's own stops, and a favourite", () => {
    for (const style of STYLES) {
      for (const [, solo] of RIDERS) {
        for (let seed = 0; seed < 300; seed++) {
          const plan = makePlan({ seed, style, solo, pools: FARM, place: 'farm' });
          for (const p of solo ? [solo] : PLAYER_IDS) {
            const mine = ids(plan, p);
            expect(mine.some((id) => FARM.places[id]?.includes('farm')), `${style} ${solo} ${p} ${mine}`).toBe(true);
            const liked = [...POOLS.favourites[p], ...(style === 'school' ? POOLS.nearFavourites[p] : [])];
            expect(mine.some((id) => liked.includes(id)), `${style} ${solo} ${p} ${mine}`).toBe(true);
            expect(new Set(mine).size).toBe(mine.length);
          }
        }
      }
    }
  });

  it("a place's own stops are met nowhere else", () => {
    for (const place of PLACE_IDS) {
      for (let seed = 0; seed < 200; seed++) {
        const plan = makePlan({ seed, pools: FARM, place });
        expect(plan.place).toBe(place);
        for (const s of plan.stars) expect(FARM.places[s.activityId] ?? [place]).toContain(place);
      }
    }
  });

  it('the special stops of a place take turns too', () => {
    let p = progress();
    const met: string[] = [];
    for (let t = 0; t < 4; t++) {
      const plan = makePlan({ seed: t, style: 'cozy', place: 'farm', pools: FARM, recent: p.recent, recentTogether: p.recentTogether });
      met.push(...ids(plan, 'p1').filter((id) => id.startsWith('farm')));
      for (const s of plan.stars) p = recordActivity(p, settings(), s.owner, s.activityId, s.kind, false);
    }
    expect(new Set(met)).toEqual(new Set(['farm-a', 'farm-b']));
  });

  it("the game done together is not the last one again, and the place's own comes first", () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(makePlan({ seed, pools: FARM, place: 'farm' }).stars[4].activityId).toBe('farm-both');
      expect(makePlan({ seed, pools: FARM, place: 'farm', recentTogether: ['farm-both'] }).stars[4].activityId).toBe('garland');
      expect(makePlan({ seed, pools: FARM, place: 'snow' }).stars[4].activityId).toBe('garland');
    }
  });

  it('a child whose stops all belong elsewhere still has a trip', () => {
    const pools = { ...POOLS, p1: { learning: [], delight: ['farm-a'] }, places: { 'farm-a': ['farm'] } as Record<string, PlaceId[]> };
    expect(ids(makePlan({ pools, place: 'snow' }), 'p1')).toEqual(['farm-a', 'farm-a']);
  });

  it('chooses quickly among very many games', () => {
    const many = Array.from({ length: 24 }, (_, i) => `g${i}`);
    const pools = { ...POOLS, p1: { learning: many, delight: many.map((x) => `d${x}`) } };
    const from = performance.now();
    for (let seed = 0; seed < 50; seed++) makePlan({ seed, solo: 'p1', style: 'cozy', pools: { ...pools, cozy: { p1: many, p2: [] } } });
    expect((performance.now() - from) / 50).toBeLessThan(60);
  });
});

/*
 * POOLS is a fixed set, so that adding a game never changes the tests above.
 * The real games, whatever they are today, are held to the same promises here.
 */
describe('the pools of the real game', () => {
  const real = activityPools();

  it('still hold every game these tests use, in its place', () => {
    for (const p of PLAYER_IDS) {
      expect(real[p].learning).toEqual(expect.arrayContaining(POOLS[p].learning));
      expect(real[p].delight).toEqual(expect.arrayContaining(POOLS[p].delight));
      expect(real.favourites[p]).toEqual(expect.arrayContaining(POOLS.favourites[p]));
    }
    expect(real.both).toEqual(['breath']);
    expect(real.together).toContain('garland');
  });

  it.each(PLACE_IDS)('make sound trips in %s, with a stop of its own for each child who has one there', (place) => {
    const special = (id: string): boolean => real.places[id]?.includes(place) ?? false;
    for (const style of STYLES) {
      for (const [, solo] of RIDERS) {
        for (let seed = 0; seed < 150; seed++) {
          const plan = makePlan({ seed, style, solo, place, pools: real });
          for (const s of plan.stars) expect(real.places[s.activityId] ?? [place]).toContain(place);
          for (const p of solo ? [solo] : PLAYER_IDS) {
            if (![...real[p].learning, ...real[p].delight].some(special)) continue;
            expect(ids4(plan, p).some(special), `${style} ${solo} ${p}`).toBe(true);
          }
        }
      }
    }
  });

  /** `trips` trips in a row, each to the place that glows (or always to `stay`). */
  const run = (seed: number, trips: number, style: RideStyle, stay?: PlaceId): Array<{ place: PlaceId; ids: string[] }> => {
    let p = progress();
    return Array.from({ length: trips }, (_, t) => {
      const place = stay ?? proposePlace(p.places, p.tripsCompleted);
      const plan = makePlan({ seed: seed * 1000 + t * 7919, style, place, firstRoller: t % 2 ? 'p1' : 'p2', pools: real, recent: p.recent, recentTogether: p.recentTogether });
      for (const s of plan.stars) p = recordActivity(p, settings(), s.owner, s.activityId, s.kind, false);
      p = { ...p, places: visit(p.places, place), tripsCompleted: p.tripsCompleted + 1 };
      return { place, ids: plan.stars.slice(0, 5).map((s) => s.activityId) };
    });
  };
  const RUNS = 100;

  it('no delight is crowded out: in ten trips from place to place both children meet every one of theirs', () => {
    const missed: Record<string, number> = {};
    for (let r = 0; r < RUNS; r++) {
      const met = new Set(run(r, 10, 'mixed').flatMap((t) => t.ids));
      for (const id of [...real.p1.delight, ...real.p2.delight]) if (!met.has(id)) missed[id] = (missed[id] ?? 0) + 1;
    }
    for (const [id, n] of Object.entries(missed)) expect(n, `${id} was missed in ${n} of ${RUNS} runs`).toBeLessThanOrEqual(RUNS / 10);
  });

  it.each(STYLES)("%s: every trip holds a stop of the place's own where there is one, and hardly anything comes back on the next", (style) => {
    let back = 0;
    for (const stay of [undefined, ...PLACE_IDS])
      for (let r = 0; r < RUNS / 5; r++) {
        const trips = run(r, 10, style, stay);
        for (const { place, ids } of trips) {
          if (Object.entries(real.places).some(([id, at]) => at.includes(place) && !real.together.includes(id))) expect(ids.some((id) => real.places[id]?.includes(place)), `${place} ${ids}`).toBe(true);
        }
        if (!stay) for (let t = 1; t < trips.length; t++) back += trips[t].ids.filter((id) => trips[t - 1].ids.includes(id)).length;
      }
    expect(back / (RUNS / 5) / 9).toBeLessThanOrEqual(0.05);
  });

  it('a family that stays at the farm still meets the dressing-up games', () => {
    for (let r = 0; r < 40; r++) {
      const met = run(r, 10, 'mixed', 'farm').flatMap((t) => t.ids);
      expect(met.filter((id) => id === 'flower-studio').length, `run ${r}`).toBeLessThanOrEqual(5);
      expect(new Set(met.filter((id) => real.p1.delight.includes(id))).size, `run ${r}`).toBeGreaterThanOrEqual(5);
    }
  });
});

function ids4(plan: TripPlan, owner: PlayerId): string[] {
  return plan.stars.slice(0, 4).filter((s) => s.owner === owner).map((s) => s.activityId);
}
