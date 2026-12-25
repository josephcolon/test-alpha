import { describe, expect, it } from 'vitest';
import { other } from '../../src/core/types';
import { PLACE_IDS, type PlaceId } from '../../src/core/types';
import type { GameEvent, GameState, Phase, PlayerId, TripDecor, Who } from '../../src/core/types';
import {
  PHASES,
  currentRoll,
  defaultDecor,
  initialState,
  isCompany,
  nextStar,
  progressFraction,
  reduce,
  simulate,
  starOwner,
} from '../../src/engine';
import {
  LEADS_TO,
  PLAYER_IDS,
  RIDERS,
  STYLES,
  deepFreeze,
  everyEvent,
  handPlan,
  makePlan,
  nextEvent,
  playThrough,
  playToPhase,
  playUntil,
  readyFor,
  roll,
  shouldAccept,
  star,
  startTrip,
  stopsOf,
  viaJson,
} from './helpers';

const buckle = (player: PlayerId, at: number): GameEvent => ({ type: 'BUCKLE', player, at });
const WHO: Who[] = ['p1', 'p2', 'both'];
const choose = (who: Who): GameEvent => ({ type: 'CHOOSE', who });
const goTo = (place: PlaceId): GameEvent => ({ type: 'PLACE', place });
/** Apply events in order. */
const run = (from: GameState, ...events: GameEvent[]): GameState => events.reduce(reduce, from);

describe('initial state', () => {
  it('is the title with nothing going on', () => {
    expect(initialState()).toEqual({
      who: null,
      place: null,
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
    });
  });

  it('is a new object every time, decor included', () => {
    expect(initialState()).not.toBe(initialState());
    expect(initialState().decor).not.toBe(initialState().decor);
    expect(defaultDecor().unicorn).not.toBe(defaultDecor().unicorn);
  });

  it('default decor is bare', () => {
    expect(defaultDecor()).toEqual({
      unicorn: { mane: null, crown: null, sticker: null },
      rainbow: null,
      rainbowAt: null,
      flagHillAt: null,
      truckShiny: false,
    });
  });

  it('lists every phase once', () => {
    expect(new Set(PHASES).size).toBe(15);
    expect(PHASES[0]).toBe('title');
  });
});

describe('who is playing', () => {
  it('one tap chooses, and only the first of several fingers counts', () => {
    for (const who of WHO) {
      const s = reduce(initialState(), choose(who));
      expect(s).toEqual({ ...initialState(), who });
      for (const again of WHO) expect(reduce(s, choose(again))).toBe(s);
    }
  });

  it('a change of mind goes back one step at a time, belts and all, up to the moment the trip begins', () => {
    const fresh = initialState();
    expect(reduce(fresh, { type: 'UNCHOOSE' })).toBe(fresh);
    const map = run(fresh, choose('both'));
    expect(reduce(map, { type: 'UNCHOOSE' })).toEqual(fresh);
    // From the belts it is one step to the map, and one more to the pictures.
    const half = run(map, goTo('farm'), buckle('p1', 5));
    expect(reduce(half, { type: 'UNCHOOSE' })).toEqual(map);
    const ready = run(half, buckle('p2', 9));
    expect(ready.ready).not.toBeNull();
    expect(reduce(ready, { type: 'UNCHOOSE' })).toEqual(map);
    const trip = startTrip(handPlan());
    expect(reduce(trip, { type: 'UNCHOOSE' })).toBe(trip);
    expect(reduce(trip, choose('p1'))).toBe(trip);
  });

  it('after a change of mind any choice can be made', () => {
    const s = run(initialState(), choose('p1'), { type: 'UNCHOOSE' }, choose('p2'), goTo('snow'), buckle('p2', 3));
    expect(s.ready).toEqual({ solo: 'p2' });
  });

  it('nonsense is ignored', () => {
    const s = initialState();
    expect(reduce(s, { type: 'CHOOSE', who: 'p3' } as unknown as GameEvent)).toBe(s);
    expect(reduce(s, { type: 'CHOOSE' } as unknown as GameEvent)).toBe(s);
  });
});

describe('where to', () => {
  it('a place is chosen once, after the players and before the belts', () => {
    const fresh = initialState();
    const map = reduce(fresh, choose('both'));
    for (const place of PLACE_IDS) {
      expect(reduce(fresh, goTo(place))).toBe(fresh);
      const s = reduce(map, goTo(place));
      expect(s).toEqual({ ...map, place });
      for (const again of PLACE_IDS) expect(reduce(s, goTo(again))).toBe(s);
      for (const p of PLAYER_IDS) expect(reduce(map, buckle(p, 1))).toBe(map);
    }
    for (const odd of ['moon', undefined, 3]) expect(reduce(map, goTo(odd as PlaceId))).toBe(map);
    const trip = startTrip(handPlan());
    expect(reduce(trip, goTo('farm'))).toBe(trip);
  });
});

