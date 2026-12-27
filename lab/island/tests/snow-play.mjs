// The first minutes on the snow isle as a child plays them: from the title, real held fingers and taps, real time.
//   PORT=6122 node tests/snow-play.mjs <truck|unicorn|two> [844x390] [outDir]
import { chromium } from 'playwright';

const who = process.argv[2] ?? 'truck', [width, height] = (process.argv[3] ?? '667x375').split('x').map(Number), out = process.argv[4];
const two = who === 'two', me = two ? 'truck' : who;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width, height }, hasTouch: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
const shot = (n) => (out ? p.screenshot({ path: `${out}/play-${who}-${width}-${n}.png` }) : null);

await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=snow&nosave&q=0.4&seed=3`);
await p.waitForFunction(() => window.__island);
// Free play, with the guide set to never: with it the big button belongs to the next step (tests/way.mjs, tests/first.mjs).
await p.evaluate(() => __island.app.settings.set({ way: 'never' }));
await p.waitForTimeout(1200);
await shot('title');
const card = await p.evaluate((w) => { const r = document.querySelector('.card.' + (w === 'two' ? 'both' : w)).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, who);
await p.touchscreen.tap(...card);

const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
const toys = () => p.evaluate(() => window.__island.toys);
const pos = (h) => p.evaluate((h) => { const q = window.__island.island.heroes[h].pos; return [q.x, q.z]; }, h);
/** Each finger stays in its own half when two play; alone, anywhere will do. */
const home = (h) => (two ? [h === 'truck' ? width * 0.75 : width * 0.25, height * 0.5] : [width / 2, height / 2]);

/** Held fingers lead their heroes to these places. One target each; stops when all are there. */
async function lead(goals, sec, near = 2) {
  const t0 = Date.now(), ids = Object.keys(goals);
  await send('touchStart', ids.map((h, i) => { const [x, y] = home(h); return { x, y, id: i }; }));
  let left = 9;
  while (Date.now() - t0 < sec * 1000 && left > near) {
    left = 0;
    const points = [];
    for (let i = 0; i < ids.length; i++) {
      const h = ids[i], q = await pos(h), [cx, cy] = home(h), dx = goals[h][0] - q[0], dz = goals[h][1] - q[1], d = Math.hypot(dx, dz) || 1;
      left = Math.max(left, d);
      const r = d < near ? 4 : two ? 70 : 130;
      points.push({ x: cx + (dx / d) * r + Math.sin(Date.now() / 90) * 4, y: cy + (dz / d) * r * 0.75, id: i });
    }
    await send('touchMove', points);
    await p.waitForTimeout(90);
  }
  await send('touchEnd', []);
  return +left.toFixed(1);
}
/** A real tap on the big button, whatever it offers. */
async function act(h) {
  const at = await p.evaluate((h) => { const e = document.querySelector('.act.' + h + '.on'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, window.__island.island.interact.offer[h]?.icon]; }, h);
  if (at) await p.touchscreen.tap(at[0], at[1]);
  return at?.[2] ?? null;
}
const until = async (f, sec) => { const t0 = Date.now(); while (Date.now() - t0 < sec * 1000) { if (await p.evaluate(f)) return +((Date.now() - t0) / 1000).toFixed(1); await p.waitForTimeout(150); } return 0; };

const wow = await until(() => window.__island.toys.chicks?.mode === 'slide', 10);
ok('something wonderful within ten seconds', wow > 0, `${wow} s after the tap`);
await p.waitForTimeout(700);
await shot('landing');

// Whatever ball lies nearest: walk to it, press.
const pressed = [];
for (let i = 0; i < 4 && (await toys()).figures.stacked < 2; i++) {
  const q = await p.evaluate((h) => { const H = window.__island.island.heroes[h].pos; return window.__island.toys.balls.balls.filter((k) => k.on).sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z))[0]; }, me);
  await lead({ [me]: [q.x, q.z] }, 12, 1.8);
  pressed.push(await act(me));
  await p.waitForTimeout(2600);
}
const f = (await toys()).figures;
ok(`${me}: a snow friend, by finger and button only`, f.stacked >= 2, { pressed, stacked: f.stacked });
await shot('friend');

// Out onto the ice, together if there are two.
const left = await lead(two ? { truck: [15, 1], unicorn: [10, 3] } : { [me]: [14, 1] }, 25, 2.4);
await lead(two ? { truck: [9, 3], unicorn: [15, 1] } : { [me]: [9, 3] }, 12, 2.4);
const lake = (await toys()).lake;
ok('lines on the ice', lake.points > 5, { left, points: lake.points });
await shot('ice');

// The sled: one press, then nothing at all is asked of them.
let sled = null;
for (let i = 0; i < 4 && !(await toys()).sled.on[me]; i++) { await lead({ [me]: [17.6, 7.4] }, 18, 2); sled = await act(me); await p.waitForTimeout(1500); }
await shot('flight');
const down = await until(() => window.__island.toys.sled.mode === 'ride', 40);
await p.waitForTimeout(2500);
await shot('ride');
const over = await until(() => window.__island.toys.sled.rides > 0, 50);
ok('up with the balloon and down over the isle', over > 0, { sled, down, over });
const from = await pos(me);
await lead({ [me]: [from[0] - 1, from[1] + 9] }, 8, 3);
ok('and off again', !(await toys()).sled.on[me], await pos(me));
ok('nothing broke', errors.length === 0 && (await p.evaluate(() => window.__island.broken.length)) === 0, errors.slice(0, 2));
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
