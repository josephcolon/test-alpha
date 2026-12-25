/**
 * The game's state machine. `reduce` is the only way state changes. An event
 * that does not fit the current phase returns the very same object, which is
 * what makes mashing harmless: every tap becomes an event, and the ones that
 * do not belong are dropped here.
 *
 * Pure and serialisable: no clock, no randomness, and the input is never mutated.
 */
import { other, PLACE_IDS } from '../core/types';
import type { GameEvent, GameState, Phase, PlaceId, PlayerId, Roll, StarStop, TripDecor, TripPlan, Who } from '../core/types';
import { rollAt, rollerAt, starOwners } from './plan';

// Typed as a full record so a new phase cannot be forgotten here.
const PHASE_ORDER: Record<Phase, number> = {
  title: 0,
  announce: 1,
  awaitGo: 2,
  rolling: 3,
  awaitHop: 4,
  hopping: 5,
  starAnnounce: 6,
  activity: 7,
  starAward: 8,
  turnPass: 9,
  arriveGarage: 10,
  arriveStable: 11,
  arriveStars: 12,
  keepsake: 13,
  rest: 14,
};
/** Every phase, in the order a trip passes through them. */
export const PHASES = Object.keys(PHASE_ORDER) as Phase[];

/** The three arrival steps and the phase each one leads to. */
const AFTER_ARRIVAL_STEP: Partial<Record<Phase, Phase>> = {
  arriveGarage: 'arriveStable',
  arriveStable: 'arriveStars',
  arriveStars: 'keepsake',
};

export function defaultDecor(): TripDecor {
  return {
    unicorn: { mane: null, crown: null, sticker: null },
    rainbow: null,
    rainbowAt: null,
    flagHillAt: null,
    truckShiny: false,
  };
}

export function initialState(): GameState {
  return {
    v: 1,
    phase: 'title',
    trip: null,
    who: null,
    place: null,
    buckled: { p1: null, p2: null },
    ready: null,
    turn: 'p2',
    leader: 'p2',
    pos: 0,
    rollIndex: 0,
    hopsLeft: 0,
    hopsDone: 0,
    starsEarned: 0,
    starIndex: null,
    lastAssisted: null,
    decor: defaultDecor(),
  };
}

const isPlayer = (p: unknown): p is PlayerId => p === 'p1' || p === 'p2';

/** Title phase: one of the three pictures. Alone, or both together; a second picture tapped at the same moment is dropped. */
function choose(state: GameState, who: Who): GameState {
  if (state.who !== null || !(isPlayer(who) || who === 'both')) return state;
  return { ...state, who };
}

/** Title phase: a place on the map, once it is known who is playing. */
function travel(state: GameState, place: PlaceId): GameState {
  if (state.who === null || state.place !== null || !PLACE_IDS.includes(place)) return state;
  return { ...state, place };
}

/** Title phase: one step back. The map again (the same players), or the three pictures. */
function stepBack(state: GameState): GameState {
  if (state.who === null) return state;
  return state.place === null ? initialState() : { ...initialState(), who: state.who };
}

/** Title phase: a buckle tap. The trip may begin once everyone who is playing has clicked their belt. */
function buckle(state: GameState, player: PlayerId, at: number): GameState {
  if (!isPlayer(player) || !Number.isFinite(at)) return state;
  const { who } = state;
  if (state.place === null || (who !== 'both' && who !== player) || state.buckled[player] !== null) return state;
  const buckled = { ...state.buckled, [player]: at };
  if (who === player) return { ...state, buckled, ready: { solo: player } };
  return { ...state, buckled, ready: buckled[other(player)] === null ? null : { solo: null } };
}

/** A trip at its very beginning. */
function begin(plan: TripPlan): GameState {
  return { ...initialState(), phase: 'announce', trip: plan, turn: plan.firstRoller, leader: plan.firstRoller };
}

/** `base` with the fields of `patch` laid over it. Unknown and undefined fields are skipped. */
function overlay<T extends object>(base: T, patch: Partial<T> | undefined): T {
  const out = { ...base };
  for (const key of Object.keys(base) as (keyof T)[]) {
    const value = patch?.[key];
    if (value !== undefined) out[key] = value as T[keyof T];
  }
  return out;
}

/** Cosmetics from an activity join what the trip already has; the unicorn merges field by field. */
function mergeDecor(base: TripDecor, patch: Partial<TripDecor> | undefined): TripDecor {
  if (!patch) return base;
  return { ...overlay(base, patch), unicorn: overlay(base.unicorn, patch.unicorn) };
}

