/**
 * Home: a slow ritual in three taps' worth of steps, then the rest.
 * Player two parks the truck, player one walks the unicorn to its stable, the
 * stars settle over the roof. Each step waits a while for its player and then
 * goes ahead by itself; nothing here can be done wrong. A lone rider does both.
 * After "all done" come the pictures of what next: on to another place (the big
 * one, glowing), here again, or a change of players. If a place has just come
 * out of its clouds, that is shown first.
 */
import { audio } from '../audio';
import { el } from '../core/dom';
import { onTap } from '../core/input';
import { stage } from '../core/stage';
import { clock, type Scope } from '../core/time';
import { line } from '../content/lines';
import { other, type GameState, type PlayerId, type Who } from '../core/types';
import { canStartTrip, starOwners } from '../engine';
import type { ArrivalBeat, ArrivalScene, ArrivalStep } from '../scenes/arrival';
import { disc, flowTile, place, riders } from '../scenes/flow-tile';
import { cloudsDrift, placePicture } from '../scenes/place-map';
import { justOpened, placeOf } from '../world/places';
import { sideOf, state as saved } from '../state';
import { popIn } from '../ui/fx';
import { treehouseHook } from './hooks';
import type { Game, PhaseDef } from './types';
import { caption, during, goPoint, hint, homeCaption, panOf } from './util';

/** A step that nobody taps for goes ahead by itself after this long. */
const AUTO_STEP_MS = 8000;
/** "All done" has the screen to itself this long before the choices come up under it. */
const AGAIN_AFTER_MS = 6000;
/** When the road rests after this trip there is no other one to offer: the title says so after this long. */
const REST_MS = 30000;
/** "Go on" stands at one end, the two smaller choices one above the other at the other. */
const GO_ON = { y: 190, w: 176, h: 176 } as const;
const SMALL = { w: 150, h: 106, ys: [136, 260] } as const;
const AGAIN_SETTLE_MS = 400;
const STAR_GAP_MS = 300;
/** The things the children made stand between the two: tapping there makes one hop. */
const SHOW = { x: 206, y: 250, w: 282, h: 88 } as const;
/** Where the high five is shown: the middle of the forecourt, between the door and the caption. */
const HIGH_FIVE = { x: 347, y: 268 } as const;

const CAPTION_ON_BEAT: Partial<Record<ArrivalBeat, string>> = {
  blanket: 'tucked_in',
  crown: 'crown_up',
  stars: 'stars_home',
  glow: 'home_together',
};

const ownersOf = (state: GameState): Who[] => state.trip?.stars.map((s) => s.owner) ?? starOwners(null);

/**
 * The arrival scene on screen at `step`. The first time (the convoy has just
 * come home, or the page was loaded here) it fades in over the board.
 */
async function openArrival(g: Game, s: Scope, step: ArrivalStep, onBeat?: (beat: ArrivalBeat) => void): Promise<ArrivalScene> {
  const fresh = !g.hasArrival();
  const scene = g.arrival((beat) => {
    const lineId = CAPTION_ON_BEAT[beat];
    if (lineId) homeCaption(g, lineId);
    // "High five!" is shown as well as said: two open hands meet on the path, just above the line.
    if (beat === 'glow') g.hud.highFive(HIGH_FIVE.x, HIGH_FIVE.y);
    onBeat?.(beat);
  });
  if (fresh) {
    scene.show(step, ownersOf(g.state));
    await during(s, scene.enter());
  }
  // The board's own convoy leaves once the house covers the road.
  void g.board.setVisible(false);
  // Tied to the phase like any other wait: a phase that ended meanwhile goes no further.
  return during(s, Promise.resolve(scene));
}

