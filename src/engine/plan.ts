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
import { other, PLAYERS } from '../core/types';
import type { ActivityKind, PlayerId, RideStyle, Roll, StarStop, TripPlan, Who } from '../core/types';

export interface ActivityPools {
  p1: { learning: string[]; delight: string[] };
  p2: { learning: string[]; delight: string[] };
  both: string[];
  /** The stops each player looks forward to most: every trip has at least one for each player. */
  favourites?: Record<PlayerId, string[]>;
  /** Learning stops close enough to a favourite to count as one on a trip of learning stops only. */
  nearFavourites?: Record<PlayerId, string[]>;
  /** Learning stops that are making first: a cozy trip may open them too. */
  cozy?: Record<PlayerId, string[]>;
}

export interface PlanInput {
  seed: number;
  weekend: boolean;
  firstRoller: PlayerId;
  /** The rider of a one-player trip; null when both play. */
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

/** Who makes roll number `index` (from 0): the players simply alternate, and a lone rider makes every one. */
export const rollerAt = (firstRoller: PlayerId, index: number, solo: PlayerId | null = null): PlayerId =>
  solo ?? (index % 2 === 0 ? firstRoller : other(firstRoller));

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

/** The kinds of the first four stars for a ride style (the fifth is always the shared one). Cozy widens its delights in `choicesFor`. */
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

interface Choice {
  id: string;
  kind: OwnKind;
}

/** What may stand at one star: the pool of its kind, or the owner's other kind when that is empty. */
function choicesFor(input: PlanInput, owner: PlayerId, kind: OwnKind): Choice[] {
  const mine = input.pools[owner];
  const from = mine[kind].length > 0 ? kind : otherKind(kind);
  const out: Choice[] = mine[from].map((id) => ({ id, kind: from }));
  if (input.style === 'cozy' && from === 'delight') {
    for (const id of input.pools.cozy?.[owner] ?? []) if (mine.learning.includes(id)) out.push({ id, kind: 'learning' });
  }
  return out;
}

/**
 * One player's stops for the whole trip, chosen together. Of all the sets that
 * repeat nothing and hold a favourite, the one whose stops were played longest
 * ago: first its freshest member counts, then the next, and the rng settles
 * ties. `history` is ordered oldest to newest; a stop that is not in it at all
 * is the freshest find of all.
 */
function chooseSet(lists: readonly Choice[][], history: readonly string[], favourites: readonly string[], rng: Rng): Choice[] {
  const sets: Choice[][] = [];
  const grow = (set: Choice[]): void => {
    if (set.length === lists.length) {
      sets.push(set);
      return;
    }
    for (const c of lists[set.length]) if (!roomy || !set.some((x) => x.id === c.id)) grow([...set, c]);
  };
  // With stops enough for every list a repeat can never be the best set, so none is even tried.
  const roomy = lists.every((list) => new Set(list.map((c) => c.id)).size >= lists.length);
  grow([]);
  const scored = sets.map((set) => {
    const ids = set.map((c) => c.id);
    const age = ids.map((id) => history.lastIndexOf(id)).sort((a, b) => b - a);
    // Heaviest first: a repeat within the trip, no favourite, then how lately each was played.
    const repeats = ids.reduce((n, id) => n + ids.filter((other) => other === id).length - 1, 0);
    return { set, score: [repeats, ids.some((id) => favourites.includes(id)) ? 0 : 1, ...age] };
  });
  const compare = (a: number[], b: number[]): number => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  };
  const best = scored.reduce((a, b) => (compare(b.score, a.score) < 0 ? b : a));
  return rng.pick(scored.filter((s) => compare(s.score, best.score) === 0)).set;
}

