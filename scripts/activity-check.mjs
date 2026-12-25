#!/usr/bin/env node
/**
 * Plays one activity in the dev harness in several ways and reports.
 *   RH_PORT=5611 npx vite --config dev/vite.lane.ts            (your own quiet server)
 *   node scripts/activity-check.mjs --port 5611 --id reference
 *        [--modes tap,any,idle,mash,drag,pause,helper,solo,swap,one] [--seeds 1,2] [--level 1 or 1,3,5] [--trips 0]
 *        [--w 667 --h 375]
 *   --id takes several ids (a,b), or "all": every def in src/activities/defs, so a new game needs no entry here.
 *        [--slow] real speed (default ?fast=1)   [--shots dir] a picture at every step
 *
 *   tap     a child who taps the right thing         idle   nobody touches anything
 *   any     a child who taps now this right thing and now that one, not always the first
 *   mash    several fingers everywhere (Chromium)    drag   turns, slides and drags where it can
 *   pause   the page is hidden in the middle         helper the waiting player taps all the time
 *   solo    a solo ride: the corner character is not a button (a game done together: both riders in turn)
 *   one     a game done together where only one side is ever touched: it finishes all the same (others skip it)
 *   swap    player one sits on the right
 * Every run must finish by itself, log no errors and keep every target at
 * least 80 units big, 18 apart and 24 above the bottom edge.
 */
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const port = opt('port', process.env.RH_PORT ?? '5173');
const DEFS = join(dirname(fileURLToPath(import.meta.url)), '../src/activities/defs');
/** id -> track, read from the defs themselves. */
const tracks = new Map(
  readdirSync(DEFS).filter((f) => f.endsWith('.ts')).map((f) => {
    const src = readFileSync(join(DEFS, f), 'utf8');
    const own = src.slice(Math.max(0, src.indexOf('ActivityDef = {')));
    return [/\bid:\s*'([^']+)'/.exec(own)?.[1], /\btrack:\s*'([^']+)'/.exec(own)?.[1]];
  }),
);
const asked = opt('id', 'reference');
const ids = asked === 'all' ? [...tracks.keys()].filter((i) => i !== 'breath').sort() : asked.split(',');
for (const i of ids) if (i !== 'reference' && !tracks.has(i)) throw new Error(`no activity called ${i}`);
const modes = opt('modes', 'tap,any,idle,mash,drag,pause,helper,solo,swap,one').split(',');
const levels = String(opt('level', '1')).split(',');
const trips = opt('trips', '0');
const seeds = opt('seeds', '1,2').split(',');
const [W, H] = [Number(opt('w', 844)), Number(opt('h', 390))];
const slow = args.includes('--slow');
const shots = opt('shots', '');
if (shots) mkdirSync(shots, { recursive: true });

/** One touch event sequence on the first live match, through real hit testing. */
const act = (page, selector, how, turn = 0) =>
  page.evaluate(
    async ({ selector, how, turn }) => {
      const els = [...document.querySelectorAll(selector)].filter((e) => getComputedStyle(e).pointerEvents !== 'none' && e.getClientRects().length);
      const e = els[turn % els.length];
      if (!e) return 'missing';
      const r = e.getBoundingClientRect();
      const c = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const hit = document.elementFromPoint(c.x, c.y);
      if (!hit || !(hit === e || e.contains(hit))) return `covered by ${hit?.getAttribute('class')}`;
      const fire = (type, x, y) => hit.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'touch', isPrimary: true, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
      const frame = () => new Promise((ok) => requestAnimationFrame(ok));
      if (how === 'drag' && e.dataset.tap === 'tool') {
        fire('pointerdown', c.x + r.width * 0.3, c.y);
        for (let a = 0; a <= 400; a += 20) {
          const t = (a * Math.PI) / 180;
          fire('pointermove', c.x + Math.cos(t) * r.width * 0.3, c.y + Math.sin(t) * Math.min(r.width, r.height) * 0.3);
          await frame();
        }
        fire('pointerup', c.x, c.y);
      } else if (how === 'drag' && e.dataset.tap === 'part') {
        // Let go far from its place: it must go there by itself.
        fire('pointerdown', c.x, c.y);
        for (let k = 0; k <= 8; k += 1) {
          fire('pointermove', c.x + k * 2, c.y - (k * innerHeight) / 13);
          await frame();
        }
        fire('pointerup', c.x + 16, c.y - (innerHeight * 8) / 13);
      } else {
        fire('pointerdown', c.x, c.y);
        fire('pointerup', c.x, c.y);
      }
      return 'ok';
    },
    { selector, how, turn },
  );

const LIVE = ':not([data-done="true"]):not([data-used="true"]):not(.is-wrong)';
const ORDER = [`[data-tap="choice"][data-correct="true"]${LIVE}`, `[data-tap="tool"]${LIVE}`, `[data-tap="part"]${LIVE}`, '[data-tap="region"][data-filled="false"]', `[data-tap="done"]${LIVE}`];

