/**
 * Trip planning. The whole trip is drawn up front from one seed: how long the
 * road is, where the five stars sit, whose they are, which activity each one
 * opens, and every roll.
 *
 * Activities never change movement, so a plan can be walked while it is being
 * made. That is how a trip is kept to a comfortable number of turns: the rolls
 * are drawn again until the walk home takes MIN_ROLLS..MAX_ROLLS of them.
 *
 * Pure: the same input always gives a deep-equal plan.
 */
import { makeRng, type Rng } from '../core/rng';
import { other } from '../core/types';
import type { ActivityKind, PlayerId, RideStyle, Roll, StarStop, TripPlan, Who } from '../core/types';

export interface ActivityPools {
  p1: { learning: string[]; delight: string[] };
  p2: { learning: string[]; delight: string[] };
  both: string[];
}

export interface PlanInput {
  seed: number;
  weekend: boolean;
  firstRoller: PlayerId;
  /** The rider when only one player buckled up; null for a normal trip. */
  solo: PlayerId | null;
  style: RideStyle;
  pools: ActivityPools;
  /** Recently played activity ids per player, oldest first. */
  recent: Record<PlayerId, string[]>;
}

export const MIN_SPACES = 22;
export const MAX_SPACES = 26;
export const MIN_ROLLS = 9;
export const MAX_ROLLS = 12;
export const STAR_COUNT = 5;

/** The closest a star may sit to the start, and to the star before it. */
export const STAR_GAP = 3;
/** How often the rolls are drawn afresh before the guided draw steps in. */
export const MAX_ATTEMPTS = 200;
/** The shared activity, should a caller ever pass an empty `both` pool. */
const SHARED_ACTIVITY = 'breath';

/** Saturday or Sunday by the device's local date. */
export function isWeekend(d: Date): boolean {
  const day = d.getDay();
  return day === 0 || day === 6;
}

/** Whose star each stop is, in road order. On a solo ride all five belong to the rider. */
export function starOwners(solo: PlayerId | null): Who[] {
  return solo ? [solo, solo, solo, solo, solo] : ['p2', 'p1', 'p2', 'p1', 'both'];
}

/** Who makes roll number `index` (from 0): the players simply alternate. */
export const rollerAt = (firstRoller: PlayerId, index: number): PlayerId =>
  index % 2 === 0 ? firstRoller : other(firstRoller);

/* ---------- Stars ---------- */

/**
 * Five star spaces. The last sits two or three spaces from home. The others
 * divide the road before it evenly, each nudged by up to one space so no two
 * trips look alike, then pushed apart again wherever the nudges crowded them.
 */
export function placeStars(spaces: number, rng: Rng): number[] {
  const last = spaces - 3 + rng.int(0, 1);
  const at: number[] = [];
  for (let i = 1; i < STAR_COUNT; i++) at.push(Math.round((i * last) / STAR_COUNT) + rng.int(-1, 1));
  at.push(last);
  // Forwards: keep clear of the start and of the star before.
  for (let i = 0; i < STAR_COUNT - 1; i++) at[i] = Math.max(at[i], (i === 0 ? 0 : at[i - 1]) + STAR_GAP);
  // Backwards: keep clear of the star after (the last star never moves).
  for (let i = STAR_COUNT - 2; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - STAR_GAP);
  return at;
}

type OwnKind = 'learning' | 'delight';
const otherKind = (kind: OwnKind): OwnKind => (kind === 'learning' ? 'delight' : 'learning');

/** The kinds of the first four stars for a ride style (the fifth is always the shared one). */
function ownKinds(style: RideStyle, solo: boolean, rng: Rng): OwnKind[] {
  if (style === 'cozy') return ['delight', 'delight', 'delight', 'delight'];
  if (style === 'school') return ['learning', 'learning', 'learning', 'learning'];
  const first: OwnKind = rng.chance(0.5) ? 'learning' : 'delight';
  const second = otherKind(first);
  // A lone rider alternates. With two players the owners go p2, p1, p2, p1, so
  // "first, first, second, second" gives each player one of each, and both
  // players the same kind of stop in the same round.
  return solo ? [first, second, first, second] : [first, first, second, second];
}

