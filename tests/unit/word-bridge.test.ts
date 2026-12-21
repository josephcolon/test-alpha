import { describe, expect, it } from 'vitest';
import {
  cvcPictureTargets,
  letterDistance,
  looksLike,
  plankCount,
  planWordRound,
  RARE_WORDS,
  SAME_PICTURE,
  sightWordPool,
  UNCLEAR_CVC,
  type WordRound,
} from '../../src/activities/draw-lina-a';
import { applyPatch, BASE_CURRICULUM, cvcPool, EMPTY_PATCH, knownLetters } from '../../src/content/curriculum';
import { makeRng } from '../../src/core/rng';
import type { Curriculum } from '../../src/core/types';

const SEEDS = Array.from({ length: 400 }, (_, i) => i * 7919 + 3);
const LEVELS = [1, 2, 3] as const;

const rounds = (c: Curriculum, level: number): WordRound[] =>
  SEEDS.map((s) => planWordRound(c, level, makeRng(s))).filter((r): r is WordRound => r !== null);

function checkRound(c: Curriculum, level: number, r: WordRound): void {
  expect(r.words.length).toBe(plankCount(level));
  // Distinct, ignoring case, and exactly one is the answer.
  expect(new Set(r.words.map((w) => w.toLowerCase())).size).toBe(r.words.length);
  expect(r.words.filter((w) => w === r.word)).toHaveLength(1);
  if (r.mode === 'sight') {
    const pool = sightWordPool(c);
    for (const w of r.words) expect(pool).toContain(w);
    expect(r.hide).toBe(level >= 2);
  } else {
    const known = new Set(knownLetters(c));
    const pool = cvcPool(c);
    expect(cvcPictureTargets(c).map((p) => p.word)).toContain(r.word);
    expect(r.picture.word).toBe(r.word);
    expect(r.picture.emoji || r.picture.art).toBeTruthy();
    expect(UNCLEAR_CVC).not.toContain(r.word);
    for (const w of r.words) {
      expect(pool).toContain(w);
      expect([...w].every((ch) => known.has(ch)), `${w} uses only taught letters`).toBe(true);
      if (w !== r.word) {
        expect(SAME_PICTURE[r.word] ?? []).not.toContain(w);
        expect(RARE_WORDS).not.toContain(w);
      }
    }
  }
}

describe('word bridge round planning', () => {
  for (const level of LEVELS) {
    it(`level ${level}: every round is well formed, from the curriculum only`, () => {
      const all = rounds(BASE_CURRICULUM, level);
      expect(all).toHaveLength(SEEDS.length);
      for (const r of all) checkRound(BASE_CURRICULUM, level, r);
    });

    it(`level ${level}: both modes come up`, () => {
      const modes = new Set(rounds(BASE_CURRICULUM, level).map((r) => r.mode));
      expect(modes).toEqual(new Set(['sight', 'cvc']));
    });
  }

  it('is deterministic for a seed', () => {
    for (const level of LEVELS) {
      expect(planWordRound(BASE_CURRICULUM, level, makeRng(42))).toEqual(planWordRound(BASE_CURRICULUM, level, makeRng(42)));
    }
  });

  it('level 1 sight words are clearly different from the answer', () => {
    for (const r of rounds(BASE_CURRICULUM, 1)) {
      if (r.mode !== 'sight') continue;
      for (const w of r.words) if (w !== r.word) expect(looksLike(w, r.word), `${w} vs ${r.word}`).toBe(false);
    }
  });

  it('level 2 sight words never share the first letter', () => {
    for (const r of rounds(BASE_CURRICULUM, 2)) {
      if (r.mode !== 'sight') continue;
      for (const w of r.words) if (w !== r.word) expect(w[0].toLowerCase()).not.toBe(r.word[0].toLowerCase());
    }
  });

  it('CVC distractors: far apart at level 1, one letter apart at level 3', () => {
    for (const r of rounds(BASE_CURRICULUM, 1)) {
      if (r.mode !== 'cvc') continue;
      for (const w of r.words) if (w !== r.word) expect(letterDistance(w, r.word)).toBeGreaterThanOrEqual(2);
    }
    let close = 0;
    let total = 0;
    for (const r of rounds(BASE_CURRICULUM, 3)) {
      if (r.mode !== 'cvc') continue;
      for (const w of r.words) {
        if (w === r.word) continue;
        total += 1;
        if (letterDistance(w, r.word) === 1) close += 1;
      }
    }
    expect(close / total).toBeGreaterThan(0.9);
  });

  it('level 2 CVC has exactly one close word and one far word', () => {
    let n = 0;
    for (const r of rounds(BASE_CURRICULUM, 2)) {
      if (r.mode !== 'cvc') continue;
      n += 1;
      const d = r.words.filter((w) => w !== r.word).map((w) => letterDistance(w, r.word)).sort();
      expect(d[0], r.words.join(' ')).toBe(1);
      expect(d[1], r.words.join(' ')).toBeGreaterThanOrEqual(2);
    }
    expect(n).toBeGreaterThan(50);
  });

  it('follows the grown-up panel: removed letters and sight words disappear', () => {
    const c = applyPatch(BASE_CURRICULUM, { ...EMPTY_PATCH, lettersRemoved: ['c'], sightWordsRemoved: ['the', 'like'] });
    for (const level of LEVELS) {
      for (const r of rounds(c, level)) {
        checkRound(c, level, r);
        for (const w of r.words) {
          if (r.mode === 'cvc') expect(w).not.toContain('c');
          expect(['the', 'like']).not.toContain(w);
        }
      }
    }
  });

  it('added sight words are used', () => {
    const c = applyPatch(BASE_CURRICULUM, { ...EMPTY_PATCH, sightWordsAdded: ['my'] });
    const seen = new Set(rounds(c, 2).flatMap((r) => (r.mode === 'sight' ? r.words : [])));
    expect(seen.has('my')).toBe(true);
  });

  it('falls back to picture words when there are too few sight words, and the reverse', () => {
    const fewWords: Curriculum = { ...BASE_CURRICULUM, playerOne: { ...BASE_CURRICULUM.playerOne, sightWords: ['I'] } };
    for (const level of LEVELS) for (const r of rounds(fewWords, level)) expect(r.mode).toBe('cvc');
    const noLetters: Curriculum = {
      ...BASE_CURRICULUM,
      playerOne: { ...BASE_CURRICULUM.playerOne, letters: ['m'], lettersEarlier: [] },
    };
    for (const level of LEVELS) for (const r of rounds(noLetters, level)) expect(r.mode).toBe('sight');
    const nothing: Curriculum = {
      ...noLetters,
      playerOne: { ...noLetters.playerOne, sightWords: [] },
    };
    expect(planWordRound(nothing, 1, makeRng(1))).toBeNull();
  });

  it('never asks about a picture a child would name differently', () => {
    const targets = cvcPictureTargets(BASE_CURRICULUM).map((p) => p.word);
    for (const w of UNCLEAR_CVC) expect(targets).not.toContain(w);
    expect(targets).not.toContain('mat');
    expect(targets).not.toContain('top');
    expect(targets.length).toBeGreaterThanOrEqual(8);
  });
});
