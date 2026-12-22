/**
 * A stop closed in the middle goes on where it was: the app is reloaded after
 * every finished step of every stop that keeps a draft (project.ts, `draft`),
 * and the stop must come back at the same step, never earlier, and finish.
 * Also: a changed setting in the middle, a damaged draft, and an old one.
 */
import { expect, test, type Page } from '@playwright/test';
import { openGame, playTrip, readActivity, tap, tapWork, botRng } from './bot';

const STOP_KEY = 'roadhome.v1.stop';
const SESSION_KEY = 'roadhome.v1.session';
const RNG = botRng(9);

const query = (seed: number): string => `?fast=1&seed=${seed}&style=mixed&day=weekday`;
const stepNow = (page: Page): Promise<number> => page.evaluate(() => Number(document.querySelector<HTMLElement>('.act-root')?.dataset.step ?? 0));
const phaseNow = (page: Page): Promise<string> => page.evaluate(() => document.documentElement.dataset.phase ?? '');

/** Play the open stop until its step number passes `from`; false when the stop ended instead. */
async function playStep(page: Page, from: number): Promise<boolean> {
  const t0 = Date.now();
  for (;;) {
    expect(Date.now() - t0, `step ${from} moves on`).toBeLessThan(60_000);
    if ((await phaseNow(page)) !== 'activity') return false;
    const step = await stepNow(page);
    if (step > from) return true;
    const info = await readActivity(page);
    if (info && info.state !== 'play') return false;
    if (info && info.right > 0) await tap(page, `[data-activity="${info.id}"] [data-tap="choice"][data-correct="true"]`);
    else if (info) await tapWork(page, info, RNG);
    await page.waitForTimeout(80);
  }
}

async function openStop(page: Page, seed: number, index: number): Promise<void> {
  await playTrip(page, { mode: 'right', seed, stopWhen: (h) => h.phase === 'activity' && Number(h.stars) >= index });
  await page.waitForSelector('.act-root[data-step]');
}

// Seed 53 opens truck-shop, print-shop and workbench; seed 36 truck-shop, outfit-studio and workbench.
for (const [seed, index, id] of [[53, 0, 'truck-shop'], [53, 1, 'print-shop'], [53, 2, 'workbench'], [36, 1, 'outfit-studio']] as const) {
  test(`${id}: reloading after every step goes on from there`, async ({ page }) => {
    const logs = await openGame(page, `${query(seed)}&fresh=1`);
    await page.evaluate((q) => history.replaceState(null, '', q), query(seed));
    await openStop(page, seed, index);
    await expect(page.locator(`[data-activity="${id}"]`)).toHaveCount(1);
    const steps = await page.evaluate(() => Number(document.querySelector<HTMLElement>('.act-root')?.dataset.steps));
    expect(steps).toBeGreaterThanOrEqual(5);
    for (let at = 1; at < steps; at += 1) {
      expect(await playStep(page, at), `${id} has a step after ${at}`).toBe(true);
      await page.reload();
      await page.waitForSelector(`[data-activity="${id}"] .act-root[data-step]`);
      expect(await stepNow(page), `${id} comes back at step ${at + 1}`).toBe(at + 1);
      expect(await page.locator('.act-stepmark[data-state="done"]').count(), 'the finished steps keep their stars').toBe(at);
    }
    await playStep(page, steps);
    // The rest of the trip is untouched, and the draft is gone.
    await playTrip(page, { mode: 'right', seed, stopWhen: (h) => Number(h.stars) > index });
    expect(await page.evaluate((k) => localStorage.getItem(k), STOP_KEY)).toBeNull();
    expect(logs.errors).toEqual([]);
  });
}

test('a damaged draft starts the stop again; another stop never gets it; half an hour away forgets it', async ({ page }) => {
  const logs = await openGame(page, `${query(36)}&fresh=1`);
  await page.evaluate((q) => history.replaceState(null, '', q), query(36));
  await openStop(page, 36, 1);
  await playStep(page, 1);
  await playStep(page, 2);
  const good = await page.evaluate((k) => localStorage.getItem(k), STOP_KEY);
  expect(good).not.toBeNull();
  const draft = JSON.parse(good ?? '{}') as { key: string; step: number; data: unknown };
  const bad = [{ ...draft, data: null }, { ...draft, data: { who: 'nobody' } }, { ...draft, step: 99 }, { ...draft, step: 'two' }, { ...draft, key: 'another stop' }, 7];
  for (const v of [...bad.map((b) => JSON.stringify(b)), '{oops']) {
    await page.evaluate(([k, x]) => localStorage.setItem(k, x), [STOP_KEY, v] as const);
    await page.reload();
    await page.waitForSelector('.act-root[data-step]');
    expect(await stepNow(page), `with ${v.slice(0, 60)}`).toBe(1);
  }
  await page.evaluate(([k, x]) => localStorage.setItem(k, x), [STOP_KEY, good ?? ''] as const);
  await page.addInitScript((k) => {
    const s = JSON.parse(localStorage.getItem(k) ?? 'null');
    if (s) localStorage.setItem(k, JSON.stringify({ ...s, savedAt: Date.now() - 31 * 60_000 }));
  }, SESSION_KEY);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.phase === 'title');
  expect(logs.errors).toEqual([]);
});
