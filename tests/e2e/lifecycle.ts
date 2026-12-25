/**
 * Helpers for the lifecycle specs (offline, resume, mash): faking the page
 * going to the background, freezing the game at a chosen phase, the in-page
 * invariant watcher and the pointer storms.
 *
 * All of this is test code injected into the page; none of it is game code.
 */
import type { Page } from '@playwright/test';
import type { GameState } from '../../src/core/types';

/* ---------- Backgrounding ---------- */

/**
 * Make the page look hidden (or visible again) and fire `visibilitychange`,
 * the way iOS does when the Home Screen app goes to the background.
 */
export async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hidden) => {
    const w = window as unknown as { __rhSetHidden?: (h: boolean) => void };
    if (!w.__rhSetHidden) {
      w.__rhSetHidden = (h: boolean): void => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
      };
    }
    w.__rhSetHidden(hidden);
  }, hidden);
}

/** Move the page's wall clock (`Date.now`) forward by `ms`, as if that long had passed. */
export async function shiftWallClock(page: Page, ms: number): Promise<void> {
  await page.evaluate((ms) => {
    const w = window as unknown as { __rhRealNow?: () => number; __rhShift?: number };
    if (!w.__rhRealNow) {
      w.__rhRealNow = Date.now.bind(Date);
      w.__rhShift = 0;
      Date.now = () => (w.__rhRealNow as () => number)() + (w.__rhShift ?? 0);
    }
    w.__rhShift = (w.__rhShift ?? 0) + ms;
  }, ms);
}

/**
 * Installed with `addInitScript`: when sessionStorage holds `rh.freezeOnLoad`,
 * the page starts out "hidden", so the game clock is paused from the first
 * frame and the resumed state can be read before anything moves on.
 * When it holds `rh.ageSession` (ms), the saved trip is made that much older
 * before the game reads it (the closing page saved it a moment ago).
 */
export const LOAD_SCRIPT = (): void => {
  try {
    const age = Number(sessionStorage.getItem('rh.ageSession') ?? '0');
    if (age > 0) {
      sessionStorage.removeItem('rh.ageSession');
      const raw = localStorage.getItem('roadhome.v1.session');
      if (raw) {
        const s = JSON.parse(raw) as { savedAt: number };
        s.savedAt -= age;
        localStorage.setItem('roadhome.v1.session', JSON.stringify(s));
      }
    }
    if (sessionStorage.getItem('rh.freezeOnLoad') === '1') {
      sessionStorage.removeItem('rh.freezeOnLoad');
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    }
  } catch {
    /* storage unavailable: nothing to do */
  }
};

/**
 * Watch `data-phase`; the moment it becomes `phase` (with at least `minStars`
 * stars), or `delayMs` after that, freeze the game by faking the page hidden
 * and keep a copy of the state.
 */
export async function armFreeze(page: Page, phase: string, minStars = 0, delayMs = 0): Promise<void> {
  await page.evaluate(
    ({ phase, minStars, delayMs }) => {
      const w = window as unknown as {
        __rhFrozen: unknown;
        __rhFreezeObs?: MutationObserver;
        __rh: { getState(): { phase: string; starsEarned: number } };
      };
      w.__rhFrozen = null;
      w.__rhFreezeObs?.disconnect();
      let armed = false;
      const freeze = (): void => {
        if (w.__rhFrozen) return;
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
        w.__rhFrozen = JSON.parse(JSON.stringify(w.__rh.getState()));
        obs.disconnect();
      };
      const check = (): void => {
        const s = w.__rh.getState();
        if (armed || w.__rhFrozen || s.phase !== phase || s.starsEarned < minStars) return;
        armed = true;
        // Test code: a plain timer lets the phase run a little first (mid-activity).
        if (delayMs > 0) setTimeout(freeze, delayMs);
        else freeze();
      };
      const obs = new MutationObserver(check);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-phase', 'data-stars'] });
      w.__rhFreezeObs = obs;
      check();
    },
    { phase, minStars, delayMs },
  );
}

export const frozenState = (page: Page): Promise<GameState | null> =>
  page.evaluate(() => (window as unknown as { __rhFrozen: GameState | null }).__rhFrozen);

/* ---------- Invariants, checked every frame in the page ---------- */

