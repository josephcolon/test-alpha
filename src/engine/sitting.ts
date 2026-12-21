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

/** How long the road rests after the last trip of a sitting. */
export const REST_MS = 10 * 60 * 1000;
/** A pause this long between trips starts a new sitting. */
export const SITTING_GAP_MS = 30 * 60 * 1000;
/** The house holds this many keepsakes in all. */
export const MAX_KEEPSAKES = 12;
/** How many keepsakes are offered after a trip. */
export const KEEPSAKE_OFFER = 3;

// Typed as a full record so a new kind cannot be forgotten here.
const KIND_ORDER: Record<KeepsakeKind, number> = { flowerBox: 0, flag: 1, tireSwing: 2, cone: 3, lantern: 4 };
/** Every keepsake kind, in a fixed order (so a seed always offers the same three). */
export const KEEPSAKE_KINDS = Object.keys(KIND_ORDER) as KeepsakeKind[];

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
 * to the other player next time. A solo ride leaves the order alone.
 */
export function recordTripStarted(progress: Progress, plan: TripPlan): Progress {
  if (plan.solo !== null) return progress;
  return { ...progress, nextStarter: other(plan.firstRoller) };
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

/* ---------- Keepsakes ---------- */

/** The lowest free slot for `kind`, or -1 when the kind (or the whole house) is full. */
function freeSlot(progress: Progress, kind: KeepsakeKind, slotsPerKind: Record<KeepsakeKind, number>): number {
  if (progress.keepsakes.length >= MAX_KEEPSAKES) return -1;
  const taken = new Set(progress.keepsakes.filter((k) => k.kind === kind).map((k) => k.slot));
  for (let slot = 0; slot < (slotsPerKind[kind] ?? 0); slot++) {
    if (!taken.has(slot)) return slot;
  }
  return -1;
}

/**
 * Up to three different kinds that still have a free slot, drawn by the seed.
 * Empty once the house is full or nothing is free.
 */
export function keepsakeChoices(
  progress: Progress,
  seed: number,
  slotsPerKind: Record<KeepsakeKind, number>,
): KeepsakeKind[] {
  const free = KEEPSAKE_KINDS.filter((kind) => freeSlot(progress, kind, slotsPerKind) >= 0);
  return makeRng(seed).sample(free, KEEPSAKE_OFFER);
}

/**
 * Add a keepsake of `kind` in its lowest free slot; afterwards the other
 * player is the next to pick. A solo ride leaves the picking order alone, so
 * nobody loses a turn by not being there. No change if the kind is full.
 */
export function addKeepsake(
  progress: Progress,
  kind: KeepsakeKind,
  by: PlayerId,
  slotsPerKind: Record<KeepsakeKind, number>,
  solo: boolean,
): Progress {
  const slot = freeSlot(progress, kind, slotsPerKind);
  if (slot < 0) return progress;
  return {
    ...progress,
    keepsakes: [...progress.keepsakes, { kind, slot, by }],
    nextKeepsakePicker: solo ? progress.nextKeepsakePicker : other(by),
  };
}
