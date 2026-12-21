/**
 * The title: the road ahead, the convoy at the start, and two belts to click.
 * Each player buckles up with their own button. Both buckled starts the trip;
 * one who has waited a while may tap again and ride alone. While the road
 * rests there is nothing to press at all.
 */
import { audio } from '../audio';
import { clock, type Scope } from '../core/time';
import { other, PLAYERS, type PlayerId } from '../core/types';
import { canStartTrip, SOLO_WAIT_MS } from '../engine';
import { openRidePicker } from '../scenes/ride-picker';
import { state as saved, updateProgress } from '../state';
import type { Game, PhaseDef } from './types';
import { caption, during, goPoint, hint, panOf } from './util';

/** How often the resting road looks at the clock. */
const REST_CHECK_MS = 4000;
/** The beat between the second belt clicking and the trip beginning. */
const BUCKLED_BEAT_MS = 700;
/** The solo glow must have been showing this long before a tap on it counts. */
const SOLO_SEEN_MS = 1000;

interface TitleLocal {
  resting?: boolean;
  /** A ride picker is open for this player. */
  picking?: Partial<Record<PlayerId, boolean>>;
  /** This player's picker closed without a choice: their next tap buckles up with the usual ride. */
  skipPicker?: Partial<Record<PlayerId, boolean>>;
  /** The lone buckled player who has waited long enough to ride alone. */
  soloReady?: PlayerId | null;
  /** When the solo ride was last put on offer (game clock). */
  soloShownAt?: number;
  /** Cancels the pending "may ride alone now" check. */
  soloCancel?: (() => void) | null;
  /** When each player last touched anything of their own (game clock): someone who is here is never left behind. */
  seenAt?: Partial<Record<PlayerId, number>>;
  starting?: boolean;
  handTurn?: number;
  /** The "Road Home." line is still on screen. */
  intro?: boolean;
  /** The line last spoken, so that coming back from a picker does not say it again. */
  captioned?: string;
}

const L = (g: Game): TitleLocal => g.local as TitleLocal;

function drawButtons(g: Game): void {
  const { buckled } = g.state;
  for (const p of PLAYERS) {
    if (buckled[p] === null) g.hud.go[p].setState('buckle');
    else g.hud.go[p].setState('buckled', { soloReady: L(g).soloReady === p && !g.state.ready });
  }
}

/** One line at a time: the picker's own while one is open, else what to do next. */
function drawCaption(g: Game): void {
  const l = L(g);
  if (l.intro) return;
  if (l.picking?.p1 || l.picking?.p2) {
    g.hud.caption.hide();
    return;
  }
  const lineId = l.soloReady ? 'ride_alone' : 'buckle_up';
  caption(g, lineId, { say: l.captioned !== lineId });
  l.captioned = lineId;
}

/** A player who is choosing a ride, or has just touched something of their own, is here. */
function seen(g: Game, player: PlayerId): void {
  const l = L(g);
  l.seenAt = { ...l.seenAt, [player]: clock.now() };
  watchSolo(g);
}

/**
 * The game-clock time from which `lone` may ride alone, or null while that is
 * not on offer at all. The wait runs from the lone player's own belt and from
 * the last sign of the other player, whichever is later, and never ends while
 * the other player has a ride picker open.
 */
function soloFrom(g: Game, lone: PlayerId): number | null {
  const l = L(g);
  const { buckled, ready } = g.state;
  const mine = buckled[lone];
  if (ready || mine === null || buckled[other(lone)] !== null) return null;
  if (l.picking?.[other(lone)]) return null;
  return Math.max(mine, l.seenAt?.[other(lone)] ?? -Infinity) + SOLO_WAIT_MS;
}

/**
 * Once one player has sat buckled for a while with no sign of the other, their
 * button glows again: "tap again to ride now". Any sign of the other player
 * takes the offer back and starts the wait again.
 */
function watchSolo(g: Game): void {
  const l = L(g);
  const s = g.scope;
  l.soloCancel?.();
  l.soloCancel = null;
  if (l.resting || !s.alive) return;
  const lone = PLAYERS.find((p) => g.state.buckled[p] !== null && g.state.buckled[other(p)] === null);
  const from = lone ? soloFrom(g, lone) : null;
  const ready = lone && from !== null && clock.now() >= from ? lone : null;
  if (ready !== (l.soloReady ?? null)) {
    l.soloReady = ready;
    if (ready) l.soloShownAt = clock.now();
    drawButtons(g);
    drawCaption(g);
  }
  if (lone && from !== null && !ready) {
    l.soloCancel = s.after(Math.max(0, from - clock.now()) + 80, () => watchSolo(g));
  }
}

function startTrip(g: Game): void {
  const ready = g.state.ready;
  if (!ready) return;
  if (L(g).picking?.p1 || L(g).picking?.p2) {
    // A picker opened during the beat: start once it has closed.
    L(g).starting = false;
    return;
  }
  g.dispatch({ type: 'START', plan: g.plan(ready.solo) });
}

/**
 * Both belts are clicked (or one rides alone): after a beat for the click, the
 * trip begins. A ride picker that is still open is never pulled away: the trip
 * waits until it has closed (it closes by itself if nobody chooses).
 */
