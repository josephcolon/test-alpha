/**
 * Randomised play: the reducer is fed a seeded mix of the event each phase is
 * waiting for and events that do not belong (as mashing fingers would send),
 * and the invariants are checked after every single step.
 */
import { describe, expect, it } from 'vitest';
import { makeRng, type Rng } from '../../src/core/rng';
import { PLACE_IDS, other } from '../../src/core/types';
import type { GameEvent, GameState, TripPlan } from '../../src/core/types';
import { PHASES, currentRoll, initialState, progressFraction, reduce, simulate } from '../../src/engine';
import { LEADS_TO, PLAYER_IDS, RIDERS, STYLES, everyEvent, makePlan, nextEvent, readyFor, shouldAccept, startTrip, viaJson } from './helpers';

const SEEDS = 300;
const MAX_STEPS = 20000;

function fail(what: string, seed: number, step: number, s: GameState): never {
  throw new Error(`${what} (seed ${seed}, step ${step}, phase ${s.phase}, pos ${s.pos}, roll ${s.rollIndex})`);
}

/** What must hold for any state the reducer can produce. */
function checkInvariants(s: GameState, plan: TripPlan, seed: number, step: number): void {
  const bad = (what: string): never => fail(what, seed, step, s);
  if (s.v !== 1) bad('version changed');
  if (!PHASES.includes(s.phase)) bad('unknown phase');
  if (!Number.isInteger(s.pos) || s.pos < 0) bad('pos below the start');
  if (!Number.isInteger(s.hopsLeft) || s.hopsLeft < 0) bad('negative hopsLeft');
  if (!Number.isInteger(s.hopsDone) || s.hopsDone < 0) bad('negative hopsDone');
  if (!Number.isInteger(s.starsEarned) || s.starsEarned < 0 || s.starsEarned > 6) bad('starsEarned out of range');
  if (!Number.isInteger(s.rollIndex) || s.rollIndex < 0) bad('bad rollIndex');
  if (s.phase === 'title') {
    if (s.trip !== null || s.pos !== 0 || s.starsEarned !== 0 || s.rollIndex !== 0) bad('title is not clean');
    return;
  }
  if (s.trip !== plan) bad('the plan was replaced');
  if (s.pos > plan.spaces) bad('pos beyond home');
  if (s.buckled.p1 !== null || s.buckled.p2 !== null || s.ready !== null) bad('title leftovers in a trip');
  // Stars are never ahead of the convoy: an earned star lies on or behind pos...
  for (let i = 0; i < s.starsEarned; i++) if (plan.stars[i].space > s.pos) bad('a star ahead of the convoy is earned');
  // ...and the convoy never gets past a star without earning it.
  const next = plan.stars[s.starsEarned];
  if (next && next.space < s.pos) bad('a star was passed');
  if (next && next.space === s.pos && !['hopping', 'starAnnounce', 'activity', 'starAward'].includes(s.phase)) bad('standing on an unearned star');
  const atStar = s.phase === 'starAnnounce' || s.phase === 'activity' || s.phase === 'starAward';
  if (atStar ? s.starIndex !== s.starsEarned : s.starIndex !== null) bad('starIndex out of step');
  // Turn order and the size of the roll.
  if (s.turn !== (plan.solo ?? (s.rollIndex % 2 === 0 ? plan.firstRoller : other(plan.firstRoller)))) bad('turn order broken');
  const roll = currentRoll(s);
  if (!roll || roll.player !== s.turn) bad('roll does not belong to the turn');
  if (s.hopsLeft + s.hopsDone > roll!.value) bad('more hops than the roll');
  if (s.phase === 'awaitHop' && s.hopsLeft < 1) bad('waiting for a hop with none left');
  const home = ['arriveGarage', 'arriveStable', 'arriveStars', 'keepsake', 'rest'].includes(s.phase);
  if (home && (s.pos !== plan.spaces || s.starsEarned !== 6 || s.hopsLeft !== 0)) bad('home without everything');
  if (!home && s.phase !== 'hopping' && s.pos >= plan.spaces) bad('at home but not arriving');
  const f = progressFraction(s);
  if (!(f >= 0 && f <= 1)) bad('progress out of range');
}

/** A proper step for the title: say who is playing (the plan's riders, whatever mashing chose), buckle up, start. */
function titleEvent(s: GameState, plan: TripPlan, clock: number): GameEvent {
  const who = plan.solo ?? 'both';
  if (s.who === null) return { type: 'CHOOSE', who };
  if (s.who !== who) return { type: 'UNCHOOSE' };
  if (s.place === null) return { type: 'PLACE', place: plan.place };
  if (s.ready) return { type: 'START', plan };
  if (plan.solo) return { type: 'BUCKLE', player: plan.solo, at: clock };
  return { type: 'BUCKLE', player: s.buckled.p1 === null ? 'p1' : 'p2', at: clock };
}

