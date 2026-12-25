import { describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng';
import type { PlayerId, RideStyle, TripPlan } from '../../src/core/types';
import {
  MAX_ROLLS,
  MAX_SPACES,
  MIN_ROLLS,
  MIN_SPACES,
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
} from '../../src/engine';
import { activityPools } from '../e2e/matrix';
import { PLAYER_IDS, POOLS, RIDERS, STYLES, deepFreeze, handPlan, makePlan, planInput, progress, roll, settings, viaJson } from './helpers';

const SEEDS = 2000;

/** Throws with a readable message; much faster than one expect() per checked value in the big sweeps. */
function check(ok: boolean, what: string, plan: TripPlan): asserts ok {
  if (!ok) throw new Error(`${what} (seed ${plan.seed}, ${plan.style}, solo ${plan.solo}, first ${plan.firstRoller})`);
}

/** Everything that must hold for any plan, whatever the style or riders. */
function checkPlan(plan: TripPlan): void {
  check(Number.isInteger(plan.spaces) && plan.spaces >= MIN_SPACES && plan.spaces <= MAX_SPACES, 'spaces out of range', plan);

  // Stars: five, in order, clear of the start and of each other, the last close to home.
  const at = plan.stars.map((s) => s.space);
  check(at.length === STAR_COUNT, 'not five stars', plan);
  check(at.every(Number.isInteger), 'star off the grid', plan);
  check(at[0] >= 3, 'first star too close to the start', plan);
  for (let i = 1; i < at.length; i++) check(at[i] - at[i - 1] >= 3, 'stars crowded', plan);
  check(at[4] === plan.spaces - 3 || at[4] === plan.spaces - 2, 'last star not close to home', plan);
  // Roughly even: no star strays more than three spaces from its even share of the road.
  for (let i = 0; i < 4; i++) check(Math.abs(at[i] - ((i + 1) * at[4]) / 5) <= 3, 'stars unevenly spread', plan);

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
  check(plan.stars[4].activityId === 'breath' && plan.stars[4].kind === 'both', 'fifth star is not the shared one', plan);

  // Style mix, and activities drawn from the right pool.
  const four = plan.stars.slice(0, 4);
  for (const s of four) {
    const owner = s.owner as PlayerId;
    check(s.kind === 'learning' || s.kind === 'delight', 'bad kind', plan);
    check(POOLS[owner][s.kind as 'learning' | 'delight'].includes(s.activityId), 'activity from the wrong pool', plan);
  }
  const kinds = four.map((s) => s.kind);
  // Cozy is delights, and the learning stops that are making first.
  if (plan.style === 'cozy') check(four.every((s) => s.kind === 'delight' || POOLS.cozy[s.owner as PlayerId].includes(s.activityId)), 'cozy opened a questions stop', plan);
  // Everybody finds one of the stops they look forward to.
  for (const p of PLAYER_IDS) {
    const mine = four.filter((s) => s.owner === p).map((s) => s.activityId);
    const liked = [...POOLS.favourites[p], ...(plan.style === 'school' ? POOLS.nearFavourites[p] : [])];
    check(mine.length === 0 || mine.some((id) => liked.includes(id)), `no favourite for ${p}`, plan);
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
          expect([...spaces].sort()).toEqual([22, 23, 24, 25, 26]);
          expect([...lengths].sort((a, b) => a - b)).toEqual([9, 10, 11, 12]);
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
    expect(new Set([...a, ...b]).size).toBe(10);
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
  it('a normal trip goes p2, p1, p2, p1, both', () => {
    expect(starOwners(null)).toEqual(['p2', 'p1', 'p2', 'p1', 'both']);
  });
  it('a solo ride gives all five to the rider', () => {
    expect(starOwners('p1')).toEqual(['p1', 'p1', 'p1', 'p1', 'p1']);
    expect(starOwners('p2')).toEqual(['p2', 'p2', 'p2', 'p2', 'p2']);
  });
  it('the first roller does not change the owner order', () => {
    expect(makePlan({ firstRoller: 'p1' }).stars.map((s) => s.owner)).toEqual(['p2', 'p1', 'p2', 'p1', 'both']);
  });
});

describe('star placement', () => {
  it('every road length gives varied, legal places', () => {
    for (let spaces = MIN_SPACES; spaces <= MAX_SPACES; spaces++) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 500; seed++) {
        const at = placeStars(spaces, makeRng(seed));
        expect(at[0]).toBeGreaterThanOrEqual(3);
        for (let i = 1; i < 5; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(3);
        expect([spaces - 3, spaces - 2]).toContain(at[4]);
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

  it('the fifth star is the shared one in every style, also alone', () => {
    for (const style of STYLES) {
      for (const [, solo] of RIDERS) {
        const last = makePlan({ style, solo }).stars[4];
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
      checkPlan(plan);
      out.push(plan.stars.slice(0, 4).map((x) => x.activityId));
      for (const x of plan.stars) for (const who of x.owner === 'both' ? PLAYER_IDS : [x.owner]) p = recordActivity(p, settings(), who, x.activityId, x.kind, false);
    }
    return out;
  };
  const RUNS = 200;

  it.each(STYLES)('%s: a favourite for each player on every one of 2400 trips', (style) => {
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

  it('with both pools empty the star is the shared activity', () => {
    const none = { ...POOLS, p2: { learning: [], delight: [] } };
    for (const style of STYLES) {
      const plan = makePlan({ style, pools: none });
      for (const i of [0, 2]) expect(plan.stars[i]).toMatchObject({ owner: 'p2', activityId: 'breath', kind: 'both' });
      expect(plan.stars[1].owner).toBe('p1');
      expect(plan.stars[1].kind).not.toBe('both');
    }
  });

  it('the shared activity is the first of the both pool', () => {
    const plan = makePlan({ pools: { ...POOLS, both: ['lantern', 'breath'] } });
    expect(plan.stars[4].activityId).toBe('lantern');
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

  it('a one-player trip has five stops of its own with no two alike', () => {
    for (const solo of PLAYER_IDS) {
      for (const style of STYLES) {
        for (let seed = 0; seed < 60; seed++) {
          const ids = makePlan({ seed, solo, style }).stars.map((s) => s.activityId);
          expect(new Set(ids).size).toBe(5);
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
        const plan = handPlan({ spaces, rolls, firstRoller, stars: handPlan().stars.map((s, i) => ({ ...s, space: stars[i].space })) });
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

describe('the pools these tests use', () => {
  it('are the pools of the real game', () => {
    expect(activityPools()).toEqual(POOLS);
  });
});