export interface WatchReport {
  violations: string[];
  /** Roll index and roller, in the order the turns were seen. */
  turns: Array<{ rollIndex: number; turn: string; startPos: number; endPos: number; value: number }>;
  phases: string[];
  samples: number;
}

/**
 * Sample `__rh.getState()` on every animation frame (and after every phase
 * change) and record anything the state machine must never do: a roll made by
 * the wrong player, a skipped or repeated turn, a hop past the roll, the
 * convoy going backwards or past home, stars lost.
 */
export async function installWatch(page: Page): Promise<void> {
  await page.evaluate(() => {
    type S = {
      phase: string;
      turn: string;
      pos: number;
      rollIndex: number;
      hopsLeft: number;
      hopsDone: number;
      starsEarned: number;
      trip: null | { firstRoller: string; solo: string | null; spaces: number; seed: number; rolls: Array<{ player: string; value: number }> };
    };
    const w = window as unknown as { __rh: { getState(): S }; __rhWatch: unknown };
    const rep = { violations: [] as string[], turns: [] as Array<{ rollIndex: number; turn: string; startPos: number; endPos: number; value: number }>, phases: [] as string[], samples: 0 };
    w.__rhWatch = rep;
    let last: S | null = null;
    const bad = (m: string): void => {
      if (rep.violations.length < 50) rep.violations.push(m);
    };
    const sample = (): void => {
      const s = w.__rh.getState();
      rep.samples++;
      if (rep.phases[rep.phases.length - 1] !== s.phase) rep.phases.push(s.phase);
      const t = s.trip;
      if (!t) {
        last = null;
        return;
      }
      const tag = `[${s.phase} roll ${s.rollIndex} pos ${s.pos}]`;
      const other = t.firstRoller === 'p1' ? 'p2' : 'p1';
      // Two players alternate; a lone rider takes every turn.
      const roller = t.solo ?? (s.rollIndex % 2 === 0 ? t.firstRoller : other);
      if (s.turn !== roller) bad(`${tag} turn is ${s.turn}, roll ${s.rollIndex} belongs to ${roller}`);
      const roll = t.rolls[s.rollIndex];
      if (!roll) bad(`${tag} roll index past the planned ${t.rolls.length} rolls`);
      if (roll && roll.player !== s.turn) bad(`${tag} planned roll is ${roll.player}'s, turn is ${s.turn}`);
      if (roll && s.hopsDone + s.hopsLeft > roll.value) bad(`${tag} hops ${s.hopsDone}+${s.hopsLeft} > roll ${roll.value}`);
      if (s.pos > t.spaces) bad(`${tag} past home (${t.spaces})`);
      const cur = rep.turns[rep.turns.length - 1];
      if (!cur || cur.rollIndex !== s.rollIndex) {
        if (cur && s.rollIndex !== cur.rollIndex + 1) bad(`${tag} roll index jumped from ${cur.rollIndex}`);
        rep.turns.push({ rollIndex: s.rollIndex, turn: s.turn, startPos: last && last.trip?.seed === t.seed ? last.pos : s.pos - s.hopsDone, endPos: s.pos, value: roll?.value ?? -1 });
      } else {
        cur.endPos = s.pos;
        if (roll && s.pos - cur.startPos > roll.value) bad(`${tag} moved ${s.pos - cur.startPos} spaces on a roll of ${roll.value}`);
      }
      if (last && last.trip?.seed === t.seed) {
        if (s.pos < last.pos) bad(`${tag} convoy went back from ${last.pos}`);
        if (s.pos > last.pos + 1 && s.rollIndex === last.rollIndex) {
          // Several hops between two samples are possible only if every one was a real hop of this roll.
          if (s.hopsDone - last.hopsDone !== s.pos - last.pos) bad(`${tag} pos +${s.pos - last.pos} but hopsDone +${s.hopsDone - last.hopsDone}`);
        }
        if (s.starsEarned < last.starsEarned) bad(`${tag} stars went down from ${last.starsEarned}`);
        if (s.starsEarned > last.starsEarned + 1) bad(`${tag} stars jumped from ${last.starsEarned} to ${s.starsEarned}`);
      }
      last = s;
    };
    const frame = (): void => {
      try {
        sample();
      } catch (e) {
        bad(`watch error: ${String(e)}`);
      }
      requestAnimationFrame(frame);
    };
    new MutationObserver(sample).observe(document.documentElement, { attributes: true, attributeFilter: ['data-phase', 'data-pos', 'data-turn', 'data-stars'] });
    // rAF stops while the page is really hidden; a slow interval keeps sampling then.
    setInterval(sample, 50);
    requestAnimationFrame(frame);
  });
}

