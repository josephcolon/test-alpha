/**
 * Public face of the activities lane. CONTRACT: the director only uses what
 * this file exports.
 */
import type { ActivityKind, PlayerId, TripDecor, Who } from '../core/types';
import { cancelRunning, openActivity } from './host';
import { kindOf, pools } from './registry';

export interface ActivityRequest {
  activityId: string;
  /** Whose star this is. */
  owner: Who;
  /** The rider in a solo ride, otherwise null. */
  solo: PlayerId | null;
  /** Difficulty 1..3 (already resolved from settings and progress). */
  level: number;
  seed: number;
  /** Cosmetics chosen so far this trip. */
  decor: TripDecor;
}

export interface ActivityResult {
  /** True when the hint glow or the demonstration was needed. */
  assisted: boolean;
  /** Cosmetics the activity produced (Decorate, Paint the rainbow, Dump it, Car wash). */
  decor?: Partial<TripDecor>;
}

export interface ActivityPools {
  p1: { learning: string[]; delight: string[] };
  p2: { learning: string[]; delight: string[] };
  both: string[];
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

/** Close a running activity at once (reset, resume). Its promise resolves with assisted: true. */
export function cancelActivity(): void {
  cancelRunning();
}
