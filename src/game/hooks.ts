/**
 * Hooks for the automated bots, and the building step of the arrival.
 *
 * `<html>` mirrors the engine on every change:
 *   data-phase   the engine phase
 *   data-turn    p1 | p2
 *   data-pos     the convoy's space
 *   data-stars   stars earned so far
 *   data-scene   title | board | activity | arrival | rest
 *   data-who     p1 | p2 | both on the title once somebody has been chosen, otherwise "none"
 *   data-place   the place of the trip, or of the title's road ("none" while the map asks)
 *   data-solo    the rider (p1 | p2) on a one-player trip, otherwise "none"
 *   data-resting "true" while the title shows the resting road
 *   data-menu    "true" while the menu of a trip is open (the game clock stands still)
 * and `window.__rh` gives { getState(), dispatch(event), version }.
 */
import { cancelActivity, runTreehouse } from '../activities';
import { TREEHOUSE_ID } from '../core/treehouse';
import type { Scope } from '../core/time';
import type { GameEvent, GameState } from '../core/types';
import { soloRider } from '../engine';
import { state as saved, updateProgress } from '../state';
import { addTreePiece, builtThisTrip, treeSeed } from './tree-saves';
import type { Game, SceneName } from './types';

export const VERSION = '1.0.0';

export function syncHooks(state: GameState, scene: SceneName, resting: boolean): void {
  const d = document.documentElement.dataset;
  d.phase = state.phase;
  d.turn = state.turn;
  d.pos = String(state.pos);
  d.stars = String(state.starsEarned);
  d.scene = scene;
  d.who = state.who ?? 'none';
  d.place = state.trip?.place ?? state.place ?? 'none';
  d.solo = soloRider(state) ?? 'none';
  d.resting = String(resting);
}

export function installHooks(api: { getState(): GameState; dispatch: ((ev: GameEvent) => boolean) | null }): void {
  const hooks: Record<string, unknown> = { getState: api.getState, version: VERSION };
  if (api.dispatch) hooks.dispatch = api.dispatch;
  (window as unknown as { __rh: unknown }).__rh = hooks;
}

/**
 * The building step (phase `keepsake`). After the stars have settled, one
 * piece goes up on the treehouse: player two picks and fixes it, player one
 * chooses its colours, and they light it together. The rider does it all on a
 * solo ride. The piece is saved the moment it is painted, together with a mark
 * for this trip, so a reload after that never builds a second one; a reload
 * before it begins the step again with the same offer.
 */
export async function treehouseHook(g: Game, s: Scope): Promise<void> {
  if (!g.state.trip || builtThisTrip(saved.progress)) return;
  const { hud } = g;
  hud.go.p1.setState('hidden');
  hud.go.p2.setState('hidden');
  hud.caption.hide();
  s.add(() => cancelActivity());
  await runTreehouse(
    {
      solo: g.state.trip.solo,
      seed: treeSeed(g.state, saved.progress),
      decor: g.state.decor,
      recentJobs: saved.progress.jobs[TREEHOUSE_ID],
      keep: (patch) => updateProgress((p) => addTreePiece(p, patch)),
    },
    { onWorker: (who) => hud.banner.show(who === 'both' ? null : who, 'turn') },
  );
  if (s.alive) hud.banner.show(null, 'turn');
}
