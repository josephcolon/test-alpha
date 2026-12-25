/**
 * Player one's learning stops: what each visit asks, planned in one go.
 * Pure (no DOM, randomness only through the Rng passed in), so the unit tests
 * can walk through hundreds of visits. Every plan follows the same promises:
 * only this week's letters and words, nothing asked twice in one stop, and a
 * short list gives a shorter stop, never an empty or a broken one.
 */
import { DYE } from '../art/fabrics';
import { shelf } from '../core/supplies';
import { pictureSvg } from '../art/pictures';
import { cvcTargets, knownLetters, soundTargets } from '../content/curriculum';
import type { Rng } from '../core/rng';
import type { Curriculum, DyeColor, PictureRef } from '../core/types';
import { cvcPictureTargets, planAddRound, planWordRound, type AddRound, type WordRound } from './draw-lina-a';
import { FIRST_GEMS, planPattern, SOCKETS, type GemKind, type PatternRound } from './draw-lina-b';

const clampLevel = (level: number): 1 | 2 | 3 => Math.min(3, Math.max(1, Math.round(level) || 1)) as 1 | 2 | 3;

/** Questions in one stop. */
export const ROUNDS = 3;

/* =====================================================================
 * Sound gems: first sounds
 * ===================================================================== */

/** Letters that are easy to mix up by shape. */
const LOOK_ALIKE: Record<string, string> = {
  b: 'dpqh', d: 'bpqa', p: 'bdq', q: 'pbd', m: 'nw', n: 'muh', u: 'nv', a: 'ode', o: 'ace',
  c: 'oe', e: 'co', i: 'lj', l: 'it', t: 'fl', f: 't', h: 'nb', v: 'uw', w: 'vm',
};
/** Letters that can stand for the same first sound: never offered as a wrong choice for each other. */
export const SAME_SOUND: Record<string, string> = { c: 'ks', k: 'cq', q: 'k', s: 'c', j: 'g', g: 'j' };

export const alike = (a: string, b: string): boolean => (LOOK_ALIKE[a] ?? '').includes(b) || (LOOK_ALIKE[b] ?? '').includes(a);

export interface GemRound {
  letter: string;
  picture: PictureRef;
  /** The three letters in display order. */
  letters: string[];
}

const drawable = (p: PictureRef): boolean => Boolean(p.emoji) || (p.art ? pictureSvg(p.art) !== null : false);

/** Letters of this week that may be a wrong gem for `letter`. */
const wrongFor = (c: Curriculum, letter: string): string[] =>
  knownLetters(c).filter((l) => l !== letter && !(SAME_SOUND[letter] ?? '').includes(l) && l.length === 1);

const picturesFor = (c: Curriculum, l: string): PictureRef[] => (c.bank.firstSounds[l] ?? []).filter(drawable);

/** Letters that can be asked: a clear picture, and two other letters of this week to stand beside it. */
export const gemTargets = (c: Curriculum): string[] => soundTargets(c).filter((l) => picturesFor(c, l).length > 0 && wrongFor(c, l).length >= 2);

/** The gems for one letter: level 1 looks clearly different, level 3 looks alike. */
function gemRound(c: Curriculum, lv: number, letter: string, picture: PictureRef, rng: Rng): GemRound {
  const pool = rng.shuffle(wrongFor(c, letter));
  const wrong: string[] = [];
  const take = (ok: (l: string) => boolean): void => {
    for (const l of pool) {
      if (wrong.length >= 2) return;
      if (!wrong.includes(l) && ok(l)) wrong.push(l);
    }
  };
  if (lv <= 1) take((l) => !alike(l, letter) && wrong.every((w) => !alike(w, l)));
  else if (lv >= 3) take((l) => alike(l, letter));
  take(() => true);
  return { letter, picture, letters: rng.shuffle([letter, ...wrong.slice(0, 2)]) };
}

/**
 * One stop of first sounds: a different letter each time. The newest letter
 * comes up in about half the stops. With very few letters a letter may come
 * back, but only with another picture. Empty when nothing can be asked.
 */