/**
 * The id in `pool` that was played longest ago. `history` is ordered oldest to
 * newest; ids that are not in it at all come first and the rng settles ties
 * between them. Ids already used on this trip are left out unless the pool has
 * nothing else to offer.
 */
function leastRecent(pool: readonly string[], history: readonly string[], used: readonly string[], rng: Rng): string {
  const unused = pool.filter((id) => !used.includes(id));
  const candidates = unused.length > 0 ? unused : pool;
  const lastPlayed = (id: string): number => history.lastIndexOf(id);
  const oldest = Math.min(...candidates.map(lastPlayed));
  return rng.pick(candidates.filter((id) => lastPlayed(id) === oldest));
}

/** Owners, activities and seeds for the stars standing on `spaces`. */
function chooseStars(input: PlanInput, spaces: readonly number[], rng: Rng): StarStop[] {
  const owners = starOwners(input.solo);
  const kinds = ownKinds(input.style, input.solo !== null, rng.fork('kinds'));
  const shared = input.pools.both[0] ?? SHARED_ACTIVITY;
  const used: string[] = []; // ids chosen so far on this trip, in order
  return spaces.map((space, i) => {
    const owner = owners[i];
    // Each star's own seed is a draw from its own stream, so neighbouring trips share nothing.
    const seed = Math.floor(rng.fork(`star:${i}`).next() * 0x100000000);
    let activityId = shared;
    let kind: ActivityKind = 'both';
    if (i < STAR_COUNT - 1 && owner !== 'both') {
      const mine = input.pools[owner];
      // An empty pool falls back to the owner's other kind, and only then to the shared activity.
      const from = mine[kinds[i]].length > 0 ? kinds[i] : otherKind(kinds[i]);
      if (mine[from].length > 0) {
        const history = [...(input.recent[owner] ?? []), ...used];
        activityId = leastRecent(mine[from], history, used, rng.fork(`activity:${i}`));
        kind = from;
        used.push(activityId);
      }
    }
    return { space, owner, activityId, kind, seed };
  });
}

/* ---------- Rolls ---------- */

/** What a roll can be worth. Player two rolls dots, player one two groups to add. */
export const ROLL_VALUES: Record<PlayerId, readonly number[]> = { p1: [2, 3, 4], p2: [1, 2, 3] };
/** Chances of the lowest and the middle value; the highest takes the rest (35 %). */
const P_LOW = 0.25;
const P_MIDDLE = 0.4;

function makeRoll(player: PlayerId, value: number, rng: Rng): Roll {
  if (player === 'p2') return { player, value };
  const a = rng.int(1, value - 1); // every way of splitting the sum is equally likely
  return { player, value, parts: [a, value - a] };
}

/** One roll for `player`, drawn with the house weights. */
export function drawRoll(player: PlayerId, rng: Rng): Roll {
  const r = rng.next();
  const size = r < P_LOW ? 0 : r < P_LOW + P_MIDDLE ? 1 : 2;
  return makeRoll(player, ROLL_VALUES[player][size], rng);
}

/**
 * The roll for turn `index`: the planned one, or, past the end of the plan
 * (which a sound plan never reaches), one derived from the trip seed and index.
 */
export function rollAt(plan: TripPlan, index: number): Roll {
  return plan.rolls[index] ?? drawRoll(rollerAt(plan.firstRoller, index), makeRng(plan.seed).fork(`extra:${index}`));
}

/* ---------- Movement ---------- */

/** All that movement depends on: the length of the road and where the stars sit. */
export interface Road {
  spaces: number;
  stars: readonly { space: number }[];
}

interface Standing {
  pos: number;
  /** Stars collected so far. */
  earned: number;
}

/**
 * One roll's worth of movement, exactly as the reducer does it: hop by hop,
 * stopping early on the next unearned star or at home. Leftover hops are dropped.
 */
function walk(road: Road, from: Standing, hops: number): Standing {
  let { pos, earned } = from;
  for (let hop = 0; hop < hops; hop++) {
    pos++;
    if (pos >= road.spaces) break;
    if (road.stars[earned]?.space === pos) {
      earned++;
      break;
    }
  }
  return { pos, earned };
}