export function reduce(state: GameState, ev: GameEvent): GameState {
  if (!ev) return state;
  const { phase, trip } = state;
  switch (ev.type) {
    case 'CHOOSE':
      return phase === 'title' ? choose(state, ev.who) : state;

    case 'UNCHOOSE':
      // Allowed until the trip has begun, even in the beat after the last belt.
      return phase === 'title' ? stepBack(state) : state;

    case 'PLACE':
      return phase === 'title' ? travel(state, ev.place) : state;

    case 'BUCKLE':
      return phase === 'title' ? buckle(state, ev.player, ev.at) : state;

    case 'START':
      // From the rest it is "go on" or "play here again": everyone is still in their seat.
      if (!ev.plan || !(phase === 'rest' || (phase === 'title' && state.ready))) return state;
      return begin(ev.plan);

    case 'RESTART':
      return trip ? begin(trip) : state;

    case 'CONTINUE':
      return phase === 'title' && ev.state?.trip && ev.state.phase !== 'title' ? ev.state : state;

    case 'ANNOUNCED':
      return phase === 'announce' ? { ...state, phase: 'awaitGo' } : state;

    case 'GO':
      if (phase !== 'awaitGo' || ev.player !== state.turn || !trip) return state;
      return { ...state, phase: 'rolling', hopsLeft: rollAt(trip, state.rollIndex).value, hopsDone: 0 };

    case 'ROLL_SHOWN':
      return phase === 'rolling' ? { ...state, phase: 'awaitHop' } : state;

    case 'HOP':
      if (phase !== 'awaitHop' || ev.player !== state.turn || state.hopsLeft <= 0) return state;
      return {
        ...state,
        phase: 'hopping',
        pos: state.pos + 1,
        hopsLeft: state.hopsLeft - 1,
        hopsDone: state.hopsDone + 1,
        leader: state.turn, // the roller's character takes the lead on the turn's first hop
      };

    case 'HOP_DONE':
      if (phase !== 'hopping' || !trip) return state;
      // Home ends the trip and a star always stops the convoy; either way leftover hops are dropped.
      if (state.pos >= trip.spaces) return { ...state, phase: 'arriveGarage', hopsLeft: 0 };
      if (trip.stars[state.starsEarned]?.space === state.pos) {
        return { ...state, phase: 'starAnnounce', starIndex: state.starsEarned, hopsLeft: 0 };
      }
      return { ...state, phase: state.hopsLeft > 0 ? 'awaitHop' : 'turnPass' };

    case 'STAR_ANNOUNCED':
      return phase === 'starAnnounce' ? { ...state, phase: 'activity' } : state;

    case 'ACTIVITY_DONE':
      if (phase !== 'activity') return state;
      return { ...state, phase: 'starAward', lastAssisted: ev.assisted === true, decor: mergeDecor(state.decor, ev.decor) };

    case 'STAR_AWARDED':
      if (phase !== 'starAward') return state;
      return { ...state, phase: 'turnPass', starsEarned: state.starsEarned + 1, starIndex: null };

    case 'TURN_PASSED':
      // Turns simply alternate (a lone rider has them all): a star stop never changes who rolls next.
      if (phase !== 'turnPass' || !trip) return state;
      return {
        ...state,
        phase: 'awaitGo',
        turn: rollerAt(trip.firstRoller, state.rollIndex + 1, trip.solo),
        rollIndex: state.rollIndex + 1,
        hopsLeft: 0,
        hopsDone: 0,
      };

    case 'ARRIVE_STEP_DONE': {
      const next = AFTER_ARRIVAL_STEP[phase];
      return next ? { ...state, phase: next } : state;
    }

    case 'KEEPSAKE_DONE':
      return phase === 'keepsake' ? { ...state, phase: 'rest' } : state;

    case 'REST_DONE':
      return phase === 'rest' ? initialState() : state;

    case 'RESET':
      return initialState();

    default:
      return state;
  }
}

/* ---------- Selectors ---------- */

/** The rider of a one-player trip (also on the title, once one player is chosen), else null. */
export const soloRider = (state: GameState): PlayerId | null =>
  state.trip ? state.trip.solo : state.who === 'both' ? null : state.who;

/** The roll of the current turn. Never null while a trip exists. */
export function currentRoll(state: GameState): Roll | null {
  return state.trip ? rollAt(state.trip, state.rollIndex) : null;
}

/** Whose star number `index` (from 0) is. Before a trip exists this is the usual order. */
export function starOwner(state: GameState, index: number): Who {
  return state.trip?.stars[index]?.owner ?? starOwners(soloRider(state))[index] ?? 'both';
}

/** The next star to collect, or null once all are earned (or there is no trip). */
export function nextStar(state: GameState): StarStop | null {
  return state.trip?.stars[state.starsEarned] ?? null;
}

/** True for the friend on a one-player trip: their character rides along, and takes no turns. */
export function isCompany(state: GameState, player: PlayerId): boolean {
  const rider = soloRider(state);
  return rider !== null && player !== rider;
}

/** How far along the road the convoy is, 0 (start, or no trip) to 1 (home). */
export function progressFraction(state: GameState): number {
  return state.trip ? Math.min(1, Math.max(0, state.pos / state.trip.spaces)) : 0;
}
