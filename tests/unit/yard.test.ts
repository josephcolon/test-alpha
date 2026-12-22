/** What the stops leave behind: saved home pieces in, drawings out (src/scenes/yard.ts). */
import { describe, expect, it } from 'vitest';
import { BENCH_THINGS } from '../../src/activities/bench-plan';
import { BRIDGE_TOPS } from '../../src/activities/draw-bridge';
import { HILL_FORMS, TOPPERS, VEHICLE_IDS } from '../../src/activities/plan-two';
import { plainLook } from '../../src/art/friends';
import { applyCreations, emptyCreations, fabric, FRIENDS, piece, safeCreations } from '../../src/core/creations';
import type { HomePiece } from '../../src/core/types';
import { benchThings, bridgeOf, hillOf, lastFriend, madeBridgeSvg, madeHillSvg, toyOf } from '../../src/scenes/yard';
import { viaJson } from './helpers';

const put = (id: string, style: string): HomePiece => ({ id, by: 'p2', ...piece(style, fabric('red')) });
/** What is there after the game has saved and loaded it. */
const kept = (...pieces: HomePiece[]): HomePiece[] => safeCreations(viaJson(applyCreations(emptyCreations(), { home: pieces }))).home.pieces;

describe('things from the workbench', () => {
  it('the newest first, at most three, also after one was built again', () => {
    let c = emptyCreations();
    for (const t of BENCH_THINGS) c = applyCreations(c, { home: [put(`bench.${t}`, t)] });
    const all = [...BENCH_THINGS].reverse();
    expect(benchThings(c.home.pieces).map((t) => t.key)).toEqual(all.slice(0, 3));
    c = applyCreations(c, { home: [put(`bench.${BENCH_THINGS[0]}`, BENCH_THINGS[0])] });
    expect(benchThings(viaJson(c.home.pieces)).map((t) => t.key)).toEqual([BENCH_THINGS[0], ...all.slice(0, 2)]);
  });
});

describe('the hill, the toy and the bridge', () => {
  it('come back just as they were made', () => {
    for (const form of HILL_FORMS) {
      for (const t of TOPPERS) {
        const hill = hillOf(kept(put('hill', form), put('hill.1', t), put('hill.2', TOPPERS[0]), put('hill.3', TOPPERS[1])));
        expect(hill).toEqual({ form, toppers: [t, TOPPERS[0], TOPPERS[1]] });
        expect(madeHillSvg(hill!)).not.toMatch(/NaN|undefined/);
      }
    }
    for (const v of VEHICLE_IDS) expect(toyOf(kept(put('toy', v)))).toContain('<svg');
    for (const top of BRIDGE_TOPS) {
      const b = bridgeOf(kept(put('bridge.1', 'plank'), put('bridge.2', 'plank'), put('bridge.3', 'plank'), put('bridge.top', top)));
      expect(b?.top).toBe(top);
      expect(madeBridgeSvg(b!)).not.toMatch(/NaN|undefined/);
    }
  });
  it('are simply not there when nothing sound was saved', () => {
    for (const pieces of [[], [put('hill', 'volcano')], [put('bridge.1', 'plank')], [put('toy', 'rocket')], [put('bench.rocket', 'rocket')]]) {
      expect([hillOf(pieces), toyOf(pieces), bridgeOf(pieces), benchThings(pieces)]).toEqual([null, null, null, []]);
    }
    expect(lastFriend(emptyCreations())).toBeNull();
  });
});

describe('the friend at the door', () => {
  it('is the one dressed last, also after a reload and after dressing one again', () => {
    let c = emptyCreations();
    for (const id of [FRIENDS[3], FRIENDS[0], FRIENDS[2]]) c = applyCreations(c, { friends: { [id]: plainLook('ball') } });
    expect(lastFriend(safeCreations(viaJson(c)))?.id).toBe(FRIENDS[2]);
    c = applyCreations(c, { friends: { [FRIENDS[3]]: plainLook('ball') } });
    expect(lastFriend(safeCreations(viaJson(c)))?.id).toBe(FRIENDS[3]);
  });
});
