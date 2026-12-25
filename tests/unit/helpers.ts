/**
 * Shared fixtures for the engine tests: the real activity pools, plan and
 * state builders, and a well-behaved "director" that plays a trip by sending
 * the one event each phase is waiting for.
 */
import { emptyCreations } from '../../src/core/creations';
import type {
  ActivityKind,
  GameEvent,
  GameState,
  Phase,
  PlayerId,
  Progress,
  RideStyle,
  Roll,
  Settings,
  StarStop,
  TripPlan,
  Who,
} from '../../src/core/types';
import {
  initialState,
  planTrip,
  reduce,
  type ActivityPools,
  type PlanInput,
} from '../../src/engine';

/** A fixed set of real games. New games are not added here: plan.test.ts holds the real pools to the same promises. */
export const POOLS: Required<ActivityPools> = {
  p1: { learning: ['crown-pattern', 'paint-mix', 'royal-add-up', 'sound-gems', 'word-bridge'], delight: ['outfit-studio', 'print-shop', 'rainbow'] },
  p2: { learning: ['color-garage', 'find-name', 'fix-it-wheel', 'fix-truck', 'load-truck', 'workbench'], delight: ['car-wash', 'dump-it', 'fix-it-panel', 'truck-shop'] },
  both: ['breath'],
  together: ['garland'],
  places: {},
  favourites: { p1: ['outfit-studio', 'paint-mix', 'print-shop'], p2: ['fix-it-panel', 'fix-it-wheel', 'fix-truck', 'truck-shop', 'workbench'] },
  nearFavourites: { p1: ['crown-pattern', 'sound-gems'], p2: [] },
  cozy: { p1: ['crown-pattern', 'paint-mix'], p2: ['fix-it-wheel', 'workbench'] },
};

export const STYLES: RideStyle[] = ['cozy', 'mixed', 'school'];
export const PLAYER_IDS: PlayerId[] = ['p1', 'p2'];
/** Normal trip, then a solo ride for each player. */
export const RIDERS: Array<[label: string, solo: PlayerId | null]> = [
  ['both players', null],
  ['solo p1', 'p1'],
  ['solo p2', 'p2'],
];

export function planInput(over: Partial<PlanInput> = {}): PlanInput {
  return {
    seed: 1,
    weekend: false,
    firstRoller: 'p2',
    solo: null,
    place: 'valley',
    style: 'mixed',
    pools: POOLS,
    recent: { p1: [], p2: [] },
    ...over,
  };
}

export const makePlan = (over: Partial<PlanInput> = {}): TripPlan => planTrip(planInput(over));

/** Settings and progress as a new install has them (mirrors the defaults in src/state). */
export function settings(over: Partial<Settings> = {}): Settings {
  return {
    names: { p1: 'Lina', p2: 'Jojo' },
    p1Side: 'left',
    rideStyle: 'mixed',
    level: { p1: 'auto', p2: 'auto' },
    plainDotsRoll: false,
    voice: true,
    effects: true,
    music: false,
    tripsPerSitting: 0,
    reduceMotion: false,
    ...over,
  };
}

export function progress(over: Partial<Progress> = {}): Progress {
  return {
    rides: { p1: null, p2: null },
    nextStarter: 'p2',
    skills: {},
    recent: { p1: [], p2: [] },
    recentTogether: [],
    plays: {},
    places: [],
    seen: [],
    tripsCompleted: 0,
    sitting: { count: 0, lastEndedAt: 0, restUntil: 0 },
    keepsakes: [],
    nextKeepsakePicker: 'p1',
    lastWho: null,
    creations: emptyCreations(),
    jobs: {},
    ...over,
  };
}

/* ---------- Hand-made plans (the reducer does not care how a plan was made) ---------- */

export const star = (space: number, owner: Who = 'p2', activityId = 'car-wash', kind: ActivityKind = 'delight'): StarStop => ({
  space,
  owner,
  activityId,
  kind,
  seed: 1000 + space,
});

export const roll = (player: PlayerId, value: number): Roll =>
  player === 'p1' ? { player, value, parts: [1, value - 1] } : { player, value };

/**
 * A short hand-made trip: 12 spaces, stars on 2, 4, 6, 8 and 10, eight rolls.
 * Small enough to follow by eye; see the scripted trip in reduce.test.ts.
 */
