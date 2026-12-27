/**
 * Goes through a release as the phone of the family will see it, with real touches:
 * the first game is installed and played, the site is swapped for the new one, and then
 * everything has to be there, first with a connection and then without.
 *
 *   npm run release:test -- <old site> <new site> [chromium|webkit] [upgrade|later] [folder for pictures]
 *
 * upgrade: from the first game to the islands, then both without a connection.
 * later:   the releases after that, a broken one, the way back, and a new phone.
 *
 * <old site> is a plain build of the first game (npx vite build --outDir ...), <new site> comes from
 * npm run release:build. "Without a connection" means that the server is gone; Chromium is also told
 * that it is offline.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { serve } from './serve.mjs';

const [oldSite, newSite, engine = 'chromium', part = 'upgrade', pics = ''] = process.argv.slice(2);
if (!oldSite || !newSite) throw new Error('usage: upgrade-check.mjs <old site> <new site> [chromium|webkit] [upgrade|later] [pictures]');
const tmp = mkdtempSync(path.join(tmpdir(), 'road-home-'));
let site = await serve(part === 'later' ? newSite : oldSite, 0);
const port = Number(new URL(site.url).port), ROOT = site.url, CLASSIC = `${ROOT}classic/`;
const isChromium = engine !== 'webkit';
const context = await (isChromium ? chromium : webkit).launchPersistentContext(path.join(tmp, 'phone'), {
  viewport: { width: 844, height: 390 }, hasTouch: true,
  ...(isChromium ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {}),
});
let page = context.pages()[0] ?? (await context.newPage()), bad = 0;
const errors = [], outside = [];
context.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(new URL(ROOT).origin)) outside.push(r.url()); });
const watch = (p) => p.on('pageerror', (e) => errors.push(e.message));
watch(page);
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, v ? '' : JSON.stringify(note)); };
const shot = async (n) => { if (pics) await page.screenshot({ path: path.join(pics, `${engine}-${n}.png`) }); };

const board = () => page.waitForFunction(() => !!document.documentElement.dataset.phase, null, { timeout: 30000 });
const isles = () => page.waitForFunction(() => !!window.__island, null, { timeout: 60000 });
const which = () => page.evaluate(() => (window.__island ? 'islands' : document.documentElement.dataset.phase ? 'board' : 'nothing'));
const stored = (prefix) => page.evaluate((p) => Object.fromEntries(Object.entries({ ...localStorage }).filter(([k]) => k.startsWith(p))), prefix);
const caches_ = () => page.evaluate(() => caches.keys());
const held = () => until('the worker looks after the page', () => navigator.serviceWorker.getRegistration().then((r) => !!r?.active && r.active.state === 'activated' && !r.installing && !!navigator.serviceWorker.controller));
const line = async (on) => {
  if (on) { site = await serve(site.dir, port); if (isChromium) await context.setOffline(false); }
  else { site.close(); if (isChromium) await context.setOffline(true); }
};
/** Waits here and not in the page: the answer comes from a promise. */
const until = async (what, ask) => {
  for (let i = 0; i < 100; i++) { if (await page.evaluate(ask).catch(() => false)) return; await page.waitForTimeout(300); }
  throw new Error(`waited in vain: ${what}; ${JSON.stringify([await caches_(), site.asked])}`);
};
/** A finger that stays down until something has come of it. */
const hold = async (selector, done) => {
  const r = await page.locator(selector).filter({ visible: true }).first().boundingBox();
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  if (isChromium) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] });
    await page.waitForFunction(done, null, { timeout: 30000 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else { await page.mouse.move(x, y); await page.mouse.down(); await page.waitForFunction(done, null, { timeout: 30000 }); await page.mouse.up(); }
  await page.waitForTimeout(400);
};
/** The board, played by touching what there is to touch, until the convoy has moved. */
const ride = async () => {
  for (let i = 0; i < 120; i++) {
    const d = await page.evaluate(() => ({ ...document.documentElement.dataset }));
    if (Number(d.pos) >= 2) return d;
    const spot = await page.evaluate(() => {
      for (const t of ['continue', 'who', 'place', 'ride-choice', 'go', 'half']) for (const e of document.querySelectorAll(`[data-tap="${t}"]`)) {
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
        if (r.width && top && e.contains(top)) return [x, y];
      }
      return null;
    });
    if (spot) await page.touchscreen.tap(...spot);
    await page.waitForTimeout(350);
  }
  return page.evaluate(() => ({ ...document.documentElement.dataset, taps: [...document.querySelectorAll('[data-tap]')].map((e) => e.dataset.tap).join() }));
};

const upgrade = async () => {
  // ---- The phone as it is today ----
  await page.goto(ROOT);
  await board();
  await page.evaluate(() => caches.open('workbox-precache-v2-' + location.origin + '/another-site/'));
  await held();
  const moved = await ride();
  ok('the first game is installed and a trip is under way', Number(moved.pos) >= 2, moved);
  await page.waitForTimeout(600);
  await line(false);
  await page.reload();
  await board();
  ok('it comes from its own worker without a connection', (await which()) === 'board');
  await line(true);
  const before = await stored('roadhome.'), trip = before['roadhome.v1.session'] ?? before['roadhome.v1.left'];
  ok('it has saved things', !!trip && Object.keys(before).length >= 2, Object.keys(before));
  await shot('1-before');

  // ---- The release ----
  site.dir = path.resolve(newSite);
  await page.reload();
  await isles();
  ok('one reload later the islands are there, by themselves', page.url() === ROOT, page.url());
  await held();
  ok('the old worker is gone, the caches of other sites are not', await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length === 1) && (await caches_()).filter((n) => !n.includes('/another-site/')).length === 1 && (await caches_()).some((n) => n.includes('/another-site/')), await caches_());
  const after = await stored('roadhome.');
  ok('nothing the first game saved is lost', Object.keys(before).every((k) => k in after), [Object.keys(before), Object.keys(after)]);
  await page.reload();
  await isles();
  ok('and it stays the islands', (await which()) === 'islands');
  await shot('2-islands');

  // ---- Without a connection: both games, there and back ----
  await line(false);
  await page.reload();
  await isles();
  await page.waitForTimeout(800);
  await page.locator('[data-tap="play together"]').tap();
  await page.waitForFunction(() => !__island.app.ui.choosing, null, { timeout: 20000 });
  await page.waitForTimeout(3500);
  ok('offline: the islands start with a touch', await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('road-home-islands'))));
  ok('offline: the letters are there', await page.evaluate(() => document.fonts.check('700 20px Andika') && [...document.fonts].some((f) => /andika/i.test(f.family) && f.status === 'loaded')));
  await shot('3-islands-offline');
  await page.reload();
  await isles();
  await page.waitForTimeout(800);
  await hold('[data-tap="grown-ups, hold"]', () => window.__island.app.shell.panel.isOpen);
  await page.locator('[data-tap="grown-ups: phone"]').tap();
  await shot('4-panel');
  await page.locator('[data-tap="the older road home"]').tap();
  await page.waitForURL(CLASSIC);
  await board();
  ok('offline: the first game opens from the page for grown-ups', (await which()) === 'board');
  const back = await ride();
  ok('offline: its trip goes on where it was', Number(back.pos) >= Number(moved.pos), [moved, back]);
  ok('offline: its letters are there', await page.evaluate(async () => { await document.fonts.load('700 16px Andika'); return [...document.fonts].some((f) => /andika/i.test(f.family) && f.status === 'loaded'); }));
  await shot('5-classic-offline');
  await hold('[data-tap="lock"]', () => !!document.querySelector('[data-tap="panel-islands"]'));
  await shot('6-classic-panel');
  await page.locator('[data-tap="panel-islands"]').tap();
  await page.waitForURL(ROOT);
  await isles();
  ok('offline: and back to the islands', (await which()) === 'islands');
  for (const [from, to, what] of [['classic', CLASSIC, 'board'], ['classic/index.html?x=1', `${CLASSIC}index.html?x=1`, 'board'], ['index.html', `${ROOT}index.html`, 'islands'], ['somewhere/old', ROOT, 'islands']]) {
    await page.goto(ROOT + from);
    await (what === 'board' ? board() : isles());
    ok(`offline: the address ${from} leads to the ${what}`, page.url() === to, page.url());
  }
};

