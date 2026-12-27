// The crafts in the real game: made at a door, then really worn outside. PORT=6103 OUT=<dir> node tests/crafts.mjs [project ...]
// Taps only, the clock driven by hand; a picture of every result is left in OUT.
import { chromium, webkit } from 'playwright';
import { hands } from './hands.mjs';

const url = `http://127.0.0.1:${process.env.PORT ?? 6011}/`, OUT = process.env.OUT ?? '.', pick = process.argv.slice(2).filter((a) => a !== 'webkit'), safari = process.argv.includes('webkit');
const browser = await (safari ? webkit : chromium).launch(safari ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, value, note = '') => {
  if (!value) bad++;
  console.log(value ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note));
};
const WHERE = [
  ['home', 'tower', 'jeweller', 1, 844, 390],
  ['home', 'tower', 'jeweller', 2, 667, 375],
  ['farm', 'kitchen', 'weaving', 1, 844, 390],
  ['farm', 'kitchen', 'weaving', 2, 667, 375],
  ['farm', 'kitchen', 'cake', 1, 844, 390],
  ['city', 'garage', 'fashion-house', 1, 844, 390],
  ['city', 'garage', 'fashion-house', 2, 667, 375],
  ['snow', 'cabin', 'knitting', 1, 844, 390],
  ['snow', 'cabin', 'knitting', 2, 667, 375],
];
for (const [isle, door, project, count, width, height] of WHERE) {
  if (pick.length && !pick.includes(project)) continue;
  const page = await browser.newPage({ viewport: { width, height } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.stack.slice(0, 300)));
  await page.goto(`${url}?isle=${isle}&manual&nosave&seed=${7 + count}&q=1`);
  await page.waitForFunction(() => window.__island);
  // Any workshop, not the one the guide would have its door open.
  await page.evaluate(() => __island.app.settings.set({ way: 'never' }));
  await page.evaluate(hands);
  const r = await page.evaluate(([door, project, count]) => {
    const I = __island, is = I.island, who = 'unicorn';
    I.start(count, who);
    W.want = project;
    W.stand(door, who, project === 'knitting' ? 4.5 : 6.5);
    const led = W.drive(door, who);
    // The chosen picture grows before the workshop opens.
    for (let i = 0; i < 60 && I.shop.phase !== 'in'; i++) I.step(0.1);
    const got = I.shop.project, inside = I.shop.phase, sec = W.work();
    I.step(4);
    const last = is.made.list.at(-1);
    return { led, inside, got, sec: +sec.toFixed(0), made: last?.kind, choices: JSON.stringify(last?.choices ?? null).slice(0, 160), looks: is.looks.state(), outfits: Object.keys(I.app.book.global.record('outfits')), fabrics: I.app.book.global.get('fabrics', []).length, fine: W.fine(W.after(door)) };
  }, [door, project, count]);
  const worn = JSON.stringify(r.looks);
  ok(`${isle} ${project} x${count}: made, kept, out again`, r.inside === 'in' && r.got === project && r.made === project && r.fine && !errors.length, { ...r, looks: worn.length, errors });
  await page.evaluate(() => { __island.step(2); __island.draw(); });
  await page.screenshot({ path: `${OUT}/out-${project}-${count}.png` });
  // Whoever got new clothes wears them on the isle: go and look.
  const met = await page.evaluate((kinds) => {
    const I = __island, is = I.island, f = is.folk.friends.find((q) => kinds.includes(q.kind));
    if (!f) return null;
    const spot = { x: 0, z: 0 };
    is.ground.nearestOpen(f.x + 2.2, f.z + 1.4, 1, spot);
    is.heroes.unicorn.put(spot.x, spot.z, -1);
    is.ground.nearestOpen(f.x - 2.4, f.z + 1.4, 1, spot);
    is.heroes.truck.put(spot.x, spot.z, 1);
    I.step(3);
    I.draw();
    return f.kind;
  }, r.outfits);
  if (met) await page.screenshot({ path: `${OUT}/friend-${project}-${count}.png` });
  if (project === 'fashion-house') ok(`   the friend is on this isle and dressed`, !!met, r.outfits.join());
  if (project === 'weaving') ok(`   the cloth is on the shelf for other projects`, r.fabrics === 1);
  await page.close();
}
await browser.close();
console.log(bad ? `${bad} FAILED` : 'all good');
process.exit(bad ? 1 : 0);
