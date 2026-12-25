#!/usr/bin/env node
/**
 * Mute audit screenshots: every screen a child sees, at 844x390 and device
 * scale 1, from the production build (vite preview), with no ?fast so the
 * help rhythm, captions and hands are seen at their real timing.
 *
 *   npm run build
 *   node scripts/screens.mjs [--port 4173] [--outDir dist] [--out docs/screens]
 *                            [--base http://127.0.0.1:4173/road-home/] [--only main,places,acts,portrait] [--ids rainbow,tailor]
 *
 * Without --base the script starts `vite preview` on --port itself (serving
 * --outDir) and stops it at the end. It never builds.
 *
 * How it gets around: fast-forward with ?fast=1, then reload the same saved
 * trip without it (a trip resumes in the same turn), so each screen is taken
 * at real speed. Each stop is shot as it opens, after ten seconds with nobody
 * touching it (the hint), at up to three later steps, and at its ending.
 *
 * Writes one PNG per screen and `screens.json` (what was visible: captions,
 * hand, glowing targets) into --out.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const PORT = Number(opt('port', 4173));
const OUTDIR = opt('outDir', 'dist');
const OUT = resolve(ROOT, opt('out', 'docs/screens'));
const ONLY = opt('only', 'main,places,acts,portrait').split(',');
/** With --only acts: shoot just these stops. */
const IDS = opt('ids', '').split(',').filter(Boolean);
let BASE = opt('base', '');

const W = 844;
const H = 390;

/* ---------- server ---------- */

