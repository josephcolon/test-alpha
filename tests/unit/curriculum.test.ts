import { describe, expect, it } from 'vitest';
import type { Curriculum, CurriculumPatch } from '../../src/core/types';
import { BASE_CURRICULUM, EMPTY_PATCH, applyPatch, cvcPool, cvcTargets, knownLetters, soundTargets } from '../../src/content/curriculum';
import { deepFreeze, viaJson } from './helpers';

const base = BASE_CURRICULUM;
const patch = (over: Partial<CurriculumPatch> = {}): CurriculumPatch => ({ ...EMPTY_PATCH, ...over });
const firstSoundWords = Object.entries(base.bank.firstSounds).flatMap(([letter, pics]) => pics.map((p) => ({ letter, ...p })));
const allPictures = [...firstSoundWords, ...base.bank.cvc];
const allWords = [...allPictures.map((p) => p.word), ...base.bank.decodable];

describe('applyPatch', () => {
  it('an empty patch changes nothing that matters', () => {
    const c = applyPatch(base, EMPTY_PATCH);
    expect(c).toEqual({ ...base, playerTwo: { ...base.playerTwo, name: base.playerTwo.name.toUpperCase() } });
    expect(c).not.toBe(base);
  });

  it('never mutates the curriculum or the patch', () => {
    const frozenBase = deepFreeze(viaJson(base));
    const snapshot = viaJson(frozenBase);
    const p = deepFreeze(
      patch({ lettersAdded: ['h', 'R'], lettersRemoved: ['m', 'b'], newestLetter: 'h', sightWordsAdded: ['and'], sightWordsRemoved: ['the'], sumsTo: 10, playerTwoName: 'jo' }),
    );
    const c = applyPatch(frozenBase, p);
    expect(frozenBase).toEqual(snapshot);
    expect(c.playerOne.letters).not.toBe(frozenBase.playerOne.letters);
    expect(() => applyPatch(frozenBase, EMPTY_PATCH)).not.toThrow();
  });

  it('adds letters at the end, in lower case, without duplicates', () => {
    const c = applyPatch(base, patch({ lettersAdded: ['h', 'R', 'm', 'h'] }));
    expect(c.playerOne.letters).toEqual([...base.playerOne.letters, 'h', 'r']);
  });

  it('a letter introduced earlier moves to the taught letters when added', () => {
    const c = applyPatch(base, patch({ lettersAdded: ['b'] }));
    expect(c.playerOne.letters).toContain('b');
    expect(c.playerOne.lettersEarlier).not.toContain('b');
    expect(knownLetters(c).filter((l) => l === 'b')).toHaveLength(1);
  });

  it('removes letters from both lists, whatever their case', () => {
    const c = applyPatch(base, patch({ lettersRemoved: ['M', 'f'] }));
    expect(c.playerOne.letters).not.toContain('m');
    expect(c.playerOne.lettersEarlier).not.toContain('f');
    expect(knownLetters(c)).not.toContain('m');
    expect(knownLetters(c)).not.toContain('f');
    expect(c.playerOne.letters).toHaveLength(base.playerOne.letters.length - 1);
  });

  it('removing wins over adding', () => {
    const c = applyPatch(base, patch({ lettersAdded: ['h'], lettersRemoved: ['h'] }));
    expect(c.playerOne.letters).toEqual(base.playerOne.letters);
  });

  it('the newest letter follows the patch when it is a taught letter', () => {
    expect(applyPatch(base, patch({ lettersAdded: ['h'], newestLetter: 'h' })).playerOne.newestLetter).toBe('h');
    expect(applyPatch(base, patch({ newestLetter: 'm' })).playerOne.newestLetter).toBe('m');
    // Not taught: the bundled one stays.
    expect(applyPatch(base, patch({ newestLetter: 'q' })).playerOne.newestLetter).toBe(base.playerOne.newestLetter);
  });

  it('if the newest letter is removed, the last taught letter takes its place', () => {
    const c = applyPatch(base, patch({ lettersRemoved: [base.playerOne.newestLetter] }));
    expect(c.playerOne.newestLetter).toBe(c.playerOne.letters[c.playerOne.letters.length - 1]);
    expect(c.playerOne.letters).toContain(c.playerOne.newestLetter);
  });

  it('with every letter removed there is no newest letter', () => {
    const c = applyPatch(base, patch({ lettersRemoved: [...base.playerOne.letters] }));
    expect(c.playerOne.letters).toEqual([]);
    expect(c.playerOne.newestLetter).toBe('');
  });

  it('adds and removes sight words, keeping their case', () => {
    const c = applyPatch(base, patch({ sightWordsAdded: ['and', 'the', 'my'], sightWordsRemoved: ['I', 'go'] }));
    expect(c.playerOne.sightWords).toEqual([...base.playerOne.sightWords.filter((w) => w !== 'I' && w !== 'go'), 'and', 'my']);
  });

  it('sumsTo is overridden only when set', () => {
    expect(applyPatch(base, patch()).playerOne.math.sumsTo).toBe(base.playerOne.math.sumsTo);
    expect(applyPatch(base, patch({ sumsTo: 10 })).playerOne.math.sumsTo).toBe(10);
    expect(applyPatch(base, patch({ sumsTo: 5 })).playerOne.math.sumsTo).toBe(5);
    // The rest of the maths settings are untouched.
    expect(applyPatch(base, patch({ sumsTo: 10 })).playerOne.math).toEqual({ ...base.playerOne.math, sumsTo: 10 });
  });

  it('the printed name is upper-cased', () => {
    expect(applyPatch(base, patch({ playerTwoName: 'jojo' })).playerTwo.name).toBe('JOJO');
    expect(applyPatch(base, patch({ playerTwoName: 'Jo' })).playerTwo.name).toBe('JO');
    expect(applyPatch(base, patch()).playerTwo.name).toBe(base.playerTwo.name.toUpperCase());
    const lower: Curriculum = { ...base, playerTwo: { ...base.playerTwo, name: 'jojo' } };
    expect(applyPatch(lower, patch()).playerTwo.name).toBe('JOJO');
  });

  it('the bank and the rest of player two are carried over as they are', () => {
    const c = applyPatch(base, patch({ lettersAdded: ['h'], playerTwoName: 'jo' }));
    expect(c.bank).toBe(base.bank);
    expect({ ...c.playerTwo, name: '' }).toEqual({ ...base.playerTwo, name: '' });
    expect(c.version).toBe(base.version);
  });
});