describe('buckling up', () => {
  const two = run(initialState(), choose('both'), goTo('valley'));

  it('nobody buckles up before somebody has been chosen', () => {
    const s = initialState();
    for (const p of PLAYER_IDS) expect(reduce(s, buckle(p, 0))).toBe(s);
  });

  it('two players: the first belt stores the time; nobody is ready yet', () => {
    const s = reduce(two, buckle('p1', 1200));
    expect(s.buckled).toEqual({ p1: 1200, p2: null });
    expect(s.ready).toBeNull();
    expect(s.phase).toBe('title');
  });

  it('a tap at time 0 counts', () => {
    expect(reduce(two, buckle('p2', 0)).buckled.p2).toBe(0);
  });

  it('both buckled, in either order, means ready for a trip for two', () => {
    for (const first of PLAYER_IDS) {
      const s = run(two, buckle(first, 100), buckle(other(first), 900));
      expect(s.buckled[first]).toBe(100);
      expect(s.buckled[other(first)]).toBe(900);
      expect(s.ready).toEqual({ solo: null });
    }
    expect(run(two, buckle('p1', 5), buckle('p2', 5)).ready).toEqual({ solo: null });
  });

  it('two players: one of them never starts alone, however long and often they tap', () => {
    const one = reduce(two, buckle('p1', 0));
    for (const at of [0, 1, 6000, 7000, 600_000]) expect(reduce(one, buckle('p1', at))).toBe(one);
  });

  it('one player: one belt and the trip is ready, at once', () => {
    for (const player of PLAYER_IDS) {
      const chosen = run(initialState(), choose(player), goTo('valley'));
      expect(reduce(chosen, buckle(other(player), 5))).toBe(chosen);
      const s = reduce(chosen, buckle(player, 5));
      expect(s.ready).toEqual({ solo: player });
      expect(s.buckled[other(player)]).toBeNull();
    }
  });

  it('once ready, more belts are ignored', () => {
    const states = [run(two, buckle('p1', 0), buckle('p2', 10)), run(initialState(), choose('p1'), goTo('valley'), buckle('p1', 0))];
    for (const s of states) for (const p of PLAYER_IDS) for (const at of [20, 99_999]) expect(reduce(s, buckle(p, at))).toBe(s);
  });

  it('nonsense taps are ignored', () => {
    const s = two;
    expect(reduce(s, buckle('p1', NaN))).toBe(s);
    expect(reduce(s, buckle('p1', Infinity))).toBe(s);
    expect(reduce(s, buckle('p3' as PlayerId, 5))).toBe(s);
    expect(reduce(s, { type: 'BUCKLE' } as unknown as GameEvent)).toBe(s);
  });

  it('buckling is only for the title', () => {
    const trip = startTrip(handPlan());
    expect(reduce(trip, buckle('p1', 0))).toBe(trip);
  });
});

describe('starting a trip', () => {
  it('needs somebody to be ready', () => {
    const plan = handPlan();
    const fresh = initialState();
    expect(reduce(fresh, { type: 'START', plan })).toBe(fresh);
    for (const one of [run(fresh, choose('p1')), run(fresh, choose('both'), goTo('valley'), buckle('p1', 0))]) {
      expect(reduce(one, { type: 'START', plan })).toBe(one);
    }
  });

  it('goes to the announcement with everything reset', () => {
    for (const firstRoller of PLAYER_IDS) {
      const plan = handPlan({ firstRoller });
      const s = startTrip(plan);
      expect(s).toEqual({ ...initialState(), phase: 'announce', trip: plan, turn: firstRoller, leader: firstRoller });
      expect(s.trip).toBe(plan);
    }
  });

  it('a second START is ignored', () => {
    const s = startTrip(handPlan());
    expect(reduce(s, { type: 'START', plan: handPlan({ seed: 5 }) })).toBe(s);
  });

  it('a START without a plan is ignored', () => {
    const ready = readyFor(handPlan());
    expect(reduce(ready, { type: 'START' } as unknown as GameEvent)).toBe(ready);
  });

  it('a trip after a trip starts clean', () => {
    const plan = handPlan();
    let s = playToPhase(startTrip(plan), 'activity');
    s = reduce(s, { type: 'ACTIVITY_DONE', assisted: true, decor: { truckShiny: true } });
    s = playToPhase(s, 'rest');
    s = reduce(s, { type: 'REST_DONE' });
    expect(s).toEqual(initialState());
    s = run(s, choose('both'), goTo('valley'), buckle('p1', 0), buckle('p2', 0), { type: 'START', plan });
    expect(s.decor).toEqual(defaultDecor());
    expect(s).toMatchObject({ pos: 0, rollIndex: 0, starsEarned: 0, lastAssisted: null, starIndex: null });
  });
});

describe('playing again', () => {
  it('from the rest a new plan starts at once, with the same or other players', () => {
    for (const [, solo] of RIDERS) {
      const done = playToPhase(startTrip(makePlan({ seed: 1, solo })), 'rest');
      const plan = makePlan({ seed: 2, solo });
      expect(reduce(done, { type: 'START', plan })).toEqual(startTrip(plan));
    }
  });

  it('RESTART: from any moment of a trip, the same road from its beginning', () => {
    for (const [, solo] of RIDERS) {
      const plan = makePlan({ seed: 3, solo });
      const begun = startTrip(plan);
      for (const s of playThrough(plan).states) {
        const again = reduce(s, { type: 'RESTART' });
        expect(again).toEqual(begun);
        expect(again.trip).toBe(plan);
      }
    }
    for (const s of [initialState(), readyFor(handPlan())]) expect(reduce(s, { type: 'RESTART' })).toBe(s);
  });

  it('CONTINUE: the title takes a trip up exactly where it was left; nothing else does', () => {
    const plan = makePlan({ seed: 4 });
    const left = playToPhase(startTrip(plan), 'activity');
    for (const from of [initialState(), readyFor(plan), reduce(initialState(), choose('p1'))]) {
      expect(reduce(from, { type: 'CONTINUE', state: left })).toBe(left);
      expect(reduce(from, { type: 'CONTINUE', state: initialState() })).toBe(from);
      expect(reduce(from, { type: 'CONTINUE' } as unknown as GameEvent)).toBe(from);
    }
    const trip = startTrip(plan);
    expect(reduce(trip, { type: 'CONTINUE', state: left })).toBe(trip);
  });
});