let server = null;
async function startServer() {
  if (BASE) return;
  BASE = `http://127.0.0.1:${PORT}/road-home/`;
  server = spawn(process.execPath, [resolve(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock', '--outDir', OUTDIR], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`preview server did not come up on ${BASE}`);
}
function stopServer() {
  if (server && server.exitCode === null) server.kill('SIGTERM');
}

/** The activities shot so far. */
const shotActs = new Set();

/* ---------- page helpers ---------- */

const hooks = (page) => page.evaluate(() => ({ ...document.documentElement.dataset }));

/** Pointer down + up on the nth live element matching selector, through hit testing. */
function tap(page, selector, { nth = 0, up = true, id = 1 } = {}) {
  return page.evaluate(
    ({ selector, nth, up, id }) => {
      const live = (b) => {
        if (b.disabled || b.getClientRects().length === 0) return false;
        const cs = getComputedStyle(b);
        if (cs.pointerEvents === 'none' || cs.visibility === 'hidden') return false;
        for (let e = b; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.05) return false;
        return true;
      };
      const all = [...document.querySelectorAll(selector)].filter(live);
      if (!all.length) return 'missing';
      const el = all[nth % all.length];
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(hit === el || el.contains(hit))) return 'covered';
      const init = { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y };
      hit.dispatchEvent(new PointerEvent('pointerdown', init));
      if (up) hit.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
      return 'ok';
    },
    { selector, nth, up, id },
  );
}

function tapHalf(page) {
  return page.evaluate(() => {
    const half = document.querySelector('[data-tap="half"][data-active="true"]');
    if (!half) return 'missing';
    const b = half.getBoundingClientRect();
    const x = b.left + b.width * 0.5;
    const y = b.top + b.height * 0.4;
    const hit = document.elementFromPoint(x, y);
    if (!hit) return 'missing';
    const init = { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y };
    hit.dispatchEvent(new PointerEvent('pointerdown', init));
    hit.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
    return 'ok';
  });
}

function releaseAll(page) {
  return page.evaluate(() => {
    for (const id of [11, 12]) {
      const init = { bubbles: true, composed: true, pointerId: id, pointerType: 'touch', buttons: 0 };
      document.dispatchEvent(new PointerEvent('pointerup', init));
      for (const el of document.querySelectorAll('[data-tap="hold"]')) el.dispatchEvent(new PointerEvent('pointerup', init));
    }
  });
}

/** One move of a cooperative pair playing right. */
async function act(page) {
  const h = await hooks(page);
  switch (h.phase) {
    case 'title':
      if (h.resting === 'true') return;
      if (await page.$('[data-tap="who"]')) {
        await tap(page, '[data-tap="who"][data-who="both"]');
        return;
      }
      if (await page.$('[data-tap="place"]')) {
        await tap(page, '[data-tap="place"].rh-glow');
        return;
      }
      for (const p of ['p1', 'p2']) {
        if (await page.$(`[data-tap="ride-choice"][data-player="${p}"]`)) {
          await tap(page, `[data-tap="ride-choice"][data-player="${p}"]`, { nth: 1 });
          continue;
        }
        const st = await page.getAttribute(`[data-tap="go"][data-player="${p}"]`, 'data-state').catch(() => null);
        if (st === 'buckle') await tap(page, `[data-tap="go"][data-player="${p}"]`);
      }
      return;
    case 'awaitGo':
      await tap(page, `[data-tap="go"][data-player="${h.turn}"]`);
      return;
    case 'awaitHop':
      await tapHalf(page);
      return;
    case 'keepsake':
    case 'activity': {
      const holds = await page.$$('[data-activity] [data-tap="hold"]');
      if (holds.length) {
        await tap(page, '[data-activity] [data-tap="hold"][data-player="p1"]', { up: false, id: 11 });
        await tap(page, '[data-activity] [data-tap="hold"][data-player="p2"]', { up: false, id: 12 });
        return;
      }
      if ((await tap(page, '[data-activity] [data-tap="choice"][data-correct="true"]')) !== 'missing') return;
      // Work, in the order a child would find it; the waiting player's button is never needed.
      for (const work of ['[data-tap="tool"]:not([data-done="true"])', '[data-tap="part"]:not([data-done="true"])', '[data-tap="region"][data-filled="false"]', '[data-tap="done"]']) {
        if ((await tap(page, `[data-activity] ${work}`)) !== 'missing') return;
      }
      return;
    }
    case 'arriveGarage':
    case 'arriveStable': {
      const who = h.phase === 'arriveGarage' ? 'p2' : 'p1';
      const st = await page.getAttribute(`[data-tap="go"][data-player="${who}"]`, 'data-state').catch(() => null);
      if (st === 'home') await tap(page, `[data-tap="go"][data-player="${who}"]`);
      return;
    }
    default:
  }
}

async function playUntil(page, pred, { timeout = 180_000, every = 150 } = {}) {
  const t0 = Date.now();
  let lastPhase = '';
  for (;;) {
    const h = await hooks(page);
    if (h.phase !== 'activity' && lastPhase === 'activity') await releaseAll(page);
    lastPhase = h.phase;
    if (await pred(h)) return h;
    if (Date.now() - t0 > timeout) throw new Error(`timed out at ${JSON.stringify(h)}`);
    await act(page);
    await page.waitForTimeout(every);
  }
}

const waitPhase = (page, phase, timeout = 90_000) =>
  page.waitForFunction((p) => document.documentElement.dataset.phase === p, phase, { timeout });

/** What a child can see that says what to do: captions, the hand, anything glowing. */
const visible = (page) =>
  page.evaluate(() => {
    const shown = (e) => {
      if (e.getClientRects().length === 0) return false;
      for (let x = e; x; x = x.parentElement) {
        const cs = getComputedStyle(x);
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) return false;
      }
      return true;
    };
    const describe = (e) => {
      const t = e.closest('[data-tap]');
      if (!t) return e.className.baseVal ?? String(e.className);
      return [t.getAttribute('data-tap'), t.getAttribute('data-player'), t.getAttribute('data-correct') === 'true' ? 'right' : ''].filter(Boolean).join(':');
    };
    const captions = [...document.querySelectorAll('.rh-caption')].filter(shown).map((e) => e.textContent.trim()).filter(Boolean);
    const cards = [...document.querySelectorAll('[class*="hud-card"], [class*="rh-card"]')]
      .filter(shown)
      .map((e) => e.textContent.trim())
      .filter(Boolean);
    const hand = [...document.querySelectorAll('.rh-hand')].some(shown);
    const glow = [...new Set([...document.querySelectorAll('.rh-glow, .is-hint')].filter(shown).map(describe))];
    const wrong = document.querySelectorAll('.is-wrong').length;
    const go = Object.fromEntries([...document.querySelectorAll('[data-tap="go"]')].map((b) => [b.getAttribute('data-player'), b.getAttribute('data-state')]));
    return { captions: [...new Set(captions)], cards: [...new Set(cards)].slice(0, 3), hand, glow, wrong, go };
  });

/* ---------- the run ---------- */

const manifest = [];

async function newPage(browser, viewport = { width: W, height: H }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { context, page, errors };
}

async function go(page, query) {
  await page.goto(BASE + query);
  await page.waitForFunction(() => !!document.documentElement.dataset.phase, null, { timeout: 15_000 });
}

function shooter(page, group) {
  return async (name, note = '') => {
    const file = `${name}.png`;
    await page.screenshot({ path: resolve(OUT, file) });
    const h = await hooks(page);
    const v = await visible(page);
    manifest.push({ file, group, note, phase: h.phase, turn: h.turn, pos: h.pos, stars: h.stars, ...v });
    console.log(file.padEnd(36), h.phase.padEnd(12), JSON.stringify(v.captions), v.hand ? 'hand' : '', v.glow.join(','));
  };
}

const stepOf = (page) =>
  page.evaluate(() => {
    const r = document.querySelector('.act-root');
    return { step: Number(r?.dataset.step ?? 0), steps: Number(r?.dataset.steps ?? 0), id: r?.dataset.stepId ?? '', state: document.querySelector('.act-scene')?.dataset.state ?? '' };
  });

/**
 * Shoot a stop: as it opens, left alone until the hint, then played through at
 * real speed with a picture of up to three later steps and of the ending.
 */
async function shootActivity(page, shot, prefix, { wrongFirst = false } = {}) {
  await waitPhase(page, 'activity');
  const id = await page.evaluate(() => document.querySelector('[data-activity]')?.getAttribute('data-activity'));
  shotActs.add(id);
  const t0 = Date.now();
  const at = async (ms) => page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
  const still = async () => (await hooks(page)).phase === 'activity';
  // The fix-it visitor rolls in first.
  if (id.startsWith('fix-it')) await page.waitForFunction(() => document.querySelector('.act-root')?.dataset.step, null, { timeout: 15_000 });
  const lead = Date.now() - t0;
  await at(lead + 1300);
  await shot(`${prefix}-${id}-1-start`, `${id}: as it opens`);
  if (wrongFirst) {
    for (let i = 0; i < 12 && !(await page.$('[data-activity] [data-tap="choice"].is-wrong')); i++) {
      if (i % 3 === 0) await tap(page, '[data-activity] [data-tap="choice"][data-correct="false"]:not(.is-wrong)');
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(400);
    await shot(`${prefix}-${id}-2-wrong`, `${id}: after one wrong tap (wobbled and faded)`);
  } else {
    await at(lead + 10_400);
    if (await still()) await shot(`${prefix}-${id}-2-hint`, `${id}: left alone for 10 s, the hint`);
  }
  // The rest is played, a tap at a time.
  const { steps } = await stepOf(page);
  const wanted = steps > 4 ? [2, Math.ceil((steps + 2) / 2), steps] : steps > 1 ? Array.from({ length: steps - 1 }, (_, i) => i + 2) : [];
  let seen = (await stepOf(page)).step;
  let n = 3;
  for (const start = Date.now(); Date.now() - start < 180_000; ) {
    if (!(await still())) break;
    const now = await stepOf(page);
    if (now.state === 'celebrate') {
      await page.waitForTimeout(500);
      await shot(`${prefix}-${id}-9-end`, `${id}: the ending`);
      break;
    }
    if (now.step > seen) {
      seen = now.step;
      if (wanted.includes(seen)) {
        await page.waitForTimeout(1500);
        if (await still()) await shot(`${prefix}-${id}-${n}-${now.id.replace(/[^a-z0-9]+/gi, '')}`, `${id}: step ${seen}, ${now.id}`);
        n += 1;
      }
    }
    await act(page);
    await page.waitForTimeout(450);
  }
  await releaseAll(page);
  await page.waitForFunction(() => document.documentElement.dataset.phase !== 'activity', null, { timeout: 90_000 });
  return id;
}

/** Fast-forward a saved trip with ?fast=1 until pred holds, then reload it at real speed. */
async function fastThenSlow(page, q, pred) {
  await go(page, `?fast=1&${q}`);
  await playUntil(page, pred, { every: 80 });
  await page.waitForTimeout(400); // let the save land
  await go(page, `?${q}`);
}

async function mainTrip(browser) {
  const q = 'seed=1&style=mixed&day=weekday';
  const { context, page, errors } = await newPage(browser);
  const shot = shooter(page, 'trip');
  await go(page, `?fresh=1&${q}`);
  await page.waitForTimeout(1200);
  await shot('01-title-first-run', 'first run, title caption');
  await page.waitForTimeout(2200);
  await shot('02-title-hand', 'the hand shows the picture of both');
  await tap(page, '[data-tap="who"][data-who="p1"]');
  await page.waitForTimeout(1400);
  await tap(page, '[data-tap="place"].rh-glow');
  await page.waitForTimeout(1400);
  await shot('02b-title-one-player', 'one player: one belt, and the way back');
  await tap(page, '[data-tap="map-back"]');
  await page.waitForTimeout(1000);
  await tap(page, '[data-tap="who-back"]');
  await page.waitForTimeout(1000);
  await tap(page, '[data-tap="who"][data-who="both"]');
  await page.waitForTimeout(1600);
  await shot('02c-map', 'where to: one place glows, two are still under clouds');
  await tap(page, '[data-tap="place"].rh-glow');
  await page.waitForTimeout(1400);
  await tap(page, '[data-tap="go"][data-player="p2"]');
  await page.waitForTimeout(1200);
  await page.waitForTimeout(4600);
  await shot('03-ride-picker-hand', 'picker left alone ~6 s: the hand taps a ride');
  await tap(page, '[data-tap="ride-choice"][data-player="p2"]', { nth: 1 });
  await page.waitForTimeout(2400);
  await shot('04-title-one-buckled', 'one buckled, waiting for the other');
  await tap(page, '[data-tap="go"][data-player="p1"]');
  await page.waitForTimeout(900);
  await tap(page, '[data-tap="ride-choice"][data-player="p1"]', { nth: 0 });
  await waitPhase(page, 'announce');
  await page.waitForTimeout(1400);
  await shot('06-announce-starts', '"x starts today" card');
  await page.waitForTimeout(2600);
  await page.waitForTimeout(2600);
  await shot('08-announce-off-we-go', 'off we go caption');
  await waitPhase(page, 'awaitGo');
  await page.waitForTimeout(2600);
  await shot('09-await-go', 'first turn: GO glows, hand shows it');
  await page.waitForTimeout(7400);
  await shot('10-await-go-reminder', '10 s with no tap: the reminder');
  await tap(page, '[data-tap="menu"]');
  await page.waitForTimeout(1200);
  await shot('10b-menu', 'the menu of a trip, opened with the pause button');
  await tap(page, '[data-tap="menu-again"]');
  await page.waitForTimeout(1200);
  await shot('10c-menu-sure', 'start again asks once more');
  await tap(page, '[data-tap="menu-keep"]');
  await page.waitForTimeout(600);
  await tap(page, `[data-tap="go"][data-player="${(await hooks(page)).turn}"]`);
  await waitPhase(page, 'rolling');
  await page.waitForTimeout(1400);
  await shot('11-rolling', 'the roll grows on the button');
  await waitPhase(page, 'awaitHop');
  await page.waitForTimeout(1300);
  await shot('12-await-hop', 'tap your half to hop');
  await tapHalf(page);
  await page.waitForTimeout(800);
  await shot('13-hop-count', 'the convoy hops, the count pops');
  // The rest of this roll left alone: the hop is taken by itself after 5 s.
  await waitPhase(page, 'awaitHop').catch(() => undefined);
  await page.waitForTimeout(4400);
  await playUntil(page, (h) => h.phase === 'turnPass' || (h.phase === 'awaitGo' && h.turn === 'p1'));
  await playUntil(page, (h) => h.phase === 'awaitGo' && h.turn === 'p1');
  await page.waitForTimeout(400);
  await tap(page, '[data-tap="go"][data-player="p1"]');
  await waitPhase(page, 'awaitHop');
  await page.waitForTimeout(1500);
  await shot('15-await-hop-p1', 'player one: roll shown as two groups');
  await playUntil(page, (h) => h.phase === 'starAnnounce');
  await page.waitForTimeout(700);
  await page.waitForTimeout(1700);
  await shot('17-star-announce', 'whose star card');
  await shootActivity(page, shot, '30');
  await waitPhase(page, 'starAward');
  await page.waitForTimeout(900);
  await page.waitForTimeout(1200);
  await shot('19-star-earned', 'star landed, caption');

  // Stars two to six: fast-forward to each stop, shoot the activity at real speed.
  for (let n = 1; n <= 5; n++) {
    await fastThenSlow(page, q, (h) => h.phase === 'starAnnounce' && h.stars === String(n));
    await shootActivity(page, shot, String(30 + n), { wrongFirst: false });
    if (n === 4) {
      await playUntil(page, (h) => h.phase === 'turnPass' || h.phase === 'awaitGo', { every: 60 });
      await page.waitForTimeout(300);
      await shot('20-almost-home', 'after the fifth star: almost home');
    }
    if (n === 2) {
      await playUntil(page, (h) => h.phase === 'awaitGo', { every: 300 });
      await page.waitForTimeout(2600);
      await shot('21-golden-hour-go', 'golden hour, a later turn: hand comes later');
    }
  }
  // Last stretch to home, then the arrival at real speed.
  await fastThenSlow(page, q, async (h) => {
    if (h.stars !== '6' || h.phase !== 'awaitGo') return false;
    const s = await page.evaluate(() => window.__rh.getState());
    return s.trip.spaces - s.pos <= 3;
  });
  await page.waitForTimeout(1600);
  await shot('22-dusk-go', 'warm dusk, last turn');
  await playUntil(page, (h) => h.phase === 'arriveGarage', { every: 300 });
  await page.waitForTimeout(4200);
  await shot('40-arrive-garage-wait', 'player two: tap to park (button shows a house)');
  await tap(page, '[data-tap="go"][data-player="p2"]');
  await page.waitForTimeout(4000);
  await waitPhase(page, 'arriveStable');
  await page.waitForTimeout(3000);
  await shot('42-arrive-stable-wait', 'player one: tap to walk to the stable');
  await tap(page, '[data-tap="go"][data-player="p1"]');
  await page.waitForTimeout(3500);
  await waitPhase(page, 'arriveStars');
  await page.waitForTimeout(2200);
  await shot('44-arrive-stars', 'the stars settle over the roof');
  await page.waitForTimeout(2600);
  await shot('45-home-together', 'home together, high five');
  await waitPhase(page, 'keepsake');
  await page.waitForTimeout(1500);
  await shot('46-treehouse-pick', 'the treehouse: pick a piece');
  for (const [step, name] of [[2, 'fix'], [3, 'paint'], [4, 'light']]) {
    for (let i = 0; i < 200 && (await stepOf(page)).step < step; i++) {
      await act(page);
      await page.waitForTimeout(350);
    }
    await page.waitForTimeout(1500);
    await shot(`46-treehouse-${name}`, `the treehouse: ${name}`);
  }
  await playUntil(page, (h) => h.phase === 'rest', { every: 300, timeout: 120_000 });
  await page.waitForTimeout(3500);
  await shot('48-rest', 'all done, see you next time');
  await page.waitForSelector('[data-tap="play-again"]');
  await page.waitForTimeout(1200);
  await shot('48b-rest-play-again', 'on to another place, here again, or a change of players; a new place comes out of its clouds');
  await tap(page, '[data-tap="play-change"]');
  await waitPhase(page, 'title');
  // With a limit of one trip a sitting, another trip at fast speed ends with the resting road.
  await page.evaluate(() => localStorage.setItem('roadhome.v1.settings', JSON.stringify({ tripsPerSitting: 1 })));
  await go(page, `?fast=1&${q}`);
  await playUntil(page, (h) => h.phase === 'title' && h.resting === 'true', { every: 80, timeout: 240_000 });
  await go(page, `?${q}`);
  await page.waitForTimeout(2500);
  await shot('49-resting-road', 'trips for this sitting used: the sleeping road');
  if (errors.length) console.log('page errors:', errors);
  await context.close();
}

/** Every stop the main trip did not open: trips through every place until each def on disk has been shot. */
async function activityTrips(browser, done) {
  const defs = readdirSync(resolve(ROOT, 'src/activities/defs')).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));
  const left = new Set(defs.filter((id) => !done.has(id) && (IDS.length === 0 || IDS.includes(id))));
  for (let seed = 1; left.size > 0 && seed <= 120; seed += 1) {
    const { context, page, errors } = await newPage(browser);
    const shot = shooter(page, 'activity');
    const q = `seed=${seed}&style=${seed % 3 === 0 ? 'school' : seed > 20 ? 'cozy' : 'mixed'}&day=weekday`;
    await startIn(page, q, PLACES[seed % PLACES.length]);
    const stars = await page.evaluate(() => window.__rh.getState().trip.stars.map((s) => s.activityId));
    for (const [n, id] of stars.entries()) {
      if (!left.has(id)) continue;
      await fastThenSlow(page, q, (h) => h.phase === 'starAnnounce' && h.stars === String(n));
      await shootActivity(page, shot, `5${seed}`);
      left.delete(id);
    }
    if (errors.length) console.log('page errors:', errors);
    await context.close();
  }
  if (left.size) console.log('never opened:', [...left].join(', '));
}

