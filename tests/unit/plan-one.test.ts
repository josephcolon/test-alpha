import { describe, expect, it } from 'vitest';
import {
  alike, bridgeJobs, dyeOf, GEM_DYE, gemTargets, MIXES, MOST_ADDED, planBridgeStop, planBuildStop, planCrownStop, planGemStop, planOwnGems, planTeaStop, repeatUnit, SAME_SOUND,
} from '../../src/activities/plan-one';
import { GEM_KINDS, PATTERN_UNITS, RAINBOW_CYCLE, SOCKETS } from '../../src/activities/draw-lina-b';
import { GEM_AREA, garmentSvg } from '../../src/art/wear';
import { freeSpot, within, type Pt } from '../../src/activities/place-free';
import { DYE } from '../../src/art/fabrics';
import { applyPatch, BASE_CURRICULUM, cvcPool, EMPTY_PATCH, knownLetters } from '../../src/content/curriculum';
import { fabric, MAX_GEMS, piece, safeCreations } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import type { Curriculum } from '../../src/core/types';

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 3);
const LEVELS = [1, 2, 3] as const;
const small = (over: Partial<Curriculum['playerOne']>): Curriculum => ({ ...BASE_CURRICULUM, playerOne: { ...BASE_CURRICULUM.playerOne, ...over } });
const each = (fn: (level: 1 | 2 | 3, seed: number) => void): void => {
  for (const level of LEVELS) for (const seed of SEEDS) fn(level, seed);
};

describe('sound gems: a stop of first sounds', () => {
  const c = applyPatch(BASE_CURRICULUM, EMPTY_PATCH);
  it('asks different letters, each with three known letters and one answer', () => {
    each((level, seed) => {
      for (const n of [3, 4]) {
        const stop = planGemStop(c, level, makeRng(seed), n);
        expect(stop).toHaveLength(n);
        expect(new Set(stop.map((r) => r.letter)).size).toBe(n);
        for (const r of stop) {
          expect(r.picture.word[0].toLowerCase()).toBe(r.letter);
          expect(new Set(r.letters).size).toBe(3);
          expect(r.letters.filter((l) => l === r.letter)).toHaveLength(1);
          for (const l of r.letters) {
            expect(knownLetters(c)).toContain(l);
            if (l !== r.letter) expect(SAME_SOUND[r.letter] ?? '').not.toContain(l);
          }
        }
      }
    });
  });
  it('keeps look-alikes out of level 1', () => {
    let near = 0;
    for (const s of SEEDS) for (const r of planGemStop(c, 1, makeRng(s))) near += r.letters.filter((l) => l !== r.letter && alike(l, r.letter)).length;
    expect(near).toBe(0);
  });
  it('never repeats a picture when only a few letters are known, and stays away when nothing fits', () => {
    const few = small({ letters: [...BASE_CURRICULUM.playerOne.letters].slice(0, 3), newestLetter: BASE_CURRICULUM.playerOne.letters[0] });
    for (const s of SEEDS) {
      const words = planGemStop(few, 2, makeRng(s)).map((r) => r.picture.word);
      expect(new Set(words).size).toBe(words.length);
    }
    const none: Curriculum = { ...BASE_CURRICULUM, bank: { ...BASE_CURRICULUM.bank, firstSounds: {} } };
    expect(gemTargets(none)).toEqual([]);
    expect(planGemStop(none, 1, makeRng(1))).toEqual([]);
  });
});

describe('word bridge: planks and building', () => {
  it('lays three different words', () => {
    each((level, seed) => {
      const words = planBridgeStop(BASE_CURRICULUM, level, makeRng(seed)).map((r) => r.word.toLowerCase());
      expect(words).toHaveLength(3);
      expect(new Set(words).size).toBe(3);
    });
  });
  it('builds words of this week from their own letters, never already in order', () => {
    const pool = cvcPool(BASE_CURRICULUM);
    each((level, seed) => {
      const stop = planBuildStop(BASE_CURRICULUM, level, makeRng(seed));
      expect(stop).toHaveLength(2);
      expect(new Set(stop.map((r) => r.word)).size).toBe(stop.length);
      for (const r of stop) {
        expect(pool).toContain(r.word);
        expect(r.tiles).toHaveLength(level === 1 ? 3 : 4);
        const rest = [...r.tiles];
        for (const l of r.word) {
          expect(rest).toContain(l);
          rest.splice(rest.indexOf(l), 1);
        }
        for (const l of rest) expect(r.word).not.toContain(l);
        expect(r.tiles.join('').startsWith(r.word)).toBe(false);
        expect(r.ghosts).toEqual(level === 1 ? [true, true, true] : [level === 2, false, false]);
      }
    });
  });
  it('offers only the jobs the words can fill', () => {
    expect(bridgeJobs(BASE_CURRICULUM)).toEqual(['bridge', 'build']);
    const bare = small({ letters: ['s'], newestLetter: 's', sightWords: [], cvcWords: [] } as Partial<Curriculum['playerOne']>);
    for (const job of bridgeJobs(bare)) {
      const stop = job === 'bridge' ? planBridgeStop(bare, 1, makeRng(1)) : planBuildStop(bare, 1, makeRng(1));
      expect(stop.length).toBeGreaterThan(0);
    }
  });
});

