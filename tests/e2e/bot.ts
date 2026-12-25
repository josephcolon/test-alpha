/**
 * The trip bot: plays Road Home the way small fingers do, through real hit
 * testing, from the title to the rest.
 *
 * Every tap is a `pointerdown` (plus `pointerup`) PointerEvent dispatched at a
 * point on the target, and only after `elementFromPoint` says the target is the
 * top thing there. WebKit's automation has no multi-touch, so taps are built in
 * the page (decision 21); Chromium specs can use CDP touch events instead.
 *
 * The bot reads the hooks on <html> (data-phase, data-turn, data-pos,
 * data-stars, data-scene, data-who, data-place, data-solo, data-resting, data-menu) and the live buttons
 * ([data-tap], [data-correct]) and never uses window.__rh.dispatch.
 *
 * Inside an activity the bot needs no special case per activity, only these
 * attributes (set by src/activities/kit.ts, hands.ts and project.ts):
 *
 *   data-tap="choice"  a question's answer; data-correct="true|false"
 *   data-tap="hold"    the shared breath's buttons
 *   data-tap="tool"    work: tap until it has data-done="true"
 *   data-tap="part"    tap once: it goes to its place (data-done="true")
 *   data-tap="region"  tap to fill; data-filled turns from "false" to "true"
 *   data-tap="swatch"  optional: what the next region is filled with
 *   data-tap="done"    ends open-ended making
 *   data-tap="helper"  the waiting player's character: never needed, always harmless
 *   on .act-root:      data-step / data-steps / data-step-id  where the project is
 *                      data-progress  goes up with every bit of work (stall detection)
 *                      data-helps     how often the helper has helped
 *
 * Any other data-tap kind is simply tapped. Order of play: choices, then
 * tools, parts, unfilled regions, then done.
 */
import { expect, type Page, type TestInfo } from '@playwright/test';
import type { GameState, PlaceId, PlayerId } from '../../src/core/types';
import { PLACES } from '../../src/world/places';
import { activityDefs } from './matrix';

export type BotMode = 'right' | 'wrong' | 'random';

export interface Hooks {
  phase: string;
  turn: string;
  pos: string;
  stars: string;
  scene: string;
  who: string;
  /** The place of the trip or of the title's road; 'none' while the map asks. */
  place: string;
  solo: string;
  resting: string;
}

/* ---------- Seeded randomness for the bot's own choices ---------- */

export interface BotRng {
  next(): number;
  int(lo: number, hi: number): number;
  chance(p: number): boolean;
}

export function botRng(seed: number): BotRng {
  let a = seed >>> 0 || 0x9e3779b9;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), chance: (p) => next() < p };
}

/* ---------- Opening the game ---------- */

export interface GameLogs {
  /** console.error messages, page errors, and console.warn lines the game tags with `[`. */
  errors: string[];
  warnings: string[];
}