/** Wait for `player` to tap their button (glowing, with a little house on it), or go ahead after a while. */
function awaitTap(g: Game, s: Scope, player: PlayerId, lineId: string): Promise<void> {
  const { hud } = g;
  hud.banner.show(player, 'turn');
  g.sleep(other(player));
  hud.go[player].setState('home');
  homeCaption(g, lineId);
  return new Promise<void>((resolve) => {
    let done = false;
    const start = (): void => {
      if (done || !s.alive) return;
      done = true;
      hud.hand.stop();
      // The ask has been answered: it leaves with the button's glow, so nothing invites a second tap.
      hud.caption.hide();
      hud.go[player].setState('asleep');
      resolve();
    };
    g.local.tap = (who: PlayerId): boolean => {
      if (done || who !== player) return false;
      hud.go[player].press();
      audio.sfx('go', { pan: panOf(player) });
      start();
      return true;
    };
    hint(g, s, () => goPoint(g, player), { firstMs: 2600, everyMs: 3600 });
    s.after(AUTO_STEP_MS, start);
  });
}

/** Every arrival phase answers a button the same way: the step's own player starts it, anyone else gets "not now". */
function go(g: Game, player: PlayerId): void {
  const tap = g.local.tap as ((who: PlayerId) => boolean) | undefined;
  if (!tap || !tap(player)) g.notNow(player);
}

function quiet(g: Game): void {
  g.hud.hand.stop();
  g.hud.halves.setActive(null);
  g.sleep('p1');
  g.sleep('p2');
}

export const arriveGarage: PhaseDef = {
  scene: 'arrival',
  rescue: () => ({ type: 'ARRIVE_STEP_DONE' }),
  go,

  async enter(g, s) {
    quiet(g);
    g.hud.banner.show(null, 'turn');
    if (!g.hasArrival()) caption(g, 'arrive', { ms: 1400 });
    const scene = await openArrival(g, s, 'garage');
    await s.wait(900);
    // A lone rider brings both of them in.
    const who = g.state.trip?.solo ?? 'p2';
    await awaitTap(g, s, who, `park_${who}`);
    await during(s, scene.playGarage());
    await s.wait(1300);
    g.dispatch({ type: 'ARRIVE_STEP_DONE' });
  },
};

export const arriveStable: PhaseDef = {
  scene: 'arrival',
  rescue: () => ({ type: 'ARRIVE_STEP_DONE' }),
  go,

  async enter(g, s) {
    quiet(g);
    const scene = await openArrival(g, s, 'stable');
    const who = g.state.trip?.solo ?? 'p1';
    await awaitTap(g, s, who, `stable_${who}`);
    await during(s, scene.playStable());
    await s.wait(1300);
    g.dispatch({ type: 'ARRIVE_STEP_DONE' });
  },
};

export const arriveStars: PhaseDef = {
  scene: 'arrival',
  watchdogMs: 60000,
  rescue: () => ({ type: 'ARRIVE_STEP_DONE' }),
  go,

  async enter(g, s) {
    const { hud } = g;
    quiet(g);
    hud.banner.show(null, 'turn');
    const owners = ownersOf(g.state);
    hud.rail.setEarned(owners.length);
    const scene = await openArrival(g, s, 'stars', (beat) => {
      if (beat !== 'stars') return;
      // Each star leaves its slot on the rail as it sets off for the roof.
      owners.forEach((_, i) => s.after(i * STAR_GAP_MS, () => hud.rail.take(i), 'anim'));
    });
    await s.wait(600);
    await during(
      s,
      scene.playStars(
        owners.map((_, i) => hud.rail.slotPoint(i)),
        owners,
      ),
    );
    // Time to read it, and for the high five.
    await s.wait(4400);
    g.dispatch({ type: 'ARRIVE_STEP_DONE' });
  },
};

/** The day's last job: one more piece on the treehouse. (The phase keeps the name it is saved under.) */
export const keepsake: PhaseDef = {
  scene: 'arrival',
  rescue: () => ({ type: 'KEEPSAKE_DONE' }),
  go,

  async enter(g, s) {
    quiet(g);
    g.hud.banner.show(null, 'turn');
    // The stars are over the roof now: the rail has nothing left to show, and no empty outlines either.
    g.hud.rail.setVisible(false);
    await openArrival(g, s, 'rest');
    await treehouseHook(g, s);
    if (s.alive) g.dispatch({ type: 'KEEPSAKE_DONE' });
  },
};

