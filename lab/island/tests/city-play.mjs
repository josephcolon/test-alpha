// A child in the city: real touches in real time, from the title. Nobody is placed, nothing is granted.
//   PORT=6123 node tests/city-play.mjs [truck|unicorn] [667x375|844x390] [outDir]
import { chromium } from 'playwright';

const who = process.argv[2] ?? 'truck', [width, height] = (process.argv[3] ?? '667x375').split('x').map(Number), out = process.argv[4];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width, height }, hasTouch: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
let bad = 0, n = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
p.on('pageerror', (e) => ok('no errors', false, e.message));
const wait = (ms) => p.waitForTimeout(ms);
const pic = async (name) => { if (out) await p.screenshot({ path: `${out}/${who[0]}${width}-${n++}-${name}.png` }); };
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const city = () => p.evaluate(() => __island.toys.machines);
/** Where a spot of the world is on the glass. */
const glass = (x, y, z) => p.evaluate(([x, y, z]) => { const is = __island.island, v = is.heroes.truck.rig.root.position.clone().set(x, y, z).project(is.camera.cam); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }, [x, y, z]);
const go = async () => { const [x, y] = await p.evaluate((w) => { const e = document.querySelector('.act.' + w).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }, who); await touch('touchStart', x, y); await wait(120); await touch('touchEnd'); };
/** Hold a finger on a spot of the world until `done`; the picture moves, the finger follows. */
const hold = async (x, y, z, done, sec) => {
  const t0 = Date.now(), at = async () => { const [gx, gy] = await glass(x, y, z); return [Math.min(width - 150, Math.max(90, gx)), Math.min(height - 24, Math.max(24, gy))]; };
  await touch('touchStart', ...(await at()));
  let good = false;
  while (Date.now() - t0 < sec * 1000 && !(good = await p.evaluate(done))) { await wait(120); await touch('touchMove', ...(await at())); }
  await touch('touchEnd');
  return [good, +((Date.now() - t0) / 1000).toFixed(1)];
};

await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=city&nosave&q=0.5&seed=3`);
await p.waitForFunction(() => window.__island);
// Free play, with the guide set to never: with it the big button belongs to the next step (tests/way.mjs, tests/first.mjs).
await p.evaluate(() => __island.app.settings.set({ way: 'never' }));
await wait(1500);
await pic('title');
const card = await p.evaluate((w) => { const e = document.querySelector('.card.' + w).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }, who);
await p.touchscreen.tap(...card);
await wait(3500);
await pic('landed');

// To the yellow pad of the crane.
const W = `__island.island.heroes.${who}`;
let r = await hold(11.6, 0.6, 13, `Math.hypot(${W}.pos.x-11.6, ${W}.pos.z-13) < 2`, 40);
ok('a held finger brings the hero to the crane', r[0], r);
await wait(600);
const offer = await p.evaluate((w) => { const is = __island.island, h = is.heroes[w].pos; return [is.interact.offer[w]?.thing?.id ?? is.interact.offer[w]?.id, +Math.hypot(h.x - 11.6, h.z - 13).toFixed(2)]; }, who);
await go();
await wait(1400);
let c = await city();
ok('the big button takes it up', c.at[who] === 'crane', { at: c.at, offer });
await pic('crane');
for (const [px, pz, plot] of [[10.4, 7, 18.5], [26.6, 7, 18.5]]) {
  r = await hold(px, 1.5, pz, `Math.hypot(__island.toys.machines.crane.x-${px}, __island.toys.machines.crane.z-${pz}) < 0.7`, 14);
  ok('the finger swings the hook over a pallet', r[0], r);
  await wait(500);
  await go();
  await wait(2600);
  c = await city();
  ok('something hangs on it', c.crane.load !== null, c.crane);
  await pic('hangs');
  const was = c.site.pieces;
  r = await hold(plot, 3, 9.4, `Math.hypot(__island.toys.machines.crane.x-${plot}, __island.toys.machines.crane.z-9.4) < 0.7`, 14);
  await wait(500);
  await go();
  await wait(2600);
  c = await city();
  ok('and stands on the plot', c.site.pieces === was + 1, [r, c.site]);
}
await pic('house');
// Off again by tapping the ground, up to the front, and work on it.
const [fx, fy] = await glass(18.5, 0.6, 14.4);
await p.touchscreen.tap(fx, fy);
await wait(3500);
c = await city();
ok('a tap on the ground gets off', c.at[who] === null, c.at);
await hold(18.5, 0.6, 12.2, `Math.hypot(${W}.pos.x-18.5, ${W}.pos.z-12.2) < 1`, 12);
for (let i = 0; i < 5; i++) { await wait(500); await go(); }
await wait(1500);
c = await city();
ok('windows or colours', c.site.windows + c.site.painted > 0, c.site);
await pic('front');
// Whatever wish is on the screen: tap its bubble and let go.
for (let i = 0; i < 3; i++) {
  const q = await p.evaluate(() => { const is = __island.island, w = is.wishes.list.find((v) => !v.granted && v.bubble?.vis); return w ? [w.id, w.bubble.px, w.bubble.py - 40, is.wishes.list.filter((v) => v.granted).length] : null; });
  if (!q) { await wait(2500); continue; }
  await p.touchscreen.tap(q[1], q[2]);
  await wait(9000);
  await pic('wish-' + q[0]);
  await p.touchscreen.tap(q[1], q[2]);
  await wait(7000);
}
console.log('     granted', await p.evaluate(() => __island.island.wishes.list.filter((v) => v.granted).map((v) => v.id).join(' ')), 'stage', await p.evaluate(() => __island.island.grow.stage));
await pic('end');
await b.close();
console.log(bad ? bad + ' failed' : 'a child gets on');
process.exit(bad ? 1 : 0);
