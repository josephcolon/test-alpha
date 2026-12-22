/**
 * Things last: what was made on an earlier trip is worn on the title, on the
 * board and in the stops, survives a reload, and an old or damaged save never
 * stops the game.
 */
import { expect, test, type Page } from '@playwright/test';
import { openGame, playTrip } from './bot';

const KEY = 'roadhome.v1.progress';
const QUERY = '?fast=1&seed=3&style=mixed&day=weekday';
const cloth = (color: string, pattern: string, texture: string) => ({ color, accent: 'white', pattern, texture });
const trim = { kind: 'lace', color: 'gold' };

const saved = {
  rides: { p1: 'starlight', p2: 'fire' },
  tripsCompleted: 2,
  creations: {
    wardrobe: { outfit: { cape: { style: 'cape', fabric: cloth('blue', 'stars', 'velvet'), trim }, hat: { style: 'sunhat', fabric: cloth('yellow', 'dots', 'cotton'), trim } }, looks: [], decor: {} },
    truck: { flag: { style: 'pennant', fabric: cloth('green', 'stripes', 'satin'), trim }, horn: 'broken' },
    home: { pieces: [] },
  },
};

/** How many visible drawings of each character wear what was made. */
const worn = (page: Page, within: string): Promise<{ capes: number; flags: number }> =>
  page.evaluate((sel) => {
    const seen = (q: string): number => [...document.querySelectorAll(`${sel} ${q}`)].filter((e) => e.getClientRects().length > 0).length;
    return { capes: seen('.rh-wear'), flags: seen('.rh-flag') };
  }, within);

test('creations are worn on the title, the board and in a stop, after a reload too @quick', async ({ page }) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(saved)] as const);
  await openGame(page, QUERY, logs);
  await page.waitForTimeout(600);
  const title = await worn(page, 'body');
  expect(title.capes, 'capes on the title').toBeGreaterThan(0);
  expect(title.flags, 'flags on the title').toBeGreaterThan(0);

  await playTrip(page, { mode: 'right', until: 'activity' });
  const stop = await worn(page, '[data-activity]');
  expect(stop.capes, 'the cape is in the stop').toBeGreaterThan(0);
  expect(stop.flags, 'the flag is in the stop').toBeGreaterThan(0);

  await page.reload();
  await page.waitForSelector('[data-activity]');
  expect((await worn(page, '[data-activity]')).capes, 'still worn after a reload').toBeGreaterThan(0);
  const kept = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), KEY);
  expect(kept.creations.wardrobe.outfit.cape.fabric.pattern).toBe('stars');
  expect(kept.creations.truck.horn, 'the broken part is simply not there').toBeNull();
  expect(logs.errors).toEqual([]);
});

test('older and damaged saves open the title as usual @quick', async ({ page }) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  for (const bad of [JSON.stringify({ rides: { p1: 'sunny', p2: 'tow' }, tripsCompleted: 4 }), '{oops', JSON.stringify({ creations: { wardrobe: 5, truck: [], home: { pieces: [null, { id: 3 }] } }, jobs: 'x' })]) {
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, bad] as const);
    await openGame(page, QUERY, logs);
    await expect(page.locator('[data-tap="go"]').first()).toBeVisible();
  }
  expect(logs.errors).toEqual([]);
});

test('the waiting player can help, mashing it changes nothing, and a solo ride has no helper button @quick', async ({ page }) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  await playTrip(page, { mode: 'right', until: 'activity' });
  const helper = page.locator('[data-activity] [data-tap="helper"]');
  await expect(helper).toHaveCount(1);
  const before = await page.locator('[data-activity] [data-tap="choice"]').count();
  for (let i = 0; i < 12; i += 1) await helper.dispatchEvent('pointerdown', { pointerId: i + 1, pointerType: 'touch', button: 0 });
  const root = page.locator('[data-activity] .act-root');
  await expect(root).toHaveAttribute('data-helps', /^[1-9]/);
  expect(Number(await root.getAttribute('data-helps')), 'about once a second, however often it is tapped').toBeLessThan(12);
  expect(await page.locator('[data-activity] [data-tap="choice"]').count()).toBe(before);
  await playTrip(page, { mode: 'right' });

  await openGame(page, `${QUERY}&fresh=1`, logs);
  await playTrip(page, { mode: 'right', solo: 'p2', until: 'activity' });
  await page.waitForSelector('[data-activity] .act-portrait--helper');
  await expect(helper).toHaveCount(0);
  expect(logs.errors).toEqual([]);
});
