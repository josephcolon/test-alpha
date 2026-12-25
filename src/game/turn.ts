/**
 * The turn loop: who starts, the glowing button, the roll, the hops, and the
 * turn passing over. One player acts at a time; the other's button sleeps and
 * only tilts when pressed. On a one-player trip every turn is the rider's: no
 * announcements of whose turn comes next, no pause for anyone, and a tap
 * anywhere on the screen hops.
 */
import { audio } from '../audio';
import { NUMBER_LINE_IDS, lineFor } from '../content/lines';
import { other, PLAYERS, type PlayerId } from '../core/types';
import { currentRoll, progressFraction } from '../engine';
import { sideOf } from '../state';
import type { Game, PhaseDef } from './types';
import { boardPlan, caption, countPoint, duskMs, during, goPoint, halfPoint, hint, panOf, respondToken, rollOpts } from './util';

/** The convoy takes a stalled hop by itself after this long. */
const AUTO_HOP_MS = 5000;
/** The first few turns show the hand early; later it only comes when someone is stuck. */
const EARLY_TURNS = 2;
/** "Off we go, together." stays up this long before the first turn begins. */
const OFF_WE_GO_MS = 2000;

/* ---------- "X starts today. Y starts next time." ---------- */

export const announce: PhaseDef = {
  scene: 'board',
  watchdogMs: 30000,
  rescue: () => ({ type: 'ANNOUNCED' }),

  async enter(g, s) {
    const { hud } = g;
    const trip = g.state.trip;
    if (!trip) throw new Error('no trip to announce');
    hud.hand.stop();
    hud.caption.hide();
    hud.halves.setActive(null);
    hud.banner.show(null, 'turn');
    hud.rail.setOwners(trip.stars.map((star) => star.owner));
    // A one-player trip gives every star to the rider: the road shows it.
    g.board.setPlan(boardPlan(trip));
    g.board.place(0, trip.firstRoller);
    for (const p of PLAYERS) {
      if (trip.solo === null || trip.solo === p) hud.go[p].setState('buckled');
      else g.sleep(p);
    }
    s.add(() => hud.card.hideNow());

    const first = trip.firstRoller;
    await s.wait(300);
    if (trip.solo === null) {
      await during(s, hud.card.show({ lineId: lineFor('starts', first), portrait: first, holdMs: 2600 }));
      await during(s, hud.card.show({ lineId: lineFor('next', other(first)), portrait: other(first), holdMs: 2600 }));
    }
    // Long enough to be read before the first "your turn" takes its place.
    caption(g, 'off_we_go', { ms: 2600 });
    await s.wait(OFF_WE_GO_MS);
    g.dispatch({ type: 'ANNOUNCED' });
  },
};

/* ---------- The glowing button ---------- */

export const awaitGo: PhaseDef = {
  scene: 'board',

  async enter(g, s) {
    const { hud } = g;
    const { turn } = g.state;
    g.memory.hopQueued = 0;
    hud.halves.setActive(null);
    hud.banner.show(turn, 'turn');
    g.sleep(other(turn));

    hud.go[turn].setState('go');
    const solo = g.state.trip?.solo ?? null;
    const early = g.memory.goHelp[turn] < EARLY_TURNS;
    g.memory.goHelp[turn] += 1;
    // With nobody to take turns with, "your turn" would say nothing: the first turns say what to press, then the glow does.
    if (solo === null) caption(g, lineFor('turn', turn), { ms: 3200 });
    else if (early) caption(g, 'tap_go', { ms: 3200 });
    hint(g, s, () => goPoint(g, turn), { firstMs: early ? 1800 : 7000, everyMs: 4000 });
    // The button waits for ever; the game only reminds.
    s.after(9000, () => caption(g, 'tap_go', { ms: 6000 }));
  },

  go(g, player) {
    const { turn } = g.state;
    if (player !== turn) {
      g.notNow(player);
      return;
    }
    if (g.dispatch({ type: 'GO', player })) {
      g.hud.go[player].press();
      audio.sfx('go', { pan: panOf(player) });
    }
  },

  half: respondToken,
};

/* ---------- The roll appears on the button ---------- */

export const rolling: PhaseDef = {
  scene: 'board',
  watchdogMs: 20000,
  rescue: () => ({ type: 'ROLL_SHOWN' }),

  async enter(g, s) {
    const { hud } = g;
    const { turn } = g.state;
    const roll = currentRoll(g.state);
    if (!roll) throw new Error('no roll to show');
    hud.hand.stop();
    hud.caption.hide();
    hud.banner.show(turn, 'turn');
    g.sleep(other(turn));
    await during(s, hud.go[turn].showRoll(roll, rollOpts()));
    g.dispatch({ type: 'ROLL_SHOWN' });
  },

  half: respondToken,
};

/* ---------- Hops ---------- */

function hop(g: Game, player: PlayerId): void {
  if (g.dispatch({ type: 'HOP', player })) {
    // The tap is answered at once; the count comes when the convoy lands.
    audio.sfx('step', { step: g.state.hopsDone, pan: panOf(player) });
  }
}