/**
 * What next, with the same players: on to the place left out longest (big and
 * glowing, so one tap goes on), or here again; and a change of players, which
 * leads back to the title.
 */
function offerNext(g: Game, s: Scope): void {
  const solo = g.state.trip?.solo ?? null;
  const here = g.state.trip?.place ?? 'valley';
  const next = g.nextPlace();
  const root = el('div', { class: 'rh-again' });
  // The big one at the rider's end; for two, on the side of the hand most people start with.
  const bigLeft = solo !== null && sideOf(solo) === 'left';
  const x = (left: boolean, w: number): number => (left ? 10 : 694 - 10 - w);
  const on = flowTile({
    tap: 'play-on',
    box: { ...GO_ON, x: x(bigLeft, GO_ON.w) },
    lineId: placeOf(next).lineId,
    player: solo ?? 'both',
    pic: [placePicture(next, 150)],
  });
  on.dataset.place = next;
  on.classList.add('rh-glow');
  const small = { x: x(!bigLeft, SMALL.w), w: SMALL.w, h: SMALL.h };
  const again = flowTile({ tap: 'play-again', box: { ...small, y: SMALL.ys[0] }, lineId: 'play_again', pic: [disc('again', 52, true)] });
  const change = flowTile({ tap: 'play-change', box: { ...small, y: SMALL.ys[1] }, lineId: 'play_change', pic: riders('both', 50, g.state.decor) });
  root.append(on, again, change);
  stage.field.append(root);
  s.add(() => root.remove());
  const from = clock.now() + AGAIN_SETTLE_MS;
  const once = (fn: () => void) => (): void => {
    if (clock.now() < from) return;
    audio.sfx('pick');
    fn();
  };
  onTap(on, once(() => g.dispatch({ type: 'START', plan: g.plan(solo, next) })), s);
  onTap(again, once(() => g.dispatch({ type: 'START', plan: g.plan(solo, here) })), s);
  onTap(change, once(() => g.dispatch({ type: 'REST_DONE' })), s);
  void popIn(on, s, 500);
  void popIn(again, s, 500);
  void popIn(change, s, 500);
}

/** While the house rests, what the children made can be tapped. It is a toy: nothing follows from it. */
function playWithThings(s: Scope, scene: ArrivalScene): void {
  const area = el('button', { class: 'rh-show', type: 'button', 'data-tap': 'show', 'aria-label': line('all_done') });
  place(area, SHOW);
  stage.field.append(area);
  s.add(() => area.remove());
  onTap(area, (e) => {
    const p = stage.toField(e.clientX, e.clientY);
    scene.play(p.x, p.y);
  }, s);
}

export const rest: PhaseDef = {
  scene: 'rest',
  rescue: () => ({ type: 'REST_DONE' }),

  async enter(g, s) {
    const { hud } = g;
    hud.hand.stop();
    hud.halves.setActive(null);
    hud.banner.show(null, 'turn');
    // First nothing to press at all: the day is over.
    hud.go.p1.setState('hidden');
    hud.go.p2.setState('hidden');
    hud.rail.setVisible(false);
    const scene = await openArrival(g, s, 'rest');
    scene.rest();
    playWithThings(s, scene);
    homeCaption(g, 'all_done');
    if (!canStartTrip(saved.progress, Date.now())) {
      await s.idle(REST_MS);
      // No other trip just now: the title shows the resting road, and how a grown-up wakes it.
      g.dispatch({ type: 'REST_DONE' });
      return;
    }
    await s.idle(AGAIN_AFTER_MS);
    const opened = justOpened(saved.progress.tripsCompleted);
    if (opened) {
      homeCaption(g, 'place_opens');
      await cloudsDrift(s, opened);
    }
    homeCaption(g, 'go_on');
    offerNext(g, s);
    // Nobody has to choose: with no tap the house simply goes on resting.
  },
};