describe('one whole trip, event by event', () => {
  // 12 spaces, stars on 2, 4, 6, 8, 10; rolls p2:2, p1:3, p2:1, p1:2, p2:3, p1:2, p2:1, p1:4.
  const plan = handPlan();

  it('follows the script', () => {
    let s = startTrip(plan);
    const step = (ev: GameEvent, expected: Partial<GameState>): void => {
      const next = reduce(s, ev);
      expect(next).not.toBe(s);
      expect(next).toMatchObject(expected);
      s = next;
    };
    const p2 = 'p2' as const;
    const p1 = 'p1' as const;
    const starStop = (index: number): void => {
      step({ type: 'STAR_ANNOUNCED' }, { phase: 'activity', starIndex: index, starsEarned: index });
      step({ type: 'ACTIVITY_DONE', assisted: index % 2 === 1 }, { phase: 'starAward', starIndex: index, lastAssisted: index % 2 === 1 });
      step({ type: 'STAR_AWARDED' }, { phase: 'turnPass', starIndex: null, starsEarned: index + 1 });
    };

    expect(s).toMatchObject({ phase: 'announce', turn: 'p2', leader: 'p2', pos: 0 });
    step({ type: 'ANNOUNCED' }, { phase: 'awaitGo' });

    // Roll 0: p2 rolls 2 and lands on the first star with the last hop.
    step({ type: 'GO', player: p2 }, { phase: 'rolling', hopsLeft: 2, hopsDone: 0 });
    step({ type: 'ROLL_SHOWN' }, { phase: 'awaitHop', hopsLeft: 2 });
    step({ type: 'HOP', player: p2 }, { phase: 'hopping', pos: 1, hopsLeft: 1, hopsDone: 1, leader: 'p2' });
    step({ type: 'HOP_DONE' }, { phase: 'awaitHop', pos: 1 });
    step({ type: 'HOP', player: p2 }, { phase: 'hopping', pos: 2, hopsLeft: 0, hopsDone: 2 });
    step({ type: 'HOP_DONE' }, { phase: 'starAnnounce', starIndex: 0, hopsLeft: 0 });
    starStop(0);
    step({ type: 'TURN_PASSED' }, { phase: 'awaitGo', turn: 'p1', leader: 'p2', rollIndex: 1, hopsLeft: 0, hopsDone: 0 });

    // Roll 1: p1 rolls 3, takes the lead on the first hop, and is stopped by the star on 4: one hop is dropped.
    step({ type: 'GO', player: p1 }, { phase: 'rolling', hopsLeft: 3, leader: 'p2' });
    step({ type: 'ROLL_SHOWN' }, { phase: 'awaitHop', leader: 'p2' });
    step({ type: 'HOP', player: p1 }, { phase: 'hopping', pos: 3, hopsLeft: 2, leader: 'p1' });
    step({ type: 'HOP_DONE' }, { phase: 'awaitHop' });
    step({ type: 'HOP', player: p1 }, { phase: 'hopping', pos: 4, hopsLeft: 1, hopsDone: 2 });
    step({ type: 'HOP_DONE' }, { phase: 'starAnnounce', starIndex: 1, hopsLeft: 0, hopsDone: 2 });
    starStop(1);
    step({ type: 'TURN_PASSED' }, { phase: 'awaitGo', turn: 'p2', rollIndex: 2 });

    // Roll 2: p2 rolls 1, no star.
    step({ type: 'GO', player: p2 }, { phase: 'rolling', hopsLeft: 1 });
    step({ type: 'ROLL_SHOWN' }, { phase: 'awaitHop' });
    step({ type: 'HOP', player: p2 }, { phase: 'hopping', pos: 5, hopsLeft: 0, leader: 'p2' });
    step({ type: 'HOP_DONE' }, { phase: 'turnPass', starIndex: null, starsEarned: 2 });
    step({ type: 'TURN_PASSED' }, { phase: 'awaitGo', turn: 'p1', rollIndex: 3 });

    // Roll 3: p1 rolls 2 and is stopped on 6 by the first hop.
    step({ type: 'GO', player: p1 }, { hopsLeft: 2 });
    step({ type: 'ROLL_SHOWN' }, { phase: 'awaitHop' });
    step({ type: 'HOP', player: p1 }, { pos: 6, hopsLeft: 1, leader: 'p1' });
    step({ type: 'HOP_DONE' }, { phase: 'starAnnounce', starIndex: 2, hopsLeft: 0 });
    starStop(2);
    step({ type: 'TURN_PASSED' }, { phase: 'awaitGo', turn: 'p2', rollIndex: 4 });

    // Roll 4: p2 rolls 3, stopped on 8 after two.
    step({ type: 'GO', player: p2 }, { hopsLeft: 3 });
    step({ type: 'ROLL_SHOWN' }, {});
    step({ type: 'HOP', player: p2 }, { pos: 7 });
    step({ type: 'HOP_DONE' }, { phase: 'awaitHop' });
    step({ type: 'HOP', player: p2 }, { pos: 8 });
    step({ type: 'HOP_DONE' }, { phase: 'starAnnounce', starIndex: 3, hopsLeft: 0 });
    starStop(3);
    step({ type: 'TURN_PASSED' }, { turn: 'p1', rollIndex: 5 });

    // Roll 5: p1 rolls 2 and lands on the shared star.
    step({ type: 'GO', player: p1 }, { hopsLeft: 2 });
    step({ type: 'ROLL_SHOWN' }, {});
    step({ type: 'HOP', player: p1 }, { pos: 9 });
    step({ type: 'HOP_DONE' }, { phase: 'awaitHop' });
    step({ type: 'HOP', player: p1 }, { pos: 10 });
    step({ type: 'HOP_DONE' }, { phase: 'starAnnounce', starIndex: 4 });
    starStop(4);
    step({ type: 'TURN_PASSED' }, { turn: 'p2', rollIndex: 6, starsEarned: 5 });

    // Roll 6: p2 rolls 1.
    step({ type: 'GO', player: p2 }, { hopsLeft: 1 });
    step({ type: 'ROLL_SHOWN' }, {});
    step({ type: 'HOP', player: p2 }, { pos: 11 });
    step({ type: 'HOP_DONE' }, { phase: 'turnPass' });
    step({ type: 'TURN_PASSED' }, { turn: 'p1', rollIndex: 7 });

    // Roll 7: p1 rolls 4 but home is one hop away: three hops are dropped.
    step({ type: 'GO', player: p1 }, { hopsLeft: 4 });
    step({ type: 'ROLL_SHOWN' }, {});
    step({ type: 'HOP', player: p1 }, { pos: 12, hopsLeft: 3, leader: 'p1' });
    step({ type: 'HOP_DONE' }, { phase: 'arriveGarage', hopsLeft: 0, pos: 12, starsEarned: 5 });

    step({ type: 'ARRIVE_STEP_DONE' }, { phase: 'arriveStable' });
    step({ type: 'ARRIVE_STEP_DONE' }, { phase: 'arriveStars' });
    step({ type: 'ARRIVE_STEP_DONE' }, { phase: 'keepsake' });
    step({ type: 'KEEPSAKE_DONE' }, { phase: 'rest', pos: 12, starsEarned: 5 });
    expect(s.trip).toBe(plan);
    step({ type: 'REST_DONE' }, { phase: 'title', trip: null });
    expect(s).toEqual(initialState());
  });

  it('agrees with simulate()', () => {
    const { states } = playThrough(plan);
    expect(stopsOf(states)).toEqual(simulate(plan).stops);
  });

  it('never mutates a state or the plan', () => {
    const frozen = deepFreeze(handPlan());
    let s = deepFreeze(startTrip(frozen));
    while (s.phase !== 'title') {
      // Throw everything at the frozen state first, then move on.
      for (const ev of everyEvent(frozen)) deepFreeze(reduce(s, ev));
      s = deepFreeze(reduce(s, nextEvent(s)));
    }
  });
});

