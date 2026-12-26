// The grown-ups' page, the evening limit and coming back: PORT=6124 node tests/shell.mjs [out dir for pictures] [WxH]
import { chromium } from 'playwright';

const out = process.argv[2] ?? '', [w, h] = (process.argv[3] ?? '667x375').split('x').map(Number);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await ctx.newPage(), errors = [];
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
const URL = `http://127.0.0.1:${process.env.PORT ?? 6011}/?q=0.4&seed=5`;
const open = async () => { await p.goto(URL); await p.waitForFunction(() => window.__island); await p.waitForTimeout(400); };
const tap = (label) => p.locator(`[data-tap="${label}"]:visible`).first().tap();
const pic = async (n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
let cdp;
/** A real finger, down for so long, or until something has come of it: a slow machine also counts slowly. */
const hold = async (label, ms, until = null) => {
  const r = await p.locator(`[data-tap="${label}"]:visible`).first().boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x: r.x + r.width / 2, y: r.y + r.height / 2 }] });
  if (until) await p.waitForFunction(until, null, { timeout: 25000 }).catch(() => {});
  else await p.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(250);
};
const opened = () => p.evaluate(() => __island.app.shell.panel.isOpen);
const set = () => p.evaluate(() => ({ ...__island.app.settings.all }));

await open();
cdp = await ctx.newCDPSession(p); // only now: the first page change makes a new process
await tap('grown-ups, hold');
ok('a tap does not open the page for grown-ups', !(await opened()));
await hold('grown-ups, hold', 1200);
ok('neither does a short hold', !(await opened()));
await hold('grown-ups, hold', 0, () => __island.app.shell.panel.isOpen);
ok('three seconds do', await opened());

// ---- Every leaf fits, and every button is big enough ----
for (const leaf of ['players', 'learning', 'sound', 'evening', 'phone']) {
  await tap('grown-ups: ' + leaf);
  const r = await p.evaluate(() => {
    const page = document.querySelector('.grown .page'), box = document.querySelector('.grown .sheet').getBoundingClientRect(), small = [];
    for (const e of page.querySelectorAll('button,input,a')) { const q = e.getBoundingClientRect(); if (q.height < 43.5 || q.width < 24 || q.bottom > box.bottom + 1 || q.right > box.right + 1) small.push([e.dataset.tap ?? e.getAttribute('aria-label'), Math.round(q.width), Math.round(q.height)]); }
    return { over: page.scrollHeight - page.clientHeight, small, inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight };
  });
  ok(`the leaf "${leaf}" fits`, r.over <= 1 && r.inside && !r.small.length, r);
  await pic('panel-' + leaf.replace(' ', '-'));
}

// ---- What is set counts, and stays ----
await tap('grown-ups: players');
await p.locator('input[aria-label="Drives the truck"]').fill('  <b>mimi</b> 12 ');
await p.keyboard.press('Enter');
await tap('on the left: truck');
await tap('grown-ups: learning');
await tap('how much: a lot');
await tap('adds up to: 10');
await tap('grown-ups: sound');
await tap('music box: on');
await tap('less motion: on');
let s = await set();
ok('names are cleaned', /^[A-Za-z]{1,10}$/.test(s.names.truck), s.names);
ok('style, sums, music, motion and sides are set', s.style === 'school' && s.sums === 10 && s.music && s.calm && s.left === 'truck', s);
ok('less motion reaches the game', await p.evaluate(() => __island.island.reduced));
await tap('grown-ups: done');
ok('it closes', !(await opened()));
await open();
s = await set();
ok('all of it is still there after a reload', s.style === 'school' && s.left === 'truck' && s.calm, s.names);

// ---- Sides ----
await tap('play together');
await p.waitForTimeout(1500);
const sides = await p.evaluate(() => [document.querySelector('.act.truck').getBoundingClientRect().x, document.querySelector('.act.unicorn').getBoundingClientRect().x]);
ok('the truck has the left thumb now', sides[0] < sides[1], sides);
await pic('swapped');

// ---- They come back where they were ----
await p.evaluate(() => { const { heroes } = __island.island; heroes.truck.put(-9, -1); heroes.unicorn.put(-11, 0.4); });
await p.waitForTimeout(1200);
const was = await p.evaluate(() => { const { heroes } = __island.island; __island.app.book.flush(); return [heroes.truck.pos.x, heroes.truck.pos.z]; });
await open();
const now = await p.evaluate(() => { const { heroes } = __island.island; return [heroes.truck.pos.x, heroes.truck.pos.z]; });
ok('the heroes stand where they were', Math.hypot(was[0] - now[0], was[1] - now[1]) < 2.5, [was, now]);

// ---- The evening limit ----
await p.evaluate(() => { const I = __island; I.manual = true; I.app.settings.set({ limit: 10 }); I.start(1, 'unicorn'); I.step(330); });
ok('before the limit it is day', await p.evaluate(() => __island.state.day < 0.5));
await p.evaluate(() => __island.step(300));
ok('at the limit evening comes', await p.evaluate(() => __island.state.day > 0.6));
await p.evaluate(() => { __island.step(200); __island.draw(); });
await p.waitForTimeout(900);
ok('a little later the game rests', await p.evaluate(() => __island.app.shell.rest.over));
await pic('rest');
await p.evaluate(() => { __island.manual = false; });
await open();
ok('a reload does not wake it', await p.evaluate(() => { __island.step(1); return __island.app.shell.rest.over; }));
await tap('play together');
await p.waitForFunction(() => __island.app.shell.rest.resting, null, { timeout: 40000 });
await hold('hold for a new day', 0, () => !__island.app.shell.rest.over);
ok('a grown-up does', !(await p.evaluate(() => __island.app.shell.rest.over)));

// ---- Fresh ----
await open();
await p.evaluate(() => { const I = __island; I.island.save.set('garden', [{ k: 'tulip', x: -9, z: 8, g: 3, t: 1, s: 1, c: 1 }]); I.island.made.add('cake', {}); I.app.book.flush(); });
await hold('grown-ups, hold', 0, () => __island.app.shell.panel.isOpen);
await tap('grown-ups: phone');
ok('no link to a game that is not there', (await p.locator('[data-tap="the older road home"]').count()) === 0);
await hold('hold to start this isle fresh', 0, () => !__island.app.shell.panel.isOpen);
await p.waitForTimeout(2500);
ok('one isle fresh: its garden is empty, the made things stay', await p.evaluate(() => __island.toys.garden.plants.length === 0 && __island.island.made.list.length === 1));
await open();
await hold('grown-ups, hold', 0, () => __island.app.shell.panel.isOpen);
await tap('grown-ups: phone');
await p.evaluate(() => { window.old = true; });
await hold('hold to start everything fresh', 0, () => !window.old && window.__island);
await p.waitForFunction(() => window.__island);
ok('everything fresh: nothing made, settings kept', await p.evaluate(() => __island.island.made.list.length === 0 && __island.app.settings.all.style === 'school' && !__island.island.global.get('begun', false)));

ok('no errors', !errors.length, errors.join(' | '));
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
