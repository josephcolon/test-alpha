// The very first start with real fingers in real time: PORT=6124 node tests/first.mjs [out dir for pictures]
// A finger goes where the small hand draws. Then everything else is taken by plain taps on the pictures.
import { chromium } from 'playwright';

const out = process.argv[2] ?? '', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
for (const [w, h, label, heroes] of [[844, 390, 'play as the truck', ['truck']], [667, 375, 'play together', ['truck', 'unicorn']]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await ctx.newPage(), errors = [], pts = {};
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?q=0.4&seed=3`);
  await p.waitForFunction(() => window.__island);
  await p.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(p), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: Object.entries(pts).map(([id, [x, y]]) => ({ id: +id, x, y })) });
  await p.locator(`[data-tap="${label}"]`).tap();
  await p.waitForFunction(() => __island.toys.welcome.on);
  const t0 = await p.evaluate(() => __island.island.time), all = await p.evaluate(() => __island.toys.welcome.left);
  let first = 0, down = 0, end = null;
  for (let i = 0; i < 260; i++) {
    const s = await p.evaluate((list) => {
      const I = __island, is = I.island;
      return { ...I.toys.welcome, t: is.time, to: list.map((v) => { const k = v === 'truck' ? 0 : 1, f = is.ui.faceAt[k], g = is.ui.guideTo[v]; return [f.x + g.x, f.y + g.y + 26, g.x, g.y]; }) };
    }, heroes);
    if (!first && s.left < all) first = s.t - t0;
    if (s.over || s.left === 0) { end = s.t - t0; break; }
    // Whoever has all of its stars rests its finger, as the hand is gone, too.
    s.to.forEach(([x, y, gx, gy], k) => {
      const l = Math.hypot(gx, gy) || 1;
      if (!s[heroes[k]]) delete pts[k + 1];
      // With two players a finger that slides is a little stick on its own half: the way it is pulled counts.
      else if (heroes.length > 1) pts[k + 1] = [w * (k ? 0.25 : 0.75) + (gx / l) * 54 * (down ? 1 : 0), h * 0.5 + (gy / l) * 54 * (down ? 1 : 0)];
      else pts[k + 1] = [Math.max(6, Math.min(w - 6, x)), Math.max(6, Math.min(h - 6, y))];
    });
    const n = Object.keys(pts).length;
    await send(n < down ? 'touchEnd' : down ? 'touchMove' : 'touchStart');
    down = n;
    await p.waitForTimeout(120);
  }
  for (const k of Object.keys(pts)) delete pts[k];
  await send('touchEnd');
  ok(`${label}: the first star in a few seconds of play`, first > 0 && first < 8, first.toFixed(1));
  ok(`${label}: all of them, by following the hand`, end !== null && end < 60, end?.toFixed(1) ?? 'never');
  await p.waitForTimeout(2500);
  ok(`${label}: it never comes again`, await p.evaluate(() => __island.island.global.get('begun', false)));

  // ---- Now only taps on whatever picture floats there ----
  const before = await p.evaluate(() => __island.island.wishes.list.filter((v) => v.granted).length);
  for (let i = 0; i < 22; i++) {
    const at = await p.evaluate((k) => { const l = __island.island.ui.bubbles.filter((v) => v.vis); const q = l[k % Math.max(1, l.length)]; return q && [q.px, q.py - 30]; }, i >> 2);
    if (at && at[0] > 4 && at[1] > 4 && at[0] < w - 4 && at[1] < h - 4) await p.touchscreen.tap(at[0], at[1]);
    await p.waitForTimeout(1500);
    if (out && i % 7 === 3) await p.screenshot({ path: `${out}/play-${heroes.length}-${i}.png` });
  }
  const after = await p.evaluate(() => ({ n: __island.island.wishes.list.filter((v) => v.granted).length, bloom: __island.island.grow.state?.() ?? null, broken: __island.broken }));
  ok(`${label}: tapping pictures grants wishes`, after.n > before, { before, ...after });
  ok(`${label}: no errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