/** Listen for errors, open `query` (relative to baseURL) and wait for the game's hooks. */
export async function openGame(page: Page, query: string, logs?: GameLogs): Promise<GameLogs> {
  const out = logs ?? { errors: [], warnings: [] };
  if (!logs) {
    page.on('console', (m) => {
      if (m.type() === 'error') out.errors.push(`console.error: ${m.text()}`);
      else if (m.type() === 'warning') {
        out.warnings.push(m.text());
        // The director reports every caught failure as `[game] ...` (src/game/director.ts).
        if (/^\[(game|audio|activity|state)/.test(m.text())) out.errors.push(`console.warn: ${m.text()}`);
      }
    });
    page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`));
  }
  await page.goto(query);
  await page.waitForFunction(() => !!document.documentElement.dataset.phase, null, { timeout: 15_000 });
  return out;
}

/**
 * Make a place one that can be visited on this device: some open only after a
 * finished trip or two. Nothing else about the device changes. True when the
 * page has to be opened again (without `fresh=1`) for it to be read.
 */
export async function openPlace(page: Page, place: PlaceId): Promise<boolean> {
  const trips = PLACES[place].opensAfter;
  if (trips === 0) return false;
  await page.evaluate((n) => localStorage.setItem('roadhome.v1.progress', JSON.stringify({ tripsCompleted: n })), trips);
  return true;
}

export const hooks = (page: Page): Promise<Hooks> =>
  page.evaluate(() => {
    const d = document.documentElement.dataset;
    return {
      phase: d.phase ?? '',
      turn: d.turn ?? '',
      pos: d.pos ?? '',
      stars: d.stars ?? '',
      scene: d.scene ?? '',
      who: d.who ?? '',
      place: d.place ?? '',
      solo: d.solo ?? '',
      resting: d.resting ?? '',
    };
  });

export const gameState = (page: Page): Promise<GameState> =>
  page.evaluate(() => (window as unknown as { __rh: { getState(): GameState } }).__rh.getState());

/* ---------- Tapping ---------- */

export interface TapResult {
  ok: boolean;
  /** 'ok', 'missing' (nothing live matches), or why the tap was not made. */
  note: string;
}

export interface TapOptions {
  /** Which of the live matches to tap (default 0); taken modulo their number. */
  nth?: number;
  /** Also lift the finger (default true). A hold leaves it down. */
  up?: boolean;
  pointerId?: number;
  /** 0..1 values that move the tap off-centre on a big target (a delight's pad). */
  jitter?: [number, number];
}

/**
 * Pointer down (and up) on the nth live element matching `selector`.
 * Live means connected, laid out, inside the viewport, not disabled, not
 * hidden, not faded out, and taking pointer events. The tap is made only when
 * `elementFromPoint` at the tap point is the element or inside it.
 */
export async function tap(page: Page, selector: string, opts: TapOptions = {}): Promise<TapResult> {
  return page.evaluate(
    ({ selector, nth, up, id, jitter }) => {
      const live = (b: Element): boolean => {
        if (!(b instanceof HTMLElement || b instanceof SVGElement) || !b.isConnected) return false;
        if ((b as HTMLButtonElement).disabled) return false;
        const r = b.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return false;
        if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) return false;
        const cs = getComputedStyle(b);
        if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') return false;
        for (let e: Element | null = b; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.05) return false;
        return true;
      };
      const all = [...document.querySelectorAll(selector)].filter(live);
      if (all.length === 0) return { ok: false, note: 'missing' };
      const el = all[nth % all.length] as HTMLElement;
      const r = el.getBoundingClientRect();
      const big = r.width > 220 && r.height > 120;
      const [jx, jy] = big && jitter ? jitter : [0.5, 0.5];
      // A big pad is tapped somewhere new each time, like a real finger; small targets in the middle.
      const x = big ? r.left + r.width * (0.2 + 0.6 * jx) : r.left + r.width / 2;
      const y = big ? r.top + r.height * (0.25 + 0.5 * jy) : r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(hit === el || el.contains(hit))) {
        const what = hit ? `${hit.tagName.toLowerCase()}.${String(hit.getAttribute('class') ?? '')}` : 'nothing';
        return { ok: false, note: `covered by ${what} at ${Math.round(x)},${Math.round(y)} (target ${selector} #${nth % all.length})` };
      }
      const init: PointerEventInit = {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: id,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: x,
        clientY: y,
        width: 20,
        height: 20,
        pressure: 0.5,
      };
      hit.dispatchEvent(new PointerEvent('pointerdown', init));
      if (up) hit.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0, pressure: 0 }));
      return { ok: true, note: 'ok' };
    },
    { selector, nth: opts.nth ?? 0, up: opts.up ?? true, id: opts.pointerId ?? 1, jitter: opts.jitter ?? null },
  );
}

/** Lift a finger left down by a hold, wherever it is. */
export async function release(page: Page, pointerId: number): Promise<void> {
  await page.evaluate((id) => {
    const init = { bubbles: true, composed: true, pointerId: id, pointerType: 'touch', isPrimary: false, buttons: 0 };
    const targets = new Set<EventTarget>([document, window]);
    for (const el of document.querySelectorAll('[data-tap="hold"], [data-tap="go"], [data-tap="lock"]')) targets.add(el);
    // Bubbling from one element reaches document listeners; the rest catch element listeners.
    for (const t of targets) t.dispatchEvent(new PointerEvent('pointerup', init));
  }, pointerId);
}

