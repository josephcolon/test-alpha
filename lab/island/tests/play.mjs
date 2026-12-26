// Plays the way a person does: real touches, real time, from the title, nobody is ever placed. node tests/play.mjs <truck|unicorn|two> [outDir]
import { chromium } from 'playwright';
const who = process.argv[2] ?? 'truck', out = process.argv[3], b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); let bad = 0; const ok = (n, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', `${who}: ${n}`, note); };
p.on('pageerror', (e) => ok('no errors', false, e.message)); await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=seaside&nosave&q=0.5&seed=3`); await p.waitForFunction(() => window.__island); await p.waitForTimeout(1500);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const c = await p.evaluate((w) => { const e = document.querySelector('.card.' + (w === 'two' ? 'both' : w)).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }, who); await p.touchscreen.tap(...c); await p.waitForTimeout(3000);
for (const h of who === 'two' ? ['truck', 'unicorn'] : [who]) {
  const at = () => p.evaluate((h) => { const H = __island.island.heroes[h].pos; return [+H.x.toFixed(1), +H.z.toFixed(1)]; }, h);
  // A thumb: down in one's own half, slid towards the lighthouse, a little wobbly, let go now and then.
  const drive = async (tx, tz, sec) => { const t0 = Date.now(); let q = await at(); const cx = who === 'two' ? (h === 'truck' ? 500 : 160) : 333, cy = 190, trail = [q]; while (Date.now() - t0 < sec * 1000 && Math.hypot(q[0] - tx, q[1] - tz) > 3.5) { await touch('touchStart', cx, cy); for (let k = 0; k < 18; k++) { const d = Math.hypot(tx - q[0], tz - q[1]) || 1, r = who === 'two' ? 50 : 150; await touch('touchMove', cx + ((tx - q[0]) / d) * r + Math.sin(k) * 6, cy + ((tz - q[1]) / d) * r * 0.7 + Math.cos(k * 1.7) * 6); await p.waitForTimeout(110); q = await at(); if (Math.hypot(q[0] - tx, q[1] - tz) < 3.5) break; } await touch('touchEnd'); trail.push(q); } return { q, sec: (Date.now() - t0) / 1000, trail: trail.join(' > ') }; };
  let r = await drive(34, -4.4, 40); ok(`${h} drives from the start over the bridge`, r.q[0] > 29, `${r.sec.toFixed(1)} s: ${r.trail}`); if (out) await p.screenshot({ path: `${out}/live-${who}-${h}.png` });
  r = await drive(2, 1, 40); ok(`${h} drives home again`, r.q[0] < 6, `${r.sec.toFixed(1)} s: ${r.trail}`);
}
await b.close(); process.exit(bad ? 1 : 0);
