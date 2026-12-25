/**
 * Live settings, progress and curriculum, persisted on the device.
 * UI code reads `state.*` and calls the update functions; nothing else writes storage keys.
 */
import { applyCreations, emptyCreations, safeCreations, safeJobs } from '../core/creations';
import { flags } from '../core/flags';
import { cleanSeen } from '../core/supplies';
import { playsFromRecent } from '../engine/adapt';
import { isPlaceId } from '../world/places';
import { clearAll, load, remove, save } from '../core/store';
import type {
  CreationPatch,
  Curriculum,
  CurriculumPatch,
  PlayerId,
  Progress,
  RideStyle,
  Rides,
  SavedSession,
  Settings,
  Side,
  Who,
} from '../core/types';
import { applyPatch, BASE_CURRICULUM, EMPTY_PATCH } from '../content/curriculum';

export const DEFAULT_SETTINGS: Settings = {
  names: { p1: 'Lina', p2: 'Jojo' },
  p1Side: 'left',
  rideStyle: 'mixed',
  level: { p1: 'auto', p2: 'auto' },
  plainDotsRoll: false,
  voice: true,
  effects: true,
  music: false,
  tripsPerSitting: 0,
  reduceMotion: false,
};

export const DEFAULT_PROGRESS: Progress = {
  rides: { p1: null, p2: null },
  nextStarter: 'p2',
  skills: {},
  recent: { p1: [], p2: [] },
  recentTogether: [],
  plays: {},
  places: [],
  seen: [],
  tripsCompleted: 0,
  sitting: { count: 0, lastEndedAt: 0, restUntil: 0 },
  keepsakes: [],
  nextKeepsakePicker: 'p1',
  lastWho: null,
  creations: emptyCreations(),
  jobs: {},
};

export const DEFAULT_RIDES: Rides = { p1: 'blossom', p2: 'dump' };

const KEYS = {
  settings: 'settings',
  progress: 'progress',
  patch: 'curriculumPatch',
  session: 'session',
  /** A trip left half way on purpose: the title offers to go on with it. */
  left: 'left',
  stop: 'stop',
  photo: (p: PlayerId) => `photo.${p}`,
  pending: 'pendingReset',
  version: 'version',
} as const;

/** What the grown-up panel asked to clear on the next page load. */
export type PendingReset = 'all' | 'trip';

/*
 * A reset asked for just before a reload is done here, before anything else is
 * read, so the save the old page makes while it closes cannot bring it back.
 */
(function applyPendingReset(): void {
  const pending = load<PendingReset | null>(KEYS.pending, null);
  if (pending === 'all') clearAll();
  else if (pending === 'trip') {
    remove(KEYS.session);
    remove(KEYS.left);
    remove(KEYS.stop);
  }
  remove(KEYS.pending);
})();

/** The shape of the saves. Raise it, and add a step to `migrate`, when saved values have to change once. */
const SAVE_VERSION = 2;

/*
 * Each step runs once per device, in order, before anything is read.
 *  2: the road used to rest for ten minutes after every two trips. That is off
 *     now unless a grown-up asks for it, so a save that still holds the old
 *     default (or never stored one) moves to "no limit", and a road that is
 *     resting because of it wakes. A limit of 1, 3 or 4 was a choice and stays.
 */
(function migrate(): void {
  const from = load<unknown>(KEYS.version, null);
  if (typeof from === 'number' && from >= SAVE_VERSION) return;
  const OLD_LIMIT = 2;
  const settings = load<Partial<Settings> | null>(KEYS.settings, null);
  const limit = settings && typeof settings === 'object' ? settings.tripsPerSitting : undefined;
  if (typeof limit !== 'number' || limit === OLD_LIMIT) {
    if (limit === OLD_LIMIT) save(KEYS.settings, { ...settings, tripsPerSitting: 0 });
    const progress = load<Partial<Progress> | null>(KEYS.progress, null);
    if (progress && typeof progress === 'object' && progress.sitting && typeof progress.sitting === 'object') {
      save(KEYS.progress, { ...progress, sitting: { ...progress.sitting, count: 0, restUntil: 0 } });
    }
  }
  save(KEYS.version, SAVE_VERSION);
})();

/** Ask for a reset on the next page load: 'all' wipes everything, 'trip' only the saved trip. Reload after calling. */
export function resetOnReload(what: PendingReset): void {
  save(KEYS.pending, what);
}

/**
 * True when a saved value has the shape of the default it replaces. A damaged
 * or older save can hold null where an object belongs, or a number where a
 * name belongs; such a value is left out and the default stays, so start-up
 * never breaks on it. A null default takes anything (a ride, a name not set
 * yet). Under a `mixed` key (a level is 'auto' or 1-5) any plain value fits.
 */
function fits(base: unknown, value: unknown, mixed: boolean): boolean {
  if (base === null) return true;
  if (Array.isArray(base)) return Array.isArray(value);
  if (typeof base === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (mixed) return value === null || typeof value !== 'object';
  return typeof value === typeof base;
}

/** Keys whose values may be of more than one plain type. */
const MIXED_KEYS = new Set(['level']);

function merge<T extends object>(base: T, saved: Partial<T> | null | undefined, mixed = false): T {
  const out = { ...base } as Record<string, unknown>;
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const [k, v] of Object.entries(saved)) {
      const b = (base as Record<string, unknown>)[k];
      if (v === undefined) continue;
      if (k in base && !fits(b, v, mixed)) continue;
      if (b && typeof b === 'object' && !Array.isArray(b)) {
        out[k] = merge(b as object, v as object, MIXED_KEYS.has(k));
      } else {
        out[k] = v;
      }
    }
  }
  return out as T;
}