export function handPlan(over: Partial<TripPlan> = {}): TripPlan {
  return {
    seed: 99,
    start: 'school',
    spaces: 12,
    stars: [star(2, 'p2'), star(4, 'p1', 'outfit-studio'), star(6, 'p2', 'dump-it'), star(8, 'p1', 'rainbow'), star(10, 'both', 'breath', 'both')],
    rolls: [roll('p2', 2), roll('p1', 3), roll('p2', 1), roll('p1', 2), roll('p2', 3), roll('p1', 2), roll('p2', 1), roll('p1', 4)],
    firstRoller: 'p2',
    solo: null,
    place: 'valley',
    style: 'cozy',
    ...over,
  };
}

/* ---------- Driving the reducer ---------- */

/** Freeze a value and everything inside it, so any attempt to mutate it throws. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

/** What a save does to a state: out to JSON and back. */
export const viaJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The title screen with the players buckled up and ready for `plan` (both, or only the rider). */
export function readyFor(plan: TripPlan): GameState {
  let state = reduce(initialState(), { type: 'CHOOSE', who: plan.solo ?? 'both' });
  state = reduce(state, { type: 'PLACE', place: plan.place });
  if (plan.solo) {
    state = reduce(state, { type: 'BUCKLE', player: plan.solo, at: 0 });
  } else {
    state = reduce(state, { type: 'BUCKLE', player: 'p1', at: 0 });
    state = reduce(state, { type: 'BUCKLE', player: 'p2', at: 250 });
  }
  return state;
}

/** Buckle up and start `plan`: the state in 'announce'. */
export const startTrip = (plan: TripPlan): GameState => reduce(readyFor(plan), { type: 'START', plan });

/** The single event each trip phase is waiting for (what a well-behaved director sends). */
export function nextEvent(state: GameState, assisted = false): GameEvent {
  switch (state.phase) {
    case 'announce':
      return { type: 'ANNOUNCED' };
    case 'awaitGo':
      return { type: 'GO', player: state.turn };
    case 'rolling':
      return { type: 'ROLL_SHOWN' };
    case 'awaitHop':
      return { type: 'HOP', player: state.turn };
    case 'hopping':
      return { type: 'HOP_DONE' };
    case 'starAnnounce':
      return { type: 'STAR_ANNOUNCED' };
    case 'activity':
      return { type: 'ACTIVITY_DONE', assisted };
    case 'starAward':
      return { type: 'STAR_AWARDED' };
    case 'turnPass':
      return { type: 'TURN_PASSED' };
    case 'arriveGarage':
    case 'arriveStable':
    case 'arriveStars':
      return { type: 'ARRIVE_STEP_DONE' };
    case 'keepsake':
      return { type: 'KEEPSAKE_DONE' };
    case 'rest':
      return { type: 'REST_DONE' };
    case 'title':
      throw new Error('the title has no single next event: buckle up and start a plan');
  }
}

/** Play on with well-behaved events until `stop` is true. Throws if that takes implausibly long. */
export function playUntil(from: GameState, stop: (state: GameState) => boolean, limit = 1000): GameState {
  let state = from;
  for (let step = 0; !stop(state); step++) {
    if (step >= limit) throw new Error(`still in '${state.phase}' after ${limit} events`);
    const next = reduce(state, nextEvent(state));
    if (next === state) throw new Error(`the event for '${state.phase}' was ignored`);
    state = next;
  }
  return state;
}

export const playToPhase = (from: GameState, phase: Phase): GameState => playUntil(from, (s) => s.phase === phase);

/** A whole trip played straight through: every state from 'announce' to 'rest', and the events between them. */
export function playThrough(plan: TripPlan): { states: GameState[]; events: GameEvent[] } {
  const states = [startTrip(plan)];
  const events: GameEvent[] = [];
  while (states[states.length - 1].phase !== 'rest') {
    if (states.length > 1000) throw new Error('the trip never reached the rest');
    const state = states[states.length - 1];
    const ev = nextEvent(state);
    events.push(ev);
    states.push(reduce(state, ev));
  }
  return { states, events };
}

/**
 * Where the convoy stood at the end of each roll, read off a run of states
 * (a roll ends when the turn passes, or at home).
 */