export const watchReport = (page: Page): Promise<WatchReport> =>
  page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __rhWatch: WatchReport }).__rhWatch)) as WatchReport);

/* ---------- Pointer storms (WebKit: dispatched in the page) ---------- */

export interface StormOptions {
  /** Real ms between storms. */
  everyMs: number;
  /** Pointer downs per storm. */
  perStorm: number;
  /** Seed for where the storm lands. */
  seed: number;
}

export interface StormReport {
  storms: number;
  downs: number;
  /** Phases a storm landed in. */
  phases: string[];
  /** Fingers left resting (released later). */
  palms: number;
}

/**
 * Start a storm in the page: every `everyMs`, and also the instant the phase
 * changes, `perStorm` pointer downs from fresh pointer ids land on both GO
 * buttons, both halves, any live choice or hold, and random points. About one
 * in five stays down as a resting palm and is lifted up to 1.5 s later. The
 * grown-up lock is never touched, nor are the choices that decide which trip is
 * played (who is riding, the menu, play again): flow.spec.ts mashes those.
 */
export async function startStorm(page: Page, opts: StormOptions): Promise<void> {
  await page.evaluate((opts) => {
    let a = opts.seed >>> 0 || 1;
    const rnd = (): number => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const rep = { storms: 0, downs: 0, phases: [] as string[], palms: 0 };
    let nextId = 1000;
    const w = window as unknown as { __rhStorm: { rep: typeof rep; stop(): void } };
    const fire = (el: Element, type: string, x: number, y: number, id: number, down: boolean): void => {
      el.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: id,
          pointerType: 'touch',
          isPrimary: false,
          button: 0,
          buttons: down ? 1 : 0,
          clientX: x,
          clientY: y,
          width: 30,
          height: 30,
          pressure: down ? 0.5 : 0,
        }),
      );
    };
    const storm = (): void => {
      rep.storms++;
      const ph = document.documentElement.dataset.phase ?? '';
      if (!rep.phases.includes(ph)) rep.phases.push(ph);
      const targets = [
        ...document.querySelectorAll('[data-tap="go"], [data-tap="half"], [data-tap="choice"], [data-tap="hold"], [data-tap="ride-choice"], [data-activity] [data-tap]'),
      ].filter((b) => b.getClientRects().length > 0);
      for (let i = 0; i < opts.perStorm; i++) {
        let x: number;
        let y: number;
        const el = targets.length && rnd() < 0.6 ? targets[Math.floor(rnd() * targets.length)] : null;
        if (el) {
          const r = el.getBoundingClientRect();
          x = r.left + r.width * (0.1 + 0.8 * rnd());
          y = r.top + r.height * (0.1 + 0.8 * rnd());
        } else {
          x = innerWidth * rnd();
          y = innerHeight * rnd();
        }
        const hit = document.elementFromPoint(x, y);
        if (!hit || hit.closest('[data-tap="lock"], [data-tap="menu"], [data-tap^="who"], [data-tap="place"], [data-tap="map-back"], [data-tap^="play-"]') || hit.closest('[class^="rhp"], [class*=" rhp"]')) continue;
        const id = nextId++;
        rep.downs++;
        fire(hit, 'pointerdown', x, y, id, true);
        if (rnd() < 0.8) fire(hit, 'pointerup', x, y, id, false);
        else {
          rep.palms++;
          // A palm rests a while, then lifts (test code: a plain timer is fine here).
          setTimeout(() => fire(hit.isConnected ? hit : document.body, 'pointerup', x, y, id, false), 200 + rnd() * 1300);
        }
      }
    };
    const timer = setInterval(storm, opts.everyMs);
    const obs = new MutationObserver(storm);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-phase'] });
    w.__rhStorm = {
      rep,
      stop: () => {
        clearInterval(timer);
        obs.disconnect();
      },
    };
  }, opts);
}

export async function stopStorm(page: Page): Promise<StormReport> {
  return page.evaluate(() => {
    const s = (window as unknown as { __rhStorm: { rep: StormReport; stop(): void } }).__rhStorm;
    s.stop();
    return JSON.parse(JSON.stringify(s.rep)) as StormReport;
  });
}
