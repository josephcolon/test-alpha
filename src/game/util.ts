/** Small helpers shared by the phase presentations. */
import type { Scope } from '../core/time';
import type { PlayerId, Side, TripPlan } from '../core/types';
import type { Point } from '../hud';
import type { BoardPlan } from '../scenes/board';
import { progressFraction } from '../engine';
import { playerAt, sideOf, state } from '../state';
import type { Game } from './types';

/**
 * A promise from a view (a hop, a card, a flying star) tied to a phase: once
 * the phase's scope has gone it never settles, so the flow that awaited it
 * simply stops, exactly as a Scope's own waits do.
 */
export function during<T>(s: Scope, p: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    p.then(
      (v) => {
        if (s.alive) resolve(v);
      },
      (err) => {
        if (s.alive) reject(err);
      },
    );
  });
}

/** The demo hand keeps showing where to tap until the phase ends. */
export function hint(g: Game, s: Scope, where: () => Point | null, opts: { firstMs: number; everyMs?: number }): void {
  g.hud.hand.loop(where, { firstMs: opts.firstMs, everyMs: opts.everyMs ?? 3600 });
  s.add(() => g.hud.hand.stop());
}

/**
 * A beat that lengthens as the day winds down: `ms` at the start of the road,
 * `ms * (1 + more)` at home. The trip gets calmer towards dusk instead of
 * keeping the same brisk rhythm all afternoon (it is still a beat, never a countdown).
 */
export const duskMs = (g: Game, ms: number, more: number): number => Math.round(ms * (1 + more * progressFraction(g.state)));

/** Sounds lean gently towards the player they belong to. */
export const panOf = (player: PlayerId): number => (sideOf(player) === 'left' ? -0.5 : 0.5);

export const rollOpts = (): { plainDots: boolean } => ({ plainDots: state.settings.plainDotsRoll });

export const boardPlan = (plan: TripPlan): BoardPlan => ({
  place: plan.place,
  spaces: plan.spaces,
  start: plan.start,
  stars: plan.stars.map((s) => ({ space: s.space, owner: s.owner })),
});

/** A child who taps their own character gets a small, harmless answer (the board limits how often). */
export function respondToken(g: Game, side: Side, point: Point): void {
  const who = g.board.tokenAt(point.x, point.y);
  // A lone rider has both to themselves.
  if (who && (who === playerAt(side) || g.state.trip?.solo)) g.board.respond(who);
}

/** A spot in the middle of a player's half, for the "tap anywhere here" demonstration. */
export const halfPoint = (player: PlayerId): Point => ({ x: sideOf(player) === 'left' ? 196 : 498, y: 188 });

/** Below this height (field units) a head is on the far road, right where captions usually sit. */
const FAR_ROW_HEAD_Y = 112;

/** True while the convoy stands on the far road, under the standard caption place. */
export const convoyUnderCaption = (g: Game): boolean => g.board.leaderHead().y < FAR_ROW_HEAD_Y;

/**
 * A caption on the board. It sits in the standard place under the star rail,
 * and drops below the far road while the convoy is up there, so a caption
 * never covers the characters.
 */
export function caption(g: Game, lineId: string, opts: { ms?: number; say?: boolean } = {}): void {
  g.hud.caption.show(lineId, { ...opts, place: convoyUnderCaption(g) ? 'low' : 'top' });
}

/** Where the hop count pops: above the leader's head, or just ahead of it on the far road, clear of the HUD strip. */
export function countPoint(g: Game): Point {
  const head = g.board.leaderHead();
  // The bubble is 60 units tall and hangs above its point; the far road runs left to right.
  return head.y - 4 >= 124 ? { x: head.x, y: head.y - 4 } : { x: head.x + 60, y: 126 };
}

/**
 * The demo hand taps a big button at its inner edge (the side facing the
 * board), level with the character. The hand hangs from its fingertip towards
 * the middle of the field (mirrored on the right, see ui/hand.ts), so it stays
 * off the character's face and the "GO" (or the little house) and inside the field.
 */
export const goPoint = (g: Game, player: PlayerId): Point => {
  const c = g.hud.go[player].center();
  return { x: c.x + (sideOf(player) === 'left' ? 53 : -53), y: c.y - 8 };
};

/** A caption at the house: on the path between the two buttons, so the roof and its stars stay clear. */
export function homeCaption(g: Game, lineId: string, opts: { ms?: number; say?: boolean } = {}): void {
  g.hud.caption.show(lineId, { ...opts, place: 'ground' });
}
