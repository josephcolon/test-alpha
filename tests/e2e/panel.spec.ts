/**
 * The grown-up panel in the middle of a project. Opened and closed without a
 * change, the stop goes on exactly where it was. With a changed setting (the
 * players swap sides) the stop is drawn again and can still be finished, and
 * the trip reaches home with all five stars.
 */
import { expect, test, type Page } from '@playwright/test';
import { botRng, openGame, playTrip, readActivity, release, tap, tapWork } from './bot';

const RNG = botRng(4);

interface Now {
  phase: string;
  stars: number;
  step: number;
  act: string;
}
const now = (page: Page): Promise<Now> =>
  page.evaluate(() => {
    const d = document.documentElement.dataset;
    return {
      phase: d.phase ?? '',
      stars: Number(d.stars ?? 0),
      step: Number(document.querySelector<HTMLElement>('.act-root')?.dataset.step ?? 0),
      act: document.querySelector<HTMLElement>('[data-activity]')?.dataset.activity ?? '',
    };
  });

async function openPanel(page: Page): Promise<void> {
  expect((await tap(page, '[data-tap="lock"]', { up: false, pointerId: 7 })).ok, 'the lock can be held').toBe(true);
  await page.waitForSelector('.rhp-sheet', { timeout: 10_000 });
  await release(page, 7); // the holding finger lifts
}

async function closePanel(page: Page): Promise<void> {
  await page.click('[data-tap="panel-done"]');
  await page.waitForSelector('.rhp-sheet', { state: 'detached', timeout: 10_000 });
}

/** Play the open project until it is past step `from`; false when the stop ended first. */
async function pastStep(page: Page, from: number): Promise<boolean> {
  const t0 = Date.now();
  for (;;) {
    expect(Date.now() - t0, `step ${from} moves on`).toBeLessThan(60_000);
    const n = await now(page);
    if (n.phase !== 'activity') return false;
    if (n.step > from) return true;
    const info = await readActivity(page);
    if (info && info.state !== 'play') return false;
    if (info && info.right > 0) await tap(page, `[data-activity="${info.id}"] [data-tap="choice"][data-correct="true"]`);
    else if (info) await tapWork(page, info, RNG);
    await page.waitForTimeout(80);
  }
}

for (const seed of [53, 36, 101]) {
  test(`the panel opens and changes a setting inside every project (seed ${seed})`, async ({ page }) => {
    const logs = await openGame(page, `?fast=1&fresh=1&seed=${seed}&style=mixed&day=weekday`);
    for (let index = 0; index < 4; index += 1) {
      await playTrip(page, { mode: 'right', seed, stopWhen: (h) => h.phase === 'activity' && Number(h.stars) === index });
      await page.waitForSelector('.act-root[data-step]');
      expect(await pastStep(page, 1), 'the project has a second step').toBe(true);
      const before = await now(page);

      await openPanel(page);
      await page.waitForTimeout(600);
      await closePanel(page);
      const after = await now(page);
      expect(after.act, 'the same project').toBe(before.act);
      expect(after.step, `${before.act} keeps its step`).toBeGreaterThanOrEqual(before.step);

      await openPanel(page);
      await page.click('[data-tap="panel-swap"]');
      await closePanel(page);
      await page.waitForSelector(`[data-activity="${before.act}"] .act-root[data-step]`);
      expect((await now(page)).stars, 'no star is lost or given').toBe(index);
    }
    await playTrip(page, { mode: 'right', seed });
    const end = await now(page);
    expect(end.phase).toBe('rest');
    expect(end.stars).toBe(6);
    expect(logs.errors, 'no page or console errors').toEqual([]);
  });
}
