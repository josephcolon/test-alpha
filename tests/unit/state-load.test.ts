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

describe('a save from before there were places and five levels', () => {
  it('counts its finished trips for the map, its last stops as plays, and has met nothing new yet', async () => {
    store.set(P + 'progress', JSON.stringify({ tripsCompleted: 6, recent: { p1: ['rainbow', 'print-shop', 'rainbow'], p2: ['car-wash'] }, skills: { p1: { rainbow: 3 } } }));
    const { state } = await loadState();
    expect(state.progress.places).toEqual(['valley']);
    expect(state.progress.plays).toEqual({ 'p1:rainbow': 2, 'p1:print-shop': 1, 'p2:car-wash': 1 });
    expect([state.progress.seen, state.progress.recentTogether]).toEqual([[], []]);
  });

  it('a new one has been nowhere', async () => {
    expect((await loadState()).state.progress.places).toEqual([]);
  });

  it('odd values in the new fields are left out', async () => {
    store.set(P + 'progress', JSON.stringify({ tripsCompleted: 2, places: ['farm', 'moon', 4], seen: ['pattern.waves', 7], plays: 'many' }));
    const { state } = await loadState();
    expect(state.progress.places).toEqual(['farm']);
    expect(state.progress.seen).toEqual(['pattern.waves']);
    expect(state.progress.plays).toEqual({});
  });
});

describe('loading a damaged save', () => {
  it('keeps the default for null objects and wrongly typed names', async () => {
    store.set(P + 'settings', JSON.stringify({ names: null, tripsPerSitting: 'lots', level: { p1: 2, p2: 'auto' } }));
    store.set(P + 'progress', JSON.stringify({ sitting: null, recent: null, tripsCompleted: 4 }));
    store.set(P + 'curriculumPatch', JSON.stringify({ lettersAdded: 'g' }));
    const s = await loadState();
    expect(s.state.settings.names).toEqual({ p1: 'Lina', p2: 'Jojo' });
    expect(s.state.settings.tripsPerSitting).toBe(0);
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

  it('who rode last: one of the three, or nobody', async () => {
    for (const [stored, read] of [['p1', 'p1'], ['both', 'both'], ['p9', null], [4, null], [undefined, null]] as const) {
      store.set(P + 'progress', JSON.stringify({ lastWho: stored }));
      expect((await loadState()).state.progress.lastWho).toBe(read);
    }
  });
});

describe('the resting road is off by default: a save moves over once', () => {
  const resting = { tripsCompleted: 6, sitting: { count: 0, lastEndedAt: 50, restUntil: 9e15 } };
  const read = (key: string): Record<string, unknown> => JSON.parse(store.get(P + key) ?? 'null') as Record<string, unknown>;

  it('a new install has no limit', async () => {
    const s = await loadState();
    expect(s.state.settings.tripsPerSitting).toBe(0);
    expect(read('version')).toBe(2);
  });

  it('the old default of 2 becomes no limit, and a road that rests right now wakes', async () => {
    store.set(P + 'settings', JSON.stringify({ tripsPerSitting: 2, voice: false }));
    store.set(P + 'progress', JSON.stringify(resting));
    const s = await loadState();
    expect(s.state.settings).toMatchObject({ tripsPerSitting: 0, voice: false });
    expect(s.state.progress.sitting).toEqual({ count: 0, lastEndedAt: 50, restUntil: 0 });
    expect(s.state.progress.tripsCompleted).toBe(6);
    // Stored that way too.
    expect(read('settings').tripsPerSitting).toBe(0);
    expect(read('progress').sitting).toEqual({ count: 0, lastEndedAt: 50, restUntil: 0 });
  });

  it('a save whose settings were never changed had the default as well: its road wakes', async () => {
    store.set(P + 'progress', JSON.stringify(resting));
    const s = await loadState();
    expect(s.state.settings.tripsPerSitting).toBe(0);
    expect(s.state.progress.sitting.restUntil).toBe(0);
  });

  it('a limit the grown-up chose stays, and so does the rest it asked for', async () => {
    for (const limit of [0, 1, 3, 4]) {
      store.clear();
      store.set(P + 'settings', JSON.stringify({ tripsPerSitting: limit }));
      store.set(P + 'progress', JSON.stringify(resting));
      const s = await loadState();
      expect(s.state.settings.tripsPerSitting).toBe(limit);
      expect(s.state.progress.sitting.restUntil).toBe(9e15);
    }
  });

  it('happens once: a limit of 2 chosen afterwards is kept', async () => {
    store.set(P + 'settings', JSON.stringify({ tripsPerSitting: 2 }));
    (await loadState()).updateSettings({ tripsPerSitting: 2 });
    expect((await loadState()).state.settings.tripsPerSitting).toBe(2);
  });

  it('a limit of 2 chosen right after "reset everything" is kept too', async () => {
    const s = await loadState();
    s.resetEverything();
    s.updateSettings({ tripsPerSitting: 2 });
    expect((await loadState()).state.settings.tripsPerSitting).toBe(2);
  });

  it('damaged saves do not stop it', async () => {
    for (const bad of ['null', '7', '"x"', '[]', '{"sitting":4}', '{not json']) {
      store.clear();
      store.set(P + 'settings', bad);
      store.set(P + 'progress', bad);
      const s = await loadState();
      expect(s.state.settings.tripsPerSitting).toBe(0);
      expect(s.state.progress.sitting.restUntil).toBe(0);
    }
  });
});
