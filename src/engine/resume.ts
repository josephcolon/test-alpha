/**
 * Coming back to a trip. A saved session picks up in the same turn if it is
 * recent and sound; anything else starts fresh at the title.
 *
 * "Sound" is strict on purpose: only a state the reducer could have produced
 * may resume, so a damaged save can never leave the players stuck mid-road.
 */
import { PLACE_IDS } from '../core/types';
import type { GameState, PlaceId, PlayerId, Roll, SavedSession, TripPlan } from '../core/types';
import { MAX_SPACES, MIN_SPACES, ROLL_VALUES, STAR_COUNT, rollAt, rollerAt } from './plan';
import { PHASES, initialState, reduce } from './reduce';

export const RESUME_WINDOW_MS = 30 * 60 * 1000;
/** A trip left with the menu waits on the title this long (one tap goes on with it). */
export const LEFT_WINDOW_MS = 24 * 60 * 60 * 1000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A whole number, 0 or more. */
const isCount = (v: unknown): v is number => isNum(v) && Number.isInteger(v) && v >= 0;
const isPlayer = (v: unknown): v is PlayerId => v === 'p1' || v === 'p2';
const orNull = (v: unknown, test: (v: unknown) => boolean): boolean => v === null || test(v);
const isText = (v: unknown): boolean => typeof v === 'string';

function isStar(s: unknown): boolean {
  return (
    isObj(s) &&
    isCount(s.space) &&
    (isPlayer(s.owner) || s.owner === 'both') &&
    isText(s.activityId) &&
    (s.kind === 'learning' || s.kind === 'delight' || s.kind === 'both') &&
    isNum(s.seed)
  );
}

function isRoll(r: unknown, roller: PlayerId): boolean {
  if (!isObj(r) || r.player !== roller || !ROLL_VALUES[roller].includes(r.value as number)) return false;
  if (roller === 'p2') return r.parts === undefined;
  const parts = r.parts;
  return Array.isArray(parts) && parts.length === 2 && parts.every((n) => isCount(n) && n >= 1) && parts[0] + parts[1] === r.value;
}

/** The roads a save may be on: today's, and the shorter one with five stars from before there were places. */
const ROADS: readonly { stars: number; min: number; max: number }[] = [
  { stars: STAR_COUNT, min: MIN_SPACES, max: MAX_SPACES },
  { stars: 5, min: 22, max: 26 },
];

function isPlan(p: unknown): p is TripPlan {
  if (!isObj(p) || !isNum(p.seed) || !isPlayer(p.firstRoller) || !orNull(p.solo, isPlayer)) return false;
  if (!PLACE_IDS.includes(p.place as PlaceId)) return false;
  if (p.start !== 'school' && p.start !== 'park') return false;
  if (p.style !== 'cozy' && p.style !== 'mixed' && p.style !== 'school') return false;
  const { spaces, stars, rolls, firstRoller } = p;
  if (!isCount(spaces) || !Array.isArray(stars) || !stars.every(isStar)) return false;
  if (!ROADS.some((r) => stars.length === r.stars && spaces >= r.min && spaces <= r.max)) return false;
  // Stars stand on the road in order, strictly between the start and home.
  if (!stars.every((s, i) => s.space > (i === 0 ? 0 : stars[i - 1].space) && s.space < spaces)) return false;
  if (!Array.isArray(rolls)) return false;
  const solo = p.solo as PlayerId | null;
  if (rolls.every((r, i) => isRoll(r, rollerAt(firstRoller, i, solo)))) return true;
  // A one-player trip saved by an older version, in which the friend's character took every other roll.
  return solo !== null && rolls.every((r, i) => isRoll(r, rollerAt(firstRoller, i)));
}

/** The nearest roll `rider` could have made: the same number of hops, held to what their button can show. */
function asRiders(roll: Roll, rider: PlayerId): Roll {
  if (roll.player === rider) return roll;
  const values = ROLL_VALUES[rider];
  const value = Math.min(Math.max(roll.value, values[0]), values[values.length - 1]);
  return rider === 'p1' ? { player: rider, value, parts: [1, value - 1] } : { player: rider, value };
}

/**
 * A save from before a lone rider took every turn: the friend's rolls become
 * the rider's, and the convoy stays exactly where it stands. (Should the road
 * now need another roll or two, `rollAt` draws them.) Anything else is returned as it is.
 */
function handToRider(s: GameState & { trip: TripPlan }): GameState & { trip: TripPlan } {
  const rider = s.trip.solo;
  if (rider === null || s.trip.rolls.every((r) => r.player === rider)) return s;
  const trip: TripPlan = { ...s.trip, firstRoller: rider, rolls: s.trip.rolls.map((r) => asRiders(r, rider)) };
  const most = rollAt(trip, s.rollIndex).value;
  const hopsLeft = Math.min(s.hopsLeft, most);
  return { ...s, trip, turn: rider, hopsLeft, hopsDone: Math.min(s.hopsDone, most - hopsLeft) };
}

