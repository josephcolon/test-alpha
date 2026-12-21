/**
 * The game's state machine. `reduce` is the only way state changes. An event
 * that does not fit the current phase returns the very same object, which is
 * what makes mashing harmless: every tap becomes an event, and the ones that
 * do not belong are dropped here.
 *
 * Pure and serialisable: no clock, no randomness, and the input is never mutated.
 */
import { other } from '../core/types';
import type { GameEvent, GameState, Phase, PlayerId, Roll, StarStop, TripDecor, Who } from '../core/types';
import { rollAt, starOwners } from './plan';

/** How long a lone buckled-up player must have waited before a second tap starts a solo ride. */
export const SOLO_WAIT_MS = 6000;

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

/** Title phase: a buckle tap. */
function buckle(state: GameState, player: PlayerId, at: number): GameState {
  if (!isPlayer(player) || !Number.isFinite(at)) return state;
  const mine = state.buckled[player];
  const theirs = state.buckled[other(player)];
  // A solo ride that is only about to start still takes the other player in:
  // nobody who is here is left behind (decision 43), even in the click's beat.
  if (state.ready) {
    if (state.ready.solo === other(player) && mine === null) {
      return { ...state, buckled: { ...state.buckled, [player]: at }, ready: { solo: null } };
    }
    return state;
  }
  if (mine === null) {
    return { ...state, buckled: { ...state.buckled, [player]: at }, ready: theirs === null ? null : { solo: null } };
  }
  // A second tap by the only buckled player starts a solo ride, but only once
  // they have waited: the wait runs from their first tap, so early taps neither
  // start the ride nor put it off.
  if (theirs === null && at - mine >= SOLO_WAIT_MS) return { ...state, ready: { solo: player } };
  return state;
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
    case 'BUCKLE':
      return phase === 'title' ? buckle(state, ev.player, ev.at) : state;

    case 'START': {
      if (phase !== 'title' || !state.ready || !ev.plan) return state;
      const first = ev.plan.firstRoller;
      return { ...initialState(), phase: 'announce', trip: ev.plan, turn: first, leader: first };
    }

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
      // Turns simply alternate: a star stop never changes who rolls next.
      if (phase !== 'turnPass') return state;
      return { ...state, phase: 'awaitGo', turn: other(state.turn), rollIndex: state.rollIndex + 1, hopsLeft: 0, hopsDone: 0 };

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

/** The rider of a solo ride (also while it is only about to start), else null. */
const soloRider = (state: GameState): PlayerId | null => (state.trip ? state.trip.solo : (state.ready?.solo ?? null));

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

/** True for the absent player on a solo ride: their character takes its turns by itself. */
export function isAuto(state: GameState, player: PlayerId): boolean {
  const rider = soloRider(state);
  return rider !== null && player !== rider;
}

/** How far along the road the convoy is, 0 (start, or no trip) to 1 (home). */
export function progressFraction(state: GameState): number {
  return state.trip ? Math.min(1, Math.max(0, state.pos / state.trip.spaces)) : 0;
}
