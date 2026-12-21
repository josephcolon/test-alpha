/**
 * Find your name round planning: every level, many seeds, names of two to
 * eight letters. Exactly one plate is the name; the others come from the word
 * bank, are distinct, are never the name or an anagram of it, and follow the
 * level's closeness rule.
 */
import { describe, expect, it } from 'vitest';
import {
  isAnagram,
  PLATE_WORDS,
  plateFontSize,
  plateName,
  plateNameFor,
  planPlates,
  PLATE_TEXT_W,
  plateTextWidth,
  sharedLetters,
} from '../../src/activities/draw-jojo-a';
import { applyPatch, BASE_CURRICULUM, EMPTY_PATCH } from '../../src/content/curriculum';
import { makeRng } from '../../src/core/rng';
import type { Curriculum } from '../../src/core/types';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const named = (name: string): Curriculum => applyPatch(BASE_CURRICULUM, { ...EMPTY_PATCH, playerTwoName: name });
const NAMES = ['JOJO', 'AL', 'MIA', 'LUCA', 'OLIVER', 'MAXWELL', 'SEBASTIAN'.slice(0, 8), 'ZOE', 'NOAH', 'EVA', 'ISABELLA'];

/** Common first names the bank must never hold (a spot check, not a list of every name). */
const NAME_LIKE = ['JOY', 'MAY', 'ROSE', 'RUBY', 'LILY', 'IVY', 'MAX', 'BEN', 'SKY', 'HOPE', 'DAISY', 'ROBIN', 'FERN', 'JACK', 'SAM', 'TOM', 'ANN', 'PAT', 'DON', 'BILL', 'MARK', 'BELLA', 'JOJO'];

describe('find your name: the word bank', () => {
  it('holds distinct upper-case words of 2 to 8 letters and no names', () => {
    expect(new Set(PLATE_WORDS).size).toBe(PLATE_WORDS.length);
    for (const w of PLATE_WORDS) {
      expect(w).toMatch(/^[A-Z]{2,8}$/);
      expect(NAME_LIKE).not.toContain(w);
    }
    for (let n = 2; n <= 8; n += 1) expect(PLATE_WORDS.some((w) => w.length === n)).toBe(true);
  });
});