function randomEvent(rng: Rng, plan: TripPlan, clock: number): GameEvent {
  const pool = everyEvent(plan);
  // Taps are by far the most common thing fingers send.
  if (rng.chance(0.5)) return { type: rng.chance(0.5) ? 'GO' : 'HOP', player: rng.pick(PLAYER_IDS) };
  if (rng.chance(0.1)) return { type: 'BUCKLE', player: rng.pick(PLAYER_IDS), at: clock };
  return rng.pick(pool);
}

describe('random play', () => {
  it(`${SEEDS} trips of valid and invalid events keep every invariant and reach the rest`, () => {
    let ignored = 0;
    let accepted = 0;
    for (let seed = 0; seed < SEEDS; seed++) {
      const rng = makeRng(seed).fork('property');
      const plan = makePlan({
        seed,
        style: rng.pick(STYLES),
        solo: rng.pick(RIDERS)[1],
        firstRoller: rng.pick(PLAYER_IDS),
        weekend: rng.chance(0.3),
        place: rng.pick(PLACE_IDS),
      });
      const walk = simulate(plan);
      let s = initialState();
      let clock = 0;
      let step = 0;
      let rollStart = 0;
      const rollers: string[] = [];

      while (s.phase !== 'rest') {
        if (++step > MAX_STEPS) fail('the trip never reached the rest', seed, step, s);
        clock += rng.int(0, 400);
        const proper = rng.chance(0.4);
        const ev = proper ? (s.phase === 'title' ? titleEvent(s, plan, clock) : nextEvent(s, rng.chance(0.3))) : randomEvent(rng, plan, clock);
        // Now and then the state goes through a save, as it would when the app is backgrounded.
        const before = rng.chance(0.02) && s.phase !== 'title' ? { ...viaJson(s), trip: plan } : s;
        const next = reduce(before, ev);

        if (shouldAccept(before, ev)) {
          if (next === before) fail(`${ev.type} was ignored`, seed, step, before);
          if (!LEADS_TO[before.phase].includes(next.phase)) fail(`${before.phase} led to ${next.phase}`, seed, step, next);
          accepted++;
        } else {
          if (next !== before) fail(`${ev.type} was accepted`, seed, step, before);
          ignored++;
        }
        // Nothing ever goes backwards, and one event moves at most one space.
        if (next.phase !== 'title' && before.phase !== 'title') {
          if (next.pos < before.pos || next.pos > before.pos + 1) fail('pos jumped', seed, step, next);
          if (next.starsEarned < before.starsEarned || next.starsEarned > before.starsEarned + 1) fail('stars jumped', seed, step, next);
          if (next.rollIndex < before.rollIndex || next.rollIndex > before.rollIndex + 1) fail('a turn was skipped', seed, step, next);
        }
        if (next.phase === 'rolling' && before.phase === 'awaitGo') {
          rollers.push(next.turn);
        }
        if (next.phase === 'awaitGo') rollStart = next.pos; // a new roll starts from here
        if (next.phase !== 'title' && next.pos - rollStart > (currentRoll(next)?.value ?? 0)) fail('moved further than the roll', seed, step, next);
        if (next.phase === 'turnPass' || next.phase === 'arriveGarage') {
          if (next.pos !== walk.stops[next.rollIndex]) fail('stopped somewhere simulate() did not', seed, step, next);
        }
        s = next;
        checkInvariants(s, plan, seed, step);
      }

      expect(s.pos).toBe(plan.spaces);
      expect(s.starsEarned).toBe(6);
      expect(s.rollIndex).toBe(plan.rolls.length - 1);
      expect(rollers).toEqual(plan.rolls.map((r) => r.player));
      expect(reduce(s, { type: 'REST_DONE' })).toEqual(initialState());
    }
    // The mix really did contain plenty of both.
    expect(accepted).toBeGreaterThan(SEEDS * 50);
    expect(ignored).toBeGreaterThan(SEEDS * 50);
  });

  it('RESET at a random moment always gives a fresh title, and a new trip can start', () => {
    for (let seed = 0; seed < 100; seed++) {
      const rng = makeRng(seed).fork('reset');
      const plan = makePlan({ seed });
      let s = startTrip(plan);
      const steps = rng.int(0, 150);
      for (let i = 0; i < steps && s.phase !== 'rest'; i++) s = reduce(s, nextEvent(s));
      s = reduce(s, { type: 'RESET' });
      expect(s).toEqual(initialState());
      s = readyFor(plan);
      expect(reduce(s, { type: 'START', plan }).phase).toBe('announce');
    }
  });
});
