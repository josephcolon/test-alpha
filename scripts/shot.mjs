#!/usr/bin/env node
/**
 * Screenshot helper for development and audits.
 *   node scripts/shot.mjs --url <http url | file path> --out shot.png
 *        [--w 844 --h 390 --dpr 2 --wait 400 --browser webkit|chromium]
 *        [--tap "x,y;x,y"] [--eval "js to run before the shot"] [--full]
 * Taps are in CSS px and are sent as touches, 250 ms apart.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, webkit } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const has = (name) => args.includes(`--${name}`);

const target = opt('url', null);
if (!target) {
  console.error('usage: node scripts/shot.mjs --url <url|file> --out <png> [--w 844 --h 390 --dpr 2 --wait 400]');
  process.exit(2);
}
const url = /^https?:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const out = resolve(opt('out', 'shot.png'));
const width = Number(opt('w', 844));
const height = Number(opt('h', 390));
const dpr = Number(opt('dpr', 2));
const wait = Number(opt('wait', 400));
const engine = opt('browser', 'webkit') === 'chromium' ? chromium : webkit;

const browser = await engine.launch();
try {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    hasTouch: true,
    isMobile: engine === chromium,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(wait);
  const taps = opt('tap', '');
  for (const pair of taps.split(';').filter(Boolean)) {
    const [x, y] = pair.split(',').map(Number);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(250);
  }
  const js = opt('eval', '');
  if (js) {
    await page.evaluate(js);
    await page.waitForTimeout(wait);
  }
  await page.screenshot({ path: out, fullPage: has('full') });
  console.log(`saved ${out} (${width}x${height} @${dpr}x)`);
  if (errors.length) console.log(`page errors:\n- ${errors.slice(0, 10).join('\n- ')}`);
} finally {
  await browser.close();
}