describe('every event in every phase', () => {
  const plan = makePlan({ seed: 3 });
  const { states } = playThrough(plan);
  const titleStates: Array<[string, GameState]> = [
    ['title, nobody buckled', initialState()],
    ['title, p1 buckled', reduce(initialState(), buckle('p1', 0))],
    ['title, p2 buckled', reduce(initialState(), buckle('p2', 0))],
    ['title, ready', readyFor(plan)],
    ['title, ready solo', readyFor({ ...plan, solo: 'p2' })],
  ];
  const tripStates: Array<[string, GameState]> = PHASES.filter((p) => p !== 'title').map((phase) => {
    const found = states.find((s) => s.phase === phase);
    if (!found) throw new Error(`the trip never passed through '${phase}'`);
    return [phase, found];
  });
  const events = [...everyEvent(plan), { type: 'REST_DONE' } as GameEvent];

  it('the sample trip passes through every phase', () => {
    expect(new Set(states.map((s) => s.phase)).size).toBe(14);
  });

  for (const [label, state] of [...titleStates, ...tripStates]) {
    it(`${label}: only the right events do anything`, () => {
      let accepted = 0;
      for (const ev of events) {
        const next = reduce(state, ev);
        if (shouldAccept(state, ev)) {
          accepted++;
          expect(next, `${ev.type} should be accepted`).not.toBe(state);
          expect(LEADS_TO[state.phase], `${ev.type} led to ${next.phase}`).toContain(next.phase);
        } else {
          expect(next, `${ev.type} should be ignored`).toBe(state);
        }
      }
      expect(accepted).toBeGreaterThan(0);
    });

    it(`${label}: RESET returns to a fresh title`, () => {
      expect(reduce(state, { type: 'RESET' })).toEqual(initialState());
    });

    it(`${label}: unknown and broken events are ignored`, () => {
      for (const junk of [{ type: 'NOPE' }, {}, null, undefined, { type: 42 }, 'GO']) {
        expect(reduce(state, junk as unknown as GameEvent)).toBe(state);
      }
    });
  }

  it('every state of several whole trips ignores everything but its own event', () => {
    for (let seed = 0; seed < 25; seed++) {
      const p = makePlan({ seed, style: STYLES[seed % 3], solo: RIDERS[seed % 3][1], firstRoller: PLAYER_IDS[seed % 2] });
      const all = everyEvent(p);
      for (const state of playThrough(p).states) {
        for (const ev of all) {
          const next = reduce(state, ev);
          if (shouldAccept(state, ev)) expect(next).not.toBe(state);
          else expect(next).toBe(state);
        }
      }
    }
  });
});

