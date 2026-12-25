/**
 * The title: the road ahead, and three big pictures that ask who is riding.
 * Then a map asks where to, with one place glowing; behind it the board turns
 * into the road through that place. One player gets one belt to click, two
 * players get two, and off they go. Until then a small arrow leads one step
 * back. A trip that was left
 * half way waits here too: one tap goes on with it. While the road rests there
 * is nothing to press at all, and a line for grown-ups says how to wake it.
 */
import { audio } from '../audio';
import { line } from '../content/lines';
import { el } from '../core/dom';
import { onTap } from '../core/input';
import { stage } from '../core/stage';
import { clock, type Scope } from '../core/time';
import { PLAYERS, type PlaceId, type PlayerId } from '../core/types';
import { canStartTrip } from '../engine';
import { disc, flowTile, riders } from '../scenes/flow-tile';
import { closeRidePickers, openRidePicker } from '../scenes/ride-picker';
import { MAP_BACK, openPlaceMap, placePicture, type PlaceMap } from '../scenes/place-map';
import { openWhoPicker, type WhoChoice, type WhoPicker } from '../scenes/who-picker';
import { state as saved, updateProgress } from '../state';
import { popIn, popOut } from '../ui/fx';
import type { Game, PhaseDef } from './types';
import { boardPlan, caption, during, goPoint, hint, panOf } from './util';

/** How often the resting road looks at the clock. */
const REST_CHECK_MS = 4000;
/** The beat between the last belt clicking and the trip beginning. */
const BUCKLED_BEAT_MS = 700;
/** The three pictures (and then the map, and the belts) take no taps until they have arrived: the finger that opened them may still be tapping. */
const SETTLE_MS = 400;
/** The way back to the map: bottom centre, between the big buttons. */
const BACK = { x: 262, y: 280, w: 170, h: 84 } as const;

interface TitleLocal {
  resting?: boolean;
  /** The three pictures, while they are up. */
  who?: WhoPicker | null;
  /** The map, while it is up. */
  map?: PlaceMap | null;
  back?: HTMLElement | null;
  /** Where `back` leads. */
  backTo?: 'who' | 'map';
  /** Game-clock time from which taps count. */
  from?: number;
  /** A ride picker is open for this player. */
  picking?: Partial<Record<PlayerId, boolean>>;
  /** This player's picker closed without a choice: their next tap buckles up with the usual ride. */
  skipPicker?: Partial<Record<PlayerId, boolean>>;
  starting?: boolean;
  handTurn?: number;
  /** The "Road Home." line is still on screen. */
  intro?: boolean;
  /** The line last spoken, so that coming back from a picker does not say it again. */
  captioned?: string;
}

const L = (g: Game): TitleLocal => g.local as TitleLocal;

const playing = (g: Game, p: PlayerId): boolean => g.state.who === 'both' || g.state.who === p;

/** The belts are out: it is known who rides and where to. */
const belted = (g: Game, p: PlayerId): boolean => g.state.place !== null && playing(g, p);

/** Everything on the title follows from who is playing, where to, and who is buckled up. */
function draw(g: Game, s: Scope): void {
  const l = L(g);
  const { buckled, who, place } = g.state;
  for (const p of PLAYERS) {
    g.hud.go[p].setState(!belted(g, p) ? 'hidden' : buckled[p] === null ? 'buckle' : 'buckled');
    g.hud.banner.set(p, belted(g, p) ? 'title' : 'hidden');
  }
  if (who === null) {
    dropBack(g, s);
    if (!l.who) {
      l.from = clock.now() + SETTLE_MS;
      l.who = openWhoPicker(s, { last: saved.progress.lastWho, left: g.leftTrip(), onPick: (c) => pickWho(g, c) });
    }
  } else {
    l.who?.close();
    l.who = null;
  }
  if (who !== null && place === null) {
    if (!l.map) {
      l.from = clock.now() + SETTLE_MS;
      l.map = openPlaceMap(s, { offered: g.nextPlace(), tripsCompleted: saved.progress.tripsCompleted, onPick: (p) => pickPlace(g, p) });
    }
  } else {
    l.map?.close();
    l.map = null;
  }
  if (who !== null) addBack(g, s, place === null ? 'who' : 'map');
  if (place !== null && g.board.placeNow() !== place) {
    // The road through the chosen place, with the convoy waiting at its start.
    const plan = g.plan(null, place);
    g.board.setPlan(boardPlan(plan));
    g.board.place(0, plan.firstRoller);
  }
  drawCaption(g);
}

function pickWho(g: Game, choice: WhoChoice): void {
  const l = L(g);
  if (clock.now() < (l.from ?? 0)) return;
  l.from = clock.now() + SETTLE_MS;
  if (choice === 'continue') g.goOn();
  else g.dispatch({ type: 'CHOOSE', who: choice });
}

function pickPlace(g: Game, place: PlaceId): void {
  const l = L(g);
  if (clock.now() < (l.from ?? 0)) return;
  l.from = clock.now() + SETTLE_MS;
  g.dispatch({ type: 'PLACE', place });
}