export function planGemStop(c: Curriculum, level: number, rng: Rng, rounds = ROUNDS): GemRound[] {
  const lv = clampLevel(level);
  const targets = rng.shuffle(gemTargets(c));
  const newest = c.playerOne.newestLetter;
  if (targets.includes(newest) && rng.chance(0.4)) targets.sort((a, b) => Number(b === newest) - Number(a === newest));
  const asked: Array<{ letter: string; picture: PictureRef }> = targets.slice(0, rounds).map((letter) => ({ letter, picture: rng.pick(picturesFor(c, letter)) }));
  for (const letter of targets) {
    for (const picture of rng.shuffle(picturesFor(c, letter))) {
      if (asked.length >= rounds) break;
      if (!asked.some((a) => a.picture.word === picture.word)) asked.push({ letter, picture });
    }
  }
  return rng.shuffle(asked).map((a) => gemRound(c, lv, a.letter, a.picture, rng));
}

/* =====================================================================
 * Word bridge: planks with whole words, or a word built letter by letter
 * ===================================================================== */

/** Up to three word planks, no word asked twice. A small week steps down a level, or asks fewer. */
export function planBridgeStop(c: Curriculum, level: number, rng: Rng, rounds = ROUNDS): WordRound[] {
  const out: WordRound[] = [];
  const seen = new Set<string>();
  for (let lv = clampLevel(level); lv >= 1 && out.length < rounds; lv -= 1) {
    for (let tries = 0; tries < 40 && out.length < rounds; tries += 1) {
      const r = planWordRound(c, lv, rng);
      if (!r) break;
      const key = r.word.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(r);
    }
  }
  return out;
}

export interface BuildRound {
  word: string;
  picture: PictureRef;
  /** The letter planks on offer, in display order: the word's letters, and from level 2 one more. */
  tiles: string[];
  /** Which places show their letter faintly: all at level 1, the first at level 2, none at level 3. */
  ghosts: boolean[];
}

/** Two words to build letter by letter, each with its own picture. */
export function planBuildStop(c: Curriculum, level: number, rng: Rng): BuildRound[] {
  const lv = clampLevel(level);
  const known = knownLetters(c).filter((l) => l.length === 1);
  const words = rng.sample(cvcPictureTargets(c).filter((p) => p.word.length === 3), 2);
  return words.map((picture) => {
    const word = picture.word.toLowerCase();
    const letters = [...word];
    const others = rng.shuffle(known.filter((l) => !word.includes(l) && letters.every((w) => !(SAME_SOUND[w] ?? '').includes(l))));
    const spare = lv === 1 ? undefined : lv === 2 ? (others.find((l) => letters.every((w) => !alike(l, w))) ?? others[0]) : (others.find((l) => letters.some((w) => alike(l, w))) ?? others[0]);
    let tiles = rng.shuffle(spare ? [...letters, spare] : letters);
    // Never already in order: there is always something to do.
    if (tiles.join('').startsWith(word)) tiles = [...tiles.slice(1), tiles[0]];
    return { word, picture, tiles, ghosts: letters.map((_, i) => lv === 1 || (lv === 2 && i === 0)) };
  });
}

export type BridgeJob = 'bridge' | 'build';
/** The jobs this week's words can fill. */
export function bridgeJobs(c: Curriculum): BridgeJob[] {
  const jobs: BridgeJob[] = [];
  if (([1, 2, 3] as const).some((lv) => planWordRound(c, lv, FIRST) !== null)) jobs.push('bridge');
  if (cvcTargets(c).length > 0 && cvcPictureTargets(c).filter((p) => p.word.length === 3).length > 0) jobs.push('build');
  return jobs;
}
/** A stand-in Rng that always takes the first of everything (whether a round exists never depends on the draw). */
const FIRST: Rng = {
  seed: 0,
  next: () => 0,
  int: (min) => min,
  pick: (items) => items[0],
  shuffle: (items) => items.slice(),
  sample: (items, n) => items.slice(0, Math.max(0, n)),
  chance: () => true,
  fork: () => FIRST,
};

