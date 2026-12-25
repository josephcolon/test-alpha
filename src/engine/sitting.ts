/**
 * What carries over from trip to trip: who starts next, how many trips fit in
 * one sitting before the road rests, and the keepsakes collected for the house.
 *
 * Pure: `now` is always passed in (wall-clock ms), and every function returns
 * a new Progress or the untouched one.
 */
import { other } from '../core/types';
import type { KeepsakeKind, PlayerId, Progress, Settings, TripPlan } from '../core/types';
import { makeRng } from '../core/rng';
import { visit } from '../world/places';

/** How long the road rests after the last trip of a sitting. */
export const REST_MS = 10 * 60 * 1000;
/** A pause this long between trips starts a new sitting. */
export const SITTING_GAP_MS = 30 * 60 * 1000;
/**
 * False while the road is resting. A rest can never have more than REST_MS
 * left: one that claims more was set while the device clock ran ahead, and
 * once the clock is put right it is over (it would otherwise last as long as
 * the clock was wrong).
 */
export function canStartTrip(progress: Progress, now: number): boolean {
  const until = progress.sitting.restUntil;
  return now >= until || until - now > REST_MS;
}

/**
 * Call when a trip begins. The starter alternates from here rather than from
 * the arrival, so a trip that is abandoned half way still hands the first roll
 * to the other player next time. A solo ride leaves the order alone. The
 * place counts as visited from here too, so the map offers another next.
 */
export function recordTripStarted(progress: Progress, plan: TripPlan): Progress {
  const places = visit(progress.places, plan.place);
  return { ...progress, places, ...(plan.solo === null ? { nextStarter: other(plan.firstRoller) } : {}) };
}

/** Call when a trip arrives home. Starts the rest once the sitting's last trip is done. */
export function recordTripFinished(progress: Progress, settings: Settings, now: number): Progress {
  const { sitting } = progress;
  const sameSitting = now - sitting.lastEndedAt <= SITTING_GAP_MS;
  const count = (sameSitting ? sitting.count : 0) + 1;
  const rests = settings.tripsPerSitting > 0 && count >= settings.tripsPerSitting;
  return {
    ...progress,
    tripsCompleted: progress.tripsCompleted + 1,
    sitting: {
      count: rests ? 0 : count,
      lastEndedAt: now,
      restUntil: rests ? now + REST_MS : sitting.restUntil,
    },
  };
}

/**
 * Call when the grown-up changes the trips per sitting. A sitting that has
 * already had as many trips as the new limit allows rests now, as it would
 * have done had the limit been set before; otherwise nothing changes.
 */
export function applyTripLimit(progress: Progress, settings: Settings, now: number): Progress {
  const { sitting } = progress;
  const limit = settings.tripsPerSitting;
  if (limit <= 0 || sitting.count < limit || now - sitting.lastEndedAt > SITTING_GAP_MS) return progress;
  return { ...progress, sitting: { ...sitting, count: 0, restUntil: now + REST_MS } };
}

/** A grown-up wakes the road: the rest ends and a new sitting begins. */
export function wakeRoad(progress: Progress): Progress {
  return { ...progress, sitting: { ...progress.sitting, restUntil: 0, count: 0 } };
}