describe('turns', () => {
  const plan = handPlan();

  it('GO by the wrong player is ignored', () => {
    const s = playToPhase(startTrip(plan), 'awaitGo');
    expect(s.turn).toBe('p2');
    expect(reduce(s, { type: 'GO', player: 'p1' })).toBe(s);
    expect(reduce(s, { type: 'GO', player: 'p2' }).phase).toBe('rolling');
  });

  it('HOP by the wrong player is ignored', () => {
    const s = playToPhase(startTrip(plan), 'awaitHop');
    expect(reduce(s, { type: 'HOP', player: 'p1' })).toBe(s);
  });

  it('HOP while hopping, or while the roll is still being shown, is ignored', () => {
    const rolling = playToPhase(startTrip(plan), 'rolling');
    expect(reduce(rolling, { type: 'HOP', player: 'p2' })).toBe(rolling);
    const hopping = playToPhase(rolling, 'hopping');
    expect(reduce(hopping, { type: 'HOP', player: 'p2' })).toBe(hopping);
    expect(reduce(hopping, { type: 'GO', player: 'p2' })).toBe(hopping);
  });

  it('HOP with no hops left is ignored', () => {
    const s = { ...playToPhase(startTrip(plan), 'awaitHop'), hopsLeft: 0 };
    expect(reduce(s, { type: 'HOP', player: 'p2' })).toBe(s);
  });

  it('GO takes the hops from the current roll', () => {
    const { states } = playThrough(plan);
    for (const s of states.filter((x) => x.phase === 'rolling')) {
      expect(s.hopsLeft).toBe(plan.rolls[s.rollIndex].value);
      expect(s.hopsDone).toBe(0);
    }
  });

  it('the leader changes on the first hop of a turn, not before', () => {
    let s = playUntil(startTrip(plan), (x) => x.phase === 'awaitGo' && x.rollIndex === 1);
    expect(s).toMatchObject({ turn: 'p1', leader: 'p2' });
    s = reduce(s, { type: 'GO', player: 'p1' });
    expect(s.leader).toBe('p2');
    s = reduce(s, { type: 'ROLL_SHOWN' });
    expect(s.leader).toBe('p2');
    s = reduce(s, { type: 'HOP', player: 'p1' });
    expect(s.leader).toBe('p1');
  });

  it('through whole trips the leader is the last player who hopped', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { states } = playThrough(makePlan({ seed }));
      for (let i = 1; i < states.length; i++) {
        const [a, b] = [states[i - 1], states[i]];
        if (b.pos > a.pos) expect(b.leader).toBe(b.turn);
        else expect(b.leader).toBe(a.leader);
      }
    }
  });

  it('turns alternate strictly, whatever happens at the stars', () => {
    for (let seed = 0; seed < 30; seed++) {
      const p = makePlan({ seed, firstRoller: PLAYER_IDS[seed % 2] });
      for (const s of playThrough(p).states) {
        expect(s.turn).toBe(s.rollIndex % 2 === 0 ? p.firstRoller : other(p.firstRoller));
      }
    }
  });

  it('stopping at a star mid-roll drops the leftover hops and does not change who is next', () => {
    // p2 rolls 3 with a star two spaces ahead.
    const p = handPlan({ rolls: [roll('p2', 3), roll('p1', 2), ...handPlan().rolls.slice(2)] });
    let s = playToPhase(startTrip(p), 'starAnnounce');
    expect(s).toMatchObject({ pos: 2, hopsLeft: 0, hopsDone: 2, turn: 'p2', starIndex: 0 });
    s = playToPhase(s, 'turnPass');
    expect(s).toMatchObject({ pos: 2, hopsLeft: 0, turn: 'p2', starsEarned: 1 });
    // No way to use the dropped hop.
    expect(reduce(s, { type: 'HOP', player: 'p2' })).toBe(s);
    s = reduce(s, { type: 'TURN_PASSED' });
    expect(s).toMatchObject({ phase: 'awaitGo', turn: 'p1', rollIndex: 1, pos: 2 });
    expect(reduce(s, { type: 'GO', player: 'p2' })).toBe(s);
  });

  it('a star the convoy has already earned does not stop it again', () => {
    const { states } = playThrough(handPlan());
    const stopsAtStars = states.filter((s) => s.phase === 'starAnnounce').map((s) => s.pos);
    expect(stopsAtStars).toEqual([2, 4, 6, 8, 10]);
  });

  it('only the next unearned star stops the convoy', () => {
    // A (badly made) plan whose second star lies before its first: it is simply passed.
    const p = handPlan({ stars: [star(4), star(2), star(6), star(8), star(10)], rolls: [roll('p2', 3), roll('p1', 4)] });
    const s = playToPhase(startTrip(p), 'turnPass');
    expect(s).toMatchObject({ pos: 3, starsEarned: 0 });
  });

  it('arriving home drops the leftover hops', () => {
    const s = playToPhase(startTrip(handPlan()), 'arriveGarage');
    expect(s).toMatchObject({ pos: 12, hopsLeft: 0, hopsDone: 1, rollIndex: 7 });
    expect(reduce(s, { type: 'HOP', player: s.turn })).toBe(s);
    expect(reduce(s, { type: 'TURN_PASSED' })).toBe(s);
  });
});