function maybeStart(g: Game, s: Scope): void {
  const l = L(g);
  if (!g.state.ready || l.starting) return;
  if (l.picking?.p1 || l.picking?.p2) return;
  l.starting = true;
  g.hud.hand.stop();
  s.after(BUCKLED_BEAT_MS, () => startTrip(g), 'anim');
}

/** True when `player` has not buckled up yet and the other player's solo ride has not started: they may still join. */
function joinsSolo(g: Game, player: PlayerId): boolean {
  const { ready, buckled } = g.state;
  return ready !== null && ready.solo === other(player) && buckled[player] === null;
}

function buckle(g: Game, player: PlayerId): void {
  const l = L(g);
  const wasBuckled = g.state.buckled[player] !== null;
  g.hud.go[player].press();
  if (wasBuckled) {
    // A second tap rides alone only while that is on offer, and only once the glow has been up long
    // enough to be seen: taps that were already under way when it appeared do not leave anyone behind.
    if (l.soloReady !== player || soloFrom(g, player) === null) return;
    if (clock.now() - (l.soloShownAt ?? 0) < SOLO_SEEN_MS) return;
  }
  const ok = g.dispatch({ type: 'BUCKLE', player, at: clock.now() });
  if (ok) audio.sfx(wasBuckled ? 'go' : 'buckle', { pan: panOf(player) });
}

/** Three rides to choose from, over the player's own half. The pick is saved; the first pick also buckles up. */
async function pickRide(g: Game, player: PlayerId, thenBuckle: boolean): Promise<void> {
  const l = L(g);
  const s = g.scope;
  if (l.picking?.[player]) return;
  l.picking = { ...l.picking, [player]: true };
  // Someone choosing a ride is here: the other player is not offered a ride alone meanwhile.
  seen(g, player);
  drawCaption(g);
  const ride = await during(s, openRidePicker(player, s));
  l.picking = { ...l.picking, [player]: false };
  // A pick is a touch; a picker that closed by itself is not, but the wait still starts again from here.
  seen(g, player);
  drawCaption(g);
  if (ride === null) {
    // Nobody chose: the usual ride will do, and the picker is offered again next time.
    l.skipPicker = { ...l.skipPicker, [player]: true };
  } else {
    updateProgress((p) => ({ ...p, rides: { ...p.rides, [player]: ride } }));
    if (thenBuckle) buckle(g, player);
  }
  // Both may already be buckled, waiting only for this picker to close.
  if (s.alive) maybeStart(g, s);
}

export const title: PhaseDef = {
  scene: 'title',

  async enter(g, s) {
    const { hud, board } = g;
    const l = L(g);

    if (!canStartTrip(saved.progress, Date.now())) {
      // The road is resting: dusk, lit windows, sleeping buttons, and no countdown.
      l.resting = true;
      board.setResting(true);
      for (const p of PLAYERS) hud.go[p].setState('asleep');
      hud.banner.show(null, 'turn');
      hud.rail.setVisible(false);
      hud.caption.show('road_resting');
      const check = (): void => {
        if (canStartTrip(saved.progress, Date.now())) g.reenter();
        else s.after(REST_CHECK_MS, check);
      };
      s.after(REST_CHECK_MS, check);
      return;
    }

    for (const p of PLAYERS) hud.banner.set(p, 'title');
    drawButtons(g);
    watchSolo(g);
    // Drawn again with both belts already clicked (a seat or a setting changed in that beat): the trip still starts.
    maybeStart(g, s);

    // The hand shows each unbuckled button in turn; when a solo ride is on offer it shows the glowing
    // button too, but the empty seat is still asked first.
    hint(
      g,
      s,
      () => {
        if (g.state.ready) return null;
        const unbuckled = PLAYERS.filter((p) => g.state.buckled[p] === null && !l.picking?.[p]);
        const open = l.soloReady ? [...unbuckled, l.soloReady] : unbuckled;
        if (open.length === 0) return null;
        l.handTurn = (l.handTurn ?? 0) + 1;
        return goPoint(g, open[l.handTurn % open.length]);
      },
      { firstMs: 2600, everyMs: 3200 },
    );

    if (!g.memory.titleShown) {
      g.memory.titleShown = true;
      l.intro = true;
      caption(g, 'title');
      await s.wait(1800);
      l.intro = false;
    }
    drawCaption(g);
  },

  update(g, s) {
    drawButtons(g);
    watchSolo(g);
    maybeStart(g, s);
  },

  go(g, player) {
    const l = L(g);
    if (l.resting) {
      g.notNow(player);
      return;
    }
    if (joinsSolo(g, player)) {
      // A solo ride is about to start and the other player has just come: they buckle up and ride too,
      // with their usual ride (the banner still offers the picker on the next trip).
      buckle(g, player);
      return;
    }
    if (g.state.ready) return;
    seen(g, player);
    // The very first tap chooses a ride; the pick buckles up.
    if (saved.progress.rides[player] === null && !l.skipPicker?.[player] && g.state.buckled[player] === null) {
      void pickRide(g, player, true);
      return;
    }
    buckle(g, player);
  },

  ride(g, player) {
    const l = L(g);
    if (l.resting || g.state.ready) return;
    seen(g, player);
    void pickRide(g, player, false);
  },
};