describe('targets', () => {
  it('knownLetters is taught plus earlier letters, once each', () => {
    const known = knownLetters(base);
    expect(known).toEqual([...base.playerOne.letters, ...base.playerOne.lettersEarlier]);
    expect(new Set(known).size).toBe(known.length);
  });

  it('a sound target needs three pictures', () => {
    const targets = soundTargets(base);
    for (const l of targets) expect(base.bank.firstSounds[l].length).toBeGreaterThanOrEqual(3);
    for (const l of knownLetters(base)) {
      expect(targets.includes(l)).toBe((base.bank.firstSounds[l] ?? []).length >= 3);
    }
    expect(targets).not.toContain('u'); // one picture only
    expect(targets.length).toBeGreaterThanOrEqual(8);
  });

  it('exactly two pictures are not enough; a third makes the letter a target', () => {
    const two: Curriculum = { ...base, bank: { ...base.bank, firstSounds: { ...base.bank.firstSounds, m: base.bank.firstSounds.m.slice(0, 2) } } };
    expect(soundTargets(two)).not.toContain('m');
    const three: Curriculum = { ...base, bank: { ...base.bank, firstSounds: { ...base.bank.firstSounds, m: base.bank.firstSounds.m.slice(0, 3) } } };
    expect(soundTargets(three)).toContain('m');
  });

  it('sound targets are only ever known letters, and adding a letter brings its pictures in', () => {
    expect(soundTargets(base)).not.toContain('h');
    const c = applyPatch(base, patch({ lettersAdded: ['h', 'z'] }));
    expect(soundTargets(c)).toContain('h');
    expect(soundTargets(c)).not.toContain('z'); // known now, but with one picture only
    const without = applyPatch(base, patch({ lettersRemoved: ['m'] }));
    expect(soundTargets(without)).not.toContain('m');
  });

  it('a letter with no pictures at all is simply not a target', () => {
    const c = applyPatch(base, patch({ lettersAdded: ['q'] }));
    expect(soundTargets(c)).not.toContain('q');
  });

  it('cvcTargets and cvcPool use known letters only', () => {
    const check = (c: Curriculum): void => {
      const known = new Set(knownLetters(c));
      for (const p of cvcTargets(c)) for (const ch of p.word) expect(known.has(ch), `${p.word}`).toBe(true);
      for (const w of cvcPool(c)) for (const ch of w) expect(known.has(ch), w).toBe(true);
      // And nothing decodable is left out.
      for (const p of c.bank.cvc) expect(cvcTargets(c).includes(p)).toBe([...p.word].every((ch) => known.has(ch)));
    };
    check(base);
    check(applyPatch(base, patch({ lettersAdded: ['h', 'e', 'g'] })));
    check(applyPatch(base, patch({ lettersRemoved: ['a'] })));
    check(applyPatch(base, patch({ lettersRemoved: [...base.playerOne.letters, ...base.playerOne.lettersEarlier] })));
  });

  it('the bundled curriculum has plenty to ask about', () => {
    expect(cvcTargets(base).length).toBeGreaterThanOrEqual(8);
    expect(cvcPool(base).length).toBeGreaterThanOrEqual(30);
    expect(cvcTargets(base).map((p) => p.word)).toContain('cat');
    expect(cvcTargets(base).map((p) => p.word)).not.toContain('hat'); // h is not known yet
  });

  it('the pool holds every target, and words only once', () => {
    const pool = cvcPool(base);
    for (const p of cvcTargets(base)) expect(pool).toContain(p.word);
    expect(new Set(pool).size).toBe(pool.length);
  });

  it('removing a vowel removes the words that need it', () => {
    const c = applyPatch(base, patch({ lettersRemoved: ['a'] }));
    expect(cvcTargets(c).map((p) => p.word)).not.toContain('cat');
    expect(cvcPool(c).every((w) => !w.includes('a'))).toBe(true);
  });

  it('adding a letter brings in its CVC words', () => {
    const c = applyPatch(base, patch({ lettersAdded: ['h'] }));
    expect(cvcTargets(c).map((p) => p.word)).toContain('hat');
    expect(cvcPool(c)).toContain('hot');
  });
});