const layout = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('.act-root'); // the first root is the whole field
    if (root.getAnimations().length) return []; // the scene is still opening; it is measured as soon as it stands
    const f = root.getBoundingClientRect();
    const u = f.width / 694;
    // Laid-out boxes, without the scale of a press or an entrance.
    const boxes = [...document.querySelectorAll('[data-activity] [data-tap]')]
      .filter((e) => getComputedStyle(e).pointerEvents !== 'none' && !e.getAnimations({ subtree: false }).length)
      .map((e) => ({ n: `${e.dataset.tap}@${Math.round((e.getBoundingClientRect().left - f.left) / u)}`, x: (e.getBoundingClientRect().left - f.left) / u, y: (e.getBoundingClientRect().top - f.top) / u, w: e.getBoundingClientRect().width / u, h: e.getBoundingClientRect().height / u }));
    const out = [];
    boxes.forEach((a, i) => {
      if (a.w < 79.5 || a.h < 79.5) out.push(`${a.n} is ${a.w.toFixed(0)}x${a.h.toFixed(0)}`);
      if (a.y + a.h > 366.6) out.push(`${a.n} reaches y ${(a.y + a.h).toFixed(0)}`);
      for (const b of boxes.slice(i + 1)) {
        const dx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w);
        const dy = Math.max(a.y - b.y - b.h, b.y - a.y - a.h);
        if (Math.max(dx, dy) < 17.4) out.push(`${a.n} and ${b.n} are ${Math.max(dx, dy).toFixed(0)} apart`);
      }
    });
    return out;
  });

let failed = 0;
for (const id of ids) for (const level of levels) for (const mode of modes) {
  const together = tracks.get(id) === 'both';
  if (mode === 'one' && !together) continue;
  const browser = await (mode === 'mash' ? chromium : webkit).launch();
  for (const seed of seeds) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5, hasTouch: true });
    const page = await context.newPage();
    const problems = new Set();
    page.on('pageerror', (e) => problems.add(`error: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.add(`console: ${m.text()}`));
    const fast = !slow && mode !== 'drag';
    await page.goto(`http://127.0.0.1:${port}/road-home/dev/activity.html?id=${id}&seed=${seed}${fast ? '&fast=1' : ''}${mode === 'solo' ? `&solo=${together ? (seeds.indexOf(seed) % 2 ? 'p1' : 'p2') : tracks.get(id) === 'p1' ? 'p1' : 'p2'}` : ''}${mode === 'swap' ? '&swap=1' : ''}&level=${level}&trips=${trips}`);
    await page.waitForSelector('.act-root');
    const t0 = Date.now();
    const cdp = mode === 'mash' ? await context.newCDPSession(page) : null;
    let result = null;
    let lastStep = '';
    let shot = 0;
    let steps = '';
    let hidden = false;
    for (let k = 0; Date.now() - t0 < 240_000; k += 1) {
      const d = await page.evaluate(() => {
        const r = document.querySelector('.act-root');
        return { result: document.documentElement.dataset.result, step: r?.dataset.stepId ?? '', open: document.querySelector('.act-scene')?.dataset.state, progress: r?.dataset.progress, helps: r?.dataset.helps ?? '0', helper: !!document.querySelector('[data-tap="helper"]') };
      });
      if (d.result) {
        result = d.result;
        break;
      }
      steps = `${d.progress ?? 0} steps, ${d.helps} helps`;
      if (mode === 'solo' && d.helper) problems.add('a helper button on a solo ride');
      if (d.step !== lastStep || k === 0) {
        lastStep = d.step;
        if (shots) {
          await page.waitForTimeout(slow ? 700 : 150);
          await page.screenshot({ path: join(shots, `${id}-${mode}-${level}-${seed}-${shot++}-${d.step || 'play'}.png`) });
        }
      }
      if (d.open === 'play' && mode !== 'mash') for (const p of await layout(page).catch(() => [])) problems.add(p);
      if (mode === 'mash') {
        const touchPoints = Array.from({ length: 5 }, (_, i) => ({ x: Math.random() * W, y: H * 0.28 + Math.random() * H * 0.7, id: i }));
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints.map((t) => ({ ...t, x: t.x + 15, y: t.y - 12 })) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(20);
        continue;
      }
      if (mode === 'pause' && !hidden && Number(d.progress) >= 2) {
        hidden = true;
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.waitForTimeout(1200);
        await page.evaluate(() => {
          delete document.hidden;
          delete document.visibilityState;
          document.dispatchEvent(new Event('visibilitychange'));
        });
      }
      if (mode === 'helper') await act(page, '[data-tap="helper"]', 'tap');
      if (mode !== 'idle') {
        // Side by side, the two halves are worked in turn, or only one of them.
        const halves = await page.evaluate(() => document.querySelectorAll('.act-side').length);
        const half = halves === 2 && mode !== 'solo' ? `.act-side[data-player="${mode === 'one' || k % 2 ? 'p2' : 'p1'}"] ` : '';
        for (const s of ORDER) {
          const r = await act(page, half + s, mode === 'drag' && k % 4 < 2 ? 'drag' : 'tap', mode === 'any' ? k * 5 + Number(seed) : 0);
          if (r === 'missing') continue;
          if (r !== 'ok' && d.open === 'play') problems.add(`${s.slice(0, 22)} ${r}`);
          break;
        }
      }
      await page.waitForTimeout(slow ? 600 : 60);
    }
    if (!result) {
      problems.add('did not finish');
      if (shots) await page.screenshot({ path: join(shots, `${id}-${mode}-${level}-${seed}-stuck.png`) });
    }
    if (problems.size) failed += 1;
    console.log(`${problems.size ? 'FAIL' : 'ok  '} ${id} level ${level} ${mode} seed ${seed}: ${((Date.now() - t0) / 1000).toFixed(1)} s, ${steps}, ${(result ?? '').slice(0, 90)}`);
    for (const p of problems) console.log(`       ${p}`);
    await context.close();
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