/** Owners, activities and seeds for the stars standing on `spaces`. */
function chooseStars(input: PlanInput, spaces: readonly number[], rng: Rng): StarStop[] {
  const owners = starOwners(input.solo);
  const kinds = ownKinds(input.style, input.solo !== null, rng.fork('kinds'));
  const shared = input.pools.both[0] ?? SHARED_ACTIVITY;
  const chosen = new Map<number, Choice>();
  for (const player of PLAYERS) {
    const mine = kinds.flatMap((kind, i) => {
      const choices = owners[i] === player ? choicesFor(input, player, kind) : [];
      return choices.length > 0 ? [{ i, choices }] : [];
    });
    if (mine.length === 0) continue;
    const favourites = [...(input.pools.favourites?.[player] ?? []), ...(input.style === 'school' ? (input.pools.nearFavourites?.[player] ?? []) : [])];
    const set = chooseSet(mine.map((m) => m.choices), input.recent[player] ?? [], favourites, rng.fork(`activities:${player}`));
    set.forEach((c, k) => chosen.set(mine[k].i, c));
  }
  return spaces.map((space, i) => {
    // Each star's own seed is a draw from its own stream, so neighbouring trips share nothing.
    const seed = Math.floor(rng.fork(`star:${i}`).next() * 0x100000000);
    const c = chosen.get(i);
    const kind: ActivityKind = c?.kind ?? 'both';
    return { space, owner: owners[i], activityId: c?.id ?? shared, kind, seed };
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
  return plan.rolls[index] ?? drawRoll(rollerAt(plan.firstRoller, index, plan.solo), makeRng(plan.seed).fork(`extra:${index}`));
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
function tryRolls(road: Road, firstRoller: PlayerId, rng: Rng, solo: PlayerId | null): Roll[] | null {
  const rolls: Roll[] = [];
  let at: Standing = { pos: 0, earned: 0 };
  while (at.pos < road.spaces) {
    if (rolls.length === MAX_ROLLS) return null;
    const roll = drawRoll(rollerAt(firstRoller, rolls.length, solo), rng);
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
function guidedRolls(road: Road, firstRoller: PlayerId, rng: Rng, solo: PlayerId | null): Roll[] {
  const known = new Map<number, boolean>();
  // Can the convoy, standing here with `made` rolls behind it, still get home in MIN_ROLLS..MAX_ROLLS?
  const canFinish = (at: Standing, made: number): boolean => {
    if (at.pos >= road.spaces) return made >= MIN_ROLLS;
    if (made === MAX_ROLLS) return false;
    const key = at.pos * (MAX_ROLLS + 1) + made; // `earned` follows from `pos`: the convoy visits every space
    let ok = known.get(key);
    if (ok === undefined) {
      ok = ROLL_VALUES[rollerAt(firstRoller, made, solo)].some((value) => canFinish(walk(road, at, value), made + 1));
      known.set(key, ok);
    }
    return ok;
  };
  const rolls: Roll[] = [];
  let at: Standing = { pos: 0, earned: 0 };
  while (at.pos < road.spaces) {
    const player = rollerAt(firstRoller, rolls.length, solo);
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
export function planRolls(road: Road, firstRoller: PlayerId, rng: Rng, attempts = MAX_ATTEMPTS, solo: PlayerId | null = null): Roll[] {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const rolls = tryRolls(road, firstRoller, rng.fork(`rolls:${attempt}`), solo);
    if (rolls) return rolls;
  }
  return guidedRolls(road, firstRoller, rng.fork('rolls:guided'), solo);
}

/* ---------- The plan ---------- */

export function planTrip(input: PlanInput): TripPlan {
  const rng = makeRng(input.seed);
  const firstRoller = input.solo ?? input.firstRoller;
  const spaces = rng.fork('spaces').int(MIN_SPACES, MAX_SPACES);
  const stars = chooseStars(input, placeStars(spaces, rng.fork('stars')), rng);
  return {
    seed: rng.seed,
    start: input.weekend ? 'park' : 'school',
    spaces,
    stars,
    // The road and its stars are drawn once; only the dice are thrown again.
    rolls: planRolls({ spaces, stars }, firstRoller, rng, MAX_ATTEMPTS, input.solo),
    firstRoller,
    solo: input.solo,
    style: input.style,
  };
}
