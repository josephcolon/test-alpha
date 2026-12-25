/**
 * The director: one engine state, one dispatch(), one presenter.
 *
 * Every input (a button press, a tap on a half, a finished animation, an idle
 * timer) becomes an engine event through dispatch(). The pure reducer decides
 * whether it counts; an event that does not fit returns the same state object
 * and then nothing at all happens, which is what makes mashing harmless.
 *
 * After each accepted event the presenter looks at the phase. A new phase gets
 * a fresh child Scope (the previous one is disposed, taking its timers,
 * listeners and half-finished flows with it) and its `enter` routine runs.
 * Every phase can also be entered cold, from the state alone: that is how a
 * saved trip resumes, and how a reset or a changed setting redraws the screen.
 */
import { activityPools } from '../activities';
import { audio } from '../audio';
import { proposePlace } from '../world/places';
import { flags } from '../core/flags';
import { makeRng, randomSeed } from '../core/rng';
import { clock, Scope } from '../core/time';
import { PLAYERS, type GameEvent, type GameState, type Phase, type PlaceId, type PlayerId, type SavedSession, type TripDecor, type TripPlan } from '../core/types';
import {
  canStartTrip,
  isCompany,
  LEFT_WINDOW_MS,
  isWeekend,
  planTrip,
  progressFraction,
  recordTripFinished,
  recordTripStarted,
  reduce,
  RESUME_WINDOW_MS,
  resumeOrFresh,
  starOwners,
} from '../engine';
import { mountHud } from '../hud';
import { isPanelOpen, openPanel } from '../panel';
import { createArrivalScene, type ArrivalBeat, type ArrivalScene } from '../scenes/arrival';
import { createBoardView } from '../scenes/board';
import { mountPortraitOverlay } from '../scenes/portrait';
import { openTripMenu, type MenuChoice } from '../scenes/trip-menu';
import {
  clearLeft,
  clearSession,
  clearStop,
  loadLeft,
  loadSession,
  onStateChange,
  resetEverything,
  rideStyle,
  saveLeft,
  saveSession,
  state as saved,
  updateProgress,
} from '../state';
import { arriveGarage, arriveStable, arriveStars, keepsake, rest } from './arrive';
import { installHooks, syncHooks } from './hooks';
import { activity, starAnnounce, starAward } from './star';
import { title } from './title';
import { announce, awaitGo, awaitHop, hopping, rolling, turnPass } from './turn';
import type { Game, Memory, PhaseDef } from './types';
import { boardPlan } from './util';

// Typed as a full record so a new phase cannot be forgotten here.
const PHASES: Record<Phase, PhaseDef> = {
  title,
  announce,
  awaitGo,
  rolling,
  awaitHop,
  hopping,
  starAnnounce,
  activity,
  starAward,
  turnPass,
  arriveGarage,
  arriveStable,
  arriveStars,
  keepsake,
  rest,
};

/** "Not now" answers one finger in ten: a palm on the glass gives one tilt, not a pile of them. */
const NOT_NOW_GAP_MS = 500;

const warn = (what: string, err?: unknown): void => console.warn(`[game] ${what}`, err ?? '');

/** `?day=` forces the starting place: weekend, sat or sun for the park; anything else for the school. */
function weekendToday(): boolean {
  if (flags.day) return flags.day === 'weekend';
  const forced = new URLSearchParams(location.search).get('day');
  if (forced) return ['sat', 'sun', 'saturday', 'sunday'].includes(forced.toLowerCase());
  return isWeekend(new Date());
}