describe('find your name: planPlates', () => {
  it('uses the curriculum name, upper case, with the default when empty', () => {
    expect(plateName(BASE_CURRICULUM)).toBe('JOJO');
    expect(plateName(named('mia'))).toBe('MIA');
    expect(plateName({ ...BASE_CURRICULUM, playerTwo: { ...BASE_CURRICULUM.playerTwo, name: '  ' } })).toBe('JOJO');
  });

  for (const name of NAMES) {
    for (const level of [1, 2, 3]) {
      it(`${name}, level ${level}: one name plate among distinct bank words`, () => {
        const c = named(name);
        for (const seed of SEEDS) {
          const r = planPlates(c, level, makeRng(seed));
          expect(r.name).toBe(name);
          expect(r.plates).toHaveLength(level === 1 ? 2 : 3);
          expect(new Set(r.plates).size).toBe(r.plates.length);
          expect(r.plates.filter((p) => p === name)).toHaveLength(1);
          for (const p of r.plates) {
            if (p === name) continue;
            expect(PLATE_WORDS).toContain(p);
            expect(isAnagram(p, name)).toBe(false);
          }
        }
      });
    }
  }

  it('level 1 for JOJO: a clearly different word (other first letter, other length, no shared letters)', () => {
    for (const seed of SEEDS) {
      const r = planPlates(BASE_CURRICULUM, 1, makeRng(seed));
      const other = r.plates.find((p) => p !== 'JOJO') as string;
      expect(other[0]).not.toBe('J');
      expect(other.length).not.toBe(4);
      expect(Math.abs(other.length - 4)).toBeLessThanOrEqual(2);
      expect(sharedLetters(other, 'JOJO')).toBe(0);
    }
  });

  it('level 1, any name: the other word starts differently and has another length', () => {
    for (const name of NAMES) {
      for (const seed of SEEDS.slice(0, 80)) {
        const r = planPlates(named(name), 1, makeRng(seed));
        const other = r.plates.find((p) => p !== name) as string;
        expect(other[0]).not.toBe(name[0]);
        expect(other.length).not.toBe(name.length);
      }
    }
  });

  it('level 2 for JOJO: about the same length, starting differently', () => {
    for (const seed of SEEDS) {
      const r = planPlates(BASE_CURRICULUM, 2, makeRng(seed));
      for (const p of r.plates.filter((x) => x !== 'JOJO')) {
        expect(p[0]).not.toBe('J');
        expect(Math.abs(p.length - 4)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('level 3 for JOJO: close words (same or near length, sharing letters)', () => {
    for (const seed of SEEDS) {
      const r = planPlates(BASE_CURRICULUM, 3, makeRng(seed));
      const others = r.plates.filter((x) => x !== 'JOJO');
      for (const p of others) {
        expect(Math.abs(p.length - 4)).toBeLessThanOrEqual(1);
        expect(sharedLetters(p, 'JOJO')).toBeGreaterThanOrEqual(1);
      }
      expect(others.some((p) => p.length === 4 && p[0] === 'J')).toBe(true);
    }
  });

  it('the name moves around and the plan is deterministic for a seed', () => {
    const places = new Set<number>();
    for (const seed of SEEDS) {
      const r = planPlates(BASE_CURRICULUM, 2, makeRng(seed));
      places.add(r.plates.indexOf('JOJO'));
    }
    expect(places.size).toBe(3);
    expect(planPlates(BASE_CURRICULUM, 3, makeRng(9))).toEqual(planPlates(BASE_CURRICULUM, 3, makeRng(9)));
  });

  it('a name that is also a bank word is never offered twice', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const r = planPlates(named('SUN'), 3, makeRng(seed));
      expect(r.plates.filter((p) => p === 'SUN')).toHaveLength(1);
    }
  });

  it('plate letters shrink for long words and stay readable', () => {
    expect(plateFontSize(['JOJO'])).toBeGreaterThan(plateFontSize(['ISABELLA']));
    expect(plateFontSize(['ISABELLA', 'UMBRELLA'])).toBeGreaterThanOrEqual(13);
    expect(plateFontSize(['WOLFGANG'])).toBeGreaterThanOrEqual(12);
    expect(plateFontSize(['AL'])).toBeLessThanOrEqual(25);
  });

  it('every plate in a round fits between the screw dots, even with wide letters', () => {
    for (const name of [...NAMES, 'MATTHEW', 'WOLFGANG', 'WWWWMMMM', 'MMMMMMMM']) {
      for (const level of [1, 2, 3]) {
        for (const seed of SEEDS.slice(0, 40)) {
          const r = planPlates(named(name), level, makeRng(seed));
          const size = plateFontSize(r.plates);
          for (const p of r.plates) expect(plateTextWidth(p, size)).toBeLessThanOrEqual(PLATE_TEXT_W + 1e-6);
        }
      }
    }
  });

  it('the plate follows the display name unless a printed name was set', () => {
    expect(plateNameFor(BASE_CURRICULUM, null, 'Jojo')).toBe('JOJO');
    expect(plateNameFor(BASE_CURRICULUM, null, ' Sam ')).toBe('SAM');
    expect(plateNameFor(named('WOLFGANG'), 'WOLFGANG', 'Jojo')).toBe('WOLFGANG');
    // Not plain plate letters, too short or too long: the curriculum's name.
    expect(plateNameFor(BASE_CURRICULUM, null, 'Zoë')).toBe('JOJO');
    expect(plateNameFor(BASE_CURRICULUM, null, 'J')).toBe('JOJO');
    expect(plateNameFor(BASE_CURRICULUM, null, 'Bartholomew')).toBe('JOJO');
    expect(plateNameFor(BASE_CURRICULUM, '  ', 'Sam')).toBe('SAM');
    const r = planPlates(BASE_CURRICULUM, 2, makeRng(3), 'SAM');
    expect(r.name).toBe('SAM');
    expect(r.plates.filter((p) => p === 'SAM')).toHaveLength(1);
  });
});