/** Progress from a save of any age: missing creations start empty, and a damaged piece is simply not there. */
function loadProgress(saved: Partial<Progress> | null): Progress {
  const { creations, jobs, lastWho, ...rest } = saved && typeof saved === 'object' ? saved : ({} as Partial<Progress>);
  const who: Who | null = lastWho === 'p1' || lastWho === 'p2' || lastWho === 'both' ? lastWho : null;
  const p = merge(DEFAULT_PROGRESS, rest);
  const ids = (v: readonly unknown[]): string[] => v.filter((id): id is string => typeof id === 'string');
  const recent = { p1: ids(p.recent.p1), p2: ids(p.recent.p2) };
  return {
    ...p,
    recent,
    recentTogether: ids(p.recentTogether),
    // From before stops were counted, and before there were places: what the save still remembers.
    plays: rest.plays === undefined ? playsFromRecent(recent) : p.plays,
    places: rest.places === undefined && p.tripsCompleted > 0 ? ['valley'] : p.places.filter(isPlaceId),
    seen: cleanSeen(p.seen),
    lastWho: who,
    creations: safeCreations(creations),
    jobs: safeJobs(jobs),
  };
}

type Listener = () => void;
const listeners = new Set<Listener>();
const notify = (): void => {
  for (const fn of [...listeners]) fn();
};

export const state = {
  settings: merge(DEFAULT_SETTINGS, load<Partial<Settings> | null>(KEYS.settings, null)),
  progress: loadProgress(load<Partial<Progress> | null>(KEYS.progress, null)),
  patch: merge(EMPTY_PATCH, load<Partial<CurriculumPatch> | null>(KEYS.patch, null)),
  photos: {
    p1: load<string | null>(KEYS.photo('p1'), null),
    p2: load<string | null>(KEYS.photo('p2'), null),
  } as Record<PlayerId, string | null>,
};

let curriculumCache: Curriculum | null = null;

/** Subscribe to any change of settings, progress, curriculum or photos. */
export function onStateChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function updateSettings(patch: Partial<Settings>): void {
  state.settings = merge(state.settings, patch);
  save(KEYS.settings, state.settings);
  notify();
}

export function updateProgress(fn: (p: Progress) => Progress): void {
  state.progress = fn(state.progress);
  save(KEYS.progress, state.progress);
  notify();
}

/** Keep something a player made: saved on the device in the same moment (a reload cannot lose it). */
export function keepCreations(patch: CreationPatch): void {
  updateProgress((p) => ({ ...p, creations: applyCreations(p.creations, patch) }));
}

export function updatePatch(patch: Partial<CurriculumPatch>): void {
  state.patch = merge(state.patch, patch);
  curriculumCache = null;
  save(KEYS.patch, state.patch);
  notify();
}

/** Store (or clear) a player's photo badge. The image never leaves the device. */
export function setPhoto(player: PlayerId, dataUrl: string | null): void {
  state.photos[player] = dataUrl;
  if (dataUrl === null) remove(KEYS.photo(player));
  else save(KEYS.photo(player), dataUrl);
  notify();
}

/** The curriculum in effect: the bundled file plus grown-up panel edits. */
export function curriculum(): Curriculum {
  if (!curriculumCache) curriculumCache = applyPatch(BASE_CURRICULUM, state.patch);
  return curriculumCache;
}

export function loadSession(): SavedSession | null {
  return flags.fresh ? null : load<SavedSession | null>(KEYS.session, null);
}

export function saveSession(session: SavedSession): void {
  save(KEYS.session, session);
}

export function clearSession(): void {
  remove(KEYS.session);
}

/** The trip left half way with the menu, or null. It waits on the title until it is gone on with or another trip begins. */
export function loadLeft(): SavedSession | null {
  return load<SavedSession | null>(KEYS.left, null);
}
export function saveLeft(session: SavedSession): void {
  save(KEYS.left, session);
}
export function clearLeft(): void {
  remove(KEYS.left);
}

/** The star stop that is open right now, for going on after the app was closed. `key` names the stop: another one never gets it. */
export function loadStop(key: string): { step: number; data: unknown } | null {
  const v = load<{ key?: unknown; step?: unknown; data?: unknown } | null>(KEYS.stop, null);
  return v && typeof v === 'object' && v.key === key && typeof v.step === 'number' ? { step: v.step, data: v.data } : null;
}
export function saveStop(key: string, draft: { step: number; data: unknown }): void {
  save(KEYS.stop, { key, ...draft });
}
export function clearStop(): void {
  remove(KEYS.stop);
}

/** Wipe everything: settings, progress, curriculum edits, photos and the saved trip. */
export function resetEverything(): void {
  clearAll();
  save(KEYS.version, SAVE_VERSION);
  state.settings = merge(DEFAULT_SETTINGS, null);
  state.progress = loadProgress(null);
  state.patch = merge(EMPTY_PATCH, null);
  state.photos = { p1: null, p2: null };
  curriculumCache = null;
  notify();
}

/* ---------- Small selectors ---------- */

export const sideOf = (player: PlayerId): Side =>
  player === 'p1' ? state.settings.p1Side : state.settings.p1Side === 'left' ? 'right' : 'left';

export const playerAt = (side: Side): PlayerId => (state.settings.p1Side === side ? 'p1' : 'p2');

export const nameOf = (player: PlayerId): string =>
  state.settings.names[player].trim() || DEFAULT_SETTINGS.names[player];

export const rides = (): Rides => ({
  p1: state.progress.rides.p1 ?? DEFAULT_RIDES.p1,
  p2: state.progress.rides.p2 ?? DEFAULT_RIDES.p2,
});

/** The ride style in effect (a `?style=` test flag wins over the saved setting). */
export const rideStyle = (): RideStyle => flags.style ?? state.settings.rideStyle;
