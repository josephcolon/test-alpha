// The workshops inside the game: PORT=6103 node tests/work.mjs [chromium|webkit].
// Every workshop door on every isle, by one and by two players, half made and finished, with odd saves,
// mashing and many visits. The clock is driven by hand; tests/journey.mjs does the same in real time.
import { chromium, webkit } from 'playwright';

const kind = process.argv[2] ?? 'chromium';
const url = `http://127.0.0.1:${process.env.PORT ?? 6011}/`;
const browser = kind === 'webkit' ? await webkit.launch() : await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'],
});
let bad = 0;
const ok = (name, value, note = '') => {
  if (!value) bad++;
  console.log(value ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note));
};
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
const page = await context.newPage(), errors = [];
page.on('pageerror', (e) => errors.push(e.stack.slice(0, 400)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<p>' }));

/** Lay out a save where no game writes over it, then open the game. */
const open = async (query, save = {}) => {
  if (save) {
    await page.goto(url + 'blank');
    await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, save);
  }
  await page.goto(`${url}?manual&seed=5&q=0.5&${query}`);
  await page.waitForFunction(() => window.__island);
  await page.evaluate(hands);
};

/** Runs in the page. */
function hands() {
  const I = window.__island, W = (window.W = {});
  const view = document.getElementById('view'), o = { x: 0, y: 0, z: 0 };
  W.n = 0;
  W.touch = (type, id, x, y, on = view) => on.dispatchEvent(new PointerEvent('pointer' + type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, button: 0 }));
  /** Stand in front of a door. */
  W.stand = (id, who, away = 6.5) => {
    const s = I.toys.doors[id], { ground, heroes } = I.island, spot = { x: 0, z: 0 };
    ground.nearestOpen(s.x + Math.sin(s.facing) * away, s.z + Math.cos(s.facing) * away, 1, spot);
    heroes[who].put(spot.x, spot.z, s.facing + Math.PI);
    I.step(1.2);
  };
  /** Lead the hero in with a finger that stays down. Seconds until the bench is open, or -1. */
  W.drive = (id, who, max = 12) => {
    const s = I.toys.doors[id], is = I.island, two = is.party.count === 2;
    let t = 0;
    // Alone the finger lies on the door; two children lead with little sticks, each in its own half.
    const cx = who === 'truck' ? 640 : 200;
    for (; t < max && I.shop.phase !== 'in'; t += 0.1) {
      const h = is.heroes[who].pos, dx = s.x + Math.sin(s.facing) * 0.4 - h.x, dz = s.z + Math.cos(s.facing) * 0.4 - h.z, d = Math.hypot(dx, dz) || 1;
      if (two && t === 0) W.touch('down', 1, cx, 200);
      is.camera.toScreen(s.x + Math.sin(s.facing) * 0.4, 1.2, s.z + Math.cos(s.facing) * 0.4, o);
      if (two) W.touch('move', 1, cx + (dx / d) * 50, 200 + (dz / d) * 50);
      else W.touch(t === 0 ? 'down' : 'move', 1, Math.min(835, Math.max(5, o.x)), Math.min(385, Math.max(5, o.y)));
      I.step(0.1);
    }
    W.touch('up', 1, 0, 0);
    return I.shop.phase === 'in' ? +t.toFixed(1) : -1;
  };
  /** Work with taps only at whatever glows, `most` steps of the plan, or to the end. */
  W.work = (most = 99, sec = 500) => {
    const app = I.app;
    let t = 0;
    const from = app.shop.bench?.index ?? 0;
    for (; t < sec && app.shop.bench; t += 0.15) {
      const b = app.shop.bench;
      if (b.phase === 'work') {
        if (b.index - from >= most) return t;
        const tick = document.querySelectorAll('.bn-tick.on');
        for (const h of b.players === 2 ? [0, 1] : [0]) {
          const hint = {};
          if (b.phase === 'work' && b.step?.hint(h, hint)) {
            const root = document.querySelector('.bn');
            W.touch('down', 11 + h, hint.x, hint.y, root);
            I.step(0.05);
            W.touch('up', 11 + h, hint.x, hint.y, root);
          }
        }
        if (++W.n % 8 === 0) for (const e of tick) W.touch('down', 20, 0, 0, e);
      }
      I.step(0.15);
    }
    return t;
  };
  W.exit = () => { const e = document.querySelector('.bn-exit'); if (!e) return; W.touch('down', 30, 0, 0, e); W.touch('up', 30, 0, 0, e); };
  W.after = (id) => {
    I.step(3);
    const s = I.toys.doors[id], h = I.island.heroes, out = [];
    for (const w of ['truck', 'unicorn']) {
      const c = h[w], dx = c.pos.x - s.x, dz = c.pos.z - s.z;
      out.push({ w, out: +(dx * Math.sin(s.facing) + dz * Math.cos(s.facing)).toFixed(1), carried: c.carried, seen: c.rig.root.visible });
    }
    return { phase: I.shop.phase, heroes: out, busy: s.busy, buttons: document.getElementById('ui').classList.contains('sailing') ? 'hidden' : 'visible', input: I.app.input.on, layer: document.querySelectorAll('.bn').length };
  };
  W.fine = (r) => r.phase === 'out' && !r.busy && r.input && r.layer === 0 && r.buttons === 'visible' && r.heroes.every((h) => h.out > 3 && !h.carried && h.seen);
}