/* =====================================================================
 * Royal add-up: two orders
 * ===================================================================== */

/** The most things to put on by hand in one order. */
export const MOST_ADDED = 5;

/** How many guests bring an order; after them comes the cake. */
const ORDERS = 2;
/** Two sums, never the same two groups twice; the second group (the one she adds) is never a long one. */
export function planTeaStop(c: Curriculum, level: number, rng: Rng, rounds = ORDERS): AddRound[] {
  const out: AddRound[] = [];
  const seen = new Set<string>();
  for (let tries = 0; tries < 300 && out.length < rounds; tries += 1) {
    const r = planAddRound(c, level, rng);
    const order = r.b > MOST_ADDED ? { ...r, a: r.b, b: r.a } : r;
    const key = `${order.a}+${order.b}`;
    if (seen.has(key)) continue;
    // Different totals first; the same total again only when the sums are this small.
    if (tries < 60 && out.some((o) => o.total === order.total)) continue;
    seen.add(key);
    out.push(order);
  }
  return out;
}

/* =====================================================================
 * Crown pattern: two to finish, then one of her own
 * ===================================================================== */

/** Two crowns to finish. The second has other gems (or another pattern) and always two gaps to fill. */
export function planCrownStop(level: number, patterns: readonly string[], rng: Rng, kinds: readonly GemKind[] = FIRST_GEMS): PatternRound[] {
  const first = planPattern(level, patterns, rng, kinds);
  const key = (r: PatternRound): string => `${r.type}:${[...r.unit].sort().join()}`;
  let second = planPattern(level, patterns, rng, kinds);
  for (let i = 0; i < 60 && key(second) === key(first); i += 1) second = planPattern(level, patterns, rng, kinds);
  return [first, { ...second, blanks: [SOCKETS - 2, SOCKETS - 1] }];
}

/** The gems on offer for her own pattern, all different. */
export const planOwnGems = (rng: Rng, kinds: readonly GemKind[] = FIRST_GEMS, count = 3): GemKind[] => rng.sample(kinds, count);

/** Her three gems, repeated all the way round the crown. */
export const repeatUnit = <T>(unit: readonly T[], length = SOCKETS): T[] => Array.from({ length }, (_, i) => unit[i % unit.length]);

/** New gems come into the box as the game grows. */
export const GEM_SHELF = shelf<GemKind>('gem', [...FIRST_GEMS.map((id) => ({ id })), { id: 'drop', level: 3, trips: 3 }, { id: 'moon', level: 4, trips: 5 }, { id: 'flower', level: 5, trips: 8 }]);

/** The dye each gem is kept as (a worn gem is drawn back in its own shape). */
export const GEM_DYE: Record<GemKind, DyeColor> = { heart: 'pink', square: 'blue', star: 'yellow', round: 'green', triangle: 'purple', drop: 'aqua', moon: 'orange', flower: 'red' };

/* =====================================================================
 * Paint the rainbow: two colours to mix first
 * ===================================================================== */

export interface Mix {
  from: [DyeColor, DyeColor];
  to: DyeColor;
}
/** The three colours of the rainbow that two others make. */
export const MIXES: readonly Mix[] = [
  { from: ['red', 'yellow'], to: 'orange' },
  { from: ['blue', 'yellow'], to: 'green' },
  { from: ['red', 'blue'], to: 'purple' },
];

/** The dye nearest to a painted colour, so what lies at the rainbow's end is made of her own colours. */
export function dyeOf(colour: string): DyeColor {
  const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(colour);
  const far = (d: DyeColor): number => {
    const [x, y, z] = rgb(DYE[d]);
    return (x - r) ** 2 + (y - g) ** 2 + (z - b) ** 2;
  };
  const dyes: DyeColor[] = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'pink'];
  return dyes.reduce((best, d) => (far(d) < far(best) ? d : best), dyes[0]);
}
