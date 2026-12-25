/** What is on the shelf: grows with the level or the trips, never shrinks, never empty. */
import { describe, expect, it } from 'vitest';
import { DYES, PATTERNS, TEXTURES, TRIMS } from '../../src/core/creations';
import { available, cleanSeen, COLOURS, inReach, isNew, markSeen, MAX_SEEN, PATTERNS_SHELF, seenKey, shelf, TEXTURES_SHELF, TRIMS_SHELF, type Shelf } from '../../src/core/supplies';

const TOOLS = shelf('tool', [{ id: 'wrench' }, { id: 'pump', level: 2 }, { id: 'drill', level: 4, trips: 6 }, { id: 'lamp', trips: 3 }]);

describe('a shelf', () => {
  it('has what is in reach at a level or after so many trips, whichever is first, in shelf order', () => {
    expect(available(TOOLS, { level: 1, trips: 0 })).toEqual(['wrench']);
    expect(available(TOOLS, { level: 2, trips: 0 })).toEqual(['wrench', 'pump']);
    expect(available(TOOLS, { level: 1, trips: 6 })).toEqual(['wrench', 'drill', 'lamp']);
    expect(available(TOOLS, { level: 4, trips: 0 })).toEqual(['wrench', 'pump', 'drill']);
    expect(available(TOOLS, { level: 5, trips: 99 })).toEqual(['wrench', 'pump', 'drill', 'lamp']);
    expect(inReach({ id: 'x', level: 3 }, { level: 2, trips: 50 })).toBe(false);
  });

  it('is never empty, even when nothing on it is there from the start', () => {
    expect(available(shelf('late', [{ id: 'a', level: 3 }, { id: 'b', level: 4 }]), { level: 1, trips: 0 })).toEqual(['a']);
  });
});

describe('something new', () => {
  it('is news once, and never for what was there from the first day', () => {
    expect(isNew(TOOLS, 'wrench', [])).toBe(false);
    expect(isNew(TOOLS, 'unknown', [])).toBe(false);
    expect(isNew(TOOLS, 'pump', [])).toBe(true);
    const seen = markSeen([], seenKey(TOOLS, 'pump'));
    expect(isNew(TOOLS, 'pump', seen)).toBe(false);
    expect(isNew(TOOLS, 'drill', seen)).toBe(true);
    expect(markSeen(seen, 'tool.pump')).toEqual(seen);
  });

  it('survives any save', () => {
    for (const odd of [undefined, null, 3, 'x', {}]) expect(cleanSeen(odd)).toEqual([]);
    expect(cleanSeen(['a', 3, 'a', null, 'b'])).toEqual(['a', 'b']);
    expect(cleanSeen(Array.from({ length: MAX_SEEN + 9 }, (_, i) => `k${i}`))).toHaveLength(MAX_SEEN);
  });
});

describe('the shared shelves', () => {
  const all: Array<[Shelf, readonly string[]]> = [[COLOURS, DYES], [PATTERNS_SHELF, PATTERNS], [TEXTURES_SHELF, TEXTURES], [TRIMS_SHELF, TRIMS]];
  it.each(all.map(([s, words]) => [s.name, s, words] as const))('%s: the whole vocabulary, enough from the first day, more at every level', (_, s, words) => {
    expect(s.items.map((i) => i.id).sort()).toEqual([...words].sort());
    let before: string[] = [];
    for (const level of [1, 2, 3, 4, 5]) {
      const now = available(s, { level, trips: 0 });
      expect(now).toEqual(expect.arrayContaining(before));
      before = now;
    }
    expect(available(s, { level: 1, trips: 0 }).length).toBeGreaterThanOrEqual(3);
    expect(before).toHaveLength(words.length);
    expect(available(s, { level: 1, trips: 10 })).toHaveLength(words.length);
  });
});
