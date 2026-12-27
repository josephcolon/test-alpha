// Every isle, held to the same promises: PORT=6101 node tests/isles.mjs [isle ...]
// Nobody gets stuck anywhere, a tap on a wish is always enough, doors let everybody out again,
// the evening comes, and the budgets hold.
import { chromium, webkit } from 'playwright';

const all = ['home', 'seaside', 'farm', 'snow', 'city'], wanted = process.argv.slice(2).filter((a) => a !== 'webkit'), safari = process.argv.includes('webkit');
const isles = wanted.length ? wanted : all;
const browser = await (safari ? webkit : chromium).launch(safari ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;

for (const id of isles) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }), errors = [];
  const ok = (name, value, note = '') => {
    if (!value) bad++;
    console.log(value ? 'ok  ' : 'FAIL', `${id}: ${name}`, typeof note === 'string' ? note : JSON.stringify(note));
  };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const fresh = async () => {
    await page.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${id}&manual&nosave&q=0.4&seed=5`);
    await page.waitForFunction(() => window.__island);
    // This is about the land and the doors. With the way shown a finger that comes down where the next step stands (a tram right
    // before the bakery) means that step: tests/way.mjs, hold.mjs and reach.mjs have the way switched on.
    await page.evaluate(() => { __island.island.settings.all.way = 'never'; });
    await page.evaluate(() => {
      const I = __island, is = I.island, V = document.getElementById('view'), o = { x: 0, y: 0, z: 0 }, q = { x: 0, z: 0 };
      const ev = (type, x, y) => V.dispatchEvent(new PointerEvent('pointer' + type, { pointerId: 1, clientX: x, clientY: y, bubbles: true, pointerType: 'touch', isPrimary: true }));
      window.T = {
        put(w, x, z) {
          is.input.clear();
          I.start(1, w);
          I.step(0.3);
          is.ground.nearestOpen(x, z, 0.95, q);
          is.heroes[w].put(q.x, q.z, 0);
          is.ground.nearestOpen(q.x - 2.5, q.z + 1, 0.95, q);
          is.heroes[w === 'truck' ? 'unicorn' : 'truck'].put(q.x, q.z, 0);
          is.camera.snap(is.heroes[w].pos.x, 1, is.heroes[w].pos.z, 24);
          I.step(0.1);
        },
        /** One finger, held on a place of the world, at the rim of the screen while that is out of sight. */
        lead(w, x, z, sec, near) {
          const h = is.heroes[w];
          let t = 0;
          for (; t < sec; t += 0.1) {
            is.camera.toScreen(x, is.ground.height(x, z) + 0.5, z, o);
            ev(t === 0 ? 'down' : 'move', Math.max(16, Math.min(828, o.x)), Math.max(16, Math.min(374, o.y)));
            I.step(0.1);
            if (Math.hypot(h.pos.x - x, h.pos.z - z) < near) break;
          }
          ev('up', 0, 0);
          return +t.toFixed(1);
        },
      };
    });
  };

  await fresh();
  ok('no toy broke', (await page.evaluate(() => __island.broken.length)) === 0);

  // ---- Every bit of dry land can be reached from the start, and left again ----
  const land = await page.evaluate(() => {
    const { ground, def } = __island.island, out = new Float32Array(400), s = def.places.start, lost = [], traps = [];
    let n = 0;
    for (let z = -34; z <= 34; z += 1.5) for (let x = -46; x <= 46; x += 1.5) {
      if (ground.land(x, z) < 0.15 || !ground.open(x, z, ground.height(x, z), 1)) continue;
      n++;
      // A tight corner counts as reached when the way ends a step beside it.
      const to = ground.path(s.x, s.z, x, z, out);
      if (!ground.reached && Math.hypot(out[to * 2 - 2] - x, out[to * 2 - 1] - z) > 2) lost.push([x, z]);
      ground.path(x, z, s.x, s.z, out);
      if (!ground.reached) traps.push([x, z]);
    }
    return { n, lost, traps };
  });
  ok('all dry land can be reached and left', land.n > 300 && land.lost.length === 0 && land.traps.length === 0, `${land.n} spots, lost ${JSON.stringify(land.lost.slice(0, 6))}, traps ${JSON.stringify(land.traps.slice(0, 6))}`);

  // ---- With a held finger, from anywhere to anywhere ----
  for (const w of ['truck', 'unicorn']) {
    await fresh();
    const r = await page.evaluate((w) => {
      const is = __island.island, { ground } = is, spots = Object.values(is.def.places).map((p) => [p.x, p.z]), q = { x: 0, z: 0 }, fail = [];
      // Some more, spread over the isle: always the same ones.
      let s = 11;
      const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
      while (spots.length < 24) { const x = r() * 80 - 40, z = r() * 50 - 27; if (ground.land(x, z) > 0.2 && ground.open(x, z, ground.height(x, z), 1)) spots.push([x, z]); }
      let worst = 0;
      for (let i = 0; i < 30; i++) {
        const a = spots[i % spots.length], b = spots[(i * 7 + 5) % spots.length];
        if (a === b) continue;
        // A finger that points into a workshop is taken in, which is another test: here the doors only show their inside.
        // Before every drive, because the guide hangs the next workshop into its door again.
        for (const id of is.doors.ids) is.doors.get(id).open = null;
        T.put(w, a[0], a[1]);
        ground.nearestOpen(b[0], b[1], 1, q);
        const x = q.x, z = q.z, t = T.lead(w, x, z, 50, 2.3), h = is.heroes[w].pos;
        // A finger that leads onto a ferry has arrived somewhere too.
        if (__island.trip.phase !== 'home') { for (let k = 0; k < 200 && __island.trip.phase !== 'home'; k++) { if (__island.trip.phase === 'map') __island.pick(null); __island.step(0.1); } continue; }
        worst = Math.max(worst, t);
        if (Math.hypot(h.x - x, h.z - z) > 2.8) fail.push([a.map(Math.round), b.map(Math.round), +h.x.toFixed(1), +h.z.toFixed(1)]);
      }
      return { worst, fail };
    }, w);
    ok(`${w}: 30 drives with a held finger all arrive`, r.fail.length === 0, r);
  }

  // ---- Wishes: one tap on the picture is enough, for both heroes ----
  for (const w of ['truck', 'unicorn']) {
    await fresh();
    const r = await page.evaluate((w) => {
      const I = __island, is = I.island, log = [];
      const counted = () => is.wishes.list.filter((v) => is.def.wishes[0].includes(v.id));
      T.put(w, is.def.places.start.x, is.def.places.start.z);
      for (const v of counted()) {
        let taps = 0, t = 0;
        for (; taps < 12 && !v.granted; taps++) { is.folk.ask(w, v); for (let k = 0; k < 24 && !v.granted; k++) { I.step(0.5); t += 0.5; } }
        log.push([v.id, v.granted, taps, t]);
      }
      I.step(3);
      return log;
    }, w);
    ok(`${w}: tapping a wish is enough`, r.every((v) => v[1]), r.map((v) => `${v[0]} ${v[1] ? v[2] + 'x ' + v[3] + 's' : 'NOT'}`).join(', '));
  }
  const endless = await page.evaluate(() => {
    const I = __island, is = I.island;
    for (const id of is.def.wishes[0]) { const v = is.wishes.list.find((k) => k.id === id); if (v && !v.granted) v.done = () => true; }
    for (let k = 0; k < 120 && !is.wishes.list.some((v) => !v.granted); k++) I.step(1);
    return is.wishes.list.filter((v) => !v.granted).map((v) => v.id);
  });
  ok('afterwards there is always one more wish', endless.length > 0, endless);

  // ---- Doors ----
  await fresh();
  const doors = await page.evaluate(() => {
    const I = __island, is = I.island, out = [];
    for (const d of is.doors.ids) for (const w of ['truck', 'unicorn']) {
      const s = I.toys.doors[d], x = s.x + Math.sin(s.facing) * 7, z = s.z + Math.cos(s.facing) * 7;
      let inside = 0;
      const off = is.events.on('door', (e) => { if (e.inside && e.id === d) inside++; });
      T.put(w, x, z);
      // The finger lets go once they are inside, as a child does when the picture changes.
      for (let k = 0; k < 8 && !inside; k++) T.lead(w, s.x + Math.sin(s.facing) * 0.6, s.z + Math.cos(s.facing) * 0.6, 1, 0.2);
      I.step(4);
      // A workshop stays open until its arrow is pressed; the rest of its checks are in work.mjs.
      if (I.app.shop.inside) {
        for (const t of ['pointerdown', 'pointerup']) document.querySelector('.bn-exit').dispatchEvent(new PointerEvent(t, { pointerId: 5, bubbles: true }));
        I.step(4);
      }
      off?.();
      const h = is.heroes[w];
      out.push([d, w, inside, h.carried, Math.hypot(h.pos.x - s.x, h.pos.z - s.z) > 2.4]);
    }
    return out;
  });
  ok('every door lets both in and out again', doors.every((d) => d[2] >= 1 && !d[3] && d[4]), doors);

  // ---- The evening ----
  const night = await page.evaluate(() => {
    const I = __island, is = I.island, L = is.def.lantern;
    T.put('truck', L.x + 3, L.z + 3);
    is.day.to(1, 1);
    I.step(24);
    return { night: is.day.night, came: I.toys.ending.came, lanterns: I.toys.ending.lanterns, folk: is.folk.friends.length };
  });
  ok('the evening comes, with neighbours and lanterns', night.night > 0.95 && night.came >= 1 && night.lanterns >= 4, night);

  // ---- Budgets, from everywhere ----
  const cost = await page.evaluate(() => {
    const I = __island, is = I.island;
    is.day.to(0, 0.1);
    I.step(1);
    let calls = 0, triangles = 0, where = null;
    for (const dist of [22, 30]) for (let z = -16; z <= 16; z += 8) for (let x = -32; x <= 32; x += 8) {
      if (is.ground.land(x, z) < 0) continue;
      is.camera.snap(x, 1, z, dist);
      I.draw();
      const s = I.state;
      calls = Math.max(calls, s.calls);
      if (s.triangles > triangles) { triangles = s.triangles; where = [x, z, dist]; }
    }
    const m = I.measure(10);
    return { calls, triangles, where, ms: +m.ms.toFixed(2) };
  });
  ok('no more than 100 calls, 155k triangles, 3 ms a step', cost.calls <= 100 && cost.triangles <= 155000 && cost.ms < 3, cost);
  ok('no errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.close();
}
await browser.close();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
