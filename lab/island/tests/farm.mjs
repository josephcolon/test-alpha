// The big toys of the farm, each played by both heroes and with each other; then a reload, and all of it is still there.
//   PORT=6121 node tests/farm.mjs [only]
import { chromium } from 'playwright';

const only = process.argv[2];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }), errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
let bad = 0;
// The toys alone: at the place of a step the guide keeps every other button away (DESIGN 9.5; tests/way.mjs plays with it).
const open = async (query = '&nosave') => {
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6121}/?isle=farm&manual&q=0.3&seed=6${query}`);
  await p.waitForFunction(() => window.__island);
  await p.evaluate(() => {
    const I = __island, is = I.island, q = { x: 0, z: 0 };
    I.app.settings.set({ way: 'never' });
    window.T = {
      is, I, toys: () => I.toys, deeds: [],
      put(w, x, z, h = 0) { is.ground.nearestOpen(x, z, 0.95, q); const H = is.heroes[w], O = is.heroes[w === 'truck' ? 'unicorn' : 'truck'], qx = q.x, qz = q.z; is.ground.nearestOpen(x - 4.5, z - 1, 0.95, q); if (!O.carried && !T.toys().train.ridden) O.put(q.x, q.z); H.put(qx, qz, h); H.heading = h; H.idle = 0; I.step(0.1); },
      /** Hold the finger of one hero to a point, as long as it takes. */
      lead(w, x, z, sec = 9, near = 0.8) {
        const h = is.heroes[w];
        for (let t = 0; t < sec; t += 1 / 60) { const dx = x - h.pos.x, dz = z - h.pos.z, d = Math.hypot(dx, dz); if (d < near) return true; h.idle = 0; h.steer(dx / d, dz / d, 1); I.step(1 / 60); }
        return false;
      },
      offer: (w) => is.interact.offer[w]?.id ?? null,
      icon: (w) => I.state.offer[w],
      /** The big button, held for a while. */
      press(w, sec = 0.2) { is.heroes[w].idle = 0; I.step(0.1); is.interact.press(w); I.step(sec); is.interact.release(w); I.step(0.1); },
      do(w, id, sec = 0.2) { const v = is.interact.verbs.find((k) => k.id === id && k.who === w); const ok = is.interact.auto(w, v, sec); I.step(sec + 0.2); return ok; },
    };
    is.events.on('farm', (e) => T.deeds.push(e.what + ':' + e.kind));
    I.start(2);
    // Both are led by a child: nobody tags along or climbs onto the other.
    const step = I.step.bind(I);
    T.I = Object.create(I, { step: { value: (sec) => { for (let t = 0; t < sec - 1e-6; t += 0.5) { is.heroes.truck.idle = is.heroes.unicorn.idle = 0; step(Math.min(0.5, sec - t)); } } } });
    T.I.step(9);
  });
};
const check = async (name, fn) => {
  if (only && !name.includes(only)) return;
  await open();
  const r = await p.evaluate(fn).catch((e) => ({ ok: false, error: e.message.slice(0, 400) }));
  const good = r.ok && !errors.length;
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'FAIL', name, JSON.stringify(r), errors.splice(0).join(' | '));
};

await check('welcome: the train brings a sheep', () => {
  const t = T.toys().train;
  const h = T.is.heroes.truck.pos;
  return { ok: Math.hypot(t.x - h.x, t.z - h.z) < 11 && t.speed === 0 && t.sheep[1] === 0, t };
});
await check('plough, sow, rain, harvest', () => {
  const out = {};
  for (const w of ['truck', 'unicorn']) {
    const { is, I } = T, P = T.toys().plough, before = T.toys().crops.tilled, z = w === 'truck' ? 7 : 11, C = is.farm ?? null;
    void C;
    T.put(w, P.x + 1.5, P.z);
    I.step(1.6);
    const icon = T.icon(w);
    T.press(w);
    const hitched = T.toys().plough.by;
    T.lead(w, -15, z);
    const h0 = is.sand.sample(is.sand.h, -21, z);
    T.lead(w, -26, z);
    T.press(w);
    const deep = Math.min(...[-1.4, -1.1, -0.9, -0.7, -0.5, 0.5, 0.7, 0.9, 1.1, 1.4].map((d) => is.sand.sample(is.sand.h, -21, z + d)));
    out[w] = { icon, hitched, left: T.toys().plough.by, tilled: T.toys().crops.tilled - before, furrow: +(h0 - deep).toFixed(2) };
    T.put(w, -20, z, -1.57);
    const planted = T.toys().crops.planted;
    T.lead(w, -21, z, 1, 0.3);
    out[w].sowIcon = T.icon(w);
    T.press(w, 2);
    out[w].sown = T.toys().crops.planted - planted;
  }
  return { ok: ['truck', 'unicorn'].every((w) => out[w].hitched === w && !out[w].left && out[w].tilled >= 4 && out[w].furrow > 0.08 && out[w].sown >= 3), out };
});
await check('cloud: calls, rains, drinks, rainbow', () => {
  const { is, I } = T;
  T.put('unicorn', 6, 4);
  I.step(1);
  const icon = T.icon('unicorn');
  T.press('unicorn');
  T.put('unicorn', -10, 7);
  I.step(3);
  const mine = T.toys().water, ripe = T.toys().crops.ripe;
  T.do('unicorn', 'rain', 5);
  const after = T.toys().water;
  I.step(6);
  const grown = T.toys().crops.ripe;
  T.do('unicorn', 'rain', 7);
  const dry = T.toys().water;
  I.step(16);
  return { ok: mine.owner === 'unicorn' && after.rainbow && grown > ripe && dry.thirst && T.toys().water.full > 0.9, icon, mine, after, ripe, grown, dry, end: T.toys().water };
});
await check('truck: fills in the river and sprays a muddy sheep clean', () => {
  const { is, I } = T;
  T.put('truck', 9.6, 2);
  I.step(2.4);
  const full = T.toys().water.tank, s = T.toys().flock.sheep, i = s.findIndex((k) => k.mud > 0.5);
  T.put('truck', s[i].x - 3.6, s[i].z, 1.57);
  I.step(0.2);
  const icon = T.icon('truck');
  T.do('truck', 'spray', 2.5);
  return { ok: full > 0.9 && T.toys().flock.sheep[i].mud < 0.2, full, icon, was: s[i].mud, now: T.toys().flock.sheep[i].mud, i };
});
await check('ditch from the creek waters the roots', () => {
  const { is, I } = T;
  for (let x = -5; x > -12; x -= 0.5) { is.sand.dig(x, 11.4, 0.8, 0.5); is.sand.dig(x, 11.4, 0.8, 0.5); is.sand.dig(x, 11.4, 0.8, 0.5); }
  is.events.emit('sand', { x: -8, z: 11.4, volume: -1 });
  I.step(20);
  const w = is.sand.sample(is.sand.w, -10, 11.4);
  T.put('truck', -11.4, 9.4, 1.57);
  is.events.emit('sand', { x: -9.5, z: 9.8, volume: -1 });
  T.do('truck', 'sow', 1.4);
  I.step(4);
  return { ok: w > 0.1 && T.toys().crops.canal > 0, w, crops: T.toys().crops };
});
await check('sheep: dye, shear, coloured yarn, line', () => {
  const { is, I } = T;
  is.grow.bloom();
  I.step(9);
  const P = is.def.places.paint;
  T.put('unicorn', P.x, P.z + 3);
  T.lead('unicorn', P.x, P.z - 0.8, 3, 0.4);
  const ink = T.toys().paint.brush.ink.unicorn.hex, s = T.toys().flock.sheep[2];
  T.put('unicorn', s.x + 2, s.z);
  I.step(0.3);
  const brush = T.icon('unicorn');
  T.press('unicorn');
  const dyed = T.toys().flock.sheep.filter((k) => k.hex === ink).length;
  const n = T.toys().flock.sheep.findIndex((k) => k.hex === ink), q = T.toys().flock.sheep[n];
  T.put('truck', q.x + 2, q.z);
  I.step(0.3);
  const cut = T.icon('truck');
  T.press('truck', 2);
  const yarn = T.toys().goods.out.yarn;
  I.step(1.5);
  const ball = is.physics.bodies.find((k) => k.on && k.id.startsWith('yarn-'));
  T.put('truck', ball.x + 1.8, ball.z);
  T.do('truck', 'lift', 1);
  const bed = T.toys().goods.truck;
  T.put('truck', is.def.places.wool.x - 2, is.def.places.wool.z + 7);
  I.step(0.3);
  const give = T.icon('truck');
  T.press('truck', 2);
  return { ok: ink > 0 && dyed === 1 && yarn >= 1 && T.toys().late.line.length === 1, ink, brush, dyed, cut, yarn, bed, give, line: T.toys().late.line };
});
await check('train: ride, whistle, points, stops, wagons, off', () => {
  const { is, I } = T, stops = [];
  is.events.on('farm', (e) => { if (e.what === 'arrived') stops.push(e.kind); });
  const t = T.toys().train;
  T.put('truck', t.x - 2.5, t.z);
  is.heroes.unicorn.put(t.x + 2.5, t.z);
  I.step(0.4);
  const icon = T.icon('truck');
  T.press('truck');
  T.press('unicorn');
  I.step(2);
  const ridden = T.toys().train.ridden;
  let far = 0;
  for (let k = 0; k < 75; k++) { I.step(1); far = Math.max(far, Math.hypot(is.heroes.truck.pos.x - t.x, is.heroes.truck.pos.z - t.z)); }
  const mid = T.toys().train;
  for (let k = 0; k < 60 && !T.toys().train.here; k++) I.step(0.5);
  I.step(0.3);
  const off = T.icon('truck');
  T.press('truck');
  T.press('unicorn');
  I.step(2);
  const end = T.toys().train, u = I.state;
  return { ok: ridden === 2 && stops.length >= 3 && end.ridden === 0 && mid.wagons.length >= 2 && !u.truck.carried && !u.unicorn.carried && far > 25, icon, ridden, stops, far, wagons: mid.wagons, off, truck: [u.truck.x, u.truck.z], unicorn: [u.unicorn.x, u.unicorn.z] };
});
await check('train: a finger along the rails is faster, against them it stands', () => {
  const { is, I } = T, t = T.toys().train;
  T.put('truck', t.x - 2.5, t.z);
  T.do('truck', 'horn');
  is.interact.things.find((k) => k.id === 'train').acts.truck.run('truck');
  I.step(6);
  const cruise = T.toys().train.speed, push = (s) => { for (let k = 0; k < 60; k++) { const T2 = is.heroes.truck; T2.steer(Math.sin(T2.heading) * s, Math.cos(T2.heading) * s, 1); I.step(1 / 30); } return T.toys().train.speed; };
  const quick = push(1), slow = push(-1);
  I.step(3);
  return { ok: cruise > 3 && quick > cruise + 1 && slow < 1 && T.toys().train.speed > 2, cruise, quick, slow };
});
await check('grain to sack to pie, hay from the straw', () => {
  const { is, I } = T, C = is.def.places;
  const i = is.interact;
  void i;
  T.put('truck', -9, 5.6);
  T.lead('truck', -4.6, 5.6, 4);
  T.lead('truck', -9, 6.9, 4);
  T.lead('truck', -4.6, 6.9, 4);
  const bed = T.toys().goods.truck;
  T.put('truck', C.watermill.x + 4.6, C.watermill.z + 3.4);
  I.step(0.3);
  const icon = T.icon('truck');
  T.press('truck', 3);
  I.step(12);
  const mill = T.toys().mills, sacks = T.toys().goods.out.sack;
  T.put('truck', C.watermill.x + 3.4, C.watermill.z + 4.6);
  I.step(1.8);
  T.press('truck', 1.5);
  const load = T.toys().goods.truck;
  T.put('truck', C.kitchen.x + 2, C.kitchen.z + 6);
  I.step(0.3);
  const cook = T.icon('truck');
  T.press('truck', 2);
  I.step(6);
  return { ok: bed.length >= 2 && mill.ground >= 2 && T.toys().mills.baked >= 1 && T.toys().goods.out.pie >= 1, bed, icon, mill, sacks, load, cook, end: T.toys().mills };
});
await check('hay: stack, tumble, a chick', () => {
  const { is, I } = T, H = is.def.places.hay;
  for (let k = 0; k < 4 && T.toys().hay.pile < 6; k++) {
    const c = is.physics.bodies.filter((q) => q.on && !q.held && q.id.startsWith('hay-')).sort((a, c2) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(c2.x - H.x, c2.z - H.z))[0];
    if (!c) break;
    T.put('truck', c.x + 2, c.z);
    I.step(1.8);
    T.do('truck', 'lift', 1.6);
    T.put('truck', H.x, H.z + 3.6);
    I.step(0.3);
    T.press('truck', 2);
  }
  const pile = T.toys().hay.pile, chicks = T.toys().ducks.count;
  I.step(2);
  T.put('truck', H.x, H.z + 7, 3.14);
  T.lead('truck', H.x, H.z, 3, 0.3);
  I.step(1);
  return { ok: pile >= 4 && T.toys().hay.pile === 0 && T.toys().ducks.count === chicks + 1, pile, end: T.toys().hay, chicks: T.toys().ducks.count };
});
await check('surprises: scarecrow, gust, giant pumpkin, coloured cloud from a sack', () => {
  const { is, I } = T, f = is.interact.things;
  f.find((k) => k.id === 'scarecrow').acts.truck.run('truck');
  f.find((k) => k.id === 'windmill-blow').acts.unicorn.run('unicorn');
  I.step(1);
  const spin = T.toys().mills.spin, dances = T.toys().decor.dances;
  f.find((k) => k.id === 'cloud').acts.unicorn.run('unicorn');
  T.put('unicorn', -5.4, 6.9);
  I.step(3);
  for (let k = 0; k < 4; k++) { T.do('unicorn', 'rain', 6); I.step(9); }
  const big = T.toys().crops.giant;
  for (let k = 0; k < 14 && !T.deeds.includes('giant:pumpkin'); k++) { is.heroes.truck.put(-9, 3); T.lead('unicorn', -5.4 + (k % 2 ? 3 : -3), 6.9, 2); T.lead('unicorn', -5.4, 6.9, 2, 0.5); }
  return { ok: spin > 1 && dances === 1 && T.deeds.includes('giant:pumpkin'), spin, big, out: T.toys().goods.out };
});
await check('heavy: everything out, everywhere', () => {
  const { is, I } = T, worst = { calls: 0, tris: 0, at: null };
  for (let k = 0; k < 3; k++) { is.grow.bloom(); I.step(11); }
  for (let x = -27; x < -4; x += 2) for (let z = 4; z < 14; z += 2) { is.events.emit('sand', { x, z, volume: -0.1 }); }
  T.put('truck', -20, 8);
  const sow = () => { for (let x = -27; x < -4; x += 2.4) for (let z = 4; z < 14; z += 2.4) { is.heroes.truck.put(x, z); T.do('truck', 'sow', 0.05); } };
  sow();
  sow();
  for (let x = -27; x < -4; x += 2.4) { is.heroes.truck.put(x, 6); I.step(0.05); }
  // Three of each kind of thing lie wherever the children are.
  const all = is.physics.bodies.filter((q) => /^(carrot|pumpkin|corn|sunflower|wheat|apple|yarn|sack|pie|hay)-[0-2]$/.test(q.id));
  I.step(30);
  for (const x of [-22, -14, -6, 4, 14, 24]) for (const z of [-8, 3, 9]) for (const d of [3, 14]) {
    if (is.ground.land(x, z) < 0.3) continue;
    T.put('truck', x, z);
    T.put('unicorn', x + d, z);
    all.forEach((q, i) => { q.on = true; if (!q.held) { q.x = x + 3 + (i % 6); q.z = z - 3 + ((i / 6) | 0); q.y = 3; } });
    I.step(2.2);
    I.draw();
    const s = I.state;
    worst.calls = Math.max(worst.calls, s.calls);
    if (s.triangles > worst.tris) { worst.tris = s.triangles; worst.at = [x, z, d]; }
  }
  const ms = I.measure(8);
  return { ok: worst.calls <= 100 && worst.tris <= 150000 && ms.ms < 3, worst, ms, crops: T.toys().crops, goods: T.toys().goods.out };
});

// ---- Kept ----
if (!only || only === 'kept') {
  await open('');
  await p.evaluate(() => { localStorage.clear(); });
  await open('');
  const before = await p.evaluate(() => {
    const { is, I } = T;
    is.grow.bloom();
    I.step(9);
    is.interact.things.find((k) => k.id === 'points').acts.truck.run('truck');
    is.interact.things.find((k) => k.id === 'link2').acts.truck.run('truck');
    const s = T.toys().flock.sheep[3];
    T.put('truck', s.x + 2, s.z);
    is.interact.things.find((k) => k.id === 'sheep3').acts.truck.run('truck');
    I.step(3);
    T.put('truck', -9, 6.9);
    T.lead('truck', -4.6, 6.9, 4);
    I.step(3);
    is.save.flush?.();
    dispatchEvent(new Event('pagehide'));
    document.dispatchEvent(new Event('visibilitychange'));
    const t = T.toys();
    return { crops: t.crops, goods: t.goods, train: [t.train.way, t.train.wagons], hay: t.hay.pile, stage: is.grow.stage };
  });
  await open('');
  const after = await p.evaluate(() => { const t = T.toys(); return { crops: t.crops, goods: t.goods, train: [t.train.way, t.train.wagons], hay: t.hay.pile, stage: T.is.grow.stage, wool: t.flock.sheep[3].wool }; });
  const total = (g) => Object.entries(g.out).filter(([k]) => k !== 'hay').reduce((n, [, v]) => n + v, 0);
  const good = after.stage === before.stage && after.train[0] === before.train[0] && after.train[1].length === before.train[1].length && Math.abs(after.crops.planted - before.crops.planted) < 1 && total(after.goods) === total(before.goods) && !errors.length;
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'FAIL', 'kept over a reload', JSON.stringify({ before, after }), errors.join(' | '));
}
await b.close();
console.log(bad ? bad + ' FAILED' : 'the farm plays');
process.exit(bad ? 1 : 0);