const DOORS = { home: ['garage', 'tower'], seaside: ['garage'], farm: ['barn', 'kitchen'], snow: ['shop', 'cabin'], city: ['garage', 'bakery', 'station'] };

// ---- Every door ----
for (const [isle, doors] of Object.entries(DOORS)) {
  for (const count of [1, 2]) {
    await open(`isle=${isle}`);
    for (const [i, id] of doors.entries()) {
      const who = (i + count) % 2 ? 'truck' : 'unicorn';
      const r = await page.evaluate(([id, who, count]) => {
        const I = __island;
        I.start(count, who);
        W.stand(id, who);
        const other = I.island.heroes[who].mate;
        // The friend is far away: it has to come along all the same.
        other.put(I.island.def.places.start.x, I.island.def.places.start.z);
        const sec = W.drive(id, who), time = I.island.time, made = I.island.made.list.length;
        const both = Object.values(I.island.heroes).every((h) => h.carried);
        I.step(4);
        const paused = I.island.time === time, players = I.app.shop.bench?.players, project = I.shop.project;
        const at = I.shop.bench;
        W.exit();
        I.step(0.8);
        const left = W.after(id);
        // Still at the door with the finger away: nobody is pulled in again.
        I.step(4);
        const again = I.shop.phase;
        W.stand(id, who);
        const back = W.drive(id, who);
        const kept = I.shop.bench && I.shop.bench.seed === at?.seed && String(I.shop.bench.steps) === String(at?.steps);
        const work = W.work();
        const done = W.after(id);
        return { sec, both, paused, players, project, left, fineLeft: W.fine(left), again, back, kept, work: +work.toFixed(0), done, fineDone: W.fine(done), made: I.island.made.list.length - made, looks: I.island.looks.state().on };
      }, [id, who, count]);
      const name = `${isle} ${id}, ${count} player${count > 1 ? 's' : ''}, ${who} first`;
      ok(`${name}: a held finger leads both in`, r.sec > 0 && r.both && r.players === count, `${r.sec} s ${r.project}`);
      ok(`${name}: the isle waits, the arrow leads out, nobody is pulled in again`, r.paused && r.fineLeft && r.again === 'out', r.fineLeft ? '' : r.left);
      ok(`${name}: the draft waits; taps alone finish it; it is kept and worn`, r.back > 0 && r.kept && r.fineDone && r.made === 1 && (r.project === 'cake' || r.looks[r.project === 'truck-garage' ? 'truck' : 'unicorn']), `work ${r.work} s ${r.fineDone ? '' : JSON.stringify(r.done)}`);
    }
  }
}

// ---- What was made travels along ----
await open('isle=home');
let r = await page.evaluate(() => {
  const I = __island, out = {};
  I.start(1, 'truck');
  for (const [id, who] of [['garage', 'truck'], ['tower', 'unicorn']]) {
    W.stand(id, 'truck');
    W.drive(id, 'truck');
    W.work();
    W.after(id);
    out[who] = JSON.stringify(I.island.looks.get(who));
  }
  I.travel('farm');
  const far = I.island.looks;
  return { same: JSON.stringify(far.get('truck')) === out.truck && JSON.stringify(far.get('unicorn')) === out.unicorn, on: far.state().on, broken: I.broken };
});
ok('wheels and dress are worn on the next isle too', r.same && r.on.truck && r.on.unicorn && !r.broken.length, r);
await page.evaluate(() => __island.app.book.close());
await open('isle=snow', null);
r = await page.evaluate(() => __island.island.looks.state().on);
ok('and after the page was closed', r.truck && r.unicorn, r);