const PLACES = ['valley', 'farm', 'seaside', 'snow', 'city'];

/** A fresh device that has finished two trips (so every place is open), on the road through `place`, at ?fast=1. */
async function startIn(page, q, place) {
  await go(page, `?fresh=1&fast=1&${q}`);
  await page.evaluate(() => localStorage.setItem('roadhome.v1.progress', JSON.stringify({ tripsCompleted: 2 })));
  await go(page, `?fast=1&${q}`);
  for (let i = 0; i < 200 && (await hooks(page)).phase === 'title'; i += 1) {
    if (await page.$('[data-tap="place"]')) await tap(page, `[data-tap="place"][data-place="${place}"]`);
    else await act(page);
    await page.waitForTimeout(150);
  }
}

/** The road through each place in the afternoon, at golden hour, at dusk, and home. */
async function placeTrips(browser) {
  for (const place of PLACES) {
    const { context, page, errors } = await newPage(browser);
    const shot = shooter(page, 'place');
    const q = 'seed=4&style=mixed&day=weekday';
    await startIn(page, q, place);
    for (const [stars, when] of [['0', '1-day'], ['3', '2-golden'], ['6', '3-dusk']]) {
      await playUntil(page, (h) => h.phase === 'awaitGo' && h.stars === stars, { every: 80 });
      await page.waitForTimeout(700);
      await shot(`03-${place}-${when}`, `${place}, ${when.slice(2)}`);
    }
    await playUntil(page, (h) => h.phase === 'arriveStable', { every: 80 });
    await shot(`03-${place}-4-home`, `${place}: the same house`);
    if (errors.length) console.log('page errors:', errors);
    await context.close();
  }
}

