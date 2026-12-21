/**
 * A damaged or older save never breaks start-up: a saved value with the wrong
 * shape is left out and the default stays.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const P = 'roadhome.v1.';

let store: Map<string, string>;

const loadState = async () => {
  vi.resetModules();
  return import('../../src/state');
};

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('loading a damaged save', () => {
  it('keeps the default for null objects and wrongly typed names', async () => {
    store.set(P + 'settings', JSON.stringify({ names: null, tripsPerSitting: 'lots', level: { p1: 2, p2: 'auto' } }));
    store.set(P + 'progress', JSON.stringify({ sitting: null, recent: null, tripsCompleted: 4 }));
    store.set(P + 'curriculumPatch', JSON.stringify({ lettersAdded: 'g' }));
    const s = await loadState();
    expect(s.state.settings.names).toEqual({ p1: 'Lina', p2: 'Jojo' });
    expect(s.state.settings.tripsPerSitting).toBe(2);
    expect(s.state.settings.level).toEqual({ p1: 2, p2: 'auto' });
    expect(s.state.progress.sitting).toEqual({ count: 0, lastEndedAt: 0, restUntil: 0 });
    expect(s.state.progress.recent).toEqual({ p1: [], p2: [] });
    expect(s.state.progress.tripsCompleted).toBe(4);
    expect(s.state.patch.lettersAdded).toEqual([]);
  });

  it('keeps a good name next to a broken one', async () => {
    store.set(P + 'settings', JSON.stringify({ names: { p1: 5, p2: 'Sam' } }));
    const s = await loadState();
    expect(s.state.settings.names).toEqual({ p1: 'Lina', p2: 'Sam' });
  });

  it('keeps saved rides and skills that the defaults leave empty', async () => {
    store.set(P + 'progress', JSON.stringify({ rides: { p1: 'starlight', p2: null }, skills: { p1: { level: 2 } } }));
    const s = await loadState();
    expect(s.state.progress.rides).toEqual({ p1: 'starlight', p2: null });
    expect(s.state.progress.skills).toEqual({ p1: { level: 2 } });
  });
});
