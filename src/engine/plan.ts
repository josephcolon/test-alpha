/**
 * Trip planning. The whole trip is drawn up front from one seed: how long the
 * road is, where the six stars sit, whose they are, which activity each one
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
import type { ActivityKind, PlaceId, PlayerId, RideStyle, Roll, StarStop, TripPlan, Who } from '../core/types';

export interface ActivityPools {
  p1: { learning: string[]; delight: string[] };
  p2: { learning: string[]; delight: string[] };
  /** The quiet stop that ends every trip (the breath). */
  both: string[];
  /** The games done together: one on every trip, just before the breath. */
  together?: string[];
  /** Which places a stop belongs to. One that is not listed is found everywhere. */
  places?: Record<string, readonly PlaceId[]>;
  /** The stops each player looks forward to most: every trip has at least one for each player. */
  favourites?: Record<PlayerId, string[]>;
  /** Learning stops close enough to a favourite to count as one on a trip of learning stops only. */
  nearFavourites?: Record<PlayerId, string[]>;
  /** Learning stops that are making first: a cozy trip may open them too. */
  cozy?: Record<PlayerId, string[]>;
}

export interface PlanInput {
  seed: number;
  /** Where the trip goes. */
  place: PlaceId;
  weekend: boolean;
  firstRoller: PlayerId;
  /** The rider of a one-player trip; null when both play. */
  solo: PlayerId | null;
  style: RideStyle;
  pools: ActivityPools;
  /** Recently played activity ids per player, oldest first. */
  recent: Record<PlayerId, string[]>;
  /** Games done together lately, oldest first. */
  recentTogether?: readonly string[];
}

export const MIN_SPACES = 24;
export const MAX_SPACES = 27;
export const MIN_ROLLS = 10;
export const MAX_ROLLS = 13;
export const STAR_COUNT = 6;

/** The closest a star may sit to the start, and to the star before it. */
export const STAR_GAP = 3;
/** How often the rolls are drawn afresh before the guided draw steps in. */
export const MAX_ATTEMPTS = 200;
/** The shared activity, should a caller ever pass an empty `both` pool. */
export const SHARED_ACTIVITY = 'breath';

/** Saturday or Sunday by the device's local date. */
export function isWeekend(d: Date): boolean {
  const day = d.getDay();
  return day === 0 || day === 6;
}

/** Whose star each stop is, in road order. On a solo ride all six belong to the rider. */
export function starOwners(solo: PlayerId | null): Who[] {
  return solo ? [solo, solo, solo, solo, solo, solo] : ['p2', 'p1', 'p2', 'p1', 'both', 'both'];
}

/** Who makes roll number `index` (from 0): the players simply alternate, and a lone rider makes every one. */
export const rollerAt = (firstRoller: PlayerId, index: number, solo: PlayerId | null = null): PlayerId =>
  solo ?? (index % 2 === 0 ? firstRoller : other(firstRoller));

/* ---------- Stars ---------- */

/**
 * Six star spaces. The last sits two or three spaces from home. The others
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

/** The kinds of the first four stars for a ride style (the last two are always the shared ones). Cozy widens its delights in `choicesFor`. */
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

/** True when a stop may turn up here: it belongs to this place, or to none in particular. */
const isHere = (input: PlanInput, id: string): boolean => input.pools.places?.[id]?.includes(input.place) ?? true;
/** True when a stop is one of this place's own. */
const isSpecial = (input: PlanInput, id: string): boolean => input.pools.places?.[id]?.includes(input.place) ?? false;

/** One player's stops that can be met in this place. */
function poolHere(input: PlanInput, owner: PlayerId): Record<OwnKind, string[]> {
  const { learning, delight } = input.pools[owner];
  const here = { learning: learning.filter((id) => isHere(input, id)), delight: delight.filter((id) => isHere(input, id)) };
  // A pool so thin that nothing is left here: any stop is better than none.
  return here.learning.length + here.delight.length > 0 ? here : { learning, delight };
}

/** What may stand at one star: the pool of its kind, or the owner's other kind when that is empty. */
function choicesFor(input: PlanInput, owner: PlayerId, kind: OwnKind): Choice[] {
  const mine = poolHere(input, owner);
  const from = mine[kind].length > 0 ? kind : otherKind(kind);
  const out: Choice[] = mine[from].map((id) => ({ id, kind: from }));
  if (input.style === 'cozy' && from === 'delight') {
    for (const id of input.pools.cozy?.[owner] ?? []) if (mine.learning.includes(id)) out.push({ id, kind: 'learning' });
  }
  return out;
}

/**
 * The place's own stops can always be met. When none of a player's stars could
 * hold one (a trip of learning stops, in a place whose special is a delight),
 * all of them may.
 */
function withSpecials(input: PlanInput, owner: PlayerId, lists: readonly Choice[][]): Choice[][] {
  if (lists.some((list) => list.some((c) => isSpecial(input, c.id)))) return [...lists];
  const mine = poolHere(input, owner);
  const own = (['learning', 'delight'] as const).flatMap((kind) => mine[kind].filter((id) => isSpecial(input, id)).map((id): Choice => ({ id, kind })));
  return lists.map((list) => [...list, ...own]);
}

/** How many of the freshest stops are weighed for one star, besides the freshest specials and favourites. */
const WEIGHED = 6;
/** Only stops that could be in the best set: with many games every combination would take the phone a while. */
function shortlist(list: readonly Choice[], history: readonly string[], liked: (id: string) => boolean, special: (id: string) => boolean, rng: Rng): Choice[] {
  if (list.length <= WEIGHED) return [...list];
  const byAge = rng.shuffle([...list]).sort((a, b) => history.lastIndexOf(a.id) - history.lastIndexOf(b.id));
  return [...new Set([...byAge.slice(0, WEIGHED), ...byAge.filter((c) => special(c.id)).slice(0, 2), ...byAge.filter((c) => liked(c.id)).slice(0, 2)])];
}