async function portraitShot(browser) {
  const { context, page } = await newPage(browser, { width: 390, height: 844 });
  await go(page, '?fresh=1&seed=4&style=mixed&day=weekday');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: resolve(OUT, '90-portrait.png') });
  manifest.push({ file: '90-portrait.png', group: 'portrait', note: 'phone held upright', ...(await visible(page)) });
  console.log('90-portrait.png');
  await context.close();
}

mkdirSync(OUT, { recursive: true });
// A full run starts clean; a partial run (--only) replaces just its own screens.
const FULL = ['main', 'places', 'acts', 'portrait'].every((g) => ONLY.includes(g));
if (FULL) for (const f of readdirSync(OUT)) if (f.endsWith('.png')) rmSync(resolve(OUT, f));
const previous = !FULL && existsSync(resolve(OUT, 'screens.json')) ? JSON.parse(readFileSync(resolve(OUT, 'screens.json'), 'utf8')) : [];
await startServer();
const browser = await webkit.launch();
try {
  if (ONLY.includes('main')) await mainTrip(browser);
  if (ONLY.includes('places')) await placeTrips(browser);
  if (ONLY.includes('acts')) await activityTrips(browser, shotActs);
  if (ONLY.includes('portrait')) await portraitShot(browser);
} finally {
  await browser.close();
  stopServer();
  const fresh = new Set(manifest.map((m) => m.file));
  const all = [...previous.filter((m) => !fresh.has(m.file)), ...manifest].sort((a, b) => a.file.localeCompare(b.file));
  writeFileSync(resolve(OUT, 'screens.json'), JSON.stringify(all, null, 1) + '\n');
}