export function createDirector(): void {
  // `?fresh=1` starts from nothing: no saved trip, no rides, no sitting count.
  if (flags.fresh) resetEverything();

  const root = new Scope();
  mountPortraitOverlay();
  const board = createBoardView(root);
  const hud = mountHud(root, { onLock: () => lock(), onMenu: () => openMenu() });

  const session = loadSession();
  let state: GameState = resumeOrFresh(session, Date.now());
  /**
   * A save taken during the very last hop resumes already at home: resuming finished that hop itself,
   * so no event will come by to count the trip. It is counted here instead, exactly once, because the
   * session is saved again (as the arrival) straight afterwards.
   */
  const countLastHop = (from: SavedSession | null, to: GameState): void => {
    const savedPhase = (from as { state?: { phase?: unknown } } | null)?.state?.phase;
    if (savedPhase === 'hopping' && to.phase === 'arriveGarage') {
      updateProgress((p) => recordTripFinished(p, saved.settings, Date.now()));
    }
  };
  countLastHop(session, state);
  let phaseScope: Scope = root.child();
  let local: Record<string, unknown> = {};
  let shownPhase: Phase | null = null;
  let shownDecor: TripDecor | null = null;

  const memory: Memory = {
    hopHelp: { p1: 0, p2: 0 },
    goHelp: { p1: 0, p2: 0 },
    hopHelpNow: false,
    hopQueued: 0,
    almostHomeShown: false,
    titleShown: false,
    tripsPlanned: 0,
  };

  /* ---------- Trip plans ---------- */

  let tripSeed: number | null = null;
  const plans = new Map<string, TripPlan>();
  const forgetPlans = (): void => {
    tripSeed = null;
    plans.clear();
  };
  const nextPlace = (): PlaceId => proposePlace(saved.progress.places, saved.progress.tripsCompleted);
  const plan = (solo: PlayerId | null, place: PlaceId): TripPlan => {
    // One seed per trip: the title's road and the trip that starts on it are the same road.
    if (tripSeed === null) tripSeed = flags.seed !== null ? (flags.seed + memory.tripsPlanned) >>> 0 : randomSeed();
    const style = rideStyle();
    const key = `${place}:${solo ?? 'both'}:${style}:${saved.progress.nextStarter}`;
    let made = plans.get(key);
    if (!made) {
      made = planTrip({
        seed: tripSeed,
        place,
        weekend: weekendToday(),
        // A lone rider takes every roll; otherwise the starter alternates from trip to trip.
        firstRoller: solo ?? saved.progress.nextStarter,
        solo,
        style,
        pools: activityPools(),
        recent: saved.progress.recent,
        recentTogether: saved.progress.recentTogether,
      });
      plans.set(key, made);
    }
    return made;
  };

  /* ---------- The arrival scene (built when first needed) ---------- */

  let arrivalScene: ArrivalScene | null = null;
  let arrivalScope: Scope | null = null;
  let onBeat: ((beat: ArrivalBeat) => void) | null = null;

  const arrival = (listener?: (beat: ArrivalBeat) => void): ArrivalScene => {
    if (listener) onBeat = listener;
    if (!arrivalScene) {
      arrivalScope = root.child();
      arrivalScene = createArrivalScene(arrivalScope, {
        decor: state.decor,
        place: state.trip?.place,
        onBeat: (beat) => {
          try {
            onBeat?.(beat);
          } catch (err) {
            warn('arrival beat', err);
          }
        },
      });
    }
    return arrivalScene;
  };

  /** Take the arrival scene away: softly when the trip is over, at once for a redraw. */
  const dropArrival = (soft: boolean): void => {
    const scene = arrivalScene;
    const sc = arrivalScope;
    arrivalScene = null;
    arrivalScope = null;
    onBeat = null;
    if (!scene || !sc) return;
    if (soft) void scene.leave().then(() => sc.dispose());
    else sc.dispose();
  };

  /* ---------- Persistence ---------- */

  const persist = (): void => {
    // The title never resumes, so there is nothing to keep once a trip is over.
    if (state.phase === 'title') clearSession();
    else saveSession({ state, savedAt: Date.now() });
  };

  /* ---------- Presenter ---------- */

  const resting = (): boolean => state.phase === 'title' && !canStartTrip(saved.progress, Date.now());

  /** Behind the three pictures and the map: where the last trip went (there is no telling yet where the next one goes). */
  const titlePlace = (): PlaceId => saved.progress.places[saved.progress.places.length - 1] ?? nextPlace();

  /** The whole picture from the state alone, with no animation: board, rail, decor, quiet buttons. */
  const drawCold = (): void => {
    const trip = state.trip ?? plan(null, state.place ?? titlePlace());
    hud.card.hideNow();
    hud.hand.stop();
    hud.caption.hide();
    hud.halves.setActive(null);
    hud.banner.show(null, 'turn');
    for (const p of PLAYERS) game.sleep(p);
    dropArrival(false);

    board.setPlan(boardPlan(trip));
    board.setResting(false);
    board.place(Math.min(state.pos, trip.spaces), state.trip ? state.leader : trip.firstRoller);
    board.setEarned(state.starsEarned);
    board.setProgress(progressFraction(state), { instant: true });
    void board.setVisible(true);

    hud.rail.setOwners(trip.stars.map((s) => s.owner));
    hud.rail.setEarned(state.starsEarned);
    hud.rail.setVisible(true);
  };

  const applyDecor = (): void => {
    if (state.decor === shownDecor) return;
    shownDecor = state.decor;
    board.setDecor(state.decor);
    hud.refresh(state.decor);
  };

  const presentNow = (force: boolean): void => {
    const phase = state.phase;
    const def = PHASES[phase];
    syncHooks(state, def.scene, resting());
    hud.menu.setVisible(phase !== 'title');

    if (!force && shownPhase === phase && phaseScope.alive) {
      try {
        def.update?.(game, phaseScope);
      } catch (err) {
        warn(`update of ${phase}`, err);
      }
      return;
    }

    // The title is always drawn from scratch; so is the first picture after a load, a reset or a changed seat.
    const fromTrip = shownPhase !== null && shownPhase !== 'title';
    const cold = force || shownPhase === null || phase === 'title';
    // "Play again" and "start again": a new road under a running game.
    const newRoad = phase === 'announce' && fromTrip;
    shownPhase = phase;
    phaseScope.dispose();
    const s = (phaseScope = root.child());
    local = {};

    try {
      if (cold || newRoad) {
        // Coming back from the resting house the scene fades; anything else is redrawn at once.
        if (!force && fromTrip && arrivalScene) {
          const scene = arrivalScene;
          const sc = arrivalScope;
          arrivalScene = null;
          arrivalScope = null;
          drawCold();
          if (sc) void scene.leave().then(() => sc.dispose());
        } else {
          drawCold();
        }
      }
      applyDecor();
    } catch (err) {
      warn(`picture for ${phase}`, err);
    }

    const rescue = (why: string, err?: unknown): void => {
      if (!s.alive) return;
      warn(`${phase}: ${why}`, err);
      const ev = def.rescue?.(state) ?? null;
      if (ev) dispatch(ev);
    };
    if (def.watchdogMs) s.after(def.watchdogMs, () => rescue('took too long, moving on'));
    def.enter(game, s, cold).catch((err: unknown) => rescue('presentation failed, moving on', err));
  };

  // A dispatch from inside a presentation is drawn after the one in hand, never inside it.
  let presenting = false;
  let again = false;
  let forceNext = false;
  const present = (force: boolean): void => {
    forceNext = forceNext || force;
    if (presenting) {
      again = true;
      return;
    }
    presenting = true;
    try {
      do {
        again = false;
        const f = forceNext;
        forceNext = false;
        presentNow(f);
      } while (again);
    } finally {
      presenting = false;
    }
  };

  /* ---------- Dispatch ---------- */

  /** What an accepted event means for the things that outlive a trip. */
  const record = (prev: GameState, next: GameState, ev: GameEvent): void => {
    if (ev.type === 'START' && next.trip) {
      memory.tripsPlanned += 1;
      memory.almostHomeShown = false;
      forgetPlans();
      // Another trip has begun: the one that waited on the title is let go.
      clearLeft();
      updateProgress((p) => ({ ...recordTripStarted(p, next.trip as TripPlan), lastWho: next.trip?.solo ?? 'both' }));
    }
    if (ev.type === 'RESTART') {
      memory.almostHomeShown = false;
      clearStop();
    }
    // The trip counts from the moment the convoy is home, whatever happens to the rest of the evening.
    if (prev.phase === 'hopping' && next.phase === 'arriveGarage') {
      updateProgress((p) => recordTripFinished(p, saved.settings, Date.now()));
    }
    if (next.phase === 'title' && prev.phase !== 'title') forgetPlans();
  };

  function dispatch(ev: GameEvent): boolean {
    const prev = state;
    let next: GameState;
    try {
      next = reduce(prev, ev);
    } catch (err) {
      warn('reducer', err);
      return false;
    }
    if (next === prev) return false;
    state = next;
    try {
      record(prev, next, ev);
    } catch (err) {
      warn('progress', err);
    }
    persist();
    present(ev.type === 'RESET' || ev.type === 'CONTINUE');
    return true;
  }

  const lastNotNow: Record<PlayerId, number> = { p1: -Infinity, p2: -Infinity };

  const game: Game = {
    hud,
    board,
    rng: makeRng(flags.seed ?? randomSeed()).fork('presentation'),
    memory,
    get state() {
      return state;
    },
    get scope() {
      return phaseScope;
    },
    get local() {
      return local;
    },
    dispatch,
    reenter: () => present(true),
    plan,
    nextPlace,
    hasArrival: () => arrivalScene !== null,
    arrival,
    leftTrip,
    goOn,
    sleep: (player) => hud.go[player].setState(isCompany(state, player) ? 'hidden' : 'asleep'),
    notNow(player) {
      const now = clock.now();
      if (now - lastNotNow[player] < NOT_NOW_GAP_MS) return;
      lastNotNow[player] = now;
      hud.go[player].wobble();
      audio.sfx('wobble', { gain: 0.5 });
    },
  };

  /* ---------- Input: every press goes to the phase on screen ---------- */

  for (const p of PLAYERS) {
    hud.go[p].onPress(() => {
      const def = PHASES[state.phase];
      try {
        if (def.go) def.go(game, p);
        // With nothing to do, only a sleeping button answers: a roll that is being shown is left in peace.
        else if (hud.go[p].state === 'asleep') game.notNow(p);
      } catch (err) {
        warn(`go press in ${state.phase}`, err);
      }
    });
  }
  hud.halves.onPress((side, point) => {
    try {
      PHASES[state.phase].half?.(game, side, point);
    } catch (err) {
      warn(`half press in ${state.phase}`, err);
    }
  });
  hud.banner.onRide((p) => {
    try {
      PHASES[state.phase].ride?.(game, p);
    } catch (err) {
      warn(`banner press in ${state.phase}`, err);
    }
  });

  /* ---------- Leaving a trip, and going on with it ---------- */

  /** What is waiting on the title, checked like any other save. */
  function leftTrip(): GameState | null {
    const kept = loadLeft();
    const found = kept ? resumeOrFresh(kept, Date.now(), LEFT_WINDOW_MS) : null;
    return found?.trip ? found : null;
  }

  function goOn(): void {
    const kept = loadLeft();
    const found = leftTrip();
    clearLeft();
    if (!found) {
      present(true);
      return;
    }
    if (dispatch({ type: 'CONTINUE', state: found })) countLastHop(kept, found);
  }

  /** To the title. An unfinished trip waits there, exactly as it stood; one that is over does not. */
  function leaveTrip(): void {
    if (state.phase !== 'title' && state.phase !== 'rest') saveLeft({ state, savedAt: Date.now() });
    dispatch({ type: 'RESET' });
  }

  /* ---------- The menu of a trip ---------- */

  let menu: { close(): void } | null = null;
  const closeMenu = (): void => {
    if (!menu) return;
    const open = menu;
    menu = null;
    delete document.documentElement.dataset.menu;
    // The clock first: the menu's own way out is an ordinary animation.
    clock.resume('menu');
    open.close();
  };
  function openMenu(): void {
    if (menu || isPanelOpen() || state.phase === 'title') return;
    menu = openTripMenu(root, state, (choice: MenuChoice) => {
      closeMenu();
      if (choice === 'again') dispatch({ type: 'RESTART' });
      else if (choice === 'title') leaveTrip();
      else if (choice === 'panel') lock();
    });
    document.documentElement.dataset.menu = 'true';
    clock.pause('menu');
  }

  /* ---------- The grown-up panel ---------- */

  function lock(): void {
    openPanel();
    if (!isPanelOpen()) return;
    // Everything waits while a grown-up has the panel open.
    clock.pause('panel');
    const watch = (): void => {
      if (isPanelOpen() && root.alive) requestAnimationFrame(watch);
      else clock.resume('panel');
    };
    requestAnimationFrame(watch);
  }

  /* ---------- Settings and progress changed (grown-up panel, ride picker) ---------- */

  const looks = (): string =>
    JSON.stringify([saved.settings.names, saved.progress.rides, saved.photos.p1 !== null, saved.photos.p2 !== null, saved.progress.keepsakes.length, saved.progress.creations]);
  const seats = (): string => saved.settings.p1Side;
  const titleSetup = (): string => JSON.stringify([rideStyle(), canStartTrip(saved.progress, Date.now())]);
  let lastLooks = looks();
  let lastSeats = seats();
  let lastTitleSetup = titleSetup();
  root.add(
    onStateChange(() => {
      const nowLooks = looks();
      const nowSeats = seats();
      const nowTitle = titleSetup();
      const seatsChanged = nowSeats !== lastSeats;
      const looksChanged = nowLooks !== lastLooks;
      const titleChanged = nowTitle !== lastTitleSetup;
      lastLooks = nowLooks;
      lastSeats = nowSeats;
      lastTitleSetup = nowTitle;
      if (looksChanged || seatsChanged) {
        board.refresh();
        hud.refresh();
      }
      // Swapped seats move the buttons and mirror the house: draw the phase again from the state.
      if (seatsChanged) present(true);
      else if (titleChanged && state.phase === 'title') {
        forgetPlans();
        present(true);
      }
    }),
  );

  /* ---------- Leaving and coming back ---------- */

  let hiddenAt = 0;
  root.listen(document, 'visibilitychange', () => {
    audio.setHidden(document.hidden);
    // boot.ts pauses and resumes the game clock on this same event.
    if (document.hidden) {
      hiddenAt = Date.now();
      persist();
      return;
    }
    const away = hiddenAt > 0 ? Date.now() - hiddenAt : 0;
    hiddenAt = 0;
    // Half an hour away without the page being closed is still half an hour away.
    if (away > RESUME_WINDOW_MS && state.phase !== 'title') {
      closeMenu();
      dispatch({ type: 'RESET' });
    }
  });
  root.listen(window, 'pagehide', persist);
  audio.setHidden(document.hidden);

  installHooks({
    getState: () => state,
    dispatch: import.meta.env.DEV || flags.debug || flags.fast ? dispatch : null,
  });

  // A resumed trip keeps its star colours even before its first redraw.
  hud.rail.setOwners(state.trip ? state.trip.stars.map((s) => s.owner) : starOwners(null));
  persist();
  present(true);
}