const later = async () => {
  // ---- The next release: only what changed, and a broken one changes nothing ----
  const swapIn = async (name, edit) => {
    const dir = path.join(tmp, name), hash = (f) => createHash('sha256').update(readFileSync(path.join(dir, f))).digest('hex');
    cpSync(site.dir, dir, { recursive: true });
    const was = hash('index.html');
    writeFileSync(path.join(dir, 'index.html'), readFileSync(path.join(dir, 'index.html'), 'utf8').replace(/<title>[^<]*/, `<title>${name}`));
    const sw = path.join(dir, 'sw.js');
    writeFileSync(sw, readFileSync(sw, 'utf8').replace(was, hash('index.html')).replace(/VERSION = '[^']*'/, `VERSION = '${name}'`));
    edit?.(dir);
    site.dir = dir;
    site.asked.length = 0;
  };
  const title = () => page.title();
  await page.goto(ROOT);
  await isles();
  await held();
  const first = await title();
  await page.locator('[data-tap="play together"]').tap();
  await until('something is saved', () => Object.keys(localStorage).some((k) => k.startsWith('road-home-islands')));
  const saved = Object.keys(await stored('road-home-islands'));
  await swapIn('half', (dir) => writeFileSync(path.join(dir, 'index.html'), 'not finished'));
  await page.reload();
  await isles();
  await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {}); });
  await page.waitForTimeout(2500);
  await page.reload();
  await isles();
  ok('a release that is not whole changes nothing', (await title()) === first, await title());
  site.dir = path.resolve(newSite);
  await swapIn('second');
  await page.reload();
  await isles();
  const playing = await title();
  await until('the next release', async () => (await caches.keys()).some((n) => n.endsWith(' second')) && !(await caches.keys()).some((n) => n.includes('road-home ') && !n.endsWith(' second')));
  ok('the next release does not disturb an open page', playing === first && (await title()) === first, [playing, await title()]);
  ok('only what changed is loaded', [...new Set(site.asked.filter((a) => !a.endsWith('sw.js')))].join() === '/road-home/index.html', site.asked);
  await page.reload();
  await isles();
  ok('and it is there at the next start', (await title()) === 'second', await title());

  // ---- The way back, should it ever be needed ----
  site.dir = path.resolve(oldSite);
  await page.reload();
  await until('the old worker', async () => (await caches.keys()).some((n) => n.startsWith('workbox-') && n.endsWith('/road-home/')));
  await held();
  await page.reload();
  await board();
  ok('rolled back, the first game is at the root again', (await which()) === 'board');
  const kept = await stored('road-home-islands');
  ok('and what the islands saved is still there', saved.length > 0 && saved.every((k) => k in kept), [saved, Object.keys(kept)]);

  // ---- A phone that never saw the first game ----
  site.dir = path.resolve(newSite);
  const fresh = await (await (isChromium ? chromium : webkit).launch(isChromium ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {})).newContext({ viewport: { width: 667, height: 375 }, hasTouch: true });
  page = await fresh.newPage();
  watch(page);
  await page.goto(ROOT);
  await isles();
  await held();
  site.close();
  if (isChromium) await fresh.setOffline(true);
  await page.goto(CLASSIC);
  await board();
  ok('a new phone: one visit to the islands is enough for both games offline', (await which()) === 'board');
  await fresh.browser().close();
};

try {
  await (part === 'later' ? later() : upgrade());
  ok('no request to any other address', !outside.length, outside);
  ok('no errors', !errors.length, errors);
} catch (e) {
  bad++;
  console.log('FAIL', e.message, page.url());
  await shot('failed').catch(() => {});
}
await context.close();
try { site.close(); } catch { /* closed already */ }
rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