describe('mashing', () => {
  it('a storm of GO and HOP between proper events never skips a turn or moves too far', () => {
    for (let seed = 0; seed < 40; seed++) {
      const plan = makePlan({ seed, solo: RIDERS[seed % 3][1] });
      const storm: GameEvent[] = [];
      for (let i = 0; i < 5; i++) for (const player of PLAYER_IDS) storm.push({ type: 'GO', player }, { type: 'HOP', player });

      let s = startTrip(plan);
      const turns: PlayerId[] = [];
      const startOfRoll: number[] = [0];
      while (s.phase !== 'rest') {
        const before = s;
        for (const ev of storm) s = reduce(s, ev);
        // Whatever the storm did, it did at most what one proper tap would have done.
        if (s !== before) {
          expect(['awaitGo', 'awaitHop']).toContain(before.phase);
          expect(s).toEqual(reduce(before, nextEvent(before)));
          expect(s.pos - before.pos).toBeLessThanOrEqual(1);
        } else {
          s = reduce(s, nextEvent(s));
        }
        if (s.phase === 'rolling' && turns.length === s.rollIndex) turns.push(s.turn);
        if (s.phase === 'awaitGo') startOfRoll[s.rollIndex] = s.pos;
        expect(s.pos - startOfRoll[s.rollIndex]).toBeLessThanOrEqual(plan.rolls[s.rollIndex].value);
      }
      expect(turns).toEqual(plan.rolls.map((r) => r.player));
      expect(s.pos).toBe(plan.spaces);
      expect(s.starsEarned).toBe(6);
    }
  });

  it('repeating every proper event ten times changes nothing', () => {
    const plan = makePlan({ seed: 8 });
    const { states } = playThrough(plan);
    let s = startTrip(plan);
    let i = 0;
    while (s.phase !== 'rest') {
      const ev = nextEvent(s);
      s = reduce(s, ev);
      i++;
      expect(s).toEqual(states[i]);
      // GO and HOP are the only events that are valid again in a later phase of the same turn.
      if (ev.type !== 'HOP' && ev.type !== 'ARRIVE_STEP_DONE') {
        for (let n = 0; n < 10; n++) expect(reduce(s, ev)).toBe(s);
      }
    }
  });

  it('HOP repeated in awaitHop moves exactly one space until the hop is done', () => {
    let s = playToPhase(startTrip(handPlan()), 'awaitHop');
    const hop: GameEvent = { type: 'HOP', player: 'p2' };
    const after = run(s, hop, hop, hop, hop, hop, hop);
    expect(after).toMatchObject({ pos: 1, hopsLeft: 1, phase: 'hopping' });
    s = after;
  });
});

describe('stars', () => {
  it('are earned in order and all six before home, on every kind of trip', () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const [, solo] of RIDERS) {
        const plan = makePlan({ seed, solo, style: STYLES[seed % 3] });
        const { states } = playThrough(plan);
        const announced = states.filter((s) => s.phase === 'starAnnounce');
        expect(announced.map((s) => s.starIndex)).toEqual([0, 1, 2, 3, 4, 5]);
        expect(announced.map((s) => s.pos)).toEqual(plan.stars.map((st) => st.space));
        const home = states.find((s) => s.phase === 'arriveGarage')!;
        expect(home.starsEarned).toBe(6);
        expect(home.pos).toBe(plan.spaces);
        expect(home.rollIndex).toBe(plan.rolls.length - 1);
        expect(stopsOf(states)).toEqual(simulate(plan).stops);
        // starIndex is set exactly during the three star phases.
        for (const s of states) {
          const atStar = s.phase === 'starAnnounce' || s.phase === 'activity' || s.phase === 'starAward';
          expect(s.starIndex).toBe(atStar ? s.starsEarned : null);
        }
      }
    }
  });

  it('the star is awarded whether or not help was needed', () => {
    for (const assisted of [true, false]) {
      let s = playToPhase(startTrip(handPlan()), 'activity');
      s = reduce(s, { type: 'ACTIVITY_DONE', assisted });
      expect(s).toMatchObject({ phase: 'starAward', lastAssisted: assisted, starsEarned: 0 });
      s = reduce(s, { type: 'STAR_AWARDED' });
      expect(s).toMatchObject({ phase: 'turnPass', starsEarned: 1, lastAssisted: assisted });
    }
  });

  it('nextStar and starOwner follow the plan', () => {
    const plan = handPlan();
    expect(nextStar(initialState())).toBeNull();
    let s = startTrip(plan);
    expect(nextStar(s)).toBe(plan.stars[0]);
    s = playUntil(s, (x) => x.starsEarned === 3);
    expect(nextStar(s)).toBe(plan.stars[3]);
    s = playUntil(s, (x) => x.starsEarned === 5);
    expect(nextStar(s)).toBeNull();
    expect([0, 1, 2, 3, 4].map((i) => starOwner(s, i))).toEqual(['p2', 'p1', 'p2', 'p1', 'both']);
  });

  it('starOwner before a trip: the usual order, or the rider once one player is chosen', () => {
    expect([0, 1, 2, 3, 4, 5].map((i) => starOwner(initialState(), i))).toEqual(['p2', 'p1', 'p2', 'p1', 'both', 'both']);
    const solo = run(initialState(), choose('p1'));
    expect([0, 1, 2, 3, 4, 5].map((i) => starOwner(solo, i))).toEqual(['p1', 'p1', 'p1', 'p1', 'p1', 'p1']);
    expect(starOwner(initialState(), 9)).toBe('both');
  });
});