// ---- The newest thing wins, nothing is lost ----
r = await page.evaluate(() => {
  const I = __island, is = I.island, hats = () => is.heroes.unicorn.slot.hat.children.filter((c) => c.visible).length;
  I.start(1, 'unicorn');
  const look = { ...is.looks.get('unicorn'), hat: 'crown', garment: null };
  is.looks.set('unicorn', look, true);
  const made = hats();
  const tree = is.interact.list?.find?.((t) => t.id === 'hatstand');
  const act = [...(is.interact.things ?? is.interact.list ?? [])].find((t) => t.id === 'hatstand');
  act?.acts.unicorn.run('unicorn');
  const over = hats();
  is.looks.set('unicorn', look, true);
  return { tree: !!(tree ?? act), hat: is.looks.get('unicorn').hat, made, over, again: hats(), wear: is.global.get('wear', null)?.unicorn };
});
ok('never two hats at once', r.tree && r.made === 1 && r.over === 1 && r.again === 1 && r.wear.hat === null, r);
r = await page.evaluate(() => {
  const I = __island, is = I.island, look = is.looks.get('truck');
  is.looks.set('truck', { ...look, patterns: { cab: ['stars', 0xffffff], bed: ['dots', 0xffffff] } }, true);
  is.paint.paint(is.paint.get('truck:cab'), { color: 0x7cc8ee }, 'truck', 'cab');
  return is.looks.get('truck').patterns;
});
ok('a brush goes over what was sprayed, only where it paints', !r.cab && r.bed, r);

// ---- Awkward moments ----
await open('isle=home');
r = await page.evaluate(() => {
  const I = __island, h = I.island.heroes;
  I.start(1, 'truck');
  W.stand('garage', 'truck');
  h.unicorn.board(h.truck);
  I.step(1);
  const riding = !!h.unicorn.mount, sec = W.drive('garage', 'truck');
  W.exit();
  I.step(0.8);
  return { riding, sec, after: W.after('garage') };
});
ok('the friend riding on top comes in and out too', r.riding && r.sec > 0 && r.after.phase === 'out' && r.after.input && r.after.heroes.every((h) => h.seen), r);

await open('isle=seaside');
r = await page.evaluate(() => {
  const I = __island, is = I.island, spot = { x: 0, z: 0 }, b = is.scenery.boats[2].body;
  I.start(2);
  // Further off than this a friend on land would fly to the free seat, so the boat floats just off the garage.
  const door = I.toys.doors.garage;
  let best = 99;
  for (let x = -40; x < -20; x++) for (let z = -14; z < 14; z++) {
    const d = Math.hypot(x - door.x, z - door.z - 4);
    if (is.ground.depth(x, z) > 0.9 && d < best) { best = d; b.x = x; b.z = z; }
  }
  is.ground.nearestOpen(b.x, b.z, 0.9, spot);
  W.stand('garage', 'truck');
  is.heroes.unicorn.put(spot.x, spot.z);
  is.interact.things.find((t) => t.id === 'ride2').acts.unicorn.run('unicorn');
  I.step(2);
  I.step(1);
  const seats = is.heroes.unicorn, sailing = Math.hypot(seats.pos.x - b.x, seats.pos.z - b.z) < 1.5 && Math.abs(seats.rig.root.scale.x - 1) > 0.05;
  W.stand('garage', 'truck');
  const sec = W.drive('garage', 'truck'), work = W.work();
  I.step(4);
  const t = is.heroes.truck;
  return { best, players: I.shop.players, sailing, sec, work: +work.toFixed(0), phase: I.shop.phase, truck: !t.carried && t.rig.root.visible, input: I.app.input.on, made: is.made.list.length };
});
ok('a friend out in a boat stays there, and the work is done all the same', r.sailing && r.sec > 0 && r.phase === 'out' && r.truck && r.input && r.made === 1, r);

// Half way through, two children: the page is closed, then one child comes back alone.
await open('isle=home');
r = await page.evaluate(() => {
  const I = __island;
  I.start(2);
  W.stand('garage', 'truck');
  W.drive('garage', 'truck');
  W.work(2);
  I.step(1);
  dispatchEvent(new Event('pagehide'));
  return { i: I.app.shop.bench.index, plan: String(I.shop.bench.steps) };
});
await open('isle=home', null);
const back = await page.evaluate(() => {
  const I = __island;
  I.start(1, 'unicorn');
  W.stand('garage', 'unicorn');
  W.drive('garage', 'unicorn');
  const b = I.app.shop.bench, out = { i: b.index, plan: String(I.shop.bench.steps), players: b.players };
  W.work();
  return { ...out, after: W.fine(W.after('garage')), made: I.island.made.list.length };
});
ok('closed half way with two, finished by one', r.i >= 2 && back.i === r.i && back.plan === r.plan && back.players === 1 && back.after && back.made === 1, { r, back });

await page.emulateMedia({ reducedMotion: 'reduce' });
await open('isle=home');
r = await page.evaluate(() => {
  const I = __island;
  I.start(1, 'unicorn');
  W.stand('tower', 'unicorn');
  const sec = W.drive('tower', 'unicorn');
  W.work();
  return { reduced: I.app.reduced, sec, after: W.fine(W.after('tower')), on: I.island.looks.state().on.unicorn };
});
ok('with reduced motion as well', r.reduced && r.sec > 0 && r.after && r.on, r);
await page.emulateMedia({ reducedMotion: null });

