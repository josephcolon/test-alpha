/**
 * The keepsake round at the end of a trip: who picks, what is offered, and
 * that the house fills up in a calm, predictable way. The picker card itself
 * is checked in the browser; this covers the pure choice behind it.
 */
import { describe, expect, it, vi } from 'vitest';
import { KEEPSAKE_SLOTS, SLOTS_PER_KIND } from '../../src/art/slots';
import type { KeepsakeKind, PlayerId, Progress } from '../../src/core/types';
import { addKeepsake, KEEPSAKE_KINDS, KEEPSAKE_OFFER, MAX_KEEPSAKES } from '../../src/engine';
import { keepsakeRound } from '../../src/game/hooks';
// The picker card is DOM and is played in the browser; only the pure round is tested here.
vi.mock('../../src/scenes/keepsake', () => ({ openKeepsakePicker: vi.fn() }));
import { makePlan, playToPhase, progress, startTrip } from './helpers';

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);

/** A trip that has come home and reached the keepsake step. */
function atKeepsake(seed: number, solo: PlayerId | null = null) {
  return playToPhase(startTrip(makePlan({ seed, solo, firstRoller: solo ?? 'p2' })), 'keepsake');
}

/** Pick the first thing on offer, as a child who taps the top tile would. */
function pickFirst(state: ReturnType<typeof atKeepsake>, p: Progress): Progress {
  const round = keepsakeRound(state, p);
  if (!round) return p;
  return addKeepsake(p, round.choices[0], round.picker, SLOTS_PER_KIND, round.solo);
}

describe('keepsake round', () => {
  it('slots and the house size agree', () => {
    const total = KEEPSAKE_KINDS.reduce((n, k) => n + SLOTS_PER_KIND[k], 0);
    expect(total).toBe(MAX_KEEPSAKES);
    for (const kind of KEEPSAKE_KINDS) {
      expect(KEEPSAKE_SLOTS.arrival[kind].length).toBe(SLOTS_PER_KIND[kind]);
      expect(KEEPSAKE_SLOTS.board[kind].length).toBe(SLOTS_PER_KIND[kind]);
    }
  });

  it('offers three different kinds from the five, for many seeds', () => {
    for (const seed of SEEDS) {
      const state = atKeepsake(seed);
      expect(state.phase).toBe('keepsake');
      const round = keepsakeRound(state, progress());
      expect(round).not.toBeNull();
      const choices = round!.choices;
      expect(choices.length).toBe(KEEPSAKE_OFFER);
      expect(new Set(choices).size).toBe(choices.length);
      for (const c of choices) expect(KEEPSAKE_KINDS).toContain(c);
    }
  });

  it('offers the same three again after a reload (same state, same progress)', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const state = atKeepsake(seed);
      const p = progress();
      const a = keepsakeRound(JSON.parse(JSON.stringify(state)), JSON.parse(JSON.stringify(p)));
      expect(keepsakeRound(state, p)).toEqual(a);
    }
  });

  it('varies the offer across seeds', () => {
    const offers = new Set(SEEDS.map((seed) => keepsakeRound(atKeepsake(seed), progress())!.choices.join(',')));
    expect(offers.size).toBeGreaterThan(5);
  });

  it('players take turns picking, trip to trip', () => {
    let p = progress({ nextKeepsakePicker: 'p1' });
    const pickers: PlayerId[] = [];
    for (const seed of SEEDS.slice(0, 6)) {
      const state = atKeepsake(seed);
      pickers.push(keepsakeRound(state, p)!.picker);
      p = pickFirst(state, p);
    }
    expect(pickers).toEqual(['p1', 'p2', 'p1', 'p2', 'p1', 'p2']);
  });

  it('on a solo ride the rider picks, and the turn order is left alone', () => {
    for (const rider of ['p1', 'p2'] as PlayerId[]) {
      for (const seed of SEEDS.slice(0, 10)) {
        const state = atKeepsake(seed, rider);
        const p = progress({ nextKeepsakePicker: rider === 'p1' ? 'p2' : 'p1' });
        const round = keepsakeRound(state, p)!;
        expect(round.picker).toBe(rider);
        expect(round.solo).toBe(true);
        const after = pickFirst(state, p);
        expect(after.keepsakes.length).toBe(1);
        expect(after.keepsakes[0].by).toBe(rider);
        expect(after.nextKeepsakePicker).toBe(p.nextKeepsakePicker);
      }
    }
  });

  it('only offers kinds with a free slot, fewer as the house fills, and none once it is full', () => {
    for (const seed of SEEDS.slice(0, 15)) {
      let p = progress();
      const state = atKeepsake(seed);
      for (let trip = 0; trip < MAX_KEEPSAKES; trip++) {
        const round = keepsakeRound({ ...state, trip: { ...state.trip!, seed: seed + trip } }, p);
        expect(round).not.toBeNull();
        for (const kind of round!.choices) {
          const used = p.keepsakes.filter((k) => k.kind === kind).length;
          expect(used).toBeLessThan(SLOTS_PER_KIND[kind]);
        }
        const before = p.keepsakes.length;
        p = addKeepsake(p, round!.choices[0], round!.picker, SLOTS_PER_KIND, false);
        expect(p.keepsakes.length).toBe(before + 1);
      }
      expect(p.keepsakes.length).toBe(MAX_KEEPSAKES);
      expect(keepsakeRound(state, p)).toBeNull();
      // Every slot is used exactly once.
      const slots = new Set(p.keepsakes.map((k) => `${k.kind}:${k.slot}`));
      expect(slots.size).toBe(MAX_KEEPSAKES);
    }
  });

  it('offers fewer tiles when only one or two kinds are left', () => {
    const fill = (kind: KeepsakeKind, n: number) => Array.from({ length: n }, (_, slot) => ({ kind, slot, by: 'p1' as PlayerId }));
    const state = atKeepsake(5);
    const one = progress({
      keepsakes: [...fill('flowerBox', 3), ...fill('flag', 2), ...fill('tireSwing', 2), ...fill('cone', 2), ...fill('lantern', 2)],
    });
    expect(keepsakeRound(state, one)!.choices).toEqual(['lantern']);
    const two = progress({ keepsakes: [...fill('flowerBox', 3), ...fill('flag', 2), ...fill('tireSwing', 2), ...fill('lantern', 2)] });
    expect([...keepsakeRound(state, two)!.choices].sort()).toEqual(['cone', 'lantern']);
  });
});
