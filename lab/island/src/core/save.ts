/**
 * What the children did stays done.
 *
 * There are two kinds of drawer, both with the same get / set / onWrite:
 * - one GLOBAL drawer: what belongs to the heroes and to the whole journey (coats and hats, things
 *   made, how far every isle has grown, settings, learning);
 * - one drawer PER ISLE: its sand, its ground colours, its wishes, its toys.
 * Each drawer is its own localStorage key, so digging on one isle never rewrites the other four.
 *
 * Storage may throw (a sandboxed frame, a full disk): then everything lives in memory for this visit.
 * A damaged or strange drawer is simply an empty one.
 */
const VERSION = 2;
const PREFIX = `road-home-islands-${VERSION}`;
/** The demo kept one blob for its one island. It is taken over once, then left behind. */
const OLD_KEY = 'road-home-island-1';
/** Seconds between two writes, so that a busy shovel does not write all the time. */
const PACE = 3;

type Data = Record<string, unknown>;
const isData = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v);

function readKey(key: string): Data {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    return isData(v) ? v : {};
  } catch {
    return {};
  }
}

/** One drawer. */
export class Save {
  private data: Data;
  private readonly key: string | null;
  private writers: (() => void)[] = [];
  private dirty = false;
  private wait = 0;
  private closed = false;

  /** `key` is null when nothing may be stored. */
  constructor(key: string | null = null, data: Data | null = null) {
    this.key = key;
    this.data = data ?? (key ? readKey(key) : {});
    // Data that was handed over (from an old save) has to be written at least once.
    this.dirty = data !== null;
  }

  get hasAny(): boolean {
    return Object.keys(this.data).length > 0;
  }

  /** Your own saved value. Read it when installing; `fallback` when there is none. It may be anything: check it. */
  get<T>(slot: string, fallback: T): T {
    const v = Object.prototype.hasOwnProperty.call(this.data, slot) ? this.data[slot] : undefined;
    return v === undefined || v === null ? fallback : (v as T);
  }

  /** Like get, for a slot that has to be an object with keys: anything else counts as empty. */
  record<T>(slot: string): Record<string, T> {
    const v = this.get<unknown>(slot, null);
    return isData(v) ? (v as Record<string, T>) : {};
  }

  /** Store plain JSON. Written to disk a moment later and when the page is hidden. */
  set(slot: string, value: unknown): void {
    this.data[slot] = value;
    this.dirty = true;
  }

  /** For big things (sand, ground colour): called just before writing, to call set(). */
  onWrite(fn: () => void): void {
    this.writers.push(fn);
  }

  /** Something that is only packed in onWrite has changed. */
  touch(): void {
    this.dirty = true;
  }

  update(dt: number): void {
    this.wait += dt;
    if (this.dirty && this.wait > PACE) this.flush();
  }

  flush(): void {
    this.wait = 0;
    if (!this.dirty || this.closed) return;
    // Pack even without storage: the isle has to come back after a trip.
    for (const w of this.writers) {
      try { w(); } catch { /* one broken toy must not cost the others their save */ }
    }
    this.dirty = false;
    if (!this.key) return;
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch { /* full or refused: keep playing */ }
  }

  /** The world that wrote here is gone: write a last time and forget its writers. */
  release(): void {
    this.flush();
    this.writers = [];
  }

  /** Empty the drawer and go on using it: the isle that is built next writes here again. */
  renew(): void {
    this.data = {};
    this.writers = [];
    this.dirty = false;
    if (this.key) try { localStorage.removeItem(this.key); } catch { /* nothing to clear */ }
  }

  /** Forget everything for good. Nothing is written any more: the caller reloads the page. */
  clear(): void {
    this.renew();
    this.closed = true;
  }
}

const HERO = /^(truck|unicorn):/;
/** Slots of the old blob that belong to the heroes and not to the seaside. */
const HERO_SLOTS = ['wear', 'arch'];

/** Splits the demo's one blob: heroes to the global drawer, everything else to the seaside. */
export function splitOld(old: Data): { global: Data; seaside: Data } {
  const global: Data = {}, seaside: Data = {};
  for (const slot of Object.keys(old)) {
    if (HERO_SLOTS.includes(slot)) global[slot] = old[slot];
    else if (slot !== 'coats') seaside[slot] = old[slot];
  }
  if (isData(old.coats)) {
    const hero: Data = {}, isle: Data = {};
    for (const id of Object.keys(old.coats)) (HERO.test(id) ? hero : isle)[id] = old.coats[id];
    global.coats = hero;
    seaside.coats = isle;
  }
  return { global, seaside };
}

/** All drawers of the game. */
export class SaveBook {
  readonly global: Save;
  /** Whether this browser lets us keep anything. */
  readonly works: boolean;
  private readonly isles = new Map<string, Save>();

  constructor(use = true) {
    let works = false;
    if (use) try { localStorage.getItem(PREFIX); works = true; } catch { /* no storage here */ }
    this.works = works;
    const old = works && localStorage.getItem(PREFIX) === null ? readKey(OLD_KEY) : {};
    if (Object.keys(old).length) {
      const parts = splitOld(old);
      this.global = new Save(PREFIX, parts.global);
      this.isles.set('seaside', new Save(`${PREFIX}:seaside`, parts.seaside));
      this.flush();
      try { localStorage.removeItem(OLD_KEY); } catch { /* it is ignored from now on anyway */ }
    } else this.global = new Save(works ? PREFIX : null);
  }

  /** The drawer of one isle. It stays the same object for the whole visit, also when nothing can be stored. */
  isle(id: string): Save {
    let s = this.isles.get(id);
    if (!s) this.isles.set(id, (s = new Save(this.works ? `${PREFIX}:${id}` : null)));
    return s;
  }

  get hasAny(): boolean {
    return this.global.hasAny;
  }

  update(dt: number): void {
    this.global.update(dt);
    for (const s of this.isles.values()) s.update(dt);
  }

  flush(): void {
    this.global.flush();
    for (const s of this.isles.values()) s.flush();
  }

  /** Mark all as changed and write: for the moment the page is hidden. */
  close(): void {
    this.global.touch();
    for (const s of this.isles.values()) s.touch();
    this.flush();
  }

  /** Start fresh: every drawer, also those of isles not opened in this visit. */
  clear(ids: readonly string[]): void {
    this.global.clear();
    for (const id of ids) this.isle(id).clear();
    try { localStorage.removeItem(OLD_KEY); } catch { /* nothing to clear */ }
  }
}

export function packBytes(a: Uint8Array): string {
  let s = '';
  for (let i = 0; i < a.length; i += 4096) s += String.fromCharCode(...a.subarray(i, i + 4096));
  return btoa(s);
}
export function unpackBytes(s: unknown, length: number): Uint8Array | null {
  if (typeof s !== 'string') return null;
  try {
    const b = atob(s);
    if (b.length !== length) return null;
    const out = new Uint8Array(length);
    for (let i = 0; i < length; i++) out[i] = b.charCodeAt(i);
    return out;
  } catch { return null; }
}
