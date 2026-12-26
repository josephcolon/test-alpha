// What is made stays: through "a new island", a ferry trip, closing the page, and the time of day too.
//   PORT=6104 node tests/keep.mjs [webkit]
import { chromium, webkit } from 'playwright';

const wk = process.argv[2] === 'webkit';
const b = await (wk ? webkit.launch() : chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const ctx = await b.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true }), p = await ctx.newPage(), errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const url = `http://127.0.0.1:${process.env.PORT ?? 6011}/?manual&q=1&seed=3`;
let bad = 0;
const ok = (name, v, note = '') => {
  if (!v) bad++;
  console.log(v ? 'ok  ' : 'FAIL', name, note);
};
const open = async (more = '') => {
  await p.goto(url + more);
  await p.waitForFunction(() => window.__island);
  await p.evaluate(() => {
    window.touch = (kind, name) => {
      const el = [...document.querySelectorAll('[data-tap]')].find((e) => e.dataset.tap === name);
      el?.dispatchEvent(new PointerEvent('pointer' + kind, { bubbles: true, pointerId: 7, clientX: 300, clientY: 180, pointerType: 'touch' }));
      return !!el;
    };
    window.sail = (id) => {
      __island.travel(id);
      __island.step(1);
    };
  });
};
const run = (f, a) => p.evaluate(f, a);
const X = -11, Z = 7;
const height = () => run(([x, z]) => __island.island.ground.land(x, z), [X, Z]);
const dig = () => run(([x, z]) => {
  const is = __island.island;
  for (let i = 0; i < 3; i++) is.sand.dig(x, z, 1.6, 0.3);
  is.events.emit('sand', { x, z, volume: -1 });
  __island.step(5);
}, [X, Z]);

await open('&isle=home');
await run(() => { __island.start(1, 'truck'); __island.step(2); });
const flat = await height();

// Three quick taps are not enough to lose an island.
await run(() => { __island.app.ui.openMenu?.(); touch('down', 'menu'); touch('up', 'menu'); __island.step(0.5); touch('down', 'start fresh'); touch('up', 'start fresh'); __island.step(0.5); });
await dig();
const hole = await height();
ok('a hole can be dug', hole < flat - 0.2, `${flat.toFixed(2)} -> ${hole.toFixed(2)}`);
ok('the question is there', await run(() => touch('down', 'hold for a new island')));
await run(() => { __island.step(0.3); touch('up', 'hold for a new island'); __island.step(3); });
ok('a tap does not wipe the isle', Math.abs((await height()) - hole) < 0.05);
await run(() => { touch('down', 'hold for a new island'); __island.step(3.4); touch('up', 'hold for a new island'); for (let i = 0; i < 100; i++) __island.step(0.2); });
const fresh = await height();
ok('holding for three seconds does', Math.abs(fresh - flat) < 0.05, fresh.toFixed(2));

// And what is made afterwards is kept like before.
await run(() => { __island.start(1, 'truck'); __island.step(1); });
await dig();
const again = await height();
await run(() => { sail('farm'); sail('home'); });
ok('dug after "new island": still there after a trip', Math.abs((await height()) - again) < 0.06 && again < fresh - 0.2, (await height()).toFixed(2));
await open('&isle=home');
ok('and after closing the page', Math.abs((await height()) - again) < 0.06, (await height()).toFixed(2));

// The time of day.
const clock = () => run(() => ({ t: +__island.island.day.goalT.toFixed(2), play: Math.round(__island.app.session.play) }));
await run(() => { __island.start(1, 'truck'); __island.app.session.play = 400; __island.step(12); });
const before = await clock();
await open('&isle=home');
const after = await clock();
ok('closed in the afternoon: the clock goes on', after.play >= 400 && after.t === before.t, JSON.stringify({ before, after }));
await run(() => { __island.start(1, 'truck'); __island.island.day.to(1, 0.1); __island.step(12); });
await open('&isle=home');
ok('closed at dusk, opened at dusk', (await clock()).t > 0.95, JSON.stringify(await clock()));
await p.addInitScript(() => { const now = Date.now; Date.now = () => now() + 40 * 60_000; });
await open('&isle=home');
ok('after a long pause it is a new afternoon', (await clock()).t < 0.05 && (await clock()).play < 5, JSON.stringify(await clock()));

// Bedtime: both asleep, the sun waits, and the morning gives everything back.
await run(() => { __island.start(2, 'truck'); __island.island.day.to(1, 0.1); __island.step(65); });
const bed = await run(() => {
  const I = __island, is = I.island, w = is.wishes.list.find((q) => q.id === 'bed');
  if (!w) return null;
  is.folk.ask('truck', w);
  for (let i = 0; i < 80 && !I.toys.bedtime.sun; i++) I.step(0.5);
  const asleep = { ...I.toys.bedtime };
  I.step(60);
  const waits = I.toys.bedtime.asleep;
  touch('down', 'good morning');
  touch('up', 'good morning');
  I.step(14);
  const at = I.state, x0 = at.truck.x;
  return { asleep, waits, now: I.toys.bedtime, day: is.day.goalT, on: is.input.on, carried: at.truck.carried || at.unicorn.carried, x0 };
});
ok('a bed is offered in the evening, and both go', !!bed?.asleep.asleep && bed.asleep.sun, JSON.stringify(bed?.asleep));
ok('the morning never comes by itself', !!bed?.waits);
ok('a tap on the sun: morning, awake, steering again', bed && !bed.now.asleep && bed.day === 0 && bed.on && !bed.carried, JSON.stringify(bed));
ok('no errors', !errors.length, errors.join(' | '));
await b.close();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
