/**
 * The grown-up panel's pure helpers: curriculum edits as patches, input
 * clean-up, the photo crop and the resting-road status.
 */
import { describe, expect, it } from 'vitest';
import { applyPatch, BASE_CURRICULUM, EMPTY_PATCH, soundTargets } from '../../src/content/curriculum';
import type { CurriculumPatch, Progress } from '../../src/core/types';
import {
  addLetter,
  addSightWord,
  ALPHABET,
  cleanName,
  cleanPlate,
  cleanSightWord,
  coverCrop,
  curriculumWarnings,
  letterStatus,
  makeNewest,
  MAX_NAME,
  MAX_WORD,
  MIN_LETTERS,
  MIN_WORDS,
  pictureCount,
  removeLetter,
  removeSightWord,
  restStatus,
  usableSightWords,
} from '../../src/panel/edit';
import { DEFAULT_PROGRESS } from '../../src/state';

const base = BASE_CURRICULUM;
const eff = (p: CurriculumPatch) => applyPatch(base, p);

describe('letters', () => {
  it('reads the bundled curriculum', () => {
    const c = eff(EMPTY_PATCH);
    expect(letterStatus(c, base.playerOne.newestLetter)).toBe('newest');
    for (const l of base.playerOne.letters) expect(['taught', 'newest']).toContain(letterStatus(c, l));
    for (const l of base.playerOne.lettersEarlier) expect(letterStatus(c, l)).toBe('earlier');
    expect(ALPHABET).toHaveLength(26);
  });

  it('adding a new letter teaches it and makes it the newest', () => {
    const p = addLetter(EMPTY_PATCH, base, 'g');
    const c = eff(p);
    expect(c.playerOne.letters).toContain('g');
    expect(c.playerOne.newestLetter).toBe('g');
    expect(letterStatus(c, 'g')).toBe('newest');
    expect(soundTargets(c)).toContain('g');
  });

  it('adding a seen-before letter moves it into the taught letters', () => {
    const c = eff(addLetter(EMPTY_PATCH, base, 'b'));
    expect(c.playerOne.letters).toContain('b');
    expect(c.playerOne.lettersEarlier).not.toContain('b');
  });

  it('adding a letter twice keeps one copy; adding a base letter adds nothing to the patch', () => {
    const p = addLetter(addLetter(EMPTY_PATCH, base, 'g'), base, 'G');
    expect(p.lettersAdded).toEqual(['g']);
    expect(addLetter(EMPTY_PATCH, base, 'm').lettersAdded).toEqual([]);
  });

  it('removing works for added, taught and seen-before letters, and undoes cleanly', () => {
    let p = addLetter(EMPTY_PATCH, base, 'g');
    p = removeLetter(p, base, 'g');
    expect(p.lettersAdded).toEqual([]);
    expect(p.lettersRemoved).toEqual([]);
    expect(p.newestLetter).toBeNull();
    expect(letterStatus(eff(p), 'g')).toBe('none');

    p = removeLetter(EMPTY_PATCH, base, 'c');
    expect(letterStatus(eff(p), 'c')).toBe('none');
    p = addLetter(p, base, 'c');
    expect(p.lettersRemoved).toEqual([]);
    expect(letterStatus(eff(p), 'c')).toBe('newest');

    p = removeLetter(EMPTY_PATCH, base, 'b');
    expect(letterStatus(eff(p), 'b')).toBe('none');
  });

  it('removing the newest letter falls back to another taught letter', () => {
    const c = eff(removeLetter(EMPTY_PATCH, base, base.playerOne.newestLetter));
    expect(c.playerOne.letters).toContain(c.playerOne.newestLetter);
  });

  it('marks a taught letter as newest', () => {
    const c = eff(makeNewest(EMPTY_PATCH, 'S'));
    expect(c.playerOne.newestLetter).toBe('s');
  });

  it('every letter of the alphabet can be added, made newest and removed', () => {
    for (const l of ALPHABET) {
      const added = eff(addLetter(EMPTY_PATCH, base, l));
      expect(letterStatus(added, l)).toBe('newest');
      expect(letterStatus(eff(removeLetter(addLetter(EMPTY_PATCH, base, l), base, l)), l)).toBe('none');
    }
  });

  it('counts pictures', () => {
    expect(pictureCount(base, 'm')).toBeGreaterThanOrEqual(3);
    expect(pictureCount(base, 'q')).toBe(0);
  });
});

