import { describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng';
import type { PlayerId, TripPlan } from '../../src/core/types';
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
  rollAt,
  rollerAt,
  simulate,
  starOwners,
} from '../../src/engine';
import { PLAYER_IDS, POOLS, RIDERS, STYLES, deepFreeze, handPlan, makePlan, planInput, roll, viaJson } from './helpers';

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

  // Rolls: the right number, legal values, alternating players.
  check(plan.rolls.length >= MIN_ROLLS && plan.rolls.length <= MAX_ROLLS, `takes ${plan.rolls.length} rolls`, plan);
  plan.rolls.forEach((r, i) => {
    check(r.player === (i % 2 === 0 ? plan.firstRoller : plan.firstRoller === 'p1' ? 'p2' : 'p1'), 'players do not alternate', plan);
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
  if (plan.style === 'cozy') check(kinds.every((k) => k === 'delight'), 'cozy is delights only', plan);
  if (plan.style === 'school') check(kinds.every((k) => k === 'learning'), 'school is learning only', plan);
  if (plan.style === 'mixed') {
    if (plan.solo) {
      check(kinds[0] !== kinds[1] && kinds[0] === kinds[2] && kinds[1] === kinds[3], 'solo mixed does not alternate', plan);
    } else {
      check(kinds[0] !== kinds[2], 'p2 does not get one of each', plan);
      check(kinds[1] !== kinds[3], 'p1 does not get one of each', plan);
    }
  }
  // No activity twice in one trip while the pool has enough to go round.
  const ids = four.map((s) => s.activityId);
  const delightOnly = plan.style === 'cozy' && plan.solo !== null; // four delights from a pool of two
  check(new Set(ids).size === (delightOnly ? 2 : 4), 'an activity repeats', plan);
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
            expect(plan.firstRoller).toBe(firstRoller);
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

describe('least recently used activities', () => {
  it('an activity never played comes before one that was', () => {
    for (let seed = 0; seed < 100; seed++) {
      const plan = makePlan({ seed, style: 'cozy', recent: { p1: ['rainbow'], p2: ['car-wash'] } });
      expect(plan.stars.map((s) => s.activityId)).toEqual(['dump-it', 'decorate', 'car-wash', 'rainbow', 'breath']);
    }
  });

  it('among played ones the oldest comes first', () => {
    for (let seed = 0; seed < 100; seed++) {
      const plan = makePlan({
        seed,
        style: 'school',
        recent: {
          p1: ['crown-pattern', 'sound-gems', 'royal-add-up', 'word-bridge'],
          p2: ['fix-truck', 'load-truck', 'find-name', 'color-garage'],
        },
      });
      expect(plan.stars.map((s) => s.activityId)).toEqual(['fix-truck', 'crown-pattern', 'load-truck', 'sound-gems', 'breath']);
    }
  });

  it('only the last use counts', () => {
    // sound-gems was played long ago and again just now; word-bridge in between.
    const recent = { p1: ['sound-gems', 'royal-add-up', 'crown-pattern', 'word-bridge', 'sound-gems'], p2: [] };
    const plan = makePlan({ style: 'school', recent });
    expect([plan.stars[1].activityId, plan.stars[3].activityId]).toEqual(['royal-add-up', 'crown-pattern']);
  });

  it('ties are settled by the rng', () => {
    const firsts = new Set<string>();
    for (let seed = 0; seed < 200; seed++) firsts.add(makePlan({ seed, style: 'school' }).stars[0].activityId);
    expect([...firsts].sort()).toEqual([...POOLS.p2.learning].sort());
  });

  it("the other player's history does not matter", () => {
    const a = makePlan({ seed: 3, style: 'cozy', recent: { p1: [], p2: ['car-wash'] } });
    const b = makePlan({ seed: 3, style: 'cozy', recent: { p1: ['car-wash', 'dump-it'], p2: ['car-wash'] } });
    expect(a.stars[0].activityId).toBe('dump-it');
    expect(b.stars[0].activityId).toBe('dump-it');
  });

  it('a pool that is too small repeats, taking turns', () => {
    for (let seed = 0; seed < 50; seed++) {
      const ids = makePlan({ seed, style: 'cozy', solo: 'p2' }).stars.slice(0, 4).map((s) => s.activityId);
      expect(ids[0]).not.toBe(ids[1]);
      expect(ids.slice(2)).toEqual(ids.slice(0, 2));
    }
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
  });

  it('in a solo ride the absent player still takes turns', () => {
    const plan = makePlan({ solo: 'p1', firstRoller: 'p2' });
    expect(plan.rolls.slice(0, 4).map((r) => r.player)).toEqual(['p2', 'p1', 'p2', 'p1']);
  });

  it('the guided draw alone always finds a trip of the right length', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const firstRoller of PLAYER_IDS) {
        const rng = makeRng(seed);
        const spaces = rng.int(MIN_SPACES, MAX_SPACES);
        const stars = placeStars(spaces, rng).map((space) => ({ space }));
        const rolls = planRolls({ spaces, stars }, firstRoller, rng, 0); // no free attempts at all
        const plan = handPlan({ spaces, rolls, firstRoller, stars: handPlan().stars.map((s, i) => ({ ...s, space: stars[i].space })) });
        expect(rolls.length).toBeGreaterThanOrEqual(MIN_ROLLS);
        expect(rolls.length).toBeLessThanOrEqual(MAX_ROLLS);
        expect(simulate(plan)).toMatchObject({ rollsUsed: rolls.length, finalPos: spaces });
        rolls.forEach((r, i) => expect(r.player).toBe(rollerAt(firstRoller, i)));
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
