/**
 * Fully offline (CLAUDE.md, Platform): once the service worker has precached
 * the build, a whole trip plays with the network off, fonts included, and
 * every request is answered from the cache. Online, a whole trip makes no
 * request to any origin but the game's own.
 *
 * Playwright's WebKit cannot emulate "offline" for a page its service worker
 * controls (every navigation fails with "WebKit encountered an internal
 * error", even though the worker has everything), so the network-off trip
 * runs in Chromium (@chromium). In WebKit the suite checks the same promise a
 * different way: everything a whole trip loads is in the precache.
 */
import { expect, test, type Page, type Request } from '@playwright/test';
import { expectTripShape, openGame, playTrip } from './bot';

const QUERY = '?fresh=1&fast=1&seed=5&style=mixed&day=weekday';

/** Wait until the service worker is active and controls this page (reloading once it is ready). */
async function waitForControl(page: Page): Promise<void> {
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => true), null, { timeout: 30_000 });
  for (let i = 0; i < 5; i++) {
    if (await page.evaluate(() => !!navigator.serviceWorker.controller)) return;
    await page.reload();
    await page.waitForFunction(() => !!document.documentElement.dataset.phase, null, { timeout: 15_000 });
  }
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the service worker controls the page').toBe(true);
}

async function fontReport(page: Page): Promise<{ check: boolean; loaded: number; faces: number; family: string }> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([document.fonts.load('400 16px Andika'), document.fonts.load('700 16px Andika')]);
    const faces = [...(document.fonts as unknown as Iterable<FontFace>)].filter((f) => /andika/i.test(f.family));
    return {
      check: document.fonts.check('400 16px Andika') && document.fonts.check('700 16px Andika'),
      loaded: faces.filter((f) => f.status === 'loaded').length,
      faces: faces.length,
      family: getComputedStyle(document.body).fontFamily,
    };
  });
}

const isWeb = (url: string): boolean => url.startsWith('http:') || url.startsWith('https:');

test('offline: the precached build plays a whole trip with the network off @chromium', async ({ page, context }, testInfo) => {
  const logs = await openGame(page, QUERY);
  await waitForControl(page);

  const failed: string[] = [];
  const notCached: string[] = [];
  const seen: string[] = [];
  context.on('requestfailed', (r: Request) => failed.push(`${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (!isWeb(r.url())) return;
    seen.push(r.url());
    if (!r.fromServiceWorker()) notCached.push(`${r.status()} ${r.url()}`);
  });

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => !!document.documentElement.dataset.phase, null, { timeout: 15_000 });
  expect(await page.evaluate(() => navigator.onLine), 'the page sees itself offline').toBe(false);

  const fonts = await fontReport(page);
  await testInfo.attach('fonts.json', { body: JSON.stringify(fonts, null, 2), contentType: 'application/json' });
  expect(fonts.family, 'body text uses Andika').toMatch(/andika/i);
  expect(fonts.faces, 'Andika faces are declared').toBeGreaterThan(0);
  expect(fonts.loaded, 'Andika loaded from the cache').toBeGreaterThan(0);
  expect(fonts.check, 'document.fonts has Andika ready').toBe(true);

  const trip = await playTrip(page, { mode: 'random', seed: 5, testInfo });
  await expectTripShape(page, { style: 'mixed' });
  await testInfo.attach('offline.json', { body: JSON.stringify({ seen, failed, notCached, trip }, null, 2), contentType: 'application/json' });

  expect(seen.length, 'the reload was served').toBeGreaterThan(0);
  expect(seen.some((u) => /\.woff2$/.test(u)) || fonts.loaded > 0, 'fonts came along').toBe(true);
  expect(failed, 'no request failed while offline').toEqual([]);
  expect(notCached, 'every response came from the service worker cache').toEqual([]);
  expect(logs.errors, 'no page or console errors').toEqual([]);
  await context.setOffline(false);
});

test('online: a whole trip asks no other origin for anything', async ({ page, context }, testInfo) => {
  const own = new URL(testInfo.project.use.baseURL as string).origin;
  const foreign: string[] = [];
  const failed: string[] = [];
  const all: string[] = [];
  context.on('request', (r) => {
    const u = r.url();
    if (!isWeb(u)) return;
    all.push(u);
    if (new URL(u).origin !== own) foreign.push(`${r.method()} ${u}`);
  });
  context.on('requestfailed', (r) => failed.push(`${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`));

  const logs = await openGame(page, '?fresh=1&fast=1&seed=6&style=cozy&day=weekday');
  await playTrip(page, { mode: 'random', seed: 6, testInfo });
  await expectTripShape(page, { style: 'cozy' });
  await testInfo.attach('requests.json', { body: JSON.stringify({ own, all, foreign, failed }, null, 2), contentType: 'application/json' });

  expect(all.length).toBeGreaterThan(0);
  expect(foreign, 'no request leaves the game origin').toEqual([]);
  expect(failed, 'no request failed').toEqual([]);
  expect(logs.errors, 'no page or console errors').toEqual([]);
});

test('the precache holds everything a whole trip loads', async ({ page, context }, testInfo) => {
  const own = new URL(testInfo.project.use.baseURL as string).origin;
  const urls = new Set<string>();
  context.on('request', (r) => {
    if (isWeb(r.url()) && new URL(r.url()).origin === own) urls.add(r.url());
  });
  const logs = await openGame(page, '?fresh=1&fast=1&seed=8&style=school&day=weekday');
  await waitForControl(page);
  await playTrip(page, { mode: 'random', seed: 8, testInfo });
  await expectTripShape(page, { style: 'school' });

  const missing = await page.evaluate(async (list) => {
    const out: string[] = [];
    for (const u of list) {
      const path = new URL(u).pathname;
      if (path.endsWith('/sw.js')) continue; // the worker script itself is never precached
      // A navigation is answered with the precached index.html (navigateFallback).
      const key = path.endsWith('/') ? new URL('index.html', u).href : u;
      if (!(await caches.match(key, { ignoreSearch: true }))) out.push(u);
    }
    return out;
  }, [...urls]);
  const fonts = await fontReport(page);
  await testInfo.attach('precache.json', { body: JSON.stringify({ urls: [...urls], missing, fonts }, null, 2), contentType: 'application/json' });
  expect(urls.size).toBeGreaterThan(3);
  expect([...urls].some((u) => /andika.*\.woff2$/i.test(u)), 'the Andika font was loaded from the game itself').toBe(true);
  expect(fonts.loaded).toBeGreaterThan(0);
  expect(missing, 'every file the trip loaded is precached').toEqual([]);
  expect(logs.errors, 'no page or console errors').toEqual([]);
});