describe('the bundled curriculum file', () => {
  it('has the expected shape', () => {
    expect(base.version).toBe(1);
    expect(base.playerOne.letters).toContain(base.playerOne.newestLetter);
    expect([5, 10]).toContain(base.playerOne.math.sumsTo);
    expect(base.playerTwo.name).toBe(base.playerTwo.name.toUpperCase());
    expect(base.playerTwo.countStart).toBeLessThanOrEqual(base.playerTwo.countMax);
    expect(base.playerTwo.colors.length).toBeGreaterThanOrEqual(3);
    expect(base.playerTwo.shapes.length).toBeGreaterThanOrEqual(3);
  });

  it('letters are single lower-case letters, listed once', () => {
    const all = [...base.playerOne.letters, ...base.playerOne.lettersEarlier];
    for (const l of all) expect(l).toMatch(/^[a-z]$/);
    expect(new Set(all).size).toBe(all.length);
    for (const l of Object.keys(base.bank.firstSounds)) expect(l).toMatch(/^[a-z]$/);
  });

  it('every picture has an emoji or an art id, and not both', () => {
    for (const p of allPictures) {
      const hasEmoji = typeof p.emoji === 'string' && p.emoji.length > 0;
      const hasArt = typeof p.art === 'string' && p.art.length > 0;
      expect(hasEmoji || hasArt, p.word).toBe(true);
      expect(hasEmoji && hasArt, p.word).toBe(false);
    }
  });

  it('art ids are simple names', () => {
    for (const p of allPictures) if (p.art) expect(p.art).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it('every word in the bank is lower case', () => {
    for (const w of allWords) {
      expect(w, w).toBe(w.toLowerCase());
      expect(w).toMatch(/^[a-z]+(-[a-z]+)?$/);
    }
  });

  it('every first-sound word starts with its letter', () => {
    for (const p of firstSoundWords) expect(p.word[0], p.word).toBe(p.letter);
  });

  it('no first-sound word starts with a blend or digraph that would mislead', () => {
    // Two consonants that run together (or make a new sound) hide the first sound from a beginner.
    const BLENDS = [
      'bl', 'br', 'ch', 'cl', 'cr', 'dr', 'dw', 'fl', 'fr', 'gh', 'gl', 'gn', 'gr', 'kn', 'ph', 'pl', 'pr', 'qu',
      'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'th', 'tr', 'tw', 'wh', 'wr',
    ];
    for (const p of firstSoundWords) {
      expect(BLENDS.includes(p.word.slice(0, 2)), `${p.word} starts with a blend`).toBe(false);
    }
  });

  it('no first-sound word starts with a letter that says something else', () => {
    // Soft c, the commonest soft g words, silent letters, and vowel teams that do not say the short vowel.
    const MISLEADING = /^(ce|ci|cy|gem|giant|giraffe|gym|kn|wr|gn|ps|pn|ho(ur|n)|one|eye|ice|ear|eagle|oa|ou|ow|oo|ai|au|aw|ea|ei|eu|ui|uni|use)/;
    for (const p of firstSoundWords) expect(MISLEADING.test(p.word), p.word).toBe(false);
  });

  it('no picture word is used for two letters, or twice for one', () => {
    const words = firstSoundWords.map((p) => p.word);
    expect(new Set(words).size).toBe(words.length);
  });

  it('CVC and decodable words are three letters: consonant, short vowel, consonant', () => {
    for (const w of [...base.bank.cvc.map((p) => p.word), ...base.bank.decodable]) {
      expect(w, w).toMatch(/^[b-df-hj-np-tv-z][aeiou][b-df-hj-np-tv-z]$/);
    }
  });

  it('no CVC word is listed twice, and wrong-choice words are not also pictures', () => {
    const pics = base.bank.cvc.map((p) => p.word);
    expect(new Set(pics).size).toBe(pics.length);
    expect(new Set(base.bank.decodable).size).toBe(base.bank.decodable.length);
    for (const w of base.bank.decodable) expect(pics, w).not.toContain(w);
  });

  it('the same word always has the same picture', () => {
    const seen = new Map<string, string>();
    for (const p of allPictures) {
      const pic = p.emoji ?? `art:${p.art}`;
      if (seen.has(p.word)) expect(pic, p.word).toBe(seen.get(p.word));
      seen.set(p.word, pic);
    }
  });

  it('nothing in the bank is an insect or a spider', () => {
    const CRAWLIES = [
      'ant', 'bee', 'bug', 'fly', 'wasp', 'moth', 'gnat', 'flea', 'tick', 'mite', 'lice', 'louse', 'worm', 'slug', 'grub',
      'spider', 'beetle', 'hornet', 'cricket', 'roach', 'cockroach', 'mosquito', 'midge', 'caterpillar', 'butterfly',
      'ladybug', 'ladybird', 'dragonfly', 'firefly', 'grasshopper', 'locust', 'termite', 'earwig', 'centipede',
      'millipede', 'scorpion', 'tarantula', 'web', 'cobweb', 'maggot', 'larva', 'bumblebee', 'mantis', 'weevil', 'aphid',
    ];
    for (const w of allWords) expect(CRAWLIES, w).not.toContain(w);
    for (const p of allPictures) if (p.art) expect(CRAWLIES, p.art).not.toContain(p.art);
    // And no crawly emoji either.
    const EMOJI = ['🐜', '🐝', '🐛', '🦋', '🐞', '🦗', '🕷️', '🕷', '🕸️', '🕸', '🦂', '🦟', '🪰', '🪱', '🪲', '🪳', '🐌'];
    for (const p of allPictures) if (p.emoji) expect(EMOJI, p.word).not.toContain(p.emoji);
  });

  it('sight words are short words; only "I" is upper case', () => {
    for (const w of base.playerOne.sightWords) {
      expect(w).toMatch(/^[A-Za-z]{1,5}$/);
      if (w !== 'I') expect(w).toBe(w.toLowerCase());
    }
    expect(new Set(base.playerOne.sightWords).size).toBe(base.playerOne.sightWords.length);
  });
});
