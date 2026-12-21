/**
 * Hooks for the automated bots, and the keepsake step of the arrival.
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
import { SLOTS_PER_KIND } from '../art/slots';
import type { Scope } from '../core/time';
import type { GameEvent, GameState, KeepsakeKind, PlayerId, Progress } from '../core/types';
import { addKeepsake, keepsakeChoices } from '../engine';
import { keepsakeCardBox, openKeepsakePicker } from '../scenes/keepsake';
import { state as saved, sideOf, updateProgress } from '../state';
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

/** What the keepsake step offers: who picks, and the kinds on offer (never empty). */
export interface KeepsakeRound {
  picker: PlayerId;
  choices: KeepsakeKind[];
  solo: boolean;
}

/**
 * Pure: the keepsake round for this arrival, or null when the house is full.
 * The rider picks on a solo ride; otherwise the players take turns, trip to
 * trip (`progress.nextKeepsakePicker`). The offer is drawn from the trip's
 * seed and the number of keepsakes so far, so a reload offers the same three.
 */
export function keepsakeRound(game: GameState, progress: Progress): KeepsakeRound | null {
  const solo = game.trip?.solo ?? null;
  const seed = ((game.trip?.seed ?? 0) + Math.imul(progress.keepsakes.length + 1, 0x9e3779b1)) >>> 0;
  const choices = keepsakeChoices(progress, seed, SLOTS_PER_KIND);
  if (choices.length === 0) return null;
  return { picker: solo ?? progress.nextKeepsakePicker, choices, solo: solo !== null };
}

/**
 * KEEPSAKE HOOK. After the stars have settled, one player (alternating, see
 * `progress.nextKeepsakePicker`; the rider on a solo ride) picks one of three
 * small decorations for the house. The card stands at the picker's end; with
 * no tap for a while the hand picks one itself. Nothing to pick (the house is
 * full) resolves at once.
 *
 * Resuming: the pick is stored at the very moment it is made, and this
 * resolves in that same moment, so the phase moves on to the rest before
 * anything is saved again. A reload can therefore never find a stored pick
 * with the keepsake step still open, and the keepsake flies on in the
 * arrival scene, which outlives the phase. One pick per card: the picker
 * ignores every tap after the first.
 */
export async function keepsakeHook(g: Game, s: Scope): Promise<void> {
  const round = keepsakeRound(g.state, saved.progress);
  if (!round) return;
  const scene = g.arrival();
  // The card stands where the picker's big button is; the other button has nothing to do here either.
  g.hud.go.p1.setState('hidden');
  g.hud.go.p2.setState('hidden');
  g.hud.caption.show('keepsake', { place: 'ground' });
  // Earlier keepsakes standing in the garden under the card are softly hidden while it is open.
  scene.veilKeepsakes(keepsakeCardBox(sideOf(round.picker), round.choices.length));
  s.add(() => scene.veilKeepsakes(null));
  await openKeepsakePicker(s, {
    picker: round.picker,
    choices: round.choices,
    onPick(kind, from) {
      g.hud.caption.hide();
      void scene.flyKeepsake(from, () =>
        updateProgress((p) => addKeepsake(p, kind, round.picker, SLOTS_PER_KIND, round.solo)),
      );
      scene.veilKeepsakes(null);
    },
  });
}
