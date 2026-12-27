// The city as full as a child can make it (every plot built up to the sky, windows, tenants, paint), by day and at dusk,
// within DESIGN section 8; and two children each at a machine of their own at the same time.
//   PORT=6123 node tests/city-full.mjs
import { chromium } from 'playwright';

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 844, height: 390 } });
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
p.on('pageerror', (e) => ok('no errors', false, e.message));
// A saved city: 7 plots, 5 rooms high, roofs on top, all with windows and colours.
const pieces = [];
for (let i = 0; i < 7; i++) { for (let k = 0; k < 5; k++) pieces.push([k % 3 === 2 ? 1 : 0, i, 0, 0xffb3a0 + i * 900, 1 + (k % 2), 1]); pieces.push([4 + (i % 4), i, 0, 0xff9fc4, 0, 1]); }
// The toys alone: at the place of a step the guide keeps every other button away (DESIGN 9.5; tests/way.mjs plays with it).
const open = async () => { await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=city&manual&q=0.5&seed=3`); await p.waitForFunction(() => window.__island); await p.evaluate(() => __island.app.settings.set({ way: 'never' })); };
await open();
// Written the way the game writes it, then opened again.
await p.evaluate((pieces) => { const I = __island; I.start(2); I.step(1); I.island.save.onWrite(() => I.island.save.set('site', pieces)); I.island.save.touch(); I.step(5); }, pieces);
await open();
const r = await p.evaluate(() => {
  const I = __island, is = I.island, out = { two: [], worst: [] };
  I.start(2);
  for (let i = 0; i < 3; i++) { is.grow.bloom(); I.step(12); }
  const both = (a, b) => {
    is.heroes.truck.put(a[0], a[1]);
    is.heroes.unicorn.put(b[0], b[1]);
    I.step(0.6);
    is.interact.press('truck');
    is.interact.press('unicorn');
    I.step(1.5);
    const at = { ...I.toys.machines.at };
    I.step(8);
    out.two.push([at, { ...I.toys.machines.at }]);
    is.heroes.truck.goTo(a[0] + 1, 17, { then: () => {} });
    is.heroes.unicorn.goTo(b[0] - 1, 17, { then: () => {} });
    I.step(4);
    out.two.at(-1).push({ ...I.toys.machines.at });
  };
  both([11.6, 14.6], [2.2, 17.6]);
  both([2.2, 17.6], [11.6, 14.6]);
  out.site = I.toys.machines.site.pieces;
  for (const night of [0, 1]) {
    is.day.to(night, 0.1);
    I.step(night ? 8 : 1);
    let calls = 0, tris = 0;
    for (const apart of [3, 10]) for (const [x, z] of [[18, 13], [13, 13.5], [22, 13], [18, 4], [8, 4], [10, 16], [24, 6]]) {
      is.heroes.truck.put(x, z);
      is.heroes.unicorn.put(x - apart, z + 1);
      is.camera.release();
      I.step(2.5);
      I.draw();
      calls = Math.max(calls, I.state.calls);
      tris = Math.max(tris, I.state.triangles);
    }
    out.worst.push([calls, tris]);
  }
  const t = performance.now();
  I.step(10);
  out.ms = (performance.now() - t) / 600;
  return out;
});
ok('two children, a machine each', r.two.every(([a, b, c]) => a.truck && a.unicorn && a.truck !== a.unicorn && b.truck === a.truck && b.unicorn === a.unicorn && !c.truck && !c.unicorn), r.two);
ok('the site is full', r.site >= 40, r.site);
for (const [i, [calls, tris]] of r.worst.entries()) ok(i ? 'full city at dusk' : 'full city by day', calls <= 100 && tris <= 150000, `${calls} calls, ${(tris / 1000).toFixed(1)}k`);
ok('a step is quick', r.ms < 3, r.ms.toFixed(2) + ' ms');
await p.screenshot({ path: process.argv[2] ?? '/dev/null', type: 'png' }).catch(() => {});
await b.close();
process.exit(bad ? 1 : 0);