/**
 * Walk a plan the way the reducer would. `stops` holds the space the convoy
 * stands on after each roll that was used; a sound plan uses every roll and
 * ends exactly at home.
 */
export function simulate(plan: TripPlan): { rollsUsed: number; stops: number[]; finalPos: number } {
  const stops: number[] = [];
  let at: Standing = { pos: 0, earned: 0 };
  for (const roll of plan.rolls) {
    if (at.pos >= plan.spaces) break;
    at = walk(plan, at, roll.value);
    stops.push(at.pos);
  }
  return { rollsUsed: stops.length, stops, finalPos: at.pos };
}

/** One draw of the whole trip's rolls, or null if the trip would be too short or too long. */
function tryRolls(road: Road, firstRoller: PlayerId, rng: Rng): Roll[] | null {
  const rolls: Roll[] = [];
  let at: Standing = { pos: 0, earned: 0 };
  while (at.pos < road.spaces) {
    if (rolls.length === MAX_ROLLS) return null;
    const roll = drawRoll(rollerAt(firstRoller, rolls.length), rng);
    rolls.push(roll);
    at = walk(road, at, roll.value);
  }
  return rolls.length >= MIN_ROLLS ? rolls : null;
}

/**
 * The guaranteed way out, should every fresh draw miss (the unluckiest road
 * still accepts about one draw in three, so in practice this never runs):
 * take each roll only from the values that leave a trip of the right length
 * within reach.
 */
function guidedRolls(road: Road, firstRoller: PlayerId, rng: Rng): Roll[] {
  const known = new Map<number, boolean>();
  // Can the convoy, standing here with `made` rolls behind it, still get home in MIN_ROLLS..MAX_ROLLS?
  const canFinish = (at: Standing, made: number): boolean => {
    if (at.pos >= road.spaces) return made >= MIN_ROLLS;
    if (made === MAX_ROLLS) return false;
    const key = at.pos * (MAX_ROLLS + 1) + made; // `earned` follows from `pos`: the convoy visits every space
    let ok = known.get(key);
    if (ok === undefined) {
      ok = ROLL_VALUES[rollerAt(firstRoller, made)].some((value) => canFinish(walk(road, at, value), made + 1));
      known.set(key, ok);
    }
    return ok;
  };
  const rolls: Roll[] = [];
  let at: Standing = { pos: 0, earned: 0 };
  while (at.pos < road.spaces) {
    const player = rollerAt(firstRoller, rolls.length);
    const good = ROLL_VALUES[player].filter((value) => canFinish(walk(road, at, value), rolls.length + 1));
    const roll = makeRoll(player, rng.pick(good.length > 0 ? good : ROLL_VALUES[player]), rng);
    rolls.push(roll);
    at = walk(road, at, roll.value);
  }
  return rolls;
}

/**
 * Every roll of a trip along `road`. Each attempt draws from its own stream;
 * the first that takes MIN_ROLLS..MAX_ROLLS rolls wins.
 */
export function planRolls(road: Road, firstRoller: PlayerId, rng: Rng, attempts = MAX_ATTEMPTS): Roll[] {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const rolls = tryRolls(road, firstRoller, rng.fork(`rolls:${attempt}`));
    if (rolls) return rolls;
  }
  return guidedRolls(road, firstRoller, rng.fork('rolls:guided'));
}

/* ---------- The plan ---------- */

export function planTrip(input: PlanInput): TripPlan {
  const rng = makeRng(input.seed);
  const spaces = rng.fork('spaces').int(MIN_SPACES, MAX_SPACES);
  const stars = chooseStars(input, placeStars(spaces, rng.fork('stars')), rng);
  return {
    seed: rng.seed,
    start: input.weekend ? 'park' : 'school',
    spaces,
    stars,
    // The road and its stars are drawn once; only the dice are thrown again.
    rolls: planRolls({ spaces, stars }, input.firstRoller, rng),
    firstRoller: input.firstRoller,
    solo: input.solo,
    style: input.style,
  };
}