/**
 * Tap the middle of the active player's half (on a one-player trip: of either half), the way a hop is made. The point
 * is accepted only if the top element there belongs to that half or to the
 * roller's own button (decision 37).
 */
export async function tapHalf(page: Page, turn: string, rng: BotRng): Promise<TapResult> {
  const fx = 0.3 + rng.next() * 0.4;
  const fy = 0.25 + rng.next() * 0.3;
  const pick = rng.next();
  return page.evaluate(
    ({ turn, fx, fy, pick }) => {
      const halves = document.querySelectorAll('[data-tap="half"][data-active="true"]');
      const half = halves[Math.floor(pick * halves.length)];
      if (!half) return { ok: false, note: 'missing' };
      const b = half.getBoundingClientRect();
      if (b.width < 1) return { ok: false, note: 'missing' };
      const x = b.left + b.width * fx;
      const y = b.top + b.height * fy;
      const hit = document.elementFromPoint(x, y);
      const owner = hit?.closest('[data-tap]');
      const fine = owner === half || (owner?.getAttribute('data-tap') === 'go' && owner.getAttribute('data-player') === turn);
      if (!hit || !fine) {
        return { ok: false, note: `half covered by ${owner?.getAttribute('data-tap') ?? hit?.tagName ?? 'nothing'} at ${Math.round(x)},${Math.round(y)}` };
      }
      const init: PointerEventInit = { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y };
      hit.dispatchEvent(new PointerEvent('pointerdown', init));
      hit.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
      return { ok: true, note: 'ok' };
    },
    { turn, fx, fy, pick },
  );
}

/* ---------- Reading an activity ---------- */

export interface ActivityInfo {
  id: string;
  state: string;
  right: number;
  /** Wrong choices that have not been tapped wrong yet. */
  wrong: number;
  /** Live choices, right or wrong, untried. */
  choices: number;
  /** Choices the game has marked wrong (wobbled and faded). */
  marked: number;
  holds: string[];
  /** The next kind of hands-on work there is ('' when none). */
  work: '' | 'tool' | 'part' | 'region' | 'done';
  /** Colours or cloths on offer. */
  swatches: number;
  /** The waiting player's character can be tapped. */
  helper: boolean;
  others: string[];
  /** Changes whenever the activity visibly moves on (for stuck detection). */
  signature: string;
}

export async function readActivity(page: Page): Promise<ActivityInfo | null> {
  return page.evaluate(() => {
    const roots = [...document.querySelectorAll('[data-activity]')];
    if (roots.length === 0) return null;
    const live = (b: Element): boolean => {
      const h = b as HTMLButtonElement;
      if (h.disabled || b.getClientRects().length === 0) return false;
      const cs = getComputedStyle(b);
      return cs.pointerEvents !== 'none' && cs.visibility !== 'hidden';
    };
    // During a cross-fade the newest root is the one that takes taps.
    const root = roots[roots.length - 1];
    const all = [...root.querySelectorAll('[data-tap]')].filter(live) as HTMLElement[];
    const choice = all.filter((b) => b.dataset.tap === 'choice' && !b.classList.contains('is-wrong'));
    const id = root.getAttribute('data-activity') ?? '';
    const state = root.getAttribute('data-state') ?? '';
    const sig = [
      id,
      state,
      all.length,
      root.querySelectorAll('.is-wrong').length,
      root.querySelectorAll('.is-hint, .rh-glow').length,
      root.querySelectorAll('[disabled]').length,
      // Two roots inside the first one when the children work side by side.
      [...root.querySelectorAll<HTMLElement>('.act-root')].map((r) => r.dataset.progress ?? '').join('+'),
      (root.querySelector('.act-root') as HTMLElement | null)?.dataset.step ?? '',
      (document.querySelector('.rh-caption') as HTMLElement | null)?.textContent ?? '',
    ].join('|');
    const kind = (k: string): HTMLElement[] => all.filter((b) => b.dataset.tap === k && b.dataset.done !== 'true');
    const known = ['choice', 'hold', 'tool', 'part', 'region', 'swatch', 'done', 'helper'];
    const work = kind('tool').length
      ? 'tool'
      : kind('part').length
        ? 'part'
        : kind('region').some((b) => b.dataset.filled !== 'true')
          ? 'region'
          : kind('done').length
            ? 'done'
            : '';
    return {
      id,
      state,
      work: work as ActivityInfo['work'],
      swatches: kind('swatch').length,
      helper: kind('helper').length > 0,
      right: choice.filter((b) => b.dataset.correct === 'true').length,
      wrong: choice.filter((b) => b.dataset.correct === 'false').length,
      choices: choice.length,
      marked: root.querySelectorAll('[data-tap="choice"].is-wrong').length,
      holds: all.filter((b) => b.dataset.tap === 'hold').map((b) => b.dataset.player ?? ''),
      others: [...new Set(all.map((b) => b.dataset.tap ?? '').filter((t) => !known.includes(t)))],
      signature: sig,
    };
  });
}

