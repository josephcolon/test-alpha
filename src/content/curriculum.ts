/**
 * Loads the bundled curriculum file and layers grown-up panel edits over it.
 * Pure functions only (unit tested).
 */
import type { Curriculum, CurriculumPatch, PictureRef } from '../core/types';
import raw from './curriculum.json';

export const BASE_CURRICULUM = raw as unknown as Curriculum;

export const EMPTY_PATCH: CurriculumPatch = {
  lettersAdded: [],
  lettersRemoved: [],
  newestLetter: null,
  sightWordsAdded: [],
  sightWordsRemoved: [],
  sumsTo: null,
  playerTwoName: null,
};

const uniq = <T>(items: T[]): T[] => [...new Set(items)];

/** The curriculum with the grown-up panel's edits applied. Never mutates its inputs. */
export function applyPatch(base: Curriculum, patch: CurriculumPatch): Curriculum {
  const removedLetters = new Set(patch.lettersRemoved.map((l) => l.toLowerCase()));
  const letters = uniq([...base.playerOne.letters, ...patch.lettersAdded.map((l) => l.toLowerCase())]).filter(
    (l) => !removedLetters.has(l),
  );
  const lettersEarlier = base.playerOne.lettersEarlier.filter((l) => !removedLetters.has(l) && !letters.includes(l));
  const removedWords = new Set(patch.sightWordsRemoved);
  const sightWords = uniq([...base.playerOne.sightWords, ...patch.sightWordsAdded]).filter((w) => !removedWords.has(w));
  const newest =
    patch.newestLetter && letters.includes(patch.newestLetter)
      ? patch.newestLetter
      : letters.includes(base.playerOne.newestLetter)
        ? base.playerOne.newestLetter
        : (letters[letters.length - 1] ?? '');
  return {
    ...base,
    playerOne: {
      ...base.playerOne,
      letters,
      lettersEarlier,
      newestLetter: newest,
      sightWords,
      math: { ...base.playerOne.math, sumsTo: patch.sumsTo ?? base.playerOne.math.sumsTo },
    },
    playerTwo: {
      ...base.playerTwo,
      name: (patch.playerTwoName ?? base.playerTwo.name).toUpperCase(),
    },
  };
}

/** Every letter player one may be shown: taught letters plus those introduced earlier. */
export function knownLetters(c: Curriculum): string[] {
  return uniq([...c.playerOne.letters, ...c.playerOne.lettersEarlier]);
}

/** Letters that can be a first-sound target: known, with at least three clear pictures. */
export function soundTargets(c: Curriculum): string[] {
  return knownLetters(c).filter((l) => (c.bank.firstSounds[l] ?? []).length >= 3);
}

const decodable = (word: string, letters: Set<string>): boolean => [...word.toLowerCase()].every((ch) => letters.has(ch));

/** Picturable CVC words that use only known letters. */
export function cvcTargets(c: Curriculum): PictureRef[] {
  const known = new Set(knownLetters(c));
  return c.bank.cvc.filter((p) => decodable(p.word, known));
}

/** Decodable words usable as wrong choices (includes the picturable ones). */
export function cvcPool(c: Curriculum): string[] {
  const known = new Set(knownLetters(c));
  return uniq([...c.bank.cvc.map((p) => p.word), ...c.bank.decodable]).filter((w) => decodable(w, known));
}