describe('sight words', () => {
  it('cleans typed words', () => {
    expect(cleanSightWord('  Look ')).toBe('look');
    expect(cleanSightWord('i')).toBe('I');
    expect(cleanSightWord('I')).toBe('I');
    expect(cleanSightWord('no way')).toBeNull();
    expect(cleanSightWord('ab1')).toBeNull();
    expect(cleanSightWord('')).toBeNull();
    expect(cleanSightWord('abcdefghijk')).toBeNull();
  });

  it('adds and removes new and bundled words', () => {
    let p = addSightWord(EMPTY_PATCH, base, 'look');
    expect(eff(p).playerOne.sightWords).toContain('look');
    p = addSightWord(p, base, 'look');
    expect(p.sightWordsAdded).toEqual(['look']);
    p = removeSightWord(p, base, 'look');
    expect(p.sightWordsAdded).toEqual([]);
    expect(eff(p).playerOne.sightWords).not.toContain('look');

    p = removeSightWord(EMPTY_PATCH, base, 'do');
    expect(eff(p).playerOne.sightWords).not.toContain('do');
    p = addSightWord(p, base, 'do');
    expect(p.sightWordsRemoved).toEqual([]);
    expect(p.sightWordsAdded).toEqual([]);
    expect(eff(p).playerOne.sightWords).toContain('do');
  });
});

describe('names', () => {
  it('keeps display names short and tidy', () => {
    expect(cleanName('  Lina')).toBe('Lina');
    expect(cleanName('Jo   jo')).toBe('Jo jo');
    expect(cleanName('x'.repeat(40))).toHaveLength(MAX_NAME);
  });

  it('prints player two\'s name in capitals, empty meaning the default', () => {
    expect(cleanPlate('jojo')).toBe('JOJO');
    expect(cleanPlate('jo jo!2')).toBe('JOJO');
    expect(cleanPlate('  ')).toBeNull();
    expect(cleanPlate('abcdefghijkl')).toBe('ABCDEFGH');
    expect(eff({ ...EMPTY_PATCH, playerTwoName: cleanPlate('jojo') }).playerTwo.name).toBe('JOJO');
  });
});

describe('photo crop', () => {
  it('takes the centred square', () => {
    expect(coverCrop(640, 480)).toEqual({ sx: 80, sy: 0, size: 480 });
    expect(coverCrop(300, 900)).toEqual({ sx: 0, sy: 300, size: 300 });
    expect(coverCrop(200, 200)).toEqual({ sx: 0, sy: 0, size: 200 });
  });
});

describe('resting road', () => {
  const at = (restUntil: number): Progress => ({ ...DEFAULT_PROGRESS, sitting: { count: 0, lastEndedAt: 0, restUntil } });
  it('rests only until the time given', () => {
    expect(restStatus(at(0), 1000).resting).toBe(false);
    expect(restStatus(at(5000), 1000)).toEqual({ resting: true, until: 5000 });
    expect(restStatus(at(5000), 5000).resting).toBe(false);
  });
});

describe('too few letters or words', () => {
  it('the bundled curriculum needs no warning', () => {
    const w = curriculumWarnings(eff(EMPTY_PATCH));
    expect(w.letters).toBeNull();
    expect(w.words).toBeNull();
  });

  it('warns when sight words drop below the floor, and not before', () => {
    let p = EMPTY_PATCH;
    const words = base.playerOne.sightWords;
    for (const w of words.slice(MIN_WORDS)) p = removeSightWord(p, base, w);
    expect(usableSightWords(eff(p))).toHaveLength(MIN_WORDS);
    expect(curriculumWarnings(eff(p)).words).toBeNull();
    p = removeSightWord(p, base, words[0]);
    expect(curriculumWarnings(eff(p)).words).toMatch(/at least 3/);
  });

  it('counts only words that fit on a plank', () => {
    let p = EMPTY_PATCH;
    for (const w of base.playerOne.sightWords) p = removeSightWord(p, base, w);
    p = addSightWord(p, base, 'because');
    p = addSightWord(p, base, 'look');
    expect(usableSightWords(eff(p))).toEqual(['look']);
    expect(curriculumWarnings(eff(p)).words).toMatch(/Only 1 sight word left/);
    expect(cleanSightWord('because')).toBeNull();
    expect(cleanSightWord('little')).toBe('little');
    expect(MAX_WORD).toBe(6);
  });

  it('warns when too few letters can be asked about (as soundTargets sees it)', () => {
    let p = EMPTY_PATCH;
    const c0 = eff(EMPTY_PATCH);
    const asked = soundTargets(c0);
    for (const l of asked.slice(MIN_LETTERS - 1)) p = removeLetter(p, base, l);
    expect(soundTargets(eff(p))).toHaveLength(MIN_LETTERS - 1);
    expect(curriculumWarnings(eff(p)).letters).toMatch(/Only 2 letters/);
    // everything removed: zero askable letters is warned about too
    for (const l of ALPHABET) p = removeLetter(p, base, l);
    expect(curriculumWarnings(eff(p)).letters).toMatch(/Only 0 letters/);
  });
});