/** One bit of hands-on work, whatever the activity: null when there is none to do. */
export async function tapWork(page: Page, info: ActivityInfo, rng: BotRng, colourful = false): Promise<TapResult | null> {
  if (!info.work) return null;
  const scope = `[data-activity="${info.id}"]`;
  // Now and then another colour first; changing one's mind is part of it.
  if (info.work === 'region' && info.swatches > 0 && colourful && rng.chance(0.4)) return tap(page, `${scope} [data-tap="swatch"]`, { nth: rng.int(0, info.swatches - 1) });
  const left = info.work === 'region' ? '[data-filled="false"]' : ':not([data-done="true"])';
  return tap(page, `${scope} [data-tap="${info.work}"]${left}`, { nth: colourful ? rng.int(0, 5) : 0, jitter: [rng.next(), rng.next()] });
}

/* ---------- The trip ---------- */

export interface TripOptions {
  mode: BotMode;
  /** Only this player is at the phone. */
  solo?: PlayerId;
  /** Where to go (default: the place that glows on the map). */
  place?: PlaceId;
  /** Seed for the bot's own choices (which wrong answer, where on a pad, which ride). */
  seed?: number;
  /** Fail if nothing visibly changes for this long (default 30 s). */
  stallMs?: number;
  /** Fail if the trip has not rested after this long (default 240 s). */
  maxMs?: number;
  /** Stop at this phase instead of the rest. */
  until?: string;
  /** Stop as soon as this is true of the hooks (checked before `until`). */
  stopWhen?: (h: Hooks) => boolean;
  testInfo?: TestInfo;
  /** Called on every poll with the current hooks, before the bot acts (layout checks). Its time does not count as a stall. */
  onPoll?: (h: Hooks) => Promise<void>;
}

export interface TripLog {
  /** Distinct phases in the order first seen. */
  phases: string[];
  /** Every phase change, in order (consecutive repeats folded). */
  phaseTrail: string[];
  /** Activities opened, in order. */
  activities: string[];
  /** Wrong choices the game marked wrong after the bot tapped them on purpose, per activity. */
  wrongTaps: Record<string, number>;
  /** Activities that offered at least one wrong choice. */
  offeredWrong: string[];
  taps: number;
  /** Taps that were not made because something else was on top. */
  covered: string[];
  ms: number;
}

const POLL_MS = 100;

