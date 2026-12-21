/**
 * Hooks for the automated bots, and the place where the keepsake picker will
 * plug in.
 *
 * `<html>` mirrors the engine on every change:
 *   data-phase   the engine phase
 *   data-turn    p1 | p2
 *   data-pos     the convoy's space
 *   data-stars   stars earned so far
 *   data-scene   title | board | activity | arrival | rest
 *   data-solo    the rider (p1 | p2) on a solo ride, otherwise "none"
 *   data-resting "true" while the title shows the resting road
 * and `window.__rh` gives { getState(), dispatch(event), version }.
 */
import type { Scope } from '../core/time';
import type { GameEvent, GameState } from '../core/types';
import type { Game, SceneName } from './types';

export const VERSION = '1.0.0';

export function syncHooks(state: GameState, scene: SceneName, resting: boolean): void {
  const d = document.documentElement.dataset;
  d.phase = state.phase;
  d.turn = state.turn;
  d.pos = String(state.pos);
  d.stars = String(state.starsEarned);
  d.scene = scene;
  d.solo = (state.trip ? state.trip.solo : state.ready?.solo) ?? 'none';
  d.resting = String(resting);
}

export function installHooks(api: { getState(): GameState; dispatch: ((ev: GameEvent) => boolean) | null }): void {
  const hooks: Record<string, unknown> = { getState: api.getState, version: VERSION };
  if (api.dispatch) hooks.dispatch = api.dispatch;
  (window as unknown as { __rh: unknown }).__rh = hooks;
}

/**
 * KEEPSAKE HOOK. After the stars have settled, one player (alternating, see
 * `progress.nextKeepsakePicker`) will choose one of three small decorations
 * for the house. Until that picker exists this resolves at once and the game
 * goes straight on to the rest.
 *
 * To add the picker: open it here on scope `s`, wait for the choice (it must
 * choose by itself after a while, like every picker), store it with
 * `addKeepsake` from the engine through `updateProgress`, then return.
 */
export async function keepsakeHook(_g: Game, _s: Scope): Promise<void> {
  /* nothing yet */
}
