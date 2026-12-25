import { describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng';
import type { GameState, Phase, PlayerId, SavedSession, TripPlan } from '../../src/core/types';
import { LEFT_WINDOW_MS, PHASES, RESUME_WINDOW_MS, initialState, planRolls, reduce, resumeOrFresh } from '../../src/engine';
import { PLAYER_IDS, RIDERS, STYLES, deepFreeze, everyEvent, handPlan, makePlan, nextEvent, playThrough, playToPhase, readyFor, star, startTrip, viaJson } from './helpers';

const NOW = 1_800_000_000_000;
const save = (state: GameState, savedAt = NOW): SavedSession => ({ state, savedAt });
/** Phases that only last as long as an animation: a cold start never lands in one. */
const TRANSIENT: Phase[] = ['rolling', 'hopping', 'starAward', 'turnPass'];

/** What the brief says a resumed state should be, written out with the reducer. */
function settled(state: GameState): GameState {
  let s = state;
  if (s.phase === 'rolling') return reduce(s, { type: 'ROLL_SHOWN' });
  if (s.phase === 'hopping') s = reduce(s, { type: 'HOP_DONE' });
  if (s.phase === 'starAward') s = reduce(s, { type: 'STAR_AWARDED' });
  if (s.phase === 'turnPass') s = reduce(s, { type: 'TURN_PASSED' });
  return s;
}

const plan = makePlan({ seed: 4 });
const { states } = playThrough(plan);
const inPhase = (phase: Phase): GameState => {
  const found = states.find((s) => s.phase === phase);
  if (!found) throw new Error(`no state in '${phase}'`);
  return found;
};

describe('resume: every phase', () => {
  it('the title never resumes', () => {
    expect(resumeOrFresh(save(initialState()), NOW)).toEqual(initialState());
    expect(resumeOrFresh(save(readyFor(plan)), NOW)).toEqual(initialState());
    expect(resumeOrFresh(save({ ...inPhase('awaitGo'), phase: 'title' }), NOW)).toEqual(initialState());
  });

  for (const phase of PHASES.filter((p) => p !== 'title' && !TRANSIENT.includes(p))) {
    it(`'${phase}' resumes exactly as saved`, () => {
      const state = inPhase(phase);
      const back = resumeOrFresh(viaJson(save(state)), NOW + 1000);
      expect(back).toEqual(state);
      expect(back.phase).toBe(phase);
    });
  }

  it("'rolling' resumes waiting for the first hop, the roll intact", () => {
    const state = inPhase('rolling');
    const back = resumeOrFresh(viaJson(save(state)), NOW);
    expect(back).toEqual({ ...state, phase: 'awaitHop' });
    expect(back.hopsLeft).toBe(plan.rolls[state.rollIndex].value);
  });

  it("'hopping' resumes as if the hop had finished: on to the next hop", () => {
    const state = states.find((s, i) => s.phase === 'hopping' && states[i + 1].phase === 'awaitHop')!;
    expect(resumeOrFresh(viaJson(save(state)), NOW)).toEqual({ ...state, phase: 'awaitHop' });
  });

  it("'hopping' on the last hop resumes with the turn passed", () => {
    const state = states.find((s, i) => s.phase === 'hopping' && states[i + 1].phase === 'turnPass')!;
    const back = resumeOrFresh(viaJson(save(state)), NOW);
    expect(back).toMatchObject({ phase: 'awaitGo', pos: state.pos, rollIndex: state.rollIndex + 1, hopsLeft: 0, hopsDone: 0 });
    expect(back.turn).not.toBe(state.turn);
  });

  it("'hopping' onto a star resumes at the star's announcement", () => {
    const state = states.find((s, i) => s.phase === 'hopping' && states[i + 1].phase === 'starAnnounce')!;
    const back = resumeOrFresh(viaJson(save(state)), NOW);
    expect(back).toMatchObject({ phase: 'starAnnounce', starIndex: state.starsEarned, hopsLeft: 0, turn: state.turn });
  });

  it("'hopping' onto home resumes at the arrival", () => {
    const state = states.find((s, i) => s.phase === 'hopping' && states[i + 1].phase === 'arriveGarage')!;
    expect(resumeOrFresh(viaJson(save(state)), NOW)).toMatchObject({ phase: 'arriveGarage', pos: plan.spaces, hopsLeft: 0 });
  });

  it("'starAward' resumes with the star earned and the turn passed", () => {
    const state = inPhase('starAward');
    const back = resumeOrFresh(viaJson(save(state)), NOW);
    expect(back).toMatchObject({ phase: 'awaitGo', starsEarned: state.starsEarned + 1, starIndex: null, rollIndex: state.rollIndex + 1 });
    expect(back.turn).not.toBe(state.turn);
    expect(back.lastAssisted).toBe(state.lastAssisted);
  });

  it("'turnPass' resumes with the turn passed, once", () => {
    const state = inPhase('turnPass');
    const back = resumeOrFresh(viaJson(save(state)), NOW);
    expect(back).toMatchObject({ phase: 'awaitGo', rollIndex: state.rollIndex + 1, pos: state.pos });
    expect(back.turn).not.toBe(state.turn);
  });

  it('an open activity resumes as the same activity (it restarts from its beginning)', () => {
    const state = inPhase('activity');
    expect(resumeOrFresh(save(state), NOW)).toMatchObject({ phase: 'activity', starIndex: state.starIndex, starsEarned: state.starsEarned });
  });

  it('every state of many whole trips resumes, settled as specified, never in a transient phase', () => {
    for (let seed = 0; seed < 150; seed++) {
      const p = makePlan({ seed, style: STYLES[seed % 3], solo: RIDERS[seed % 3][1], firstRoller: PLAYER_IDS[seed % 2], weekend: seed % 5 === 0 });
      let decorated = false;
      let s = startTrip(p);
      while (s.phase !== 'title') {
        const back = resumeOrFresh(viaJson(save(s)), NOW + 60_000);
        expect(back).toEqual(settled(s));
        expect(TRANSIENT).not.toContain(back.phase);
        expect(back.phase).not.toBe('title');
        // Resuming a resumed state changes nothing more.
        expect(resumeOrFresh(save(back), NOW)).toEqual(back);
        let ev = nextEvent(s, seed % 2 === 0);
        if (ev.type === 'ACTIVITY_DONE' && !decorated) {
          ev = { ...ev, decor: { unicorn: { mane: 'rainbow', crown: 'gold', sticker: null }, rainbow: ['#fab', '#abf'], rainbowAt: s.pos, flagHillAt: s.pos, truckShiny: true } };
          decorated = true;
        }
        s = reduce(s, ev);
      }
    }
  });

  it('a resumed trip plays on to the same end as one that was never interrupted', () => {
    for (let seed = 0; seed < 30; seed++) {
      const p = makePlan({ seed });
      const straight = playThrough(p).states;
      const end = straight[straight.length - 1];
      for (let cut = 0; cut < straight.length; cut += 7) {
        const back = resumeOrFresh(viaJson(save(straight[cut])), NOW);
        expect(playToPhase(back, 'rest')).toEqual(end);
      }
    }
  });

  it('does not mutate the saved session', () => {
    for (const s of states) {
      const session = deepFreeze(viaJson(save(s)));
      expect(() => resumeOrFresh(session, NOW)).not.toThrow();
    }
  });

  it('a resumed state takes events like any other', () => {
    const back = resumeOrFresh(viaJson(save(inPhase('awaitGo'))), NOW);
    for (const ev of everyEvent(plan)) {
      expect(reduce(back, ev)).toEqual(reduce(inPhase('awaitGo'), ev));
    }
  });
});

describe('resume: the 30 minute window', () => {
  const state = inPhase('awaitHop');
  it('is 30 minutes', () => expect(RESUME_WINDOW_MS).toBe(1_800_000));
  it('just under 30 minutes resumes', () => {
    expect(resumeOrFresh(save(state), NOW + RESUME_WINDOW_MS - 1)).toEqual(state);
  });
  it('exactly 30 minutes still resumes', () => {
    expect(resumeOrFresh(save(state), NOW + RESUME_WINDOW_MS)).toEqual(state);
  });
  it('just over 30 minutes starts fresh', () => {
    expect(resumeOrFresh(save(state), NOW + RESUME_WINDOW_MS + 1)).toEqual(initialState());
  });
  it('a day later starts fresh', () => {
    expect(resumeOrFresh(save(state), NOW + 86_400_000)).toEqual(initialState());
  });
  it('the same instant resumes', () => {
    expect(resumeOrFresh(save(state), NOW)).toEqual(state);
  });
  it('a save from the future (the clock was set back) resumes', () => {
    expect(resumeOrFresh(save(state), NOW - 5 * 60_000)).toEqual(state);
  });
  it('every phase starts fresh once it is too old', () => {
    for (const s of states) expect(resumeOrFresh(save(s), NOW + RESUME_WINDOW_MS + 1)).toEqual(initialState());
  });
  it('a missing or broken time stamp starts fresh', () => {
    for (const savedAt of [undefined, null, NaN, Infinity, '12', {}]) {
      expect(resumeOrFresh({ state, savedAt } as unknown as SavedSession, NOW)).toEqual(initialState());
    }
    expect(resumeOrFresh(save(state), NaN)).toEqual(initialState());
  });
});

describe('resume: a trip left on purpose waits a day', () => {
  const left = save(inPhase('activity'));
  it('for as long as asked, and no longer', () => {
    expect(resumeOrFresh(left, NOW + LEFT_WINDOW_MS, LEFT_WINDOW_MS)).toEqual(left.state);
    expect(resumeOrFresh(left, NOW + LEFT_WINDOW_MS + 1, LEFT_WINDOW_MS)).toEqual(initialState());
    expect(resumeOrFresh(left, NOW + LEFT_WINDOW_MS)).toEqual(initialState());
  });
});

describe('resume: one-player trips saved before the rider took every turn', () => {
  /** The same trip the way the older version drew it: the friend's character makes every other roll. */
  const oldPlan = (seed: number, solo: PlayerId, firstRoller: PlayerId): TripPlan => {
    const now = makePlan({ seed, solo });
    const two = makePlan({ seed, solo: null, firstRoller });
    return { ...now, firstRoller, rolls: two.rolls };
  };
  /** The older reducer's turn order over the same plan. */
  const oldStates = (p: TripPlan): GameState[] => {
    const alternate = { ...p, solo: null };
    return playThrough(alternate).states.map((s) => {
      const { who: _who, ...rest } = { ...s, trip: p };
      return rest as GameState;
    });
  };

  it('every moment of them resumes at the same place, with the rider in every seat, and plays on to the end', () => {
    for (let seed = 0; seed < 12; seed++) {
      for (const solo of PLAYER_IDS) {
        for (const first of PLAYER_IDS) {
          const p = oldPlan(seed, solo, first);
          for (const s of oldStates(p)) {
            const back = resumeOrFresh(viaJson(save(s)), NOW);
            expect(back.phase).not.toBe('title');
            expect(back.pos).toBe(s.pos);
            expect(back.turn).toBe(solo);
            expect(back.trip!.rolls.every((r) => r.player === solo)).toBe(true);
            expect(back.starsEarned).toBe(s.phase === 'starAward' ? s.starsEarned + 1 : s.starsEarned);
            // It is a sound save itself, and it gets everybody home.
            expect(resumeOrFresh(viaJson(save(back)), NOW)).toEqual(back);
            expect(playToPhase(back, 'rest')).toMatchObject({ pos: p.spaces, starsEarned: 6 });
          }
        }
      }
    }
  });

  it('rolls that belong to nobody still give a fresh title', () => {
    const p = oldPlan(1, 'p1', 'p2');
    const s = oldStates(p)[1];
    const rolls = p.rolls.map((r, i) => (i === 3 ? { player: 'p2' as const, value: 3 } : r));
    expect(resumeOrFresh(save({ ...s, trip: { ...p, rolls } }), NOW)).toEqual(initialState());
  });
});

describe('resume: trips saved when there were five stops and one road', () => {
  /** Such a trip as it lies in an old save: five stars, a shorter road, no word of a place. */
  const oldPlan = (solo: PlayerId | null): TripPlan => {
    const at = [4, 8, 13, 17, 20];
    const owners = solo ? [solo, solo, solo, solo, solo] : (['p2', 'p1', 'p2', 'p1', 'both'] as const);
    const ids = ['car-wash', 'print-shop', 'workbench', 'sound-gems', 'breath'];
    const stars = at.map((space, i) => star(space, owners[i], ids[i], i === 4 ? 'both' : 'delight'));
    const rolls = planRolls({ spaces: 22, stars }, solo ?? 'p2', makeRng(8), 200, solo);
    return handPlan({ spaces: 22, stars, rolls, solo, firstRoller: solo ?? 'p2' });
  };
  const asSaved = (s: GameState): SavedSession => {
    const old = viaJson(save(s)) as unknown as { state: { trip: Record<string, unknown>; place?: unknown } };
    delete old.state.trip.place;
    delete old.state.place;
    return old as unknown as SavedSession;
  };

  it('load at every moment, in the valley, and finish with their five stars', () => {
    for (const [, solo] of RIDERS) {
      const p = oldPlan(solo);
      for (const s of playThrough(p).states) {
        const back = resumeOrFresh(asSaved(s), NOW);
        expect(back).toEqual(settled(s));
        expect(back.trip!.place).toBe('valley');
        expect(playToPhase(back, 'rest')).toMatchObject({ pos: 22, starsEarned: 5 });
      }
    }
  });

  it('a road that never was one of ours does not', () => {
    const p = oldPlan(null);
    const s = playToPhase(startTrip(p), 'awaitGo');
    for (const trip of [{ ...p, spaces: 27 }, { ...p, stars: p.stars.slice(0, 4) }]) expect(resumeOrFresh(save({ ...s, trip }), NOW)).toEqual(initialState());
  });
});

describe('resume: damaged saves give a fresh title', () => {
  const good = inPhase('awaitHop');
  const fresh = (state: unknown): void => {
    expect(resumeOrFresh({ state, savedAt: NOW } as SavedSession, NOW)).toEqual(initialState());
  };

  it('the good state really does resume (so the cases below fail for the reason given)', () => {
    expect(resumeOrFresh(save(good), NOW)).toEqual(good);
  });

  it('no save at all', () => {
    expect(resumeOrFresh(null, NOW)).toEqual(initialState());
    expect(resumeOrFresh(undefined as unknown as null, NOW)).toEqual(initialState());
  });

  it('things that are not a session', () => {
    for (const junk of ['{}', 42, true, [], {}, { state: null, savedAt: NOW }, { savedAt: NOW }]) {
      expect(resumeOrFresh(junk as unknown as SavedSession, NOW)).toEqual(initialState());
    }
  });

  it('a wrong version', () => {
    fresh({ ...good, v: 2 });
    fresh({ ...good, v: '1' });
    const { v: _v, ...noVersion } = good;
    fresh(noVersion);
  });

  it('an unknown phase', () => {
    fresh({ ...good, phase: 'flying' });
    fresh({ ...good, phase: undefined });
  });

  it('a missing or broken trip', () => {
    fresh({ ...good, trip: null });
    fresh({ ...good, trip: {} });
    fresh({ ...good, trip: { ...plan, spaces: 5 } });
    fresh({ ...good, trip: { ...plan, spaces: 400 } });
    fresh({ ...good, trip: { ...plan, stars: plan.stars.slice(0, 4) } });
    fresh({ ...good, trip: { ...plan, stars: [...plan.stars].reverse() } });
    fresh({ ...good, trip: { ...plan, stars: plan.stars.map((s) => ({ ...s, space: 'x' })) } });
    fresh({ ...good, trip: { ...plan, stars: plan.stars.map((s, i) => (i === 5 ? { ...s, space: plan.spaces } : s)) } });
    fresh({ ...good, trip: { ...plan, rolls: 'none' } });
    fresh({ ...good, trip: { ...plan, rolls: plan.rolls.map((r) => ({ ...r, value: 9 })) } });
    fresh({ ...good, trip: { ...plan, rolls: plan.rolls.map((r) => ({ ...r, player: 'p1' })) } });
    fresh({ ...good, trip: { ...plan, rolls: plan.rolls.map((r) => (r.parts ? { ...r, parts: [0, r.value] } : r)) } });
    fresh({ ...good, trip: { ...plan, rolls: plan.rolls.map(({ parts: _p, ...r }) => r) } });
    fresh({ ...good, trip: { ...plan, firstRoller: 'p3' } });
    fresh({ ...good, trip: { ...plan, solo: 'nobody' } });
    fresh({ ...good, trip: { ...plan, start: 'moon' } });
    fresh({ ...good, trip: { ...plan, place: 'moon' } });
    fresh({ ...good, trip: { ...plan, style: 'wild' } });
    fresh({ ...good, trip: { ...plan, seed: 'abc' } });
  });

  it('each field missing in turn', () => {
    // `who` and `place` came later: older saves do not have them.
    for (const key of Object.keys(good).filter((k) => k !== 'who' && k !== 'place')) {
      const copy: Record<string, unknown> = { ...good };
      delete copy[key];
      fresh(copy);
    }
  });

  it('fields of the wrong type', () => {
    fresh({ ...good, pos: '3' });
    fresh({ ...good, pos: -1 });
    fresh({ ...good, pos: 2.5 });
    fresh({ ...good, pos: null });
    fresh({ ...good, hopsLeft: -1 });
    fresh({ ...good, hopsDone: NaN });
    fresh({ ...good, rollIndex: -1 });
    fresh({ ...good, starsEarned: 7 });
    fresh({ ...good, turn: 'p3' });
    fresh({ ...good, leader: null });
    fresh({ ...good, starIndex: 'x' });
    fresh({ ...good, lastAssisted: 'yes' });
    fresh({ ...good, buckled: null });
    fresh({ ...good, buckled: { p1: 'x', p2: null } });
    fresh({ ...good, ready: 'yes' });
    fresh({ ...good, decor: null });
    fresh({ ...good, decor: { ...good.decor, unicorn: null } });
    fresh({ ...good, decor: { ...good.decor, truckShiny: 'very' } });
    fresh({ ...good, decor: { ...good.decor, rainbow: [1, 2] } });
  });

  it('fields that contradict each other', () => {
    fresh({ ...good, pos: plan.spaces + 1 });
    fresh({ ...good, pos: plan.spaces }); // at home but still hopping about
    fresh({ ...good, turn: good.turn === 'p1' ? 'p2' : 'p1' }); // not this roll's player
    fresh({ ...good, hopsLeft: 9 }); // more than any roll
    fresh({ ...good, hopsLeft: 0 }); // waiting for a hop with none left
    fresh({ ...good, starsEarned: good.starsEarned + 1 }); // a star that was never reached
    fresh({ ...good, starIndex: 0 }); // not at a star
    fresh({ ...inPhase('activity'), starIndex: null });
    fresh({ ...inPhase('activity'), pos: inPhase('activity').pos - 1 });
    fresh({ ...inPhase('rest'), pos: 3 });
    fresh({ ...inPhase('keepsake'), starsEarned: 4 });
    fresh({ ...inPhase('awaitGo'), starsEarned: 3 });
  });

  it('a short hand-made road is not a real trip', () => {
    fresh(playToPhase(startTrip(handPlan()), 'awaitGo'));
  });

  it('never throws, whatever it is given', () => {
    const junk: unknown[] = [null, undefined, 0, '', 'x', [], {}, { state: [] }, { state: { v: 1 } }, { state: { v: 1, phase: 'rest', trip: [] }, savedAt: NOW }];
    for (const j of junk) expect(() => resumeOrFresh(j as SavedSession, NOW)).not.toThrow();
  });

  it('a fresh title is a new object each time', () => {
    expect(resumeOrFresh(null, NOW)).not.toBe(resumeOrFresh(null, NOW));
  });
});
