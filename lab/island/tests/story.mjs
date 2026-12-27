// The whole story with real taps, inside a sandboxed frame with a strict content policy and no storage:
// from the title to the lanterns, alone and together. node tests/story.mjs [chromium|webkit]
import { createServer } from 'node:http'; import { readFileSync } from 'node:fs'; import { chromium, webkit } from 'playwright';
const kind = process.argv[2] ?? 'chromium', PORT = +(process.env.STORY_PORT ?? 6013), page = readFileSync(process.env.ISLAND_OUT ? process.env.ISLAND_OUT + '/index.html' : new URL('../dist/index.html', import.meta.url)); let fail = 0; const ok = (n, v, x = '') => { if (!v) fail = 1; console.log(v ? 'ok  ' : 'FAIL', n, x); };
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'", asked = [];
const srv = createServer((q, r) => { asked.push(q.url); r.setHeader('content-type', 'text/html'); if (q.url.startsWith('/in')) { r.setHeader('content-security-policy', csp); r.end(page); } else r.end(`<body style="margin:0"><iframe sandbox="allow-scripts" src="/in?isle=seaside&q=0.5&seed=${q.url.length}" style="border:0;width:844px;height:390px"></iframe>`); }).listen(PORT, '127.0.0.1');
const b = await (kind === 'webkit' ? webkit : chromium).launch(kind === 'webkit' ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const count of [1, 2]) {
  asked.length = 0; const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }), p = await c.newPage(), bad = []; p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); });
  await p.goto(`http://127.0.0.1:${PORT}/${'x'.repeat(count)}`); const f = p.frames()[1]; await f.waitForFunction(() => window.__island); await f.evaluate(() => window.__island.app.settings.set({ way: 'never' })); /* the pictures over the friends; the guide shows one at a time */ await p.waitForTimeout(1200);
  const card = await f.evaluate((n) => { const r = document.querySelector(n === 2 ? '.card.both' : '.card.truck').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, count);
  await p.touchscreen.tap(...card); await p.waitForTimeout(800); const s0 = await f.evaluate(() => window.__island.state); ok(`${count} player(s): a touch on the card starts it`, !s0.paused && s0.players === count);
  const log = []; let day = 0, t = 0, taps = 0;
  // A visit lasts about ten minutes; begin a few minutes into it, so that this test does not.
  await f.evaluate(() => { window.__island.island.session.play = 300; });
  // Only fingers: on the wish pictures that can be seen, else somewhere on the island. Time is stepped on because drawing is slow here.
  for (let k = 0; k < 90 && day < 0.95; k++) {
    // A blind tap may have opened a workshop: out again by its back button, whose picture never moves.
    const out = await f.evaluate(() => { if (window.__island.shop.phase !== 'in') return null; const e = document.querySelector('[data-tap="bench-exit"]')?.getBoundingClientRect(); return e && e.width ? [e.x + e.width / 2, e.y + e.height / 2] : null; });
    if (out) { await p.touchscreen.tap(...out); await f.evaluate(() => window.__island.step(4)); t += 4; continue; }
    const at = await f.evaluate((k) => { const I = window.__island, is = I.island; I.draw(); const w = is.wishes.list.filter((q) => !q.granted && q.bubble?.vis); if (w.length) { const q = w[k % w.length]; return [q.bubble.px, q.bubble.py - 45, q.id]; } return [[640, 120], [200, 130], [430, 90], [700, 220], [150, 250]][k % 5]; }, k);
    await p.touchscreen.tap(at[0], at[1]); taps++; await f.evaluate((n) => window.__island.step(n), at[2] ? 9 : 4); t += at[2] ? 9 : 4;
    day = await f.evaluate(() => window.__island.state.day);
  }
  if (day < 0.95) console.log('     why', await f.evaluate(() => { const I = window.__island, is = I.island; return JSON.stringify({ play: is.session.play, day: is.day.t, goal: is.day.goalT, on: is.party.on, choosing: is.ui.choosing, trip: I.trip.phase, shop: I.shop.phase, isle: is.id, paused: I.state.paused, doors: is.doors.busy, input: is.input.on }); }));
  const r = await f.evaluate(() => { const I = window.__island; const ids = I.island.wishes.list.filter((w) => w.granted).map((w) => w.id); let seen = false; for (let i = 0; i < 120 && !seen; i++) { I.step(0.25); seen = I.island.camera.staged; } I.step(4); return { ids, seen, ...I.toys.ending, broken: I.broken, saves: I.island.save.works }; });
  ok('tapping pictures grants wishes, and evening comes by itself', r.ids.length >= 3 && day > 0.95, `${r.ids.join(' ')} after ${t} s of play, ${taps} taps`); ok('the neighbours gather, the camera looks, lanterns rise', r.came >= 1 && r.seen && r.lanterns >= 6, JSON.stringify(r));
  const before = r.lanterns; for (let i = 0; i < 4; i++) { const q = await f.evaluate((w) => { const e = document.querySelector('.act.' + w + '.on'); if (!e) return null; const a = e.getBoundingClientRect(); return [a.x + a.width / 2, a.y + a.height / 2]; }, i % 2 && count === 2 ? 'unicorn' : 'truck'); if (q) await p.touchscreen.tap(...q); await p.waitForTimeout(150); await f.evaluate(() => { window.__island.step(0.8); window.__island.draw(); }); }
  const e = await f.evaluate(() => ({ ...window.__island.toys.ending, paused: window.__island.state.paused })); ok('their buttons let lanterns go, and it stays evening', e.lanterns >= before + 4 && e.t > 0.95 && !e.paused, JSON.stringify(e));
  ok('storage refused, no script or policy errors, nothing asked of the network', !r.saves && r.broken.length === 0 && bad.length === 0 && asked.filter((u) => !/^\/(x+|in\?.*|favicon.ico)$/.test(u)).length === 0, bad.slice(0, 2).join(' | ')); await c.close();
}
await b.close(); srv.close(); process.exit(fail);
