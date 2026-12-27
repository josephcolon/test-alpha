// A small child presses what glows and does not let go. Finger down on the arrow at the edge, and held: the hero has to set off,
// and has to go on following that same finger afterwards. A short tap on it walks all the way there.
//   PORT=6103 node tests/hold.mjs
import { chromium } from 'playwright';

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, fine, note = '') => { if (!fine) bad++; console.log(fine ? 'ok  ' : 'FAIL', name, note); };
for (const [title, who] of [['play as the truck', 'truck'], ['play as the unicorn', 'unicorn'], ['play together', 'truck']]) {
  const ctx = await b.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=seaside&q=0.4&seed=4`);
  await p.waitForFunction(() => window.__island);
  await p.waitForTimeout(700);
  await p.locator(`[data-tap="${title}"]`).tap();
  // Far from the first place, so that the arrow at the edge is there.
  await p.evaluate((w) => __island.island.heroes[w].put(-30, 3, 0), who);
  // At the edge there is the arrow, or, where both would lie side by side, the go button alone. The same is promised for either.
  const arrow = p.locator(`.way-edge.${who}.on, .act.${who}.on.goes`).first();
  await arrow.waitFor({ timeout: 8000 });
  await p.waitForTimeout(900);
  const at = () => p.evaluate((w) => { const { x, z } = __island.island.heroes[w].pos; return [x, z]; }, who), gone = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id: 1, x, y }] });
  const box = await arrow.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, from = await at();
  await touch('touchStart', x, y);
  await p.waitForTimeout(1500);
  const held = await at();
  ok(`${title}: held on the arrow, the hero sets off`, gone(from, held) > 3, gone(from, held).toFixed(1));
  // The same finger slides back across the glass: it leads now.
  for (let i = 1; i <= 8; i++) { await touch('touchMove', x + (120 - x) * (i / 8), y + (200 - y) * (i / 8)); await p.waitForTimeout(40); }
  const turn = await at();
  await p.waitForTimeout(1500);
  const back = await at();
  ok(`${title}: the same finger leads elsewhere`, back[0] < turn[0] - 2, `${turn.map((v) => v.toFixed(1))} > ${back.map((v) => v.toFixed(1))}`);
  await touch('touchEnd', 120, 200);
  await ctx.close();
}
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
