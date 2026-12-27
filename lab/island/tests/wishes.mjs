// The wishes that never run out can always be granted by tapping their picture, however impatiently:
// PORT=6104 node tests/wishes.mjs [isle ...]. Every house with every hero, holes all over the field,
// balls far out at sea; one tap a second like a small child, and never more than a few seconds of doubt.
import { chromium, webkit } from 'playwright';

const args = process.argv.slice(2), kind = args.includes('webkit') ? 'webkit' : 'chromium';
const wanted = args.filter((a) => a !== 'webkit'), isles = wanted.length ? wanted : ['home', 'seaside', 'farm', 'snow', 'city'];
const browser = kind === 'webkit' ? await webkit.launch() : await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
/** Seconds a wish may take when it is tapped again and again: the way there, and the friend's help at the end. */
const LONGEST = 45;
let bad = 0;

for (const isle of isles) {
  const page = await browser.newPage({ viewport: { width: 667, height: 375 }, hasTouch: true }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const ok = (name, value, note = '') => {
    if (!value) bad++;
    console.log(value ? 'ok  ' : 'FAIL', `${isle}: ${name}`, typeof note === 'string' ? note : JSON.stringify(note));
  };
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&manual&nosave&q=0.3&seed=5`);
  await page.waitForFunction(() => window.__island);
  // The pictures over the friends alone, without the bird: it would show one of them only (tests/way.mjs).
  await page.evaluate(() => __island.app.settings.set({ way: 'never' }));
  await page.evaluate(() => {
    const I = __island, V = document.getElementById('view');
    const ev = (type, x, y) => V.dispatchEvent(new PointerEvent('pointer' + type, { pointerId: 1, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }));
    const { is } = I.app.world, { asks } = I;
    // Only the wish in question: no others, and nobody blooms in between.
    for (const w of [...is.wishes.list]) if (!w.granted) is.wishes.drop(w.id);
    is.grow.templates.length = 0;
    let n = 0;
    /** Start somewhere, wish, and tap the picture every `every` seconds until it is true. */
    window.grant = (count, who, start, make, every) => {
      I.start(count, who);
      const spot = { x: 0, z: 0 };
      is.ground.nearestOpen(start.x, start.z, 1, spot);
      is.heroes[who].put(spot.x, spot.z, 0);
      is.ground.nearestOpen(spot.x - 3, spot.z, 1, spot);
      is.heroes[who === 'truck' ? 'unicorn' : 'truck'].put(spot.x, spot.z, 0);
      const f = is.folk.friends[0], id = 'test#' + n++;
      f.stay = true;
      const spec = make(f);
      is.wishes.add({ ...spec, id, passing: true });
      const w = is.wishes.list.find((q) => q.id === id);
      let t = 0, taps = 0;
      for (; t < 60 && !w.granted; t += every) {
        is.camera.snap(f.x, 1, f.z, 24);
        I.step(0.02);
        I.draw();
        const b = w.bubble;
        if (b && b.vis) {
          // With two players the finger belongs to the half it is on: ask for this hero by hand there.
          if (count === 1) { ev('down', b.px, b.py - 50); I.step(0.05); ev('up', b.px, b.py - 50); } else is.folk.ask(who, w);
          taps++;
        }
        I.step(every);
      }
      const r = { ok: w.granted, t: +t.toFixed(1), taps, asked: w.asked };
      is.wishes.drop(id);
      I.step(3);
      return r;
    };
    window.asks = asks;
  });

  // ---- Paint every house ----
  const houses = await page.evaluate(() => __island.island.scenery.houses.map((h) => h.id));
  for (const [i, id] of houses.entries()) {
    const out = [];
    for (const who of ['truck', 'unicorn']) for (const every of i % 2 ? [1, 6] : [6, 1]) {
      out.push({ who, every, ...(await page.evaluate(([id, who, every, count]) => {
        const is = __island.island, h = is.paint.get(id), s = is.def.places.start;
        return grant(count, who, s, (f) => asks.paint(is, f, h), every);
      }, [id, who, every, every === 1 ? 1 : 2])) });
    }
    ok(`paint ${id}`, out.every((r) => r.ok && r.t < LONGEST && r.asked < 3), out.map((r) => `${r.who}/${r.every}s: ${r.ok ? r.t + ' s, asked ' + r.asked : 'NEVER'}`).join('; '));
  }

  // ---- Holes, as the endless wishes draw them ----
  const holes = [];
  for (let k = 0; k < 6; k++) for (const who of ['truck', 'unicorn']) {
    holes.push({ who, ...(await page.evaluate(([who, every]) => {
      const is = __island.island, s = is.def.places.start;
      return grant(1, who, s, (f) => { for (let i = 0; i < 9; i++) { const a = asks.hole(is, f); if (a) return a; } throw new Error('nowhere to dig'); }, every);
    }, [who, k % 2 ? 1 : 5])) });
  }
  ok('dig a hole', holes.every((r) => r.ok && r.t < LONGEST), holes.map((r) => `${r.who[0]} ${r.ok ? r.t + '/' + r.asked : 'NEVER'}`).join(', '));

  // ---- A ball far out at sea ----
  const balls = await page.evaluate(() => {
    const is = __island.island, all = is.physics.bodies.filter((b) => b.id.startsWith('ball')), out = [], S = is.def.places.start;
    if (!all.length) return [];
    for (const [x, z] of [[40, 30], [-44, 0], [0, 34]]) for (const who of ['truck', 'unicorn']) {
      for (const b of all) { b.x = x; b.z = z; b.y = 0.4; b.vx = b.vz = 0; }
      out.push({ who, ...grant(1, who, S, (f) => asks.bring(is, f, all.map((b) => b.id), 'ball'), 2) });
    }
    return out;
  });
  if (balls.length) ok('a ball at sea', balls.every((r) => r.ok && r.t < LONGEST), balls.map((r) => `${r.who[0]} ${r.ok ? r.t + '/' + r.asked : 'NEVER'}`).join(', '));
  // Left alone it comes home by itself.
  const home = await page.evaluate(() => {
    const I = __island, is = I.island, b = is.physics.bodies.find((q) => q.id.startsWith('ball'));
    if (!b) return null;
    b.x = 40; b.z = 28; b.y = 0.4; b.vx = b.vz = 0;
    I.step(14);
    return { depth: +is.ground.depth(b.x, b.z).toFixed(2), x: +b.x.toFixed(1), z: +b.z.toFixed(1) };
  });
  if (home) ok('a ball left at sea comes home', home.depth < 0.9, home);
  ok('no errors', errors.length === 0, errors.slice(0, 2));
  await page.close();
}
await browser.close();
console.log(bad ? bad + ' FAILED' : 'all wishes fine');
process.exit(bad ? 1 : 0);
