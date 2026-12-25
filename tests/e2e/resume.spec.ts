/**
 * Coming back (CLAUDE.md, Platform): state is saved continuously, the same
 * turn resumes after a reload or backgrounding, and after 30 minutes away the
 * game starts fresh at the title.
 *
 * The game is frozen at the chosen moment by making the page look hidden (the
 * game clock pauses, and the director saves), then reloaded with the page still
 * "hidden" so the resumed state can be compared before anything moves on. The
 * expected state comes from the engine's own pure resume (settling whatever
 * animation the save interrupted).
 */
import { expect, test, type Page } from '@playwright/test';
import type { GameState, SavedSession } from '../../src/core/types';
import { RESUME_WINDOW_MS, resumeOrFresh } from '../../src/engine/resume';
import { expectTripShape, gameState, hooks, openGame, playTrip, tap } from './bot';
import { LOAD_SCRIPT, armFreeze, frozenState, installWatch, setHidden, shiftWallClock, watchReport } from './lifecycle';

const SEED = 3;
const QUERY = `?fast=1&seed=${SEED}&style=mixed&day=weekday`;

const MIN = 60_000;

/** The fields a resumed turn must bring back. */
const core = (s: GameState) => ({
  phase: s.phase,
  turn: s.turn,
  pos: s.pos,
  stars: s.starsEarned,
  rollIndex: s.rollIndex,
  hopsLeft: s.hopsLeft,
  hopsDone: s.hopsDone,
  starIndex: s.starIndex,
  leader: s.leader,
  decor: s.decor,
  seed: s.trip?.seed ?? null,
});

/** Reload with the page starting out hidden (clock paused), optionally aging the save first. */
async function reloadFrozen(page: Page, opts: { ageMs?: number } = {}): Promise<void> {
  await page.evaluate((age) => {
    sessionStorage.setItem('rh.freezeOnLoad', '1');
    if (age) sessionStorage.setItem('rh.ageSession', String(age));
  }, opts.ageMs ?? 0);
  await page.reload();
  await page.waitForFunction(() => !!document.documentElement.dataset.phase, null, { timeout: 15_000 });
}

const savedSession = (page: Page): Promise<SavedSession | null> =>
  page.evaluate(() => {
    const raw = localStorage.getItem('roadhome.v1.session');
    return raw ? (JSON.parse(raw) as SavedSession) : null;
  });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(LOAD_SCRIPT);
});

interface Stop {
  phase: string;
  minStars?: number;
  /** Let the phase run this long (real ms) before freezing: mid-activity rather than its first frame. */
  settleMs?: number;
}

const STOPS: Stop[] = [
  { phase: 'rolling' },
  { phase: 'hopping' },
  { phase: 'starAnnounce' },
  { phase: 'activity', minStars: 1, settleMs: 700 },
  { phase: 'starAward', minStars: 2 },
  { phase: 'turnPass', minStars: 3 },
  { phase: 'arriveGarage' },
  { phase: 'arriveStable' },
  { phase: 'arriveStars' },
  { phase: 'keepsake' },
  { phase: 'rest' },
];

test('reloading at every kind of moment resumes the same turn, and the trip completes', async ({ page }, testInfo) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  // From here on the page loads without ?fresh so the saved trip is read.
  await page.evaluate((q) => history.replaceState(null, '', q), QUERY);
  const report: unknown[] = [];

  for (const stop of STOPS) {
    await armFreeze(page, stop.phase, stop.minStars ?? 0, stop.settleMs ?? 0);
    const min = stop.minStars ?? 0;
    await playTrip(page, { mode: 'right', seed: SEED, stopWhen: (h) => h.phase === stop.phase && Number(h.stars) >= min, testInfo });
    // The freeze lands as the phase begins (or a moment into it); wait for it to be read back.
    await expect.poll(() => frozenState(page)).not.toBeNull();
    const before = (await gameState(page)) as GameState;
    expect(before.phase, `frozen in ${stop.phase}`).toBe(stop.phase);
    const saved = await savedSession(page);
    expect(saved?.state.phase, `saved while in ${stop.phase}`).toBe(stop.phase);
    expect(core(saved!.state), 'the save is the live state').toEqual(core(before));

    await reloadFrozen(page);
    const after = await gameState(page);
    const expected = resumeOrFresh({ state: before, savedAt: Date.now() }, Date.now());
    const h = await hooks(page);
    report.push({ stop: stop.phase, before: core(before), after: core(after), scene: h.scene });

    expect(expected.phase, `the engine resumes ${stop.phase} mid-trip`).not.toBe('title');
    expect(core(after), `reload in ${stop.phase} comes back as the engine settles it`).toEqual(core(expected));
    expect(after.pos, 'same space').toBe(before.pos);
    expect(after.trip, 'same trip').toEqual(before.trip);
    expect(h.pos).toBe(String(before.pos));
    expect(h.turn).toBe(after.turn);
    expect(h.stars).toBe(String(after.starsEarned));
    if (stop.phase === 'rest') expect(h.scene).toBe('rest');
    if (stop.phase.startsWith('arrive') || stop.phase === 'keepsake') expect(h.scene).toBe('arrival');

    // The rest: the trip is complete, and stays complete across the reload.
    if (stop.phase === 'rest') await expectTripShape(page, { style: 'mixed' });
    // Back to the foreground: the trip carries on from here.
    await setHidden(page, false);
  }

  await testInfo.attach('resume.json', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  expect(logs.errors, 'no page or console errors').toEqual([]);
  // The rest stays until somebody chooses; the title it leads to is never resumed.
  await page.waitForSelector('[data-tap="play-change"]', { timeout: 30_000 });
  await expect.poll(async () => { await tap(page, '[data-tap="play-change"]'); return (await hooks(page)).phase; }).toBe('title');
  expect(await savedSession(page)).toBeNull();
});

