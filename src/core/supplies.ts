/**
 * Supplies: what is on the shelf today. Every game grows, and what it grows by
 * is stated here, or beside the game, as a shelf: things that come into reach
 * at a level of that game, or after a number of finished trips, whichever is
 * first. Nothing is ever taken away, no child is told that something is still
 * to come, and there is never an empty hook to show it.
 *
 *   const TOOLS = shelf('tool', [
 *     { id: 'wrench' },                    // there from the first day
 *     { id: 'pump', level: 2 },            // from level 2 of this game
 *     { id: 'drill', level: 4, trips: 6 }, // from level 4, or after six trips
 *   ]);
 *   const tools = ctx.supplies(TOOLS);     // ids, in shelf order
 *
 * Pure. In an activity use `ctx.supplies(shelf)`, which knows the level and
 * the trips, and `ctx.somethingNew(shelf, id, el)` for the little sparkle on a
 * thing's first day. A lane's own shelves live beside its own games.
 */
import type { Level, PatternKind, TextureKind, TrimKind, DyeColor } from './types';

export interface Supply<T extends string = string> {
  id: T;
  /** In reach from this level of the game. Left out (with `trips` too): from the start. */
  level?: Level;
  /** In reach after this many finished trips, whatever the level. */
  trips?: number;
}
export interface Shelf<T extends string = string> {
  /** Names the shelf in what has been seen: 'cloth', 'tool'. Shelves with the same things share a name. */
  name: string;
  items: readonly Supply<T>[];
}
export interface Reach {
  level: number;
  trips: number;
}

/** A shelf. At least one thing must be there from the start; the unit tests hold the shared ones to that. */
export const shelf = <T extends string>(name: string, items: readonly Supply<T>[]): Shelf<T> => ({ name, items });

const always = (s: Supply): boolean => s.level === undefined && s.trips === undefined;
export const inReach = (s: Supply, at: Reach): boolean =>
  always(s) || (s.level !== undefined && at.level >= s.level) || (s.trips !== undefined && at.trips >= s.trips);

/** What is on the shelf at this level and after this many trips, in shelf order. Never empty. */
export function available<T extends string>(from: Shelf<T>, at: Reach): T[] {
  const ids = from.items.filter((s) => inReach(s, at)).map((s) => s.id);
  return ids.length > 0 ? ids : from.items.slice(0, 1).map((s) => s.id);
}

/** What is remembered once a thing has had its sparkle. */
export const seenKey = (from: Shelf, id: string): string => `${from.name}.${id}`;
/** True for a thing that came into reach after the first day and has not been met yet. What was always there is not news. */
export const isNew = (from: Shelf, id: string, seen: readonly string[]): boolean => {
  const item = from.items.find((s) => s.id === id);
  return item !== undefined && !always(item) && !seen.includes(seenKey(from, id));
};

export const MAX_SEEN = 600;
export const markSeen = (seen: readonly string[], key: string): string[] => (seen.includes(key) ? [...seen] : [...seen, key].slice(-MAX_SEEN));
/** The list from a save of any age. */
export const cleanSeen = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string'))].slice(-MAX_SEEN) : [];

/* ---------- The shared shelves: cloth, colour and trimmings mean the same in every game ---------- */

export const COLOURS: Shelf<DyeColor> = shelf('colour', [
  { id: 'red' }, { id: 'yellow' }, { id: 'blue' }, { id: 'green' }, { id: 'pink' }, { id: 'purple' }, { id: 'white' },
  { id: 'orange', level: 2, trips: 1 }, { id: 'aqua', level: 2, trips: 2 }, { id: 'brown', level: 3, trips: 4 },
  { id: 'gold', level: 4, trips: 6 }, { id: 'silver', level: 5, trips: 9 },
]);
export const PATTERNS_SHELF: Shelf<PatternKind> = shelf('pattern', [
  { id: 'plain' }, { id: 'stripes' }, { id: 'dots' }, { id: 'hearts' }, { id: 'stars' },
  { id: 'checks', level: 2, trips: 1 }, { id: 'flowers', level: 2, trips: 2 }, { id: 'zigzag', level: 3, trips: 4 },
  { id: 'waves', level: 4, trips: 6 }, { id: 'scales', level: 5, trips: 8 },
]);
export const TEXTURES_SHELF: Shelf<TextureKind> = shelf('texture', [
  { id: 'cotton' }, { id: 'velvet' }, { id: 'satin' }, { id: 'knit', level: 2, trips: 2 }, { id: 'fluffy', level: 3, trips: 4 }, { id: 'sparkle', level: 4, trips: 6 },
]);
export const TRIMS_SHELF: Shelf<TrimKind> = shelf('trim', [
  { id: 'none' }, { id: 'ribbon' }, { id: 'lace' }, { id: 'pompoms', level: 2, trips: 2 }, { id: 'stars', level: 3, trips: 3 }, { id: 'gems', level: 4, trips: 5 },
]);
