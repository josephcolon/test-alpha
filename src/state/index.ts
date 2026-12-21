/**
 * Live settings, progress and curriculum, persisted on the device.
 * UI code reads `state.*` and calls the update functions; nothing else writes storage keys.
 */
import { flags } from '../core/flags';
import { clearAll, load, remove, save } from '../core/store';
import type {
  Curriculum,
  CurriculumPatch,
  PlayerId,
  Progress,
  RideStyle,
  Rides,
  SavedSession,
  Settings,
  Side,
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
  tripsPerSitting: 2,
  reduceMotion: false,
};

export const DEFAULT_PROGRESS: Progress = {
  rides: { p1: null, p2: null },
  nextStarter: 'p2',
  skills: {},
  recent: { p1: [], p2: [] },
  tripsCompleted: 0,
  sitting: { count: 0, lastEndedAt: 0, restUntil: 0 },
  keepsakes: [],
  nextKeepsakePicker: 'p1',
};

export const DEFAULT_RIDES: Rides = { p1: 'blossom', p2: 'dump' };

const KEYS = {
  settings: 'settings',
  progress: 'progress',
  patch: 'curriculumPatch',
  session: 'session',
  photo: (p: PlayerId) => `photo.${p}`,
  pending: 'pendingReset',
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
  else if (pending === 'trip') remove(KEYS.session);
  remove(KEYS.pending);
})();

/** Ask for a reset on the next page load: 'all' wipes everything, 'trip' only the saved trip. Reload after calling. */
export function resetOnReload(what: PendingReset): void {
  save(KEYS.pending, what);
}

function merge<T extends object>(base: T, saved: Partial<T> | null | undefined): T {
  const out = { ...base } as Record<string, unknown>;
  if (saved && typeof saved === 'object') {
    for (const [k, v] of Object.entries(saved)) {
      const b = (base as Record<string, unknown>)[k];
      if (v === undefined) continue;
      if (b && typeof b === 'object' && !Array.isArray(b) && v && typeof v === 'object' && !Array.isArray(v)) {
        out[k] = { ...(b as object), ...(v as object) };
      } else {
        out[k] = v;
      }
    }
  }
  return out as T;
}

type Listener = () => void;
const listeners = new Set<Listener>();
const notify = (): void => {
  for (const fn of [...listeners]) fn();
};

export const state = {
  settings: merge(DEFAULT_SETTINGS, load<Partial<Settings> | null>(KEYS.settings, null)),
  progress: merge(DEFAULT_PROGRESS, load<Partial<Progress> | null>(KEYS.progress, null)),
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

/** Wipe everything: settings, progress, curriculum edits, photos and the saved trip. */
export function resetEverything(): void {
  clearAll();
  state.settings = merge(DEFAULT_SETTINGS, null);
  state.progress = merge(DEFAULT_PROGRESS, null);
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
