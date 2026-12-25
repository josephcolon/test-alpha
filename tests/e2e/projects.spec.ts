/**
 * A stop closed in the middle goes on where it was: the app is reloaded after
 * every finished step of every stop that keeps a draft (project.ts, `draft`),
 * and the stop must come back at the same step, never earlier, and finish.
 * Also: a changed setting in the middle, a damaged draft, and an old one.
 */
import { expect, test, type Page } from '@playwright/test';
import { openGame, openPlace, playTrip, readActivity, tap, tapWork, botRng } from './bot';
import { activityDefs, whereIs } from './matrix';
import type { PlaceId } from '../../src/core/types';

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

async function openStop(page: Page, seed: number, index: number, place: PlaceId): Promise<void> {
  if (await openPlace(page, place)) await page.reload();
  await playTrip(page, { mode: 'right', seed, place, stopWhen: (h) => h.phase === 'activity' && Number(h.stars) >= index });
  await page.waitForSelector('.act-root[data-step]');
}

/** The stops that keep a draft (those whose steps last), each with the place and the star it is played at and a seed that puts it there. */
const DRAFTS = activityDefs().filter((d) => d.draft && d.track !== 'both').map((d) => ({ id: d.id, ...whereIs(d.id) }));
for (const { seed, star: index, place, id } of DRAFTS) {
  test(`${id}: reloading after every step goes on from there`, async ({ page }) => {
    const logs = await openGame(page, `${query(seed)}&fresh=1`);
    await page.evaluate((q) => history.replaceState(null, '', q), query(seed));
    await openStop(page, seed, index, place);
    await expect(page.locator(`[data-activity="${id}"]`)).toHaveCount(1);
    const steps = await page.evaluate(() => Number(document.querySelector<HTMLElement>('.act-root')?.dataset.steps));
    expect(steps).toBeGreaterThanOrEqual(3);
    for (let at = 1; at < steps; at += 1) {
      expect(await playStep(page, at), `${id} has a step after ${at}`).toBe(true);
      await page.reload();
      await page.waitForSelector(`[data-activity="${id}"] .act-root[data-step]`);
      expect(await stepNow(page), `${id} comes back at step ${at + 1}`).toBe(at + 1);
      expect(await page.locator('.act-stepmark[data-state="done"]').count(), 'the finished steps keep their stars').toBe(at);
    }
    await playStep(page, steps);
    // The rest of the trip is untouched, and the draft is gone.
    await playTrip(page, { mode: 'right', seed, place, stopWhen: (h) => Number(h.stars) > index });
    expect(await page.evaluate((k) => localStorage.getItem(k), STOP_KEY)).toBeNull();
    expect(logs.errors).toEqual([]);
  });
}

/** Each half of a game done together is at a step of its own. */
const halves = (page: Page): Promise<number[]> => page.evaluate(() => ['p1', 'p2'].map((p) => Number(document.querySelector<HTMLElement>(`.act-side[data-player="${p}"]`)?.dataset.sideStep ?? 0)));
for (const id of activityDefs().filter((d) => d.draft && d.track === 'both').map((d) => d.id)) {
  test(`${id}, done together: both halves go on where they were`, async ({ page }) => {
    const { seed, star: index, place } = whereIs(id);
    const logs = await openGame(page, `${query(seed)}&fresh=1`);
    await page.evaluate((q) => history.replaceState(null, '', q), query(seed));
    if (await openPlace(page, place)) await page.reload();
    await playTrip(page, { mode: 'right', seed, place, stopWhen: (h) => h.phase === 'activity' && Number(h.stars) >= index });
    await page.waitForSelector('.act-side[data-side-step]');
    let reloads = 0;
    for (let sum = 2; reloads < 9; ) {
      const t0 = Date.now();
      let now = await halves(page);
      while (now[0] + now[1] <= sum && now[0] > 0) {
        expect(Date.now() - t0, `${id} moves on from ${sum}`).toBeLessThan(60_000);
        const info = await readActivity(page);
        if (info) await tapWork(page, info, RNG);
        await page.waitForTimeout(80);
        now = await halves(page);
      }
      if (!(now[0] > 0)) break;
      await page.reload();
      reloads += 1;
      await page.waitForSelector(`[data-activity="${id}"] .act-root`);
      // With both halves finished the show begins at once.
      const back = await page.waitForFunction(() => document.querySelectorAll('.act-side[data-side-step]').length === 2, null, { timeout: 5000 }).then(() => halves(page), () => null);
      if (!back || !(back[0] > 0)) break;
      expect(back[0], `${id}: player one's half`).toBeGreaterThanOrEqual(now[0]);
      expect(back[1], `${id}: player two's half`).toBeGreaterThanOrEqual(now[1]);
      sum = back[0] + back[1];
    }
    expect(reloads).toBeGreaterThanOrEqual(3);
    await playTrip(page, { mode: 'right', seed, place, stopWhen: (h) => Number(h.stars) > index });
    expect(await page.evaluate((k) => localStorage.getItem(k), STOP_KEY)).toBeNull();
    expect(logs.errors).toEqual([]);
  });
}

const { seed: OUTFIT, star: OUTFIT_STAR, place: OUTFIT_PLACE } = whereIs('outfit-studio');
test('a damaged draft starts the stop again; another stop never gets it; half an hour away forgets it', async ({ page }) => {
  const logs = await openGame(page, `${query(OUTFIT)}&fresh=1`);
  await page.evaluate((q) => history.replaceState(null, '', q), query(OUTFIT));
  await openStop(page, OUTFIT, OUTFIT_STAR, OUTFIT_PLACE);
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