/** Play one whole trip from the title to the rest. Throws with a screenshot when stuck. */
export async function playTrip(page: Page, opts: TripOptions): Promise<TripLog> {
  const rng = botRng(opts.seed ?? 1);
  const stallMs = opts.stallMs ?? 30_000;
  const maxMs = opts.maxMs ?? 240_000;
  const until = opts.until ?? 'rest';
  const present = (p: string): boolean => !opts.solo || opts.solo === p;
  const log: TripLog = { phases: [], phaseTrail: [], activities: [], wrongTaps: {}, offeredWrong: [], taps: 0, covered: [], ms: 0 };
  const t0 = Date.now();
  const rideIndex = { p1: rng.int(0, 2), p2: rng.int(0, 2) };
  const held = new Set<number>();
  let wronged = ''; // key of the activity visit whose deliberate wrong tap the game has answered
  let wrongTries = 0;
  let lastSig = '';
  let lastChange = Date.now();
  let lastNote = '';

  const note = (r: TapResult, what: string): void => {
    if (r.ok) log.taps++;
    else if (r.note !== 'missing') {
      const n = `${what}: ${r.note}`;
      if (!log.covered.includes(n)) log.covered.push(n);
    }
    lastNote = `${what}: ${r.note}`;
  };

  const fail = async (why: string, h: Hooks): Promise<never> => {
    const act = await readActivity(page).catch(() => null);
    const liveTaps = await page
      .evaluate(() =>
        [...document.querySelectorAll('[data-tap]')]
          .filter((b) => b.getClientRects().length > 0 && !(b as HTMLButtonElement).disabled)
          .map((b) => `${b.getAttribute('data-tap')}${b.getAttribute('data-player') ? ':' + b.getAttribute('data-player') : ''}${b.getAttribute('data-state') ? '[' + b.getAttribute('data-state') + ']' : ''}`),
      )
      .catch(() => [] as string[]);
    const msg = [
      `trip bot: ${why}`,
      `  hooks: ${JSON.stringify(h)}`,
      `  activity: ${act ? JSON.stringify(act) : 'none'}`,
      `  live targets: ${[...new Set(liveTaps)].join(', ') || 'none'}`,
      `  last tap: ${lastNote || 'none'}`,
      `  phases: ${log.phaseTrail.slice(-12).join(' > ')}`,
      `  activities: ${log.activities.join(', ')}`,
      log.covered.length ? `  covered: ${log.covered.slice(-5).join(' | ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (opts.testInfo) {
      const shot = opts.testInfo.outputPath('stuck.png');
      await page.screenshot({ path: shot }).catch(() => undefined);
      await opts.testInfo.attach('stuck', { path: shot, contentType: 'image/png' }).catch(() => undefined);
      await opts.testInfo.attach('stuck.txt', { body: msg, contentType: 'text/plain' }).catch(() => undefined);
    }
    throw new Error(msg);
  };

  for (;;) {
    let h = await hooks(page);
    if (opts.onPoll) {
      const t = Date.now();
      await opts.onPoll(h);
      lastChange += Date.now() - t;
      const polled = h.phase;
      h = await hooks(page);
      // The scene moved on meanwhile: let the caller see the new one too, before the trip may end on it.
      if (h.phase !== polled) continue;
    }
    if (log.phaseTrail[log.phaseTrail.length - 1] !== h.phase) {
      log.phaseTrail.push(h.phase);
      if (!log.phases.includes(h.phase)) log.phases.push(h.phase);
      // A breath's fingers come up once the activity is over.
      if (h.phase !== 'activity' && held.size) {
        for (const id of held) await release(page, id);
        held.clear();
      }
    }
    if (opts.stopWhen?.(h)) break;
    if (h.phase === until && (until !== 'title' || log.phases.includes('rest'))) break;

    let sig = `${h.phase}|${h.pos}|${h.stars}|${h.turn}|${h.scene}`;

    switch (h.phase) {
      case 'title': {
        if (h.resting === 'true') break;
        // Who is playing: one of the three pictures. A choice somebody else made is taken back first.
        const who = opts.solo ?? 'both';
        sig += `|${h.who}`;
        if (h.who === 'none') {
          note(await tap(page, `[data-tap="who"][data-who="${who}"]`), `who ${who}`);
          break;
        }
        if (h.who !== who) {
          note(await tap(page, h.place === 'none' ? '[data-tap="who-back"]' : '[data-tap="map-back"]'), 'who back');
          break;
        }
        // Where to: the big picture that glows, or the one asked for.
        sig += `|${h.place}`;
        if (h.place === 'none') {
          note(await tap(page, opts.place ? `[data-tap="place"][data-place="${opts.place}"]` : '[data-tap="place"].rh-glow'), `place ${opts.place ?? 'glowing'}`);
          break;
        }
        if (opts.place && h.place !== opts.place) {
          note(await tap(page, '[data-tap="map-back"]'), 'map back');
          break;
        }
        for (const p of ['p1', 'p2'] as const) {
          if (!present(p)) continue;
          const picker = `[data-tap="ride-choice"][data-player="${p}"]`;
          if (await page.$(picker)) {
            const nth = opts.mode === 'random' ? rideIndex[p] : 1;
            note(await tap(page, picker, { nth }), `ride ${p}`);
            continue;
          }
          const st = await page.getAttribute(`[data-tap="go"][data-player="${p}"]`, 'data-state').catch(() => null);
          sig += `|${p}:${st}`;
          if (st === 'buckle') note(await tap(page, `[data-tap="go"][data-player="${p}"]`), `go ${p}`);
        }
        break;
      }
      case 'awaitGo': {
        if (present(h.turn)) note(await tap(page, `[data-tap="go"][data-player="${h.turn}"]`), `go ${h.turn}`);
        if (opts.mode === 'random' && rng.chance(0.1)) {
          // The waiting player pokes their own sleeping button: it only tilts.
          const waiting = h.turn === 'p1' ? 'p2' : 'p1';
          if (present(waiting)) note(await tap(page, `[data-tap="go"][data-player="${waiting}"]`), `poke ${waiting}`);
        }
        break;
      }
      case 'awaitHop': {
        if (present(h.turn)) note(await tapHalf(page, h.turn, rng), `hop ${h.turn}`);
        break;
      }
      // The phase is still called keepsake: it opens the treehouse, which is played like any activity.
      case 'keepsake':
      case 'activity': {
        const info = await readActivity(page);
        if (!info) break;
        sig += `|${info.signature}`;
        // One entry per visit to the activity phase.
        if (log.activities.length < log.phaseTrail.filter((p) => p === 'activity').length) log.activities.push(info.id);
        const scope = `[data-activity="${info.id}"]`;
        const visit = `${h.stars}:${info.id}`;
        if (info.holds.length) {
          let holders = info.holds.filter(present);
          // With two players, a random trip sometimes has only one of them hold (the game helps the other).
          if (opts.mode === 'random' && holders.length > 1 && rng.chance(0.4)) holders = [holders[rng.int(0, holders.length - 1)]];
          for (const p of holders) {
            const id = p === 'p1' ? 11 : 12;
            if (held.has(id)) continue;
            const r = await tap(page, `${scope} [data-tap="hold"][data-player="${p}"]`, { up: false, pointerId: id });
            note(r, `hold ${p}`);
            if (r.ok) held.add(id);
          }
          break;
        }
        if (info.wrong > 0 && !log.offeredWrong.includes(info.id)) log.offeredWrong.push(info.id);
        const jitter: [number, number] = [rng.next(), rng.next()];
        // The waiting player helps now and then. It must never change the owner's turn.
        if (opts.mode === 'random' && info.helper && rng.chance(0.15)) note(await tap(page, `${scope} [data-tap="helper"]`), `help ${info.id}`);
        const doneNow = info.work === 'done' && (opts.mode !== 'random' || rng.chance(0.4));
        if (doneNow) {
          note((await tapWork(page, info, rng)) ?? { ok: false, note: 'missing' }, `done ${info.id}`);
        } else if (opts.mode === 'wrong' && wronged !== visit && info.state === 'play' && (info.wrong > 0 || info.marked > 0)) {
          // Wrong first: tap one wrong choice until the game answers it (a tap while the choices
          // are still arriving counts as pressed early, not as a miss), then play right.
          if (info.marked > 0 || wrongTries >= 12) {
            if (info.marked > 0) log.wrongTaps[info.id] = (log.wrongTaps[info.id] ?? 0) + 1;
            wronged = visit;
            wrongTries = 0;
          } else {
            if (wrongTries % 4 === 0) note(await tap(page, `${scope} [data-tap="choice"][data-correct="false"]:not(.is-wrong)`), `wrong ${info.id}`);
            wrongTries++;
          }
        } else if (opts.mode === 'random' && info.choices > 0) {
          note(await tap(page, `${scope} [data-tap="choice"]:not(.is-wrong)`, { nth: rng.int(0, info.choices - 1), jitter }), `random ${info.id}`);
        } else if (info.right > 0) {
          note(await tap(page, `${scope} [data-tap="choice"][data-correct="true"]`, { nth: rng.int(0, info.right - 1), jitter }), `right ${info.id}`);
        } else if (info.work) {
          note((await tapWork(page, info, rng, opts.mode === 'random')) ?? { ok: false, note: 'missing' }, `${info.work} ${info.id}`);
        } else if (info.others.length) {
          note(await tap(page, `${scope} [data-tap="${info.others[0]}"]`), `${info.others[0]} ${info.id}`);
        }
        break;
      }
      case 'arriveGarage':
      case 'arriveStable': {
        const who = opts.solo ?? (h.phase === 'arriveGarage' ? 'p2' : 'p1');
        if (present(who)) {
          const st = await page.getAttribute(`[data-tap="go"][data-player="${who}"]`, 'data-state').catch(() => null);
          sig += `|${st}`;
          if (st === 'home') note(await tap(page, `[data-tap="go"][data-player="${who}"]`), `home ${who}`);
        }
        break;
      }
      default:
        break;
    }

    if (sig !== lastSig) {
      lastSig = sig;
      lastChange = Date.now();
    }
    if (Date.now() - lastChange > stallMs) await fail(`no progress for ${Math.round(stallMs / 1000)} s in phase "${h.phase}"`, h);
    if (Date.now() - t0 > maxMs) await fail(`trip not finished after ${Math.round(maxMs / 1000)} s`, h);
    await page.waitForTimeout(POLL_MS);
  }
  for (const id of held) await release(page, id);
  log.ms = Date.now() - t0;
  return log;
}

/** The checks every complete trip must pass (CLAUDE.md, PLAN.md section 1). */
export async function expectTripShape(page: Page, opts: { solo?: PlayerId; style: string }): Promise<GameState> {
  const h = await hooks(page);
  expect(h.phase, 'trip reaches the rest').toBe('rest');
  expect(h.stars, 'six stars').toBe('6');
  const s = await gameState(page);
  const trip = s.trip;
  expect(trip, 'the finished trip is still in state').not.toBeNull();
  if (!trip) return s;
  expect(s.starsEarned).toBe(6);
  expect(trip.spaces).toBeGreaterThanOrEqual(24);
  expect(trip.spaces).toBeLessThanOrEqual(27);
  expect(s.pos, 'the convoy is home').toBe(trip.spaces);
  expect(trip.rolls.length).toBeGreaterThanOrEqual(10);
  expect(trip.rolls.length).toBeLessThanOrEqual(13);
  expect(s.rollIndex + 1, 'every planned roll is used, no more').toBe(trip.rolls.length);
  expect(trip.style).toBe(opts.style);
  expect(trip.solo).toBe(opts.solo ?? null);
  if (opts.solo) expect(new Set(trip.rolls.map((r) => r.player)), 'every roll is the rider\'s').toEqual(new Set([opts.solo]));
  const owners = trip.stars.map((x) => x.owner);
  expect(owners).toEqual(opts.solo ? Array(6).fill(opts.solo) : ['p2', 'p1', 'p2', 'p1', 'both', 'both']);
  const shared = new Set(activityDefs().filter((d) => d.track === 'both').map((d) => d.id));
  expect(shared.has(trip.stars[4].activityId), 'the fifth star is done together').toBe(true);
  expect(trip.stars.map((x) => x.activityId).indexOf('breath'), 'the breath comes last').toBe(5);
  const own = trip.stars.slice(0, 4);
  // Cozy trips mix delights with making-first learning stops: trips.spec.ts holds each trip to the exact plan, plan.test.ts the plan to the rule.
  // A trip of learning stops may still open what belongs to the place it goes through.
  if (opts.style === 'school') {
    const special = new Set(activityDefs().filter((d) => trip.place && d.places.includes(trip.place)).map((d) => d.id));
    expect(own.filter((x) => x.kind !== 'learning' && !special.has(x.activityId)).map((x) => x.activityId), 'learning, or a special of this place').toEqual([]);
  }
  if (opts.style === 'mixed') {
    for (const p of opts.solo ? [opts.solo] : (['p1', 'p2'] as const)) {
      const kinds = own.filter((x) => x.owner === p).map((x) => x.kind).sort();
      expect(kinds, `${p} gets one of each kind per pair`).toEqual(opts.solo ? ['delight', 'delight', 'learning', 'learning'] : ['delight', 'learning']);
    }
  }
  // The breath is never one of a child's own stops.
  for (const x of own) expect(x.activityId === 'breath', `star at ${x.space} is not the breath`).toBe(false);
  return s;
}