describe('solo rides', () => {
  it('isCompany is true only for the friend who rides along', () => {
    expect(isCompany(initialState(), 'p1')).toBe(false);
    expect(isCompany(initialState(), 'p2')).toBe(false);
    const normal = startTrip(makePlan());
    expect(PLAYER_IDS.map((p) => isCompany(normal, p))).toEqual([false, false]);
    for (const rider of PLAYER_IDS) {
      const s = startTrip(makePlan({ solo: rider }));
      expect(isCompany(s, rider)).toBe(false);
      expect(isCompany(s, other(rider))).toBe(true);
      const ready = readyFor(makePlan({ solo: rider }));
      expect(ready.ready).toEqual({ solo: rider });
      expect(isCompany(ready, other(rider))).toBe(true);
    }
  });

  it("the trip's own solo flag wins over how the title was left", () => {
    // Both buckled, but the plan handed in is a solo plan.
    const s = reduce(readyFor(makePlan()), { type: 'START', plan: makePlan({ solo: 'p2' }) });
    expect(isCompany(s, 'p1')).toBe(true);
  });

  it('every roll, every hop and every star is the rider\'s, whoever the plan says goes first', () => {
    for (const rider of PLAYER_IDS) {
      for (let seed = 0; seed < 30; seed++) {
        const plan = makePlan({ seed, solo: rider, firstRoller: other(rider), style: STYLES[seed % 3] });
        const { states, events } = playThrough(plan);
        expect(new Set(states.map((s) => s.turn))).toEqual(new Set([rider]));
        expect(new Set(states.map((s) => s.leader))).toEqual(new Set([rider]));
        for (const ev of events) if (ev.type === 'GO' || ev.type === 'HOP') expect(ev.player).toBe(rider);
        expect(plan.stars.map((st) => st.owner)).toEqual([rider, rider, rider, rider, rider, rider]);
      }
    }
  });

  it('the friend can neither roll nor hop', () => {
    const go = playToPhase(startTrip(makePlan({ solo: 'p1' })), 'awaitGo');
    expect(reduce(go, { type: 'GO', player: 'p2' })).toBe(go);
    const hop = playToPhase(go, 'awaitHop');
    expect(reduce(hop, { type: 'HOP', player: 'p2' })).toBe(hop);
  });
});

describe('decor', () => {
  const atActivity = (): GameState => playToPhase(startTrip(handPlan()), 'activity');
  const done = (s: GameState, decor?: Partial<TripDecor>): GameState => reduce(s, { type: 'ACTIVITY_DONE', assisted: false, decor });

  it('no decor leaves the decor object alone', () => {
    const s = atActivity();
    expect(done(s).decor).toBe(s.decor);
    expect(done(s, {}).decor).toEqual(defaultDecor());
  });

  it('top-level fields are laid over', () => {
    const s = done(atActivity(), { truckShiny: true, flagHillAt: 2 });
    expect(s.decor).toEqual({ ...defaultDecor(), truckShiny: true, flagHillAt: 2 });
  });

  it('the unicorn merges field by field, across activities', () => {
    let s = done(atActivity(), { unicorn: { mane: 'aqua' } as TripDecor['unicorn'] });
    expect(s.decor.unicorn).toEqual({ mane: 'aqua', crown: null, sticker: null });
    s = playToPhase(s, 'activity');
    s = done(s, { unicorn: { crown: 'stars' } as TripDecor['unicorn'], rainbow: ['#f00', '#0f0'], rainbowAt: 4 });
    expect(s.decor).toEqual({
      unicorn: { mane: 'aqua', crown: 'stars', sticker: null },
      rainbow: ['#f00', '#0f0'],
      rainbowAt: 4,
      flagHillAt: null,
      truckShiny: false,
    });
    s = playToPhase(s, 'activity');
    s = done(s, { unicorn: { mane: 'gold', crown: null, sticker: 'moon' } });
    expect(s.decor.unicorn).toEqual({ mane: 'gold', crown: null, sticker: 'moon' });
    expect(s.decor.rainbow).toEqual(['#f00', '#0f0']);
  });

  it('undefined fields change nothing; unknown fields are dropped', () => {
    const first = done(atActivity(), { truckShiny: true });
    const s = done(playToPhase(first, 'activity'), { truckShiny: undefined, glitter: 9 } as unknown as Partial<TripDecor>);
    expect(s.decor).toEqual({ ...defaultDecor(), truckShiny: true });
  });

  it('never mutates the old decor or the patch', () => {
    const s = deepFreeze(atActivity());
    const patch = deepFreeze({ unicorn: { mane: 'pink', crown: null, sticker: null }, truckShiny: true } as Partial<TripDecor>);
    const next = done(s, patch);
    expect(next.decor.unicorn).not.toBe(patch.unicorn);
    expect(s.decor).toEqual(defaultDecor());
  });

  it('decor lasts to the end of the trip and is gone at the next title', () => {
    let s = done(atActivity(), { truckShiny: true });
    s = playToPhase(s, 'rest');
    expect(s.decor.truckShiny).toBe(true);
    expect(reduce(s, { type: 'REST_DONE' }).decor).toEqual(defaultDecor());
  });
});

