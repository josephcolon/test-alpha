/**
 * The treehouse at home: every trip adds exactly one piece, painted and
 * saved, whatever is reloaded when, and what was collected before is kept.
 */
import { expect, test, type Page } from '@playwright/test';
import { openGame, playTrip } from './bot';

const KEY = 'roadhome.v1.progress';
const saved = (page: Page): Promise<{ creations?: { home?: { pieces: Array<{ id: string }> } }; keepsakes?: unknown[] }> =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), KEY);
/** The pieces of the treehouse alone: the stops may leave things of their own at home. */
const pieces = async (page: Page): Promise<string[]> => ((await saved(page)).creations?.home?.pieces ?? []).map((p) => p.id).filter((id) => id.startsWith('treehouse.'));

test('a trip adds one piece, a reload while lighting it adds no second one, and old keepsakes stay @quick', async ({ page }) => {
  await openGame(page, '?fast=1&seed=101');
  await page.evaluate((k) => {
    const cotton = { color: 'pink', accent: 'white', pattern: 'dots', texture: 'cotton' };
    const none = { kind: 'none', color: 'white' };
    const p = JSON.parse(localStorage.getItem(k) ?? '{}');
    p.keepsakes = [{ kind: 'flag', slot: 0, by: 'p1' }, { kind: 'cone', slot: 1, by: 'p2' }];
    p.creations = { ...p.creations, home: { pieces: [{ id: 'treehouse.platform', by: 'both', style: 'nest', fabric: cotton, trim: none }] } };
    localStorage.setItem(k, JSON.stringify(p));
  }, KEY);
  await page.reload();
  // Only the tree and the first piece, on the title already.
  await expect(page.locator('.board-treehouse .rh-treehouse')).toBeVisible();

  await playTrip(page, { mode: 'right', seed: 5, until: 'keepsake' });
  const scene = page.locator('[data-activity="treehouse"]');
  await scene.waitFor();
  expect(await pieces(page)).toEqual(['treehouse.platform']);
  // Reloaded before it is painted: the same step begins again, with the same two pieces.
  const offered = (): Promise<string[]> => scene.locator('[data-tap="part"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.place ?? ''));
  await scene.locator('[data-tap="part"]').first().waitFor();
  const before = await offered();
  expect(before).toHaveLength(2);
  await page.reload();
  await scene.locator('[data-tap="part"]').first().waitFor();
  expect(await offered()).toEqual(before);

  await playTrip(page, { mode: 'right', seed: 5, stopWhen: () => false, until: 'rest', onPoll: async () => {
    // The moment it is painted it is saved; reload there once.
    if ((await pieces(page)).length === 2 && !(await page.evaluate(() => sessionStorage.getItem('again')))) {
      await page.evaluate(() => sessionStorage.setItem('again', '1'));
      await page.reload();
      await page.waitForFunction(() => document.documentElement.dataset.phase);
    }
  } });
  const all = await pieces(page);
  expect(all).toHaveLength(2);
  expect(before.map((o) => `treehouse.${o.split('.')[0]}`)).toContain(all[1]);
  expect((await saved(page)).keepsakes).toHaveLength(2);
  await expect(page.locator('.rh-arrival-tree .rh-treehouse')).toBeVisible();
});