test('more than 30 minutes away starts fresh at the title; less resumes', async ({ page }, testInfo) => {
  await openGame(page, `${QUERY}&fresh=1`);
  await page.evaluate((q) => history.replaceState(null, '', q), QUERY);
  await playTrip(page, { mode: 'right', seed: SEED, until: 'awaitGo', testInfo });
  // Two turns in, so there is something to lose.
  await playTrip(page, { mode: 'right', seed: SEED, until: 'awaitHop', testInfo });
  await playTrip(page, { mode: 'right', seed: SEED, until: 'awaitGo', testInfo });
  const before = await gameState(page);
  expect(before.pos).toBeGreaterThan(0);

  // Page closed and opened again 29 minutes later: the same turn.
  await reloadFrozen(page, { ageMs: 29 * MIN });
  let s = await gameState(page);
  expect(s.phase).toBe('awaitGo');
  expect([s.turn, s.pos, s.rollIndex, s.starsEarned]).toEqual([before.turn, before.pos, before.rollIndex, before.starsEarned]);
  await setHidden(page, false);

  // The save's clock is what counts: 31 minutes old is a new sitting at the title.
  await reloadFrozen(page, { ageMs: 31 * MIN });
  s = await gameState(page);
  let h = await hooks(page);
  expect(s.phase, 'a save older than 30 minutes starts fresh').toBe('title');
  expect([h.phase, h.pos, h.stars, h.scene]).toEqual(['title', '0', '0', 'title']);
  expect(s.trip).toBeNull();
  expect(await savedSession(page), 'nothing to resume any more').toBeNull();
  await setHidden(page, false);
  expect(RESUME_WINDOW_MS).toBe(30 * MIN);

  // Left in the background (page never closed) for 31 minutes: fresh at the title on return.
  await playTrip(page, { mode: 'right', seed: SEED, until: 'awaitGo', testInfo });
  await playTrip(page, { mode: 'right', seed: SEED, until: 'awaitHop', testInfo });
  await playTrip(page, { mode: 'right', seed: SEED, until: 'awaitGo', testInfo });
  const mid = await gameState(page);
  expect(mid.pos).toBeGreaterThan(0);
  await setHidden(page, true);
  await shiftWallClock(page, 29 * MIN);
  await setHidden(page, false);
  await page.waitForTimeout(300);
  s = await gameState(page);
  expect([s.phase, s.pos, s.turn], '29 minutes in the background keeps the turn').toEqual(['awaitGo', mid.pos, mid.turn]);

  await setHidden(page, true);
  await shiftWallClock(page, 31 * MIN);
  await setHidden(page, false);
  await page.waitForFunction(() => document.documentElement.dataset.phase === 'title', null, { timeout: 5_000 });
  h = await hooks(page);
  expect([h.phase, h.pos, h.stars]).toEqual(['title', '0', '0']);
  expect((await gameState(page)).trip).toBeNull();

  // And a fresh trip can start from there and finish.
  await playTrip(page, { mode: 'random', seed: SEED + 1, testInfo });
  const done = await gameState(page);
  expect(done.phase).toBe('rest');
  expect(done.starsEarned).toBe(6);
});

test('backgrounding pauses the game and coming back carries on', async ({ page }, testInfo) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  await installWatch(page);
  await playTrip(page, { mode: 'right', seed: SEED, until: 'awaitGo', testInfo });

  // GO, then straight to the background while the roll is being shown.
  await setHidden(page, false); // installs the helper
  const turn = (await hooks(page)).turn;
  const r = await tap(page, `[data-tap="go"][data-player="${turn}"]`);
  await page.evaluate(() => (window as unknown as { __rhSetHidden(h: boolean): void }).__rhSetHidden(true));
  expect(r.ok, r.note).toBe(true);
  const atHide = await gameState(page);
  expect(atHide.phase).toBe('rolling');
  expect((await savedSession(page))?.state.phase, 'saved on the way out').toBe('rolling');

  // A rolled number in fast mode shows for well under a second; hidden, it waits.
  await page.waitForTimeout(3_000);
  let s = await gameState(page);
  expect(core(s), 'nothing moves while hidden').toEqual(core(atHide));

  await setHidden(page, false);
  await page.waitForFunction(() => document.documentElement.dataset.phase === 'awaitHop', null, { timeout: 5_000 });

  // Hidden in the middle of a run of hops: the hop in flight waits too.
  const tapped = await page.evaluate(() => {
    const half = document.querySelector('[data-tap="half"][data-active="true"]');
    if (!half) return false;
    const b = half.getBoundingClientRect();
    const x = b.left + b.width / 2;
    const y = b.top + b.height * 0.4;
    const hit = document.elementFromPoint(x, y);
    if (!hit) return false;
    const init: PointerEventInit = { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'touch', isPrimary: true, buttons: 1, clientX: x, clientY: y };
    hit.dispatchEvent(new PointerEvent('pointerdown', init));
    hit.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
    (window as unknown as { __rhSetHidden(h: boolean): void }).__rhSetHidden(true);
    return true;
  });
  expect(tapped).toBe(true);
  const midHop = await gameState(page);
  expect(midHop.phase, 'hidden mid-hop').toBe('hopping');
  await page.waitForTimeout(2_000);
  s = await gameState(page);
  expect(core(s), 'a hop in flight waits while hidden').toEqual(core(midHop));
  await setHidden(page, false);

  // The trip finishes normally.
  await playTrip(page, { mode: 'random', seed: SEED, testInfo });
  await expectTripShape(page, { style: 'mixed' });
  const w = await watchReport(page);
  expect(w.violations, 'state machine invariants').toEqual([]);
  expect(logs.errors, 'no page or console errors').toEqual([]);
});