describe('currentRoll and progress', () => {
  it('is null without a trip and the planned roll during one', () => {
    expect(currentRoll(initialState())).toBeNull();
    const plan = handPlan();
    for (const s of playThrough(plan).states) expect(currentRoll(s)).toBe(plan.rolls[s.rollIndex]);
  });

  it('beyond the plan it derives a legal roll from the seed and index, for ever', () => {
    const plan = handPlan({ rolls: [roll('p2', 1)] });
    const base = playToPhase(startTrip(plan), 'awaitGo');
    for (let rollIndex = 1; rollIndex < 300; rollIndex++) {
      const turn = rollIndex % 2 === 0 ? 'p2' : 'p1';
      const s: GameState = { ...base, rollIndex, turn };
      const r = currentRoll(s)!;
      expect(r).not.toBeNull();
      expect(r).toEqual(currentRoll(viaJson(s)));
      expect(r.player).toBe(turn);
      expect(turn === 'p1' ? [2, 3, 4] : [1, 2, 3]).toContain(r.value);
      if (turn === 'p1') expect(r.parts![0] + r.parts![1]).toBe(r.value);
      else expect(r.parts).toBeUndefined();
    }
    expect(new Set([1, 3, 5, 7, 9, 11, 13, 15].map((i) => currentRoll({ ...base, rollIndex: i })!.value)).size).toBeGreaterThan(1);
    expect(currentRoll({ ...base, rollIndex: 5, trip: { ...plan, seed: 1 } })).toEqual(currentRoll({ ...base, rollIndex: 5, trip: { ...plan, seed: 1 } }));
  });

  it('a plan with too few rolls still gets everybody home', () => {
    const plan = handPlan({ rolls: [roll('p2', 1)] });
    const end = playToPhase(startTrip(plan), 'rest');
    expect(end).toMatchObject({ pos: 12, starsEarned: 5 });
    expect(end.rollIndex).toBeGreaterThan(0);
  });

  it('progressFraction runs from 0 to 1', () => {
    expect(progressFraction(initialState())).toBe(0);
    const plan = handPlan();
    const { states } = playThrough(plan);
    expect(progressFraction(states[0])).toBe(0);
    for (const s of states) expect(progressFraction(s)).toBeCloseTo(s.pos / plan.spaces, 10);
    expect(progressFraction(states[states.length - 1])).toBe(1);
    expect(progressFraction({ ...states[0], pos: 99 })).toBe(1);
  });
});

describe('JSON round trip', () => {
  it('a saved and reloaded state behaves exactly like the original at every step', () => {
    for (let seed = 0; seed < 20; seed++) {
      const plan = makePlan({ seed, solo: RIDERS[seed % 3][1], style: STYLES[seed % 3] });
      const all = everyEvent(plan);
      let live = readyFor(plan);
      let saved = viaJson(live);
      const startEv: GameEvent = { type: 'START', plan };
      live = reduce(live, startEv);
      saved = viaJson(reduce(saved, viaJson(startEv)));
      expect(saved).toEqual(live);
      while (live.phase !== 'title') {
        for (const ev of all) {
          const a = reduce(live, ev);
          const b = reduce(saved, ev);
          expect(b).toEqual(a);
          expect(b === saved).toBe(a === live);
        }
        expect(currentRoll(saved)).toEqual(currentRoll(live));
        expect(nextStar(saved)).toEqual(nextStar(live));
        const ev = nextEvent(live);
        live = reduce(live, ev);
        saved = viaJson(reduce(saved, viaJson(ev)));
        expect(saved).toEqual(live);
      }
    }
  });

  it('the title states round-trip too', () => {
    for (const s of [initialState(), reduce(reduce(initialState(), choose('both')), buckle('p1', 3)), readyFor(handPlan())]) {
      expect(viaJson(s)).toEqual(s);
      expect(reduce(viaJson(s), buckle('p2', 9))).toEqual(reduce(s, buckle('p2', 9)));
    }
  });
});

describe('phase flow', () => {
  it('only ever moves along the arrows in PLAN.md', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const { states } = playThrough(makePlan({ seed }));
      for (let i = 1; i < states.length; i++) {
        const [a, b]: Phase[] = [states[i - 1].phase, states[i].phase];
        expect(LEADS_TO[a]).toContain(b);
        seen.add(`${a}>${b}`);
      }
    }
    // Every arrow out of 'hopping' is actually taken.
    for (const to of LEADS_TO.hopping) expect(seen).toContain(`hopping>${to}`);
  });
});