describe('royal add-up: two orders', () => {
  it('never asks the same sum twice and never adds a long group by hand', () => {
    for (const sumsTo of [5, 10] as const) {
      const c = small({ math: { ...BASE_CURRICULUM.playerOne.math, sumsTo } });
      each((level, seed) => {
        const stop = planTeaStop(c, level, makeRng(seed));
        expect(stop).toHaveLength(2);
        expect(new Set(stop.map((r) => `${r.a}+${r.b}`)).size).toBe(2);
        for (const r of stop) {
          expect(r.a + r.b).toBe(r.total);
          expect(r.a).toBeGreaterThan(0);
          expect(r.b).toBeGreaterThan(0);
          expect(r.b).toBeLessThanOrEqual(MOST_ADDED);
          expect(r.total).toBeLessThanOrEqual(sumsTo);
          expect(r.choices).toContain(r.total);
        }
      });
    }
  });
});

describe('crown pattern: two crowns and her own', () => {
  it('plans two different crowns whose gaps can be filled from the choices', () => {
    each((level, seed) => {
      const [a, b] = planCrownStop(level, BASE_CURRICULUM.playerOne.math.patterns, makeRng(seed));
      expect(`${b.type}${b.unit}`).not.toBe(`${a.type}${a.unit}`);
      expect(b.blanks).toEqual([SOCKETS - 2, SOCKETS - 1]);
      for (const r of [a, b]) {
        expect(PATTERN_UNITS[r.type]).toBeTruthy();
        for (const i of r.blanks) expect(r.choices).toContain(r.sequence[i]);
      }
    });
  });
  it('repeats her three gems round the crown', () => {
    expect(new Set(planOwnGems(makeRng(4))).size).toBe(3);
    expect(repeatUnit(['heart', 'star', 'star'])).toEqual(['heart', 'star', 'star', 'heart', 'star', 'star']);
    expect(new Set(Object.values(GEM_DYE)).size).toBe(GEM_KINDS.length);
  });
});

describe('rainbow: mixing and the find', () => {
  it('mixes two different paints into a third', () => {
    for (const m of MIXES) expect(new Set([...m.from, m.to]).size).toBe(3);
  });
  it('knows its own dyes and every rainbow colour', () => {
    expect(dyeOf(DYE.green)).toBe('green');
    expect(new Set(RAINBOW_CYCLE.map(dyeOf)).size).toBe(RAINBOW_CYCLE.length);
  });
});

describe('gems set on a garment', () => {
  const outfit = (gems: unknown) => safeCreations({ wardrobe: { outfit: { neck: { ...piece('necklace', fabric('gold')), gems } } } }).wardrobe.outfit.neck;
  it('are kept, repaired and limited', () => {
    expect(outfit(['pink', 'aqua'])?.gems).toEqual(['pink', 'aqua']);
    expect(outfit(['pink', 'nonsense', 4])?.gems).toEqual(['pink']);
    expect(outfit(Array(40).fill('pink'))?.gems).toHaveLength(MAX_GEMS);
    expect(outfit('pink')).not.toHaveProperty('gems');
  });
  it('are drawn', () => {
    const bare = garmentSvg('hat', piece('crown', fabric('gold')));
    expect(garmentSvg('hat', { ...piece('crown', fabric('gold')), gems: ['pink'] })).not.toBe(bare);
    expect(garmentSvg('neck', { ...piece('necklace', fabric('gold')), gems: ['pink'] })).toContain(DYE.pink);
  });
});

describe('putting things where one likes', () => {
  const square: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
  it('takes a free place just as it is touched', () => {
    expect(freeSpot([30, 40], [], square, 20)).toEqual([30, 40]);
    expect(freeSpot([30, 40], [[80, 80]], square, 20)).toEqual([30, 40]);
  });
  it('moves over for what is there, and comes in from outside', () => {
    const [x, y] = freeSpot([50, 50], [[50, 50]], square, 20);
    expect(Math.hypot(x - 50, y - 50)).toBeGreaterThanOrEqual(19.99);
    expect(Math.hypot(x - 50, y - 50)).toBeLessThan(26);
    expect(within(square, freeSpot([200, -40], [], square, 20))).toBe(true);
  });
  it('still answers when everything is full', () => {
    const full: Pt[] = [];
    for (let x = 0; x <= 100; x += 10) for (let y = 0; y <= 100; y += 10) full.push([x, y]);
    expect(within(square, freeSpot([50, 50], full, square, 20))).toBe(true);
  });
  it('three gems always fit on every garment, wherever they are put', () => {
    const rng = makeRng(5);
    for (const [style, { area, r }] of Object.entries(GEM_AREA)) {
      for (let i = 0; i < 100; i += 1) {
        const taken: Pt[] = [];
        for (let k = 0; k < 3; k += 1) taken.push(freeSpot([rng.int(0, 120), rng.int(20, 90)], taken, area, r * 2.06));
        const apart = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => Math.hypot(taken[a][0] - taken[b][0], taken[a][1] - taken[b][1]));
        expect(Math.min(...apart), `${style} ${JSON.stringify(taken)}`).toBeGreaterThan(r * 1.3);
      }
    }
  });
  it('the places are kept with the gems, and only a full set of sound ones', () => {
    const worn = (gemAt: unknown) => safeCreations({ wardrobe: { outfit: { cape: { ...piece('cape', fabric('blue')), gems: ['pink', 'aqua'], gemAt, gemText: ['a', 'b'] } } } }).wardrobe.outfit.cape;
    expect(worn([[30, 60], [44, 60]])?.gemAt).toEqual([[30, 60], [44, 60]]);
    expect(worn([[30, 60], [44, 60]])).not.toHaveProperty('gemText');
    for (const bad of [[[30, 60]], [[30, 60], ['x', 2]], [[30, 60], [44, 900]], 'no', null]) expect(worn(bad)).not.toHaveProperty('gemAt');
  });
});
