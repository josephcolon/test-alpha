// The farm as a child meets it: real fingers, real time, from the title; nobody is ever placed.
// node tests/farm-play.mjs <truck|unicorn|two> [667x375] [outDir]
import { chromium } from 'playwright';

const who = process.argv[2] ?? 'truck', [W, H] = (process.argv[3] ?? '667x375').split('x').map(Number), out = process.argv[4];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
let bad = 0, shots = 0;
const ok = (n, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', `${who} ${W}x${H}: ${n}`, note); };
p.on('pageerror', (e) => ok('no errors', false, e.message));
await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6121}/?isle=farm&nosave&q=0.5&seed=3`);
await p.waitForFunction(() => window.__island);
// Free play, with the guide set to never: with it the big button belongs to the next step (tests/way.mjs).
await p.evaluate(() => __island.app.settings.set({ way: 'never' }));
await p.waitForTimeout(1200);

const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const shot = async (n) => { if (out) await p.screenshot({ path: `${out}/live-${who}-${W}-${shots++}-${n}.png` }); };
const look = () => p.evaluate(() => {
  const is = __island.island, t = __island.toys, at = (w) => [+is.heroes[w].pos.x.toFixed(1), +is.heroes[w].pos.z.toFixed(1)];
  return { time: +is.time.toFixed(1), truck: at('truck'), unicorn: at('unicorn'), crops: t.crops, train: { ...t.train, near: Math.hypot(t.train.x - at('truck')[0], t.train.z - at('truck')[1]) < 11 }, stage: is.grow.stage, granted: is.wishes.list.filter((v) => v.granted).map((v) => v.id) };
});
const card = await p.evaluate((w) => { const e = document.querySelector('.card.' + (w === 'two' ? 'both' : w)).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }, who);
await p.touchscreen.tap(...card);

const me = who === 'two' ? 'truck' : who;
/** A thumb in one's own half, slid towards a place, a little wobbly, let go now and then. */
const drive = async (h, tx, tz, sec) => {
  const t0 = Date.now(), cx = who === 'two' ? W * (h === 'truck' ? 0.75 : 0.25) : W / 2, cy = H / 2;
  let q = (await look())[h];
  while (Date.now() - t0 < sec * 1000 && Math.hypot(q[0] - tx, q[1] - tz) > 1.6) {
    await touch('touchStart', cx, cy);
    for (let k = 0; k < 14; k++) {
      const d = Math.hypot(tx - q[0], tz - q[1]) || 1, r = who === 'two' ? 50 : 130;
      await touch('touchMove', cx + ((tx - q[0]) / d) * r + Math.sin(k) * 5, cy + ((tz - q[1]) / d) * r * 0.7 + Math.cos(k * 1.7) * 5);
      await p.waitForTimeout(90);
      q = (await look())[h];
      if (Math.hypot(q[0] - tx, q[1] - tz) < 1.6) break;
    }
    await touch('touchEnd');
  }
  return Math.hypot(q[0] - tx, q[1] - tz) < 2.6;
};
/** The big round button of this hero, pressed with a real tap. Gives back which picture was on it. */
const press = async (h) => {
  const r = await p.evaluate((h) => {
    const v = __island.state.offer[h];
    const all = [...document.querySelectorAll('button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width >= 70 && q.top > innerHeight * 0.55 && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.5; });
    return { v, all: all.map((e) => { const q = e.getBoundingClientRect(); return { tap: e.dataset.tap ?? e.className, x: q.x + q.width / 2, y: q.y + q.height / 2, w: q.width }; }) };
  }, h);
  const mine = r.all.filter((k) => !/hero|friend|swap/.test(k.tap)).sort((a, c) => (h === 'truck' || who !== 'two' ? c.x - a.x : a.x - c.x))[0];
  if (mine) await p.touchscreen.tap(mine.x, mine.y);
  return r.v;
};

// ---- Something wonderful within ten seconds of landing ----
for (const [n, ms] of [['land', 2000], ['train', 2500], ['hello', 3500]]) { await p.waitForTimeout(ms); await shot(n); }
let s = await look();
ok('the train has come in by itself', s.train.near && s.train.speed === 0, JSON.stringify(s.train));

// ---- Tap whatever anyone wishes for, as a child does ----
const wished = [];
// Three wishes with walks between them: two minutes at the speed of a drawing without a graphics card.
for (let k = 0; k < 26 && (await look()).stage < 1; k++) {
  const at = await p.evaluate(() => {
    const is = __island.island;
    const v = is.wishes.list.find((q) => !q.granted && q.bubble);
    for (const e of document.querySelectorAll('.bubble b')) { const q = e.getBoundingClientRect(); if (q.width > 20 && q.x > 0 && q.right < innerWidth && q.y > 0 && q.bottom < innerHeight) return [q.x + q.width / 2, q.y + q.height / 2, v?.id]; }
    return null;
  });
  if (at) { await p.touchscreen.tap(at[0], at[1]); wished.push(at[2]); }
  await p.waitForTimeout(4500);
  if (k === 1 || k === 4) await shot('wish');
}
s = await look();
ok('tapping bubbles alone brings the first bloom', s.stage >= 1, `${s.time} s, ${s.granted.join()} (taps ${wished.join()})`);
await p.waitForTimeout(3000);
await shot('bloom');

// ---- The plough, with a thumb ----
// Still on the train? The button lets them off as soon as it stands at a stop.
for (let k = 0; k < 40; k++) {
  const v = await p.evaluate((h) => __island.state.offer[h], me);
  if (v !== 'hopoff' && v !== 'whistle') break;
  if (v === 'hopoff') await press(me);
  await p.waitForTimeout(1000);
}
const plough = await p.evaluate(() => { const q = __island.toys.plough; return [q.x, q.z]; });
const near = await drive(me, plough[0] + 1, plough[1] + 0.6, 40);
let first = '';
for (let k = 0; k < 4 && first !== 'plough'; k++) {
  if (k) await drive(me, plough[0] + 0.4, plough[1], 8);
  first = await press(me);
  await p.waitForTimeout(700);
}
await p.waitForTimeout(1500);
const before = (await look()).crops.tilled;
await drive(me, -14, 9, 25);
await drive(me, -23, 9, 25);
s = await look();
ok('a thumb pulls real furrows', s.crops.tilled > before, `near ${near}, ${before} to ${s.crops.tilled}, button ${first}`);
await shot('furrows');
if (who === 'two') {
  const from = (await look()).unicorn;
  await drive('unicorn', -14, 6, 25);
  s = await look();
  ok('the other half of the glass leads the unicorn', Math.hypot(s.unicorn[0] - from[0], s.unicorn[1] - from[1]) > 1.5 || Math.hypot(s.unicorn[0] + 14, s.unicorn[1] - 6) < 3, `${from} to ${s.unicorn}`);
  await shot('both');
}
await b.close();
process.exit(bad ? 1 : 0);