/** A trip saved before there were places was in the valley. */
function withPlace(raw: unknown): unknown {
  return isObj(raw) && isObj(raw.trip) && raw.trip.place === undefined ? { ...raw, trip: { ...raw.trip, place: 'valley' } } : raw;
}

function isDecor(d: unknown): boolean {
  if (!isObj(d) || !isObj(d.unicorn)) return false;
  const { mane, crown, sticker } = d.unicorn;
  return (
    [mane, crown, sticker].every((v) => orNull(v, isText)) &&
    orNull(d.rainbow, (v) => Array.isArray(v) && v.every(isText)) &&
    orNull(d.rainbowAt, isCount) &&
    orNull(d.flagHillAt, isCount) &&
    typeof d.truckShiny === 'boolean'
  );
}

/** Every field is present and of the right type (a trip is required: the title never resumes). */
function hasShape(s: unknown): s is GameState & { trip: TripPlan } {
  return (
    isObj(s) &&
    s.v === 1 &&
    PHASES.includes(s.phase as GameState['phase']) &&
    isPlan(s.trip) &&
    orNull(s.who ?? null, (v) => isPlayer(v) || v === 'both') && // missing in older saves
    isObj(s.buckled) &&
    orNull(s.buckled.p1, isNum) &&
    orNull(s.buckled.p2, isNum) &&
    orNull(s.ready, (r) => isObj(r) && orNull(r.solo, isPlayer)) &&
    isPlayer(s.turn) &&
    isPlayer(s.leader) &&
    [s.pos, s.rollIndex, s.hopsLeft, s.hopsDone, s.starsEarned].every(isCount) &&
    orNull(s.starIndex, isCount) &&
    orNull(s.lastAssisted, (v) => typeof v === 'boolean') &&
    isDecor(s.decor)
  );
}

/** The fields agree with each other the way the reducer always leaves them. */
function isConsistent(s: GameState & { trip: TripPlan }): boolean {
  const { trip, phase, pos } = s;
  const home = pos >= trip.spaces;
  const atStar = phase === 'starAnnounce' || phase === 'activity' || phase === 'starAward';
  if (pos > trip.spaces || s.turn !== rollerAt(trip.firstRoller, s.rollIndex, trip.solo)) return false;
  if (s.hopsLeft + s.hopsDone > rollAt(trip, s.rollIndex).value) return false;
  // A star counts as earned once the convoy has moved on from it. While the
  // convoy is still arriving on a star, or playing it, that star is not yet earned.
  const arriving = phase === 'hopping' || atStar;
  const earned = trip.stars.filter((star) => (arriving ? star.space < pos : star.space <= pos)).length;
  if (s.starsEarned !== earned) return false;
  if (atStar ? s.starIndex !== earned || trip.stars[earned]?.space !== pos : s.starIndex !== null) return false;
  switch (phase) {
    case 'title':
      return false;
    case 'arriveGarage':
    case 'arriveStable':
    case 'arriveStars':
    case 'keepsake':
    case 'rest':
      return home;
    case 'hopping':
      return pos >= 1;
    case 'awaitHop':
      return !home && s.hopsLeft >= 1;
    default:
      return !home;
  }
}

/** Finish whatever animation the save interrupted, so the UI only ever starts cold in a phase that waits. */
function settle(state: GameState): GameState {
  let s = state;
  if (s.phase === 'rolling') s = reduce(s, { type: 'ROLL_SHOWN' });
  if (s.phase === 'hopping') s = reduce(s, { type: 'HOP_DONE' });
  if (s.phase === 'starAward') s = reduce(s, { type: 'STAR_AWARDED' });
  if (s.phase === 'turnPass') s = reduce(s, { type: 'TURN_PASSED' });
  return s;
}

/**
 * The state to start from: the saved trip in the same turn, or a fresh title
 * when there is no save, it is damaged, it was at the title anyway, or it is
 * older than `windowMs` (half an hour, unless a trip was left on purpose).
 */
export function resumeOrFresh(saved: SavedSession | null, now: number, windowMs = RESUME_WINDOW_MS): GameState {
  if (!isObj(saved)) return initialState();
  const raw = withPlace(saved.state);
  if (!hasShape(raw)) return initialState();
  const state = handToRider({ ...raw, who: null, place: null });
  if (!isConsistent(state)) return initialState();
  // Written this way round so a missing or broken time stamp also starts fresh.
  // A save from "the future" (the device clock was set back) still resumes.
  const age = isNum(saved.savedAt) ? now - saved.savedAt : NaN;
  if (!(age <= windowMs)) return initialState();
  return settle(state);
}
