/**
 * Public face of the activities lane. CONTRACT: the director only uses what
 * this file exports.
 */
import type { ActivityKind, CreationPatch, PlaceId, PlayerId, TripDecor, Who } from '../core/types';
import { cancelRunning, openActivity } from './host';
import { kindOf, pools } from './registry';
import { TREEHOUSE_ID } from '../core/treehouse';
import { treehouseDef, type TreehouseHooks } from './treehouse';

export interface ActivityRequest {
  activityId: string;
  /** Whose star this is. */
  owner: Who;
  /** The rider in a solo ride, otherwise null. */
  solo: PlayerId | null;
  /** 1..5 (already resolved from settings and progress). */
  level: number;
  /** 1..5: how rich the free making is (default: the level). A learning stop's making grows with the trips, its questions do not. */
  making?: number;
  /** Finished trips, for what is on the shelves (default: the saved count). */
  trips?: number;
  seed: number;
  /** Cosmetics chosen so far this trip. */
  decor: TripDecor;
  /** The jobs this activity drew on earlier visits, most recent last (`ctx.draw` avoids them). */
  recentJobs?: readonly string[];
  /** Save something a player made, at once. Called as soon as it is finished, before the celebration. */
  keep?(patch: CreationPatch): void;
  /** How far this very stop had come when the app was closed: it goes on from there. */
  resume?: StopDraft | null;
  /** Called whenever a step is finished in a stop that can go on later. */
  saveDraft?(draft: StopDraft): void;
}

/** A stop in the middle: how many steps are done, and what the def needs to draw them. */
export interface StopDraft {
  step: number;
  data: unknown;
}

export interface ActivityResult {
  /** True when the hint glow or the demonstration was needed. */
  assisted: boolean;
  /** Cosmetics the activity produced (Outfit studio, Paint the rainbow, Dump it, Car wash). */
  decor?: Partial<TripDecor>;
  /** What was made and handed back (already saved through `keep`). */
  creations?: CreationPatch;
  /** The jobs drawn with `ctx.draw`, to be remembered. */
  jobs?: string[];
}

export interface ActivityPools {
  p1: { learning: string[]; delight: string[] };
  p2: { learning: string[]; delight: string[] };
  /** The breath. */
  both: string[];
  /** The games done together. */
  together: string[];
  /** Stops that belong to certain places. */
  places: Record<string, readonly PlaceId[]>;
  favourites: Record<PlayerId, string[]>;
  nearFavourites: Record<PlayerId, string[]>;
  cozy: Record<PlayerId, string[]>;
}

/** Ids of the activities that exist, grouped the way the trip planner wants them. */
export function activityPools(): ActivityPools {
  return pools();
}

/** The kind of an activity ('both' for the shared breath and for unknown ids). */
export function activityKind(id: string): ActivityKind {
  return kindOf(id);
}

/**
 * Open the activity as a full scene (layer --z-scene; the top HUD strip with
 * banner, lock and star rail stays visible above it), run it to the end (it
 * cannot fail), play its small celebration, fade out and remove itself.
 * The star itself is awarded by the caller afterwards, on the board.
 */
export function runActivity(req: ActivityRequest): Promise<ActivityResult> {
  return openActivity(req);
}

/** Build the next piece of the treehouse at home: opens over the arrival scene like an activity, and is never a star. */
export function runTreehouse(req: Omit<ActivityRequest, 'activityId' | 'owner' | 'level'>, hooks?: TreehouseHooks): Promise<ActivityResult> {
  return openActivity({ ...req, activityId: TREEHOUSE_ID, owner: 'both', level: 1 }, treehouseDef(hooks));
}

/** Close a running activity at once (reset, resume). Its promise resolves with assisted: true. */
export function cancelActivity(): void {
  cancelRunning();
}
