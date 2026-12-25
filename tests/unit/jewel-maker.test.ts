import { describe, expect, it } from 'vitest';
import { BEADS, jewelPiece, jewelStyle, METALS, offer, ORDER, readJewels, REST, SHAPES, stringLine, TREASURES, unicornJewels, WEARERS, WORK, wornBy, type Jewels } from '../../src/activities/draw-jewel-maker';
import { CHARM_IDS, charmOf, charmPattern } from '../../src/art/treasures';
import { applyCreations, DYES, emptyCreations } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import { available } from '../../src/core/supplies';
import type { Level } from '../../src/core/types';
import { made } from '../../src/scenes/made/jewel-maker';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];
const J: Jewels = { shape: 'flower', metal: 'gold', stone: 'aqua', beads: ['pink', 'orange', 'silver', 'white', 'red', 'green'], crown: ['blue', 'yellow', 'purple'] };

describe('the beach workshop', () => {
  it.each(LEVELS)('level %i: what is offered is there, different, and has the newest', (level) => {
    const at = { level, trips: 0 };
    const shelves: Array<[readonly string[], number]> = [[available(SHAPES, at), WORK[level].shapes], [available(METALS, at), WORK[level].metals], [available(TREASURES, at), WORK[level].dishes]];
    for (const [all, n] of shelves)
      for (let seed = 1; seed <= 20; seed += 1) {
        const got = offer(all, n, makeRng(seed).shuffle(all));
        expect(got).toHaveLength(n);
        expect(new Set(got).size).toBe(n);
        expect(got).toContain(all[all.length - 1]);
      }
  });
  it('grows', () => {
    for (const s of [SHAPES, METALS, TREASURES, WEARERS]) expect(available<string>(s, { level: 5, trips: 0 }).length).toBeGreaterThan(available<string>(s, { level: 1, trips: 0 }).length);
    expect(WORK[1].crown).toBe(false);
    expect(WORK[5].crown && WORK[5].stone).toBe(true);
  });
  it('fills every place on the string once, and the beads do not lie on each other', () => {
    expect([...ORDER].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    const at = REST.map((t) => stringLine(0, 0).at(t));
    expect(at).toHaveLength(BEADS);
    at.forEach((p, i) => at.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(24)));
  });
  it('is kept and read back exactly, through the save', () => {
    for (const who of ['seal', 'otter', 'penguin'] as const)
      for (const j of [J, { ...J, stone: null, crown: [] }]) {
        const [p] = applyCreations(emptyCreations(), { home: [jewelPiece(who, j)] }).home.pieces;
        expect(readJewels(p)).toEqual({ who, jewels: j });
        expect(made[0].svg(p, [])).toContain('<svg');
      }
    expect(jewelStyle('penguin', J).length).toBeLessThanOrEqual(40);
  });
  it('knows every colour there is', () => {
    for (const c of DYES) expect(readJewels(jewelPiece('seal', { ...J, beads: [c, c, c, c, c, c] }))?.jewels.beads[0]).toBe(c);
  });
  it('does not draw what it cannot read', () => {
    const p = jewelPiece('seal', J);
    for (const style of ['nobody-knows', 'seal', 'seal-heart-abc', 'seal-heart-zzzzzz', 'cat-heart-aaaaaa']) expect(readJewels({ ...p, style })).toBeNull();
  });
  it('the unicorn gets the same jewels', () => {
    const set = unicornJewels(J);
    const { outfit } = applyCreations(emptyCreations(), { outfit: set }).wardrobe;
    expect(outfit.neck?.style).toBe('shells');
    expect(outfit.neck?.gems).toEqual(J.beads);
    expect(charmOf(outfit.neck!.fabric.pattern)).toBe('flower');
    expect(outfit.hat?.style).toBe('tiara');
    expect(outfit.hat?.gems).toEqual(J.crown);
    expect(unicornJewels({ ...J, crown: [] }).hat).toBeUndefined();
    for (const s of CHARM_IDS) expect(charmOf(charmPattern(s))).toBe(s);
  });
  it('draws without gaps', () => {
    for (const shape of CHARM_IDS) expect(wornBy('seal', { ...J, shape })).not.toMatch(/NaN|undefined/);
  });
});
