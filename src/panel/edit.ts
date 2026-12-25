/**
 * Pure helpers for the grown-up panel: curriculum edits as patch changes,
 * input clean-up, the photo crop and the resting-road status. No DOM access
 * (unit tested in tests/unit/panel.test.ts).
 */
import { soundTargets } from '../content/curriculum';
import type { Curriculum, CurriculumPatch, Progress } from '../core/types';
import { canStartTrip } from '../engine';

const uniq = <T>(items: T[]): T[] => [...new Set(items)];
const without = <T>(items: T[], item: T): T[] => items.filter((x) => x !== item);

export const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

/** A letter as the panel shows it, read from the curriculum in effect. */
export type LetterStatus = 'newest' | 'taught' | 'earlier' | 'none';

export function letterStatus(c: Curriculum, letter: string): LetterStatus {
  if (c.playerOne.newestLetter === letter && c.playerOne.letters.includes(letter)) return 'newest';
  if (c.playerOne.letters.includes(letter)) return 'taught';
  if (c.playerOne.lettersEarlier.includes(letter)) return 'earlier';
  return 'none';
}

/** Pictures a letter has in the bank; three are needed before it can be asked about. */
export const pictureCount = (c: Curriculum, letter: string): number => (c.bank.firstSounds[letter] ?? []).length;

/** Teach a letter this week: it joins the taught letters and becomes the newest. */
export function addLetter(patch: CurriculumPatch, base: Curriculum, letter: string): CurriculumPatch {
  const l = letter.toLowerCase();
  return {
    ...patch,
    lettersRemoved: without(patch.lettersRemoved, l),
    lettersAdded: base.playerOne.letters.includes(l) ? without(patch.lettersAdded, l) : uniq([...patch.lettersAdded, l]),
    newestLetter: l,
  };
}

/** Mark an already taught letter as this week's newest. */
export function makeNewest(patch: CurriculumPatch, letter: string): CurriculumPatch {
  return { ...patch, newestLetter: letter.toLowerCase() };
}

/** Stop using a letter at all (neither asked about nor shown as a wrong choice). */
export function removeLetter(patch: CurriculumPatch, base: Curriculum, letter: string): CurriculumPatch {
  const l = letter.toLowerCase();
  const inBase = base.playerOne.letters.includes(l) || base.playerOne.lettersEarlier.includes(l);
  return {
    ...patch,
    lettersAdded: without(patch.lettersAdded, l),
    lettersRemoved: inBase ? uniq([...patch.lettersRemoved, l]) : without(patch.lettersRemoved, l),
    newestLetter: patch.newestLetter === l ? null : patch.newestLetter,
  };
}

/** Longest sight word the panel accepts: longer words do not fit on a word-stop plank. */
export const MAX_WORD = 6;

/** A typed sight word cleaned up (lowercase letters only, "i" becomes "I"), or null if it is not one. */
export function cleanSightWord(raw: string): string | null {
  const w = raw.trim().toLowerCase();
  if (!/^[a-z]+$/.test(w) || w.length > MAX_WORD) return null;
  return w === 'i' ? 'I' : w;
}

export function addSightWord(patch: CurriculumPatch, base: Curriculum, word: string): CurriculumPatch {
  return {
    ...patch,
    sightWordsRemoved: without(patch.sightWordsRemoved, word),
    sightWordsAdded: base.playerOne.sightWords.includes(word)
      ? without(patch.sightWordsAdded, word)
      : uniq([...patch.sightWordsAdded, word]),
  };
}

export function removeSightWord(patch: CurriculumPatch, base: Curriculum, word: string): CurriculumPatch {
  return {
    ...patch,
    sightWordsAdded: without(patch.sightWordsAdded, word),
    sightWordsRemoved: base.playerOne.sightWords.includes(word)
      ? uniq([...patch.sightWordsRemoved, word])
      : without(patch.sightWordsRemoved, word),
  };
}

/** Fewest askable letters / sight words that still give player one's stops real choices. */
export const MIN_LETTERS = 3;
export const MIN_WORDS = 3;

/** Sight words the word stop can use: distinct (ignoring case), one word, short enough for a plank. */
export function usableSightWords(c: Curriculum): string[] {
  const seen = new Set<string>();
  return c.playerOne.sightWords.filter((raw) => {
    const w = raw.trim();
    const key = w.toLowerCase();
    if (!w || /\s/.test(w) || w.length > MAX_WORD || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Plain warnings when the week's letters or sight words are too few for player one's stops. */
export function curriculumWarnings(c: Curriculum): { letters: string | null; words: string | null } {
  const asked = soundTargets(c).length;
  const words = usableSightWords(c).length;
  return {
    letters:
      asked < MIN_LETTERS
        ? `Only ${asked} letter${asked === 1 ? '' : 's'} can be asked about. Keep at least ${MIN_LETTERS} taught letters with pictures, or the letter stop has too little to choose from.`
        : null,
    words:
      words < MIN_WORDS
        ? `Only ${words} sight word${words === 1 ? '' : 's'} left. Keep at least ${MIN_WORDS} so the word stop has choices.`
        : null,
  };
}

/** Longest display name. */
export const MAX_NAME = 14;

/** A display name as typed, kept to a sensible length (an empty name falls back to the default elsewhere). */
export const cleanName = (raw: string): string => raw.replace(/\s+/g, ' ').replace(/^\s+/, '').slice(0, MAX_NAME);

/** Longest printed name on player two's licence plate. */
export const MAX_PLATE = 8;

/** Player two's printed name: capital letters only. Empty means "use the default". */
export function cleanPlate(raw: string): string | null {
  const p = raw
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, MAX_PLATE);
  return p.length > 0 ? p : null;
}

/** The centred square of a w x h image (what the round badge shows). */
export function coverCrop(w: number, h: number): { sx: number; sy: number; size: number } {
  const size = Math.max(0, Math.min(w, h));
  return { sx: Math.max(0, (w - size) / 2), sy: Math.max(0, (h - size) / 2), size };
}

/** Whether the road is resting, and until when (wall-clock ms). */
export function restStatus(progress: Progress, now: number): { resting: boolean; until: number } {
  const until = progress.sitting.restUntil;
  return { resting: !canStartTrip(progress, now), until };
}

/** Trips in a row the panel offers. 0 is no limit, the way the game comes. */
export const TRIP_CHOICES = [0, 1, 2, 3, 4] as const;