export function stopsOf(states: readonly GameState[]): number[] {
  const stops: number[] = [];
  for (const s of states) {
    if ((s.phase === 'turnPass' || s.phase === 'arriveGarage') && stops[s.rollIndex] === undefined) stops[s.rollIndex] = s.pos;
  }
  return stops;
}

/* ---------- The rules, written down a second time ---------- */

/** The one kind of event each trip phase accepts (RESET and RESTART are accepted all through a trip; the rest also takes START). */
export const ACCEPTS: Record<Exclude<Phase, 'title'>, GameEvent['type']> = {
  announce: 'ANNOUNCED',
  awaitGo: 'GO',
  rolling: 'ROLL_SHOWN',
  awaitHop: 'HOP',
  hopping: 'HOP_DONE',
  starAnnounce: 'STAR_ANNOUNCED',
  activity: 'ACTIVITY_DONE',
  starAward: 'STAR_AWARDED',
  turnPass: 'TURN_PASSED',
  arriveGarage: 'ARRIVE_STEP_DONE',
  arriveStable: 'ARRIVE_STEP_DONE',
  arriveStars: 'ARRIVE_STEP_DONE',
  keepsake: 'KEEPSAKE_DONE',
  rest: 'REST_DONE',
};

/** The phases each phase may lead to (RESET and RESTART aside). */
export const LEADS_TO: Record<Phase, Phase[]> = {
  title: ['title', 'announce'],
  announce: ['awaitGo'],
  awaitGo: ['rolling'],
  rolling: ['awaitHop'],
  awaitHop: ['hopping'],
  hopping: ['awaitHop', 'turnPass', 'starAnnounce', 'arriveGarage'],
  starAnnounce: ['activity'],
  activity: ['starAward'],
  starAward: ['turnPass'],
  turnPass: ['awaitGo'],
  arriveGarage: ['arriveStable'],
  arriveStable: ['arriveStars'],
  arriveStars: ['keepsake'],
  keepsake: ['rest'],
  rest: ['title', 'announce'],
};

/** Whether the rules say `ev` should change `state`. Independent of the reducer's own code. */
export function shouldAccept(state: GameState, ev: GameEvent): boolean {
  if (ev.type === 'RESET') return true;
  if (ev.type === 'RESTART') return state.phase !== 'title';
  if (state.phase === 'title') {
    if (ev.type === 'START') return state.ready !== null;
    if (ev.type === 'CHOOSE') return state.who === null;
    if (ev.type === 'UNCHOOSE') return state.who !== null;
    if (ev.type === 'PLACE') return state.who !== null && state.place === null;
    if (ev.type === 'CONTINUE') return true;
    if (ev.type !== 'BUCKLE') return false;
    return state.place !== null && state.buckled[ev.player] === null && (state.who === 'both' || state.who === ev.player);
  }
  if (ev.type === 'START') return state.phase === 'rest';
  if (ev.type !== ACCEPTS[state.phase]) return false;
  if (ev.type === 'GO' || ev.type === 'HOP') return ev.player === state.turn;
  return true;
}

/** One of every event (two of those that name a player), for trying each against a state. */
export function everyEvent(plan: TripPlan): GameEvent[] {
  return [
    { type: 'BUCKLE', player: 'p1', at: 10 },
    { type: 'BUCKLE', player: 'p2', at: 10 },
    { type: 'PLACE', place: plan.place },
    { type: 'CHOOSE', who: 'p1' },
    { type: 'CHOOSE', who: 'p2' },
    { type: 'CHOOSE', who: 'both' },
    { type: 'UNCHOOSE' },
    { type: 'START', plan },
    { type: 'ANNOUNCED' },
    { type: 'GO', player: 'p1' },
    { type: 'GO', player: 'p2' },
    { type: 'ROLL_SHOWN' },
    { type: 'HOP', player: 'p1' },
    { type: 'HOP', player: 'p2' },
    { type: 'HOP_DONE' },
    { type: 'STAR_ANNOUNCED' },
    { type: 'ACTIVITY_DONE', assisted: false },
    { type: 'ACTIVITY_DONE', assisted: true, decor: { truckShiny: true } },
    { type: 'STAR_AWARDED' },
    { type: 'TURN_PASSED' },
    { type: 'ARRIVE_STEP_DONE' },
    { type: 'KEEPSAKE_DONE' },
    { type: 'REST_DONE' },
  ];
}