export const awaitHop: PhaseDef = {
  scene: 'board',

  async enter(g, s, cold) {
    const { hud } = g;
    const st = g.state;
    const { turn } = st;
    const roll = currentRoll(st);
    if (!roll) throw new Error('no roll to hop');
    if (cold || hud.go[turn].state !== 'roll') hud.go[turn].setRoll(roll, st.hopsDone, rollOpts());
    g.sleep(other(turn));
    hud.banner.show(turn, 'turn');
    const solo = st.trip?.solo ?? null;
    hud.halves.setActive(solo ? 'both' : sideOf(turn));

    // A tap that came while the convoy was still in the air: it hops again as soon as it has landed.
    if (g.memory.hopQueued > 0) {
      g.memory.hopQueued -= 1;
      hop(g, turn);
      return;
    }

    if (st.hopsDone === 0) {
      g.memory.hopHelpNow = g.memory.hopHelp[turn] < EARLY_TURNS;
      g.memory.hopHelp[turn] += 1;
    }
    const where = (): { x: number; y: number } => (solo ? { x: 347, y: 188 } : halfPoint(turn));
    const help = solo ? 'tap_anywhere' : 'tap_to_hop';
    if (g.memory.hopHelpNow) {
      caption(g, help, { say: st.hopsDone === 0, ms: 4200 });
      hint(g, s, where, { firstMs: st.hopsDone === 0 ? 500 : 2200, everyMs: 2600 });
    } else {
      hint(g, s, where, { firstMs: 2600, everyMs: 2600 });
      s.after(2600, () => caption(g, help, { ms: 4200 }));
    }
    // Nothing waits for ever: a stalled hop is taken by the convoy itself.
    await s.idle(AUTO_HOP_MS);
    hop(g, turn);
  },

  go(g, player) {
    // The button that shows the roll is part of the player's half: a tap on it hops too.
    if (player === g.state.turn) hop(g, player);
    else g.notNow(player);
  },

  half(g, side, point) {
    const { turn } = g.state;
    const tok = g.board.tokenAt(point.x, point.y);
    if (g.state.trip?.solo) {
      // Every spot on the screen hops, the friend included (who says hello as well).
      if (tok === other(turn)) g.board.respond(tok);
      hop(g, turn);
      return;
    }
    // The waiting player's own character answers a tap wherever the convoy stands; it never spends a hop.
    if (tok === other(turn)) g.board.respond(other(turn));
    // The roller's own character hops them wherever it stands, even over on the other half.
    else if (side === sideOf(turn) || tok === turn) hop(g, turn);
  },
};

/**
 * Taps by the roller while a hop is still playing are kept, never more of
 * them than the roll has hops left, and become the next hops of the same
 * roll: "one, two, three" at counting pace gives three hops. They never carry
 * over into another roll, so mashing cannot move the convoy further than the
 * roll allows.
 */
function queueHop(g: Game): void {
  const st = g.state;
  g.memory.hopQueued = Math.min(st.hopsLeft, g.memory.hopQueued + 1);
}

export const hopping: PhaseDef = {
  scene: 'board',
  watchdogMs: 12000,
  rescue: () => ({ type: 'HOP_DONE' }),

  async enter(g, s, cold) {
    const { hud, board } = g;
    const st = g.state;
    const { turn } = st;
    hud.hand.stop();
    if (!cold) {
      await during(s, board.hop(st.pos, st.leader));
      const n = st.hopsDone;
      const at = countPoint(g);
      hud.countPop(n, at.x, at.y, turn);
      hud.go[turn].markHops(n);
      audio.sfx('count', { step: Math.min(n, 5), pan: panOf(turn), gain: 0.6 });
      const numberLine = NUMBER_LINE_IDS[n - 1];
      if (numberLine) void audio.say(numberLine);
      // The afternoon moves on with the convoy.
      board.setProgress(progressFraction(st));
      // The landing beat grows towards dusk (240 ms at noon, about 640 ms at home).
      await s.wait(duskMs(g, 240, 1.7));
    }
    g.dispatch({ type: 'HOP_DONE' });
  },

  go(g, player) {
    if (player === g.state.turn) queueHop(g);
    else g.notNow(player);
  },

  half(g, side, point) {
    const { turn } = g.state;
    const tok = g.board.tokenAt(point.x, point.y);
    if (g.state.trip?.solo) queueHop(g);
    else if (tok === other(turn)) g.board.respond(other(turn));
    else if (side === sideOf(turn) || tok === turn) queueHop(g);
  },
};

/* ---------- The turn passes ---------- */

export const turnPass: PhaseDef = {
  scene: 'board',
  watchdogMs: 10000,
  rescue: () => ({ type: 'TURN_PASSED' }),

  async enter(g, s, cold) {
    const { hud, board } = g;
    const st = g.state;
    hud.hand.stop();
    hud.halves.setActive(null);
    hud.rail.setEarned(st.starsEarned);
    board.setEarned(st.starsEarned);
    if (!cold) {
      if (st.starsEarned === 4 && !g.memory.almostHomeShown) {
        // Said once, as the convoy sets off towards the last star.
        g.memory.almostHomeShown = true;
        caption(g, 'almost_home', { ms: 3200 });
        await s.wait(1500);
      } else if (st.trip?.solo) {
        // Nobody to hand over to: a breath, and the button glows again.
        await s.wait(250);
      } else {
        // The handover: the banner changes sides before the next button glows, more slowly late in the day.
        await s.wait(duskMs(g, 800, 0.75));
      }
    }
    g.dispatch({ type: 'TURN_PASSED' });
  },
};
