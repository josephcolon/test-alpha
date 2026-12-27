// The whole game the way children play it: real touches, real time, from the title, nobody is ever placed.
//   PORT=6103 node tests/journey.mjs <truck|unicorn|two> <isle> [isle ...] [--out dir] [--stay n]
// Starts on the first isle, leads a hero into a workshop there with a held finger, makes something with
// the fingers, comes out wearing it, drives to the ferry, picks the next isle on the map, and so on.
// About a minute an isle. Pictures go to --out.
import { chromium } from 'playwright';

const args = process.argv.slice(2), opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const out = opt('--out'), [who = 'truck', ...isles] = args;
if (!isles.length) isles.push('home', 'seaside');
const DOOR = { home: who === 'unicorn' ? 'tower' : 'garage', seaside: 'garage', farm: 'kitchen', snow: who === 'truck' ? 'shop' : 'cabin', city: who === 'unicorn' ? 'bakery' : 'garage' };
const W = 667, H = 375;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
let bad = 0;
const t0 = Date.now(), ok = (name, value, note = '') => {
  if (!value) bad++;
  console.log(value ? 'ok  ' : 'FAIL', `${who} ${((Date.now() - t0) / 1000).toFixed(0)}s:`, name, typeof note === 'string' ? note : JSON.stringify(note));
};
p.on('pageerror', (e) => ok('no errors', false, e.stack.slice(0, 300)));
p.on('console', (m) => { if (m.type() === 'error') ok('no errors', false, m.text().slice(0, 300)); });
await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isles[0]}&nosave&q=0.5&seed=3`);
await p.waitForFunction(() => window.__island);
await p.waitForTimeout(1200);

const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
const point = (id, x, y) => ({ id, x: Math.min(W - 6, Math.max(6, x)), y: Math.min(H - 6, Math.max(6, y)) });
const wait = (ms) => p.waitForTimeout(ms);
const tap = async (sel) => {
  const b = await p.locator(sel).first().boundingBox();
  if (!b) return false;
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  return true;
};
const until = async (fn, sec, arg) => {
  const end = Date.now() + sec * 1000;
  while (Date.now() < end) { if (await p.evaluate(fn, arg)) return true; await wait(120); }
  return false;
};
const shot = async (name) => { if (out) await p.screenshot({ path: `${out}/${who}-${name}.png` }); };

/** A finger that stays down and follows the road to a place, until `done` says so. */
const drive = async (hero, goal, sec, done) => {
  const two = who === 'two', cx = hero === 'truck' ? 500 : 165, end = Date.now() + sec * 1000;
  await touch('touchStart', [point(1, two ? cx : W / 2, H / 2)]);
  let n = 0;
  while (Date.now() < end && !(await p.evaluate(done))) {
    const a = await p.evaluate(([hero, goal]) => {
      const { island } = __island, h = island.heroes[hero].pos, way = (window.WAY ??= new Float32Array(400)), k = island.ground.path(h.x, h.z, goal.x, goal.z, way);
      // As far ahead as the eye goes along the road.
      let x = goal.x, z = goal.z, d = 0, px = h.x, pz = h.z;
      for (let i = 0; i < k; i++) {
        d += Math.hypot(way[i * 2] - px, way[i * 2 + 1] - pz);
        px = way[i * 2]; pz = way[i * 2 + 1];
        if (d > 3.5) { x = px; z = pz; break; }
      }
      const o = { x: 0, y: 0, z: 0 };
      island.camera.toScreen(x, h.y + 0.5, z, o);
      const l = Math.hypot(x - h.x, z - h.z) || 1;
      return { x: o.x, y: o.y, dx: (x - h.x) / l, dz: (z - h.z) / l };
    }, [hero, goal]);
    // A small hand is never quite still.
    const wob = Math.sin(n++) * 4;
    await touch('touchMove', [two ? point(1, cx + a.dx * 52 + wob, H / 2 + a.dz * 52) : point(1, a.x + wob, a.y)]);
    await wait(60);
  }
  await touch('touchEnd', []);
  return p.evaluate(done);
};

/** Fingers at the bench: touch what glows, stroke a little, press the tick. Two children use two fingers at once. */
const work = async (sec) => {
  const end = Date.now() + sec * 1000;
  let n = 0;
  while (Date.now() < end) {
    const s = await p.evaluate(() => {
      const b = __island.app.shop.bench;
      if (!b) return null;
      const spots = [];
      if (b.phase === 'work') for (const half of b.players === 2 ? [0, 1] : [0]) { const h = {}; if (b.step?.hint(half, h)) spots.push([h.x, h.y, h.motion, h.tx, h.ty]); }
      const ticks = [...document.querySelectorAll('.bn-tick.on')].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      return { spots, ticks, end: b.step?.end };
    });
    if (!s) return true;
    n++;
    if (s.ticks.length && (n % 6 === 0 || !s.spots.length)) for (const t of s.ticks) await p.touchscreen.tap(...t);
    else if (s.spots.length) {
      const at = (k) => s.spots.map(([x, y], i) => point(i + 1, x + Math.sin(k * 1.4) * 16, y + Math.cos(k * 1.4) * 12));
      await touch('touchStart', at(0));
      for (let k = 1; k < 5; k++) { await wait(30); await touch('touchMove', at(k)); }
      await touch('touchEnd', []);
      await wait(40);
    } else await wait(150);
  }
  return false;
};

ok('the title lets us in', (await tap('.card.' + (who === 'two' ? 'both' : who))) && (await until(() => !__island.app.ui.choosing, 5)));
await wait(1200);
for (const [i, isle] of isles.entries()) {
  const leader = who === 'two' ? (i % 2 ? 'unicorn' : 'truck') : who, id = DOOR[isle];
  const door = await p.evaluate((id) => { const s = __island.toys.doors[id]; return { x: s.x + Math.sin(s.facing) * 0.9, z: s.z + Math.cos(s.facing) * 0.9, f: s.facing }; }, id);
  const front = { x: door.x + Math.sin(door.f) * 5, z: door.z + Math.cos(door.f) * 5 };
  await p.evaluate((f) => { window.FRONT = f; }, front);
  const hero = `__island.island.heroes.${leader}.pos`;
  await drive(leader, front, 30, `Math.hypot(${hero}.x - FRONT.x, ${hero}.z - FRONT.z) < 1.6 || __island.shop.phase !== 'out'`);
  const inside = await drive(leader, door, 14, `__island.shop.phase !== 'out'`);
  ok(`${isle}: ${leader} leads into the ${id} with a finger`, inside, await p.evaluate(() => __island.state.truck));
  if (!inside) { await shot(`${isle}-stuck`); break; }
  // Several projects behind one door: a finger on the first picture.
  if (await until(() => document.querySelector('.bn-choice') || __island.shop.bench, 6)) {
    await p.waitForTimeout(900);
    const c = await p.evaluate(() => { const r = document.querySelector('.bn-choice')?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; });
    if (c) await p.touchscreen.tap(c[0], c[1]);
  }
  await until(() => __island.shop.bench?.phase === 'work', 12);
  await shot(`${isle}-bench`);
  const both = await p.evaluate(() => __island.app.shop.bench?.players);
  ok(`${isle}: made with the fingers`, await work(100), `${both} at the bench`);
  await wait(2600);
  await shot(`${isle}-out`);
  const now = await p.evaluate(() => ({ phase: __island.shop.phase, made: __island.island.made.list.map((m) => m.kind), on: __island.island.looks.state().on, carried: __island.state.truck.carried }));
  ok(`${isle}: outside again with what was made`, now.phase === 'out' && now.made.length === i + 1 && !now.carried, now);
  // On to the ferry, and over the sea.
  const next = isles[i + 1];
  if (!next) break;
  const f = await p.evaluate(() => { const d = __island.island.def.dock, k = d.length + 3; return { x: d.x + Math.sin(d.yaw) * k, z: d.z + Math.cos(d.yaw) * k }; });
  const sails = await drive(leader, f, 60, `__island.trip.phase !== 'home'`);
  ok(`${isle}: ${leader} drives onto the ferry`, sails);
  if (!sails) { await shot(`${isle}-ashore`); break; }
  await until(() => __island.trip.phase === 'map', 6);
  await wait(500);
  await shot(`${isle}-map`);
  // The pictures of the isles still slide into place when drawing is slow: a finger that missed tries again, and it must sail then.
  let sailing = false;
  for (let k = 0; k < 3 && !sailing; k++) { await tap(`[data-tap="sail to ${next}"]`); sailing = await until(() => __island.trip.phase !== 'map', 2.5); }
  ok(`${next} is picked on the map`, sailing);
  ok(`${next}: landed`, await until((n) => __island.trip.phase === 'home' && __island.isle === n, 40, next));
  await wait(400);
  const worn = await p.evaluate(() => __island.island.looks.state().on);
  ok(`${next}: still wearing it`, worn.truck === now.on.truck && worn.unicorn === now.on.unicorn, worn);
}
await browser.close();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