/** A change of mind: the arrow leads one step back, from the map to the three pictures, from the belts (and open ride pickers) to the map. */
function addBack(g: Game, s: Scope, to: 'who' | 'map'): void {
  if (L(g).back && L(g).backTo === to) return;
  dropBack(g, s);
  L(g).backTo = to;
  const node = flowTile(
    to === 'who'
      ? { tap: 'who-back', box: MAP_BACK, flat: true, pic: [disc('back', 44, true), ...riders('both', 44)] }
      : { tap: 'map-back', box: BACK, flat: true, pic: [disc('back', 44, true), placePicture(g.state.place ?? 'valley', 84)] },
  );
  node.classList.add(`rh-back-${to}`);
  node.setAttribute('aria-label', line(to === 'who' ? 'who_rides' : 'where_to'));
  onTap(
    node,
    () => {
      const l = L(g);
      if (l.back !== node || clock.now() < (l.from ?? 0)) return;
      if (!g.dispatch({ type: 'UNCHOOSE' })) return;
      audio.sfx('pick');
      l.skipPicker = {};
      closeRidePickers();
    },
    s,
  );
  L(g).back = node;
  node.style.zIndex = to === 'who' ? 'calc(var(--z-hud) + 2)' : 'var(--z-hud)';
  stage.field.append(node);
  s.add(() => node.remove());
  void popIn(node, s);
}

function dropBack(g: Game, s: Scope): void {
  const node = L(g).back;
  L(g).back = null;
  if (!node) return;
  node.style.pointerEvents = 'none';
  void popOut(node, s).then(() => node.remove());
}

/** One line at a time: the picker's own while one is open, else what to do next. */
function drawCaption(g: Game): void {
  const l = L(g);
  if (l.intro) return;
  if (l.picking?.p1 || l.picking?.p2) {
    g.hud.caption.hide();
    return;
  }
  const lineId = g.state.who === null ? 'who_rides' : g.state.place === null ? 'where_to' : 'buckle_up';
  // The pictures stand where a caption would drop to, so above them it keeps the standard place.
  if (g.state.place === null) g.hud.caption.show(lineId, { say: l.captioned !== lineId, place: 'top' });
  else caption(g, lineId, { say: l.captioned !== lineId });
  l.captioned = lineId;
}

function startTrip(g: Game): void {
  const ready = g.state.ready;
  L(g).starting = false;
  // A change of mind during the beat, or a picker opened in it: start once that has been settled.
  const place = g.state.place;
  if (!ready || !place || L(g).picking?.p1 || L(g).picking?.p2) return;
  g.dispatch({ type: 'START', plan: g.plan(ready.solo, place) });
}

/**
 * Everyone who is playing has clicked their belt: after a beat for the click,
 * the trip begins. A ride picker that is still open is never pulled away: the
 * trip waits until it has closed (it closes by itself if nobody chooses).
 */
function maybeStart(g: Game, s: Scope): void {
  const l = L(g);
  if (!g.state.ready || l.starting) return;
  if (l.picking?.p1 || l.picking?.p2) return;
  l.starting = true;
  g.hud.hand.stop();
  s.after(BUCKLED_BEAT_MS, () => startTrip(g), 'anim');
}

function buckle(g: Game, player: PlayerId): void {
  g.hud.go[player].press();
  if (g.dispatch({ type: 'BUCKLE', player, at: clock.now() })) audio.sfx('buckle', { pan: panOf(player) });
}

/** Three rides to choose from, over the player's own half. The pick is saved; the first pick also buckles up. */
async function pickRide(g: Game, player: PlayerId, thenBuckle: boolean): Promise<void> {
  const l = L(g);
  const s = g.scope;
  if (l.picking?.[player]) return;
  l.picking = { ...l.picking, [player]: true };
  drawCaption(g);
  const ride = await during(s, openRidePicker(player, s));
  l.picking = { ...l.picking, [player]: false };
  // Back at the map: nothing was chosen, and nobody buckles up behind them.
  if (!belted(g, player)) return;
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
      // For the grown-up who wants to go on now: the lock, held, opens the panel, and "Wake the road" is at its top.
      const note = el('div', { class: 'rh-caption rh-wake-note' }, [line('wake_road')]);
      stage.field.append(note);
      s.add(() => note.remove());
      const check = (): void => {
        if (canStartTrip(saved.progress, Date.now())) g.reenter();
        else s.after(REST_CHECK_MS, check);
      };
      s.after(REST_CHECK_MS, check);
      return;
    }

    if (!g.memory.titleShown) l.intro = true;
    draw(g, s);
    // Drawn again with every belt already clicked (a seat or a setting changed in that beat): the trip still starts.
    maybeStart(g, s);

    // The hand shows the pictures in turn, the offered one first; then each button that waits for its belt.
    hint(
      g,
      s,
      () => {
        if (g.state.ready) return null;
        const open = l.who
          ? l.who.points()
          : l.map
            ? l.map.points()
            : PLAYERS.filter((p) => playing(g, p) && g.state.buckled[p] === null && !l.picking?.[p]).map((p) => goPoint(g, p));
        if (open.length === 0) return null;
        const n = l.handTurn ?? 0;
        l.handTurn = n + 1;
        return open[n % open.length];
      },
      { firstMs: 2600, everyMs: 3200 },
    );

    if (!g.memory.titleShown) {
      g.memory.titleShown = true;
      g.hud.caption.show('title', { place: 'top' });
      await s.wait(1800);
      l.intro = false;
    }
    drawCaption(g);
  },

  update(g, s) {
    if (L(g).resting) return;
    draw(g, s);
    maybeStart(g, s);
  },

  go(g, player) {
    const l = L(g);
    if (l.resting) {
      g.notNow(player);
      return;
    }
    // The same finger may still be tapping where its picture was.
    if (g.state.ready || !belted(g, player) || clock.now() < (l.from ?? 0)) return;
    // The very first tap chooses a ride; the pick buckles up.
    if (saved.progress.rides[player] === null && !l.skipPicker?.[player] && g.state.buckled[player] === null) {
      void pickRide(g, player, true);
      return;
    }
    buckle(g, player);
  },

  ride(g, player) {
    const l = L(g);
    if (l.resting || g.state.ready || !belted(g, player)) return;
    void pickRide(g, player, false);
  },
};