/** After this many stops of one player, one that is still not among them has been left out long enough to count as a favourite. */
export const OVERDUE_AFTER = 10;

interface Wishes {
  /** Oldest to newest; a stop that is not in it at all is the freshest find of all. */
  history: readonly string[];
  liked(id: string): boolean;
  /** A stop the set should hold one of, when there is any. */
  special(id: string): boolean;
}

/**
 * One player's stops for the whole trip, chosen together. Of all the sets that
 * repeat nothing, hold one of the wished specials and hold a favourite, the
 * one whose stops were played longest ago: first its freshest member counts,
 * then the next, and the rng settles ties.
 */
function chooseSet(lists: readonly Choice[][], { history, liked, special }: Wishes, rng: Rng): Choice[] {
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
    // Heaviest first: a repeat within the trip, nothing special to the place, no favourite, then how lately each was played.
    const repeats = ids.reduce((n, id) => n + ids.filter((other) => other === id).length - 1, 0);
    return { set, score: [repeats, ids.some(special) ? 0 : 1, ids.some(liked) ? 0 : 1, ...age] };
  });
  const compare = (a: number[], b: number[]): number => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  };
  const best = scored.reduce((a, b) => (compare(b.score, a.score) < 0 ? b : a));
  return rng.pick(scored.filter((s) => compare(s.score, best.score) === 0)).set;
}

/** The game done together: not the last one again, one of the place's own if there is one, else the one left out longest. */
function chooseTogether(input: PlanInput, rng: Rng): string {
  const all = input.pools.together ?? [];
  const here = all.filter((id) => isHere(input, id));
  const recent = input.recentTogether ?? [];
  const weigh = (id: string): number[] => [id === recent[recent.length - 1] ? 1 : 0, isSpecial(input, id) ? 0 : 1, recent.lastIndexOf(id)];
  const [best] = rng.shuffle([...(here.length > 0 ? here : all)]).sort((a, b) => {
    const [x, y] = [weigh(a), weigh(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
  return best ?? input.pools.both[0] ?? SHARED_ACTIVITY;
}

/**
 * Every child's own stops. A place's own stop comes at once to a child who has
 * not met it yet; after that it takes its turn with the stops found
 * everywhere, so that no game crowds another out. The trip as a whole always
 * holds one: when every child's turn fell on something else, it goes to the
 * child whose special rested longest, and then to the one who has the fewest
 * other games still to meet.
 */
function chooseOwn(input: PlanInput, owners: readonly Who[], kinds: readonly OwnKind[], rng: Rng): Map<number, Choice> {
  const chosen = new Map<number, Choice>();
  const special = (id: string): boolean => isSpecial(input, id);
  const sets = PLAYERS.flatMap((player) => {
    const mine = kinds.flatMap((kind, i) => {
      const choices = owners[i] === player ? choicesFor(input, player, kind) : [];
      return choices.length > 0 ? [{ i, choices }] : [];
    });
    if (mine.length === 0) return [];
    const favourites = [...(input.pools.favourites?.[player] ?? []), ...(input.style === 'school' ? (input.pools.nearFavourites?.[player] ?? []) : [])];
    const history = input.recent[player] ?? [];
    const unmet = (id: string): boolean => !history.includes(id);
    const liked = (id: string): boolean => favourites.includes(id) || (history.length >= OVERDUE_AFTER && unmet(id));
    const pickRng = rng.fork(`activities:${player}`);
    const lists = withSpecials(input, player, mine.map((m) => m.choices)).map((list) => shortlist(list, history, liked, special, pickRng));
    const pick = (wish: (id: string) => boolean): Choice[] => chooseSet(lists, { history, liked, special: wish }, pickRng);
    const own = lists.some((list) => list.some((c) => special(c.id)));
    const waiting = new Set(lists.flat().filter((c) => !special(c.id) && unmet(c.id)).map((c) => c.id)).size;
    // How many trips ago the special that rested longest was played.
    const rested = Math.max(0, ...lists.flat().filter((c) => special(c.id)).map((c) => Math.floor((history.length - 1 - history.lastIndexOf(c.id)) / mine.length)));
    return [{ mine, own, waiting, rested, pick, set: pick((id) => special(id) && unmet(id)) }];
  });
  if (!sets.some(({ set }) => set.some((c) => special(c.id)))) {
    const [host] = sets.filter((s) => s.own).sort((a, b) => b.rested - a.rested || a.waiting - b.waiting);
    if (host) host.set = host.pick(special);
  }
  for (const { mine, set } of sets) set.forEach((c, k) => chosen.set(mine[k].i, c));
  return chosen;
}

/** Owners, activities and seeds for the stars standing on `spaces`. */
function chooseStars(input: PlanInput, spaces: readonly number[], rng: Rng): StarStop[] {
  const owners = starOwners(input.solo);
  const kinds = ownKinds(input.style, input.solo !== null, rng.fork('kinds'));
  const together = chooseTogether(input, rng.fork('together'));
  const breath = input.pools.both[0] ?? SHARED_ACTIVITY;
  const chosen = chooseOwn(input, owners, kinds, rng);
  return spaces.map((space, i) => {
    // Each star's own seed is a draw from its own stream, so neighbouring trips share nothing.
    const seed = Math.floor(rng.fork(`star:${i}`).next() * 0x100000000);
    const c = chosen.get(i);
    const kind: ActivityKind = c?.kind ?? 'both';
    return { space, owner: owners[i], activityId: c?.id ?? (i === STAR_COUNT - 1 ? breath : together), kind, seed };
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
    place: input.place,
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