// ---- Odd saves ----
for (const looks of [5, { truck: 7, unicorn: 'x' }, { truck: { wheels: [1], spray: '%%', patterns: { cab: 3 } }, unicorn: { garment: { kind: 9 }, hat: 4, hair: { hues: 1 }, legs: [] } }]) {
  await open('isle=home', { 'road-home-islands-2': JSON.stringify({ looks, visits: 'no', made: [{ id: 1, kind: 'cake', isle: 'home', choices: { beads: 3 } }], 'bench:draft:truck-garage': { v: 1, seed: 3, i: 99, store: {} } }) });
  r = await page.evaluate(() => {
    const I = __island;
    I.start(1);
    W.stand('garage', 'truck');
    const sec = W.drive('garage', 'truck');
    I.step(2);
    W.exit();
    I.step(0.8);
    return { sec, broken: I.broken, after: W.fine(W.after('garage')) };
  });
  ok('an odd save opens and works', r.sec > 0 && !r.broken.length && r.after, JSON.stringify(looks).slice(0, 60));
}

// ---- A broken bench lets everybody out ----
const before = errors.length;
await open('isle=home');
r = await page.evaluate(() => {
  const I = __island;
  I.start(2);
  W.stand('garage', 'truck');
  W.drive('garage', 'truck');
  I.app.shop.bench.project.update = () => { throw new Error('on purpose'); };
  I.step(1.2);
  return W.after('garage');
});
errors.length = before;
ok('when a bench breaks, the door opens', r.phase === 'out' && r.heroes.every((h) => !h.carried), r);

// ---- Mashing at the door and at the bench ----
r = await page.evaluate(() => {
  const I = __island, g = I.island.rng, view = document.getElementById('view');
  let opened = 0, was = 'out';
  I.start(2);
  W.stand('garage', 'truck');
  for (let i = 0; i < 2600; i++) {
    const bn = document.querySelector('.bn'), on = bn ?? (g.range(0, 1) < 0.2 ? document.querySelectorAll('.act')[g.int(0, 1)] : view);
    W.touch(g.pick(['down', 'move', 'up', 'cancel']), g.int(1, 9), g.range(0, 844), g.range(0, 390), on);
    if (g.range(0, 1) < 0.01) W.exit();
    if (i % 500 === 0 && !bn && I.shop.phase === 'out' && !I.island.doors.busy) W.drive('garage', 'truck');
    I.step(0.05);
    if (I.shop.phase === 'in' && was !== 'in') opened++;
    was = I.shop.phase;
  }
  for (let i = 1; i < 10; i++) W.touch('cancel', i, 0, 0);
  if (I.app.shop.bench) { W.exit(); I.step(1); if (I.app.shop.bench) W.work(); }
  if (I.trip.phase !== 'home') { for (let t = 0; t < 30 && I.trip.phase !== 'home'; t++) { I.pick(null); I.step(1); } }
  I.step(6);
  return { opened, phase: I.shop.phase, carried: Object.values(I.island.heroes).map((h) => h.carried && !h.mount), broken: I.broken };
});
ok('mashing at door and bench leaves nobody stuck', r.phase === 'out' && !r.carried.some(Boolean), r);

// ---- Nothing is left behind ----
if (kind === 'chromium') {
  await open('isle=home');
  await page.evaluate(() => __island.start(1));
  // From outside, between two turns of the page: only then is everything freed that can be.
  const cdp = await context.newCDPSession(page), log = [];
  await cdp.send('HeapProfiler.enable');
  for (let n = 0; n < 20; n++) {
    const row = await page.evaluate((id) => {
      const I = __island;
      W.stand(id, 'truck');
      W.drive(id, 'truck');
      I.step(1);
      I.draw();
      W.exit();
      I.step(0.8);
      W.after(id);
      I.draw();
      const m = I.memory;
      return [m.geometries, m.textures, m.programs, m.elements];
    }, n % 2 ? 'tower' : 'garage');
    for (let k = 0; k < 2; k++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(20); }
    const u = await cdp.send('Runtime.getHeapUsage');
    log.push([...row, +((u.usedSize + (u.backingStorageSize ?? 0)) / 1e6).toFixed(1)]);
  }
  const from = log[9], to = log[19];
  ok('twenty visits leave nothing behind', from.slice(0, 4).join() === to.slice(0, 4).join() && to[4] - from[4] < 1.5, [from, to]);
}
ok('no errors', errors.length === 0, errors.slice(0, 4).join(' | '));
await browser.close();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
