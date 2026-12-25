/**
 * The grown-up panel's "start a new trip" and "reset everything" set a
 * pending reset and reload; the state module applies it once at load,
 * before anything is read.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const P = 'roadhome.v1.';

class MemoryStorage {
  private m = new Map<string, string>();
  get length(): number {
    return this.m.size;
  }
  key(i: number): string | null {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, String(v));
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  clear(): void {
    this.m.clear();
  }
}

let store: MemoryStorage;

const seed = (pending: string | null): void => {
  store.setItem(P + 'settings', JSON.stringify({ names: { p1: 'Rider', p2: 'Driver' }, p1Side: 'right' }));
  store.setItem(P + 'progress', JSON.stringify({ tripsCompleted: 5 }));
  store.setItem(P + 'curriculumPatch', JSON.stringify({ lettersAdded: ['g'], newestLetter: 'g' }));
  store.setItem(P + 'session', JSON.stringify({ trip: 'old' }));
  store.setItem(P + 'left', JSON.stringify({ trip: 'left' }));
  store.setItem(P + 'photo.p1', JSON.stringify('data:image/jpeg;base64,AAAA'));
  store.setItem('other.app', 'kept');
  if (pending) store.setItem(P + 'pendingReset', JSON.stringify(pending));
};

const loadState = async () => {
  vi.resetModules();
  return import('../../src/state');
};

beforeEach(() => {
  store = new MemoryStorage();
  vi.stubGlobal('localStorage', store);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('pending reset at load', () => {
  it('does nothing when no reset is pending', async () => {
    seed(null);
    const s = await loadState();
    expect(s.state.settings.names.p1).toBe('Rider');
    expect(store.getItem(P + 'session')).not.toBeNull();
    expect(store.getItem(P + 'photo.p1')).not.toBeNull();
  });

  it("'trip' clears only the saved trip, once", async () => {
    seed('trip');
    const s = await loadState();
    expect(store.getItem(P + 'session')).toBeNull();
    expect(store.getItem(P + 'left')).toBeNull();
    expect(store.getItem(P + 'pendingReset')).toBeNull();
    expect(store.getItem(P + 'settings')).not.toBeNull();
    expect(store.getItem(P + 'progress')).not.toBeNull();
    expect(store.getItem(P + 'curriculumPatch')).not.toBeNull();
    expect(store.getItem(P + 'photo.p1')).not.toBeNull();
    expect(s.state.settings.names.p1).toBe('Rider');
    expect(s.state.photos.p1).toMatch(/^data:image/);
  });

  it("'all' clears every game key (and only the game's keys)", async () => {
    seed('all');
    const s = await loadState();
    for (const k of ['settings', 'progress', 'curriculumPatch', 'session', 'photo.p1', 'pendingReset']) {
      expect(store.getItem(P + k)).toBeNull();
    }
    expect(store.getItem('other.app')).toBe('kept');
    expect(s.state.settings.names).toEqual(s.DEFAULT_SETTINGS.names);
    expect(s.state.settings.p1Side).toBe('left');
    expect(s.state.photos.p1).toBeNull();
  });

  it('resetOnReload stores the request for the next load only', async () => {
    seed(null);
    const s = await loadState();
    s.resetOnReload('trip');
    expect(JSON.parse(store.getItem(P + 'pendingReset') ?? 'null')).toBe('trip');
    // the current page is untouched until it reloads
    expect(store.getItem(P + 'session')).not.toBeNull();
    await loadState();
    expect(store.getItem(P + 'session')).toBeNull();
    expect(store.getItem(P + 'pendingReset')).toBeNull();
    // a second load does not clear again
    store.setItem(P + 'session', JSON.stringify({ trip: 'new' }));
    await loadState();
    expect(store.getItem(P + 'session')).not.toBeNull();
  });
});
