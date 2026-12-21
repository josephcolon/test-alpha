/**
 * Home: a slow ritual in three taps' worth of steps, then the rest.
 * Player two parks the truck, player one walks the unicorn to its stable, the
 * stars settle over the roof. Each step waits a while for its player and then
 * goes ahead by itself; nothing here can be done wrong.
 */
import { audio } from '../audio';
import type { Scope } from '../core/time';
import { other, type GameState, type PlayerId, type Who } from '../core/types';
import { isAuto, starOwners } from '../engine';
import type { ArrivalBeat, ArrivalScene, ArrivalStep } from '../scenes/arrival';
import { keepsakeHook } from './hooks';
import type { Game, PhaseDef } from './types';
import { caption, during, goPoint, hint, homeCaption, panOf } from './util';

/** A step that nobody taps for goes ahead by itself after this long. */
const AUTO_STEP_MS = 8000;
const SIBLING_STEP_MS = 1200;
/** "All done" stays at least this long before the title comes back. */
const REST_MS = 30000;
const STAR_GAP_MS = 300;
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
    // The board's own convoy leaves once the house covers the road.
    void g.board.setVisible(false);
  }
  return scene;
}

/** Wait for `player` to tap their button (glowing, with a little house on it), or go ahead after a while. */
function awaitTap(g: Game, s: Scope, player: PlayerId, lineId: string): Promise<void> {
  const { hud } = g;
  hud.banner.show(player, 'turn');
  hud.go[other(player)].setState('asleep');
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
    const auto = isAuto(g.state, player);
    g.local.tap = (who: PlayerId): boolean => {
      if (done || auto || who !== player) return false;
      hud.go[player].press();
      audio.sfx('go', { pan: panOf(player) });
      start();
      return true;
    };
    if (auto) {
      s.after(SIBLING_STEP_MS, start);
    } else {
      hint(g, s, () => goPoint(g, player), { firstMs: 2600, everyMs: 3600 });
      s.after(AUTO_STEP_MS, start);
    }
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
  g.hud.go.p1.setState('asleep');
  g.hud.go.p2.setState('asleep');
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
    await awaitTap(g, s, 'p2', 'park_p2');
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
    await awaitTap(g, s, 'p1', 'stable_p1');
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
    await keepsakeHook(g, s);
    if (s.alive) g.dispatch({ type: 'KEEPSAKE_DONE' });
  },
};

export const rest: PhaseDef = {
  scene: 'rest',
  rescue: () => ({ type: 'REST_DONE' }),

  async enter(g, s) {
    const { hud } = g;
    hud.hand.stop();
    hud.halves.setActive(null);
    hud.banner.show(null, 'turn');
    // Nothing to press: no play-again button, no buttons at all.
    hud.go.p1.setState('hidden');
    hud.go.p2.setState('hidden');
    hud.rail.setVisible(false);
    const scene = await openArrival(g, s, 'rest');
    scene.rest();
    // A keepsake that was just picked lands by the house first.
    await during(s, scene.keepsakeLanded());
    homeCaption(g, 'all_done');
    await s.idle(REST_MS);
    // The title decides what comes next: buckle up again, or the resting road.
    g.dispatch({ type: 'REST_DONE' });
  },
};
