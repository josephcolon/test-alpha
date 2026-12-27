// The machines of the city, each one worked the way it is meant to be, then left and met again.
//   PORT=6123 node tests/city.mjs [webkit]
import { chromium, webkit } from 'playwright';

const safari = process.argv.includes('webkit');
const b = await (safari ? webkit : chromium).launch(safari ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 667, height: 375 }, hasTouch: true }), errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
let bad = 0;
const ok = (name, value, note = '') => { if (!value) bad++; console.log(value ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
const url = `http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=city&manual&q=0.3&seed=7`;
const open = async () => { await page.goto(url); await page.waitForFunction(() => window.__island); };
await open();
await page.evaluate(() => {
  const I = __island;
  // The machines themselves: with the guide the big button belongs to the next step (tests/way.mjs, tests/city-way.mjs).
  I.app.settings.set({ way: 'never' });
  window.city = () => I.toys.machines;
  /** Press the big button of a hero once, by what it would do now. */
  window.press = (w) => { I.island.interact.press(w); I.step(0.1); };
  window.put = (w, x, z, h = Math.PI) => { const is = I.island; is.heroes[w].put(x, z, h); I.step(0.3); };
});

/** Ask for a wish until it is granted; returns seconds. */
const grant = (who, id, most = 80) => page.evaluate(([who, id, most]) => {
  const I = __island, is = I.island;
  const w = is.wishes.list.find((q) => q.id === id);
  if (!w) return -1;
  // Passing wishes come between the hand-made ones, and a friend shows one picture at a time: this one is on now.
  for (const q of is.wishes.list.filter((o) => o.passing && !o.granted && o.by === w.by)) is.wishes.drop(q.id);
  let t = 0;
  while (!w.granted && t < most) { is.folk.ask(who, w); for (let k = 0; k < 10 && !w.granted; k++) { I.step(0.5); t += 0.5; } }
  return w.granted ? t : 999;
}, [who, id, most]);

ok('a truck builds the first house with the crane', (await page.evaluate(() => { __island.start(1, 'truck'); __island.step(2); }), await grant('truck', 'firsthome')) < 60);
// The first wish of every friend comes before its next one.
for (const id of ['tramride', 'elebath', 'mudhouse']) { const t = await grant('truck', id); ok(`${id} for the truck`, t >= 0 && t < 75, t + ' s'); }
ok('the house has a tenant', (await page.evaluate(() => city().site.homes)) >= 1);

// A child's finger instead of help: up on the pad, the hook over a pallet, down, over a plot, down.
const hand = await page.evaluate(() => {
  const I = __island, is = I.island, h = is.heroes.truck, at = () => city().crane, log = [];
  h.goTo(11.6, 15.6, { then: () => {} });
  I.step(9);
  h.goTo(11.6, 13, { stop: 1.2 });
  I.step(2.5);
  press('truck');
  I.step(1);
  log.push(city().at.truck);
  const before = city().site.pieces;
  const steer = (x, z, sec) => { for (let t = 0; t < sec; t += 0.1) { const c = at(); const dx = x - c.x, dz = z - c.z; if (Math.hypot(dx, dz) < 0.35) break; h.steer(x - h.pos.x, z - h.pos.z, 1); I.step(0.1); } I.step(0.6); };
  steer(10.4, 7, 9);
  log.push([at().x, at().z]);
  press('truck');
  I.step(4);
  log.push(['load', at().load]);
  steer(22.1, 9.4, 9);
  press('truck');
  I.step(4);
  log.push([at().x, at().load]);
  return { log, before, after: city().site.pieces };
});
ok('a finger swings the crane, picks up and puts down', hand.after === hand.before + 1, hand);

const full = await page.evaluate(() => {
  const I = __island, is = I.island;
  is.heroes.truck.goTo(-8, 3, { then: () => {} });
  I.step(1);
  for (let i = 0; i < 3; i++) { is.grow.bloom(); I.step(10); }
  return { stage: is.grow.stage, parts: Object.keys(city()), broken: I.broken };
});
ok('all three blooms bring their machines', full.stage === 3 && ['mural', 'band', 'parade', 'wash', 'wheel'].every((k) => full.parts.includes(k)) && !full.broken.length, full);

for (const [who, id] of [['unicorn', 'bigpicture'], ['truck', 'bandplays'], ['unicorn', 'skybridge'], ['truck', 'mudbath'], ['unicorn', 'shortcut'], ['truck', 'treasure'], ['unicorn', 'fishjet'], ['truck', 'bigwheel'], ['unicorn', 'firstparade'], ['truck', 'skytower']]) {
  await page.evaluate((w) => { __island.start(1, w); __island.step(1); }, who);
  const t = await grant(who, id);
  ok(`${id} for the ${who}`, t >= 0 && t < 75, t + ' s');
}

const night = await page.evaluate(() => {
  const I = __island, is = I.island;
  for (const w of ['truck', 'unicorn']) is.heroes[w].goTo(-3, 3.6, { then: () => {} });
  I.step(3);
  is.day.to(1, 2);
  I.step(40);
  const n = is.day.night;
  is.day.to(0, 2);
  I.step(4);
  return n;
});
ok('evening comes and goes', night > 0.9, night);

const was = await page.evaluate(() => { __island.step(3); const is_ = __island.island; is_.save.touch?.(); __island.step(4); const c = city(); return { site: c.site, plays: c.band.plays, aim: c.water.aim, cut: c.traffic.cut, left: c.treasure.left, full: c.mural.full, stage: is_.grow.stage }; });
await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
await open();
const now = await page.evaluate(() => { __island.start(1, 'truck'); __island.step(3); const c = __island.toys.machines; return { site: c.site, plays: c.band?.plays, aim: c.water.aim, cut: c.traffic.cut, left: c.treasure.left, full: c.mural?.full, stage: __island.island.grow.stage }; });
ok('everything is still there after coming back', JSON.stringify(was) === JSON.stringify(now), { was, now });
ok('no errors', !errors.length, errors.slice(0, 3));
await b.close();
console.log(bad ? bad + ' failed' : 'the city works');
process.exit(bad ? 1 : 0);
