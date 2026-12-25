/**
 * What the director hands to each phase: the views, the current engine state
 * and the one way to change it.
 */
import type { Rng } from '../core/rng';
import type { Scope } from '../core/time';
import type { GameEvent, GameState, PlaceId, PlayerId, Side, TripPlan } from '../core/types';
import type { Hud, Point } from '../hud';
import type { ArrivalBeat, ArrivalScene } from '../scenes/arrival';
import type { BoardView } from '../scenes/board';

export type SceneName = 'title' | 'board' | 'activity' | 'arrival' | 'rest';

/** Things remembered for one page load only (which hints have been shown). Never saved. */
export interface Memory {
  /** How many rolls each player has hopped through with the "tap to hop" help on screen. */
  hopHelp: Record<PlayerId, number>;
  /** How many turns each player has started with the early "your turn" hand. */
  goHelp: Record<PlayerId, number>;
  /** Whether the roll in progress shows the "tap to hop" help from its first moment. */
  hopHelpNow: boolean;
  /** Taps by the roller while a hop was still playing: that many further hops of this roll start by themselves. */
  hopQueued: number;
  almostHomeShown: boolean;
  titleShown: boolean;
  /** Trips planned since the page loaded (keeps `?seed=` trips different from each other). */
  tripsPlanned: number;
}

export interface Game {
  readonly hud: Hud;
  readonly board: BoardView;
  /** Randomness for presentation choices. Game rules never draw from it. */
  readonly rng: Rng;
  readonly memory: Memory;
  /** The engine state right now. */
  readonly state: GameState;
  /** The scope of the phase on screen. It dies when the phase is left or drawn again. */
  readonly scope: Scope;
  /** Scratch space of the phase on screen; a new object every time a phase is entered. */
  readonly local: Record<string, unknown>;
  /** Every input and every finished animation comes through here. True when the engine accepted the event. */
  dispatch(ev: GameEvent): boolean;
  /** Draw the current phase again from scratch (settings changed, the road woke up). */
  reenter(): void;
  /**
   * The plan for the next trip through `place`. With no rider it is also the
   * road the title screen shows; a one-player plan keeps the same road and
   * gives every star and every roll to the rider.
   */
  plan(solo: PlayerId | null, place: PlaceId): TripPlan;
  /** The place that glows on the map: the one left out longest. */
  nextPlace(): PlaceId;
  /** The trip that was left half way with the menu, or null. */
  leftTrip(): LeftTrip;
  /** Go on with it, in the same turn (or the same step of the same stop). */
  goOn(): void;
  /** True once the arrival scene has been built and shown. */
  hasArrival(): boolean;
  /** The arrival scene, built the first time it is asked for. `onBeat` replaces the previous listener. */
  arrival(onBeat?: (beat: ArrivalBeat) => void): ArrivalScene;
  /** The button of a player who has nothing to press: it sleeps, or on a one-player trip the friend's is not there at all. */
  sleep(player: PlayerId): void;
  /** "Not now": the button tilts, at most once every half second. */
  notNow(player: PlayerId): void;
}

/** A trip that was left half way, as the title offers it. */
export type LeftTrip = GameState | null;

export interface PhaseDef {
  scene: SceneName;
  /**
   * Put the phase on screen and, when its animation or wait is over, dispatch
   * what comes next. `cold` means there is no animation history: the picture
   * was just drawn from the state alone (page load, reset).
   */
  enter(g: Game, s: Scope, cold: boolean): Promise<void>;
  /** The state changed without leaving the phase. */
  update?(g: Game, s: Scope): void;
  /** A press on a player's big button. Without a handler a sleeping button says "not now" and any other does nothing. */
  go?(g: Game, player: PlayerId): void;
  /** A press on a half of the field that no button covers. */
  half?(g: Game, side: Side, point: Point): void;
  /** A press on a player's name banner (only live on the title screen). */
  ride?(g: Game, player: PlayerId): void;
  /** If `enter` throws, or a transient phase overruns `watchdogMs`, this event keeps the game moving. */
  rescue?(state: GameState): GameEvent | null;
  /** Idle ms after which a transient phase is rescued. */
  watchdogMs?: number;
}
