/**
 * How the treehouse is saved from trip to trip. Pure: what the building step
 * (`treehouseHook`) writes, and how it knows that this trip has built already.
 */
import { applyCreations, rememberJobs } from '../core/creations';
import { TREEHOUSE_ID } from '../core/treehouse';
import type { CreationPatch, GameState, Progress } from '../core/types';

/** The mark that this trip's piece is already up (in `progress.jobs`, so it is saved with the piece itself). */
const BUILT_KEY = 'treehouse.trip';
const tripMark = (progress: Progress): string => `trip${progress.tripsCompleted}`;

/** has this trip's piece been built already? (Trips are counted before the arrival begins.) */
export const builtThisTrip = (progress: Progress): boolean => (progress.jobs[BUILT_KEY] ?? []).includes(tripMark(progress));

/** the new piece, the place it went to and the mark that this trip has built, all in one change. */
export function addTreePiece(progress: Progress, patch: CreationPatch): Progress {
  const places = (patch.home ?? []).map((p) => p.id.replace(/^treehouse\./, ''));
  return {
    ...progress,
    creations: applyCreations(progress.creations, patch),
    jobs: rememberJobs(rememberJobs(progress.jobs, TREEHOUSE_ID, places), BUILT_KEY, [tripMark(progress)]),
  };
}

/** what to build with, drawn from the trip, so a reload offers the same two pieces. */
export const treeSeed = (game: GameState, progress: Progress): number =>
  ((game.trip?.seed ?? 0) + Math.imul(progress.creations.home.pieces.length + 1, 0x9e3779b1)) >>> 0;
