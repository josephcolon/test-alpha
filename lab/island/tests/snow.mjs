// The toys of the snow isle, each by itself and with each other, and that all of it is still there tomorrow.
//   PORT=6122 node tests/snow.mjs [webkit]
import { chromium, webkit } from 'playwright';

const wk = process.argv[2] === 'webkit';
const b = await (wk ? webkit.launch() : chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const ctx = await b.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true }), p = await ctx.newPage(), errors = [];
p.on('pageerror', (e) => errors.push(e.message));
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
// The toys alone: at the place of a step the guide keeps every other button away (DESIGN 9.5; tests/way.mjs plays with it).
const open = async (more = '') => {
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=snow&manual&q=0.3&seed=3${more}`);
  await p.waitForFunction(() => window.__island);
  await p.evaluate(() => {
    const I = window.__island, is = I.island;
    window.is = is;
    I.app.settings.set({ way: 'never' });
    // The state of all toys, read afresh each time.
    Object.defineProperty(window, 'T', { get: () => I.toys });
    window.step = (s) => I.step(s);
    /** Put a hero down somewhere, and the other one out of the way. */
    window.at = (w, x, z, heading = 0) => { is.heroes[w].put(x, z, heading); is.heroes[w === 'truck' ? 'unicorn' : 'truck'].put(0, 13, 0); step(0.2); };
    /** Press the big button, if it offers this. Returns what it does offer. */
    window.press = (w, sec = 0.6) => { const o = is.interact.offer[w], n = o?.icon ?? null; is.interact.press(w); step(0.1); is.interact.release(w); step(sec); return n; };
    /** A held finger that leads this way for a while. */
    window.lead = (w, dx, dz, sec) => {
      const V = document.getElementById('view'), x0 = innerWidth / 2, y0 = innerHeight / 2, l = Math.hypot(dx, dz) || 1;
      if (is.party.count === 1 && is.party.lead !== w) { I.start(1, w); step(0.05); }
      const ev = (type, k) => V.dispatchEvent(new PointerEvent('pointer' + type, { pointerId: 1, clientX: x0 + (dx / l) * 150 * k, clientY: y0 + (dz / l) * 120 * k, bubbles: true, pointerType: 'touch', isPrimary: true }));
      ev('down', 1);
      for (let t = 0; t < sec; t += 0.05) { ev('move', 1 + Math.sin(t * 9) * 0.02); step(0.05); }
      ev('up', 1);
    };
  });
};
const run = (f, a) => p.evaluate(f, a);
/** A new isle for each question, played by this hero. */
const fresh = async (w) => { await open('&nosave'); await run((w) => { __island.start(1, w); step(1); }, w); };

await open('&nosave');
await run(() => { __island.start(1, 'truck'); step(4); });
ok('within seconds the chicks shoot over the ice', await run(() => T.chicks.mode === 'slide'));

// ---- Balls grow, take colour, stack, melt ----
let r = await run(() => {
  const body = is.physics.find('snow0'), out = {};
  body.x = -9; body.z = 9; body.y = is.ground.height(-9, 9) + body.r; body.r = 0.42;
  at('truck', -6.4, 9, -Math.PI / 2);
  const row = () => Array.from({ length: 13 }, (_, i) => is.sand.sample(is.sand.h, -15, 5.5 + i * 0.4)), h0 = row(), r0 = body.r;
  window.log = []; for (let i = 0; i < 6; i++) { lead('truck', -1, 0, 0.5); const h = is.heroes.truck.pos; log.push([h.x, h.z, body.x, body.z].map((v) => +v.toFixed(1)).join()); }
  return { log, r0, r: body.r, x: body.x, furrow: Math.max(...row().map((v, i) => h0[i] - v)) };
});
ok('a pushed ball grows and leaves a furrow', r.r > r.r0 + 0.2 && r.furrow > 0.03, r);
await fresh('truck');
r = await run(() => { const q = is.physics.find('snow1'); q.held = false; q.x = 5; q.z = 5.7; q.y = is.ground.height(5, 5.7) + q.r; q.vx = 1.5; step(1.2); return T.balls.balls[1].bits; });
ok('a ball that rolls through a puddle takes its colour', r > 0, 'bits ' + r);
for (const w of ['truck', 'unicorn']) {
  await fresh(w);
  r = await run((w) => {
    const before = T.figures.stacked, log = [];
    for (let i = 0; i < 2; i++) { const q = T.balls.balls.find((k) => k.on); at(w, q.x + 1.9, q.z + 0.4); log.push(press(w, 2)); step(5); }
    return { n: T.figures.stacked - before, log };
  }, w);
  ok(`${w}: the button makes a snow friend out of balls`, r.n >= 1, r);
}
await fresh('unicorn');
r = await run(() => { const f = T.figures.list.find((k) => k.n > 1), out = []; for (const w of ['unicorn', 'truck']) { at(w, f.x + 1.7, f.z + 1.2); for (let i = 0; i < 2; i++) out.push(press(w, 0.8)); } return { out, wear: T.figures.list.find((k) => k.x === f.x).wear }; });
ok('both dress it, each with things of their own', Object.values(r.wear).filter(Boolean).length >= 3, r);
await fresh('truck');
r = await run(() => { const q = is.physics.find('snow2'); q.on = true; q.held = false; q.r = 0.95; q.x = 15.4; q.z = -12; q.y = 3; is.heroes.truck.put(16.4, -11.6, 0); is.heroes.unicorn.put(14.2, -11.6, 0); let up = 0; for (let i = 0; i < 60; i++) { step(0.05); up = Math.max(up, is.heroes.truck.pos.y); } return { ...T.spring, up, r: q.r }; });
ok('a big ball in the spring wakes the geyser, which lifts them both', r.geysers === 1 && r.up > 1.8, r);
ok('... and there are always balls to be found', await run(() => { step(8); return T.balls.balls.filter((k) => k.on).length >= 4; }));

// ---- Ice ----
await fresh('unicorn');
r = await run(() => { at('unicorn', 10, 1, Math.PI / 2); lead('unicorn', 1, 0, 1.1); const v = is.heroes.unicorn.vx, x = is.heroes.unicorn.pos.x; step(1.2); return { slid: is.heroes.unicorn.pos.x - x, v, ...T.lake }; });
ok('on the ice one glides on after letting go, and leaves lines', r.slid > 0.8 && r.points > 5, r);
r = await run(() => { for (let k = 0; k < 6; k++) { at('unicorn', 10, 1); lead('unicorn', 1, 0, 0.9); lead('unicorn', 0, 1, 0.4); lead('unicorn', -1, 0, 1); lead('unicorn', 0, -1, 0.4); } return T.chicks; });
ok('the chicks walk behind a skater', r.parade > 1, r);
await fresh('truck');
r = await run(() => { const out = []; for (let k = 0; k < 14 && T.stones.games === 0; k++) { const i = T.stones.stones.findIndex((s) => Math.hypot(s[0] - 11.4, s[1] - 3.2) > 1.8); if (i < 0) { step(1); continue; } const s = T.stones.stones[i]; at('truck', s[0] + 1.5, s[1] + (k % 2 ? 0.8 : -1.4)); out.push(press('truck', 4.5)); } return { ...T.stones, out }; });
ok('stones slide into the rings; all three win', r.games >= 1, r);
r = await run(() => { step(12); return T.stones.stones; });
ok('... and are pushed back for another game', r.every((s) => s[1] < 0), r);
await fresh('truck');
r = await run(() => { const n = []; for (let i = 0; i < 7; i++) { at('truck', 20, 2.4); n.push(press('truck', 2.6)); press('truck', 3.4); } return { ...T.hole, n }; });
ok('seven casts bring up seven different things', r.finds === 127, r);
await fresh('unicorn');
r = await run(() => { const s = is.folk.by('seal'); at('unicorn', s.x - 1.4, s.z + 3.6, 0); is.heroes.unicorn.face(s.x, s.z, 1); step(0.6); const out = []; for (let i = 0; i < 4 && !T.hole.juggled; i++) { out.push(is.interact.offer.unicorn?.icon); is.interact.verbs.find((v) => v.id === 'throw' && v.who === 'unicorn').run('unicorn'); step(1.2); } step(6); return { ...T.hole, out }; });
ok('the seal plays with a thrown snowball', r.juggled >= 1, r);

// ---- The sled ----
await fresh('truck');
r = await run(() => { at('truck', 17, 7.4); const icon = press('truck', 1); let both = false; for (let i = 0; i < 60 && !T.sled.rides; i++) { both ||= T.sled.on.truck && T.sled.on.unicorn; lead('truck', 0.2, i % 2 ? 1 : -1, 0.6); } step(0.5); return { icon, both, ...T.sled }; });
ok('one press: up with the balloon and down over the isle, both together', r.rides === 1 && r.both, r);
r = await run(() => { lead('truck', 0, 1, 1.4); step(2); return { truck: is.heroes.truck.carried, z: is.heroes.truck.pos.z, on: T.sled.on, s: is.heroes.truck.rig.root.scale.x }; });
ok('a held finger gets out again, full size', !r.on.truck && !r.on.unicorn && !r.truck && r.s === 1, r);
await fresh('unicorn');
r = await run(() => { for (let i = 0; i < 3; i++) { at('unicorn', -4.2, 0.2); press('unicorn', 0.9); } const lv = T.sled.levels.slice(); at('unicorn', 17, 7.4); is.interact.things.find((t) => t.id === 'sled').acts.unicorn.run('unicorn'); for (let i = 0; i < 900 && T.sled.rides < 1; i++) step(0.05); return { lv, ...T.sled }; });
ok('three shovels of snow make a jump that throws the sled', Math.max(...r.lv) === 3 && r.flown >= 1, r);

// ---- What comes with the blooms ----
await fresh('truck');
r = await run(() => { for (let i = 0; i < 3; i++) { is.grow.bloom(); step(9); } for (let i = 0; i < 12 && T.iceworks.placed < 28; i++) { at('truck', 24.6, 4.4); press('truck', 1.2); const h = T.iceworks.placed < 18; at('truck', h ? 17.8 : 0.4, h ? 10.6 : 1.2); press('truck', 2.6); } return { stage: is.grow.stage, ...T.iceworks }; });
ok('block by block: the ice house and the arch', r.placed === 28, r);
r = await run(() => { const n = T.iceworks.knocks; at('unicorn', 15.6, 12.2); const icon = press('unicorn', 1); return { icon, n: T.iceworks.knocks - n }; });
ok('somebody answers the door of the ice house', r.n === 1, r);
r = await run(() => { const o = []; at('truck', 19, -6); for (let i = 0; i < 3; i++) o.push(press('truck', 0.7)); for (let i = 0; i < 3; i++) { at('truck', 10 - i * 3, 9.6); is.interact.verbs.find((v) => v.id === 'setlamp' && v.who === 'truck').run('truck'); step(0.5); } return { ...T.lanterns, o }; });
ok('three lanterns from the stall, set down where one likes', r.set === 3, r);
r = await run(() => { at('unicorn', -13.6, -7); const icon = press('unicorn', 5); const v = press('unicorn', 6); const t = T.carousel.turns; lead('unicorn', 0, 1, 1.4); step(2); return { icon, v, t, on: T.carousel.on, s: is.heroes.unicorn.rig.root.scale.x }; });
ok('the carousel turns, and lets go again', r.t > 1 && !r.on.unicorn && r.s === 1, r);
r = await run(() => { is.day.to(1, 0.5); step(1.5); at('unicorn', -4, 2.4); is.interact.verbs.find((v) => v.id === 'aurora' && v.who === 'unicorn').run('unicorn'); lead('unicorn', 1, 0.1, 3); lead('unicorn', -0.6, 0.8, 4); step(3); return T.aurora; });
ok('a ribbon of northern light follows her', r.painted === 1 && r.length > 10, r);
r = await run(() => { is.events.emit('hello', { who: 'truck', x: -4, z: 6 }); step(3); return T.figures.choirs + ' ' + T.figures.list.length; });
console.log('     choirs and snow friends:', r);
r = await run(() => { for (const [x, z] of [[-7.6, 11.6], [-11.4, 6], [-14.2, 12.6], [-18, 6.6], [-21, 11.8], [-24.6, 7.4]]) { for (let i = 0; i < 4; i++) is.sand.dig(x, z, 1.4, 0.4); is.events.emit('sand', { x, z, volume: 1 }); step(1.4); } return T.crystals; });
ok('six crystals sleep in the field', r.found === 63, r);

// ---- Tomorrow ----
await open();
await run(() => { __island.start(1, 'truck'); step(1); for (let i = 0; i < 2; i++) { is.grow.bloom(); step(9); } at('truck', 24.6, 4.4); press('truck', 1.2); at('truck', 17.8, 10.6); press('truck', 3); at('truck', -4.2, 0.2); press('truck', 0.9); at('truck', 18.4, -5.6); press('truck', 0.7); at('truck', 8, 10.4); is.interact.verbs.find((v) => v.id === 'setlamp' && v.who === 'truck').run('truck'); const q = T.balls.balls.find((k) => k.on); at('truck', q.x + 1.9, q.z + 0.4); is.interact.things.find((t) => t.id === 'snowball' + T.balls.balls.indexOf(q))?.acts.truck.run('truck'); step(3); const f = is.interact.things.find((t) => t.id === 'figure'); f.acts.unicorn.run('unicorn'); at('unicorn', 10, 1); lead('unicorn', 1, 0, 1.2); step(3); });
const look = () => run(() => ({ placed: T.iceworks.placed, levels: T.sled.levels.join(), lamps: T.lanterns.lamps, figures: T.figures.list.map((f) => [f.x, f.z, f.n, f.wear.scarf]).join('|'), lines: T.lake.points > 3, stage: is.grow.stage }));
const before = await look();
await run(() => { is.save.flush?.(); window.dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange')); });
await p.waitForTimeout(300);
await open();
const after = await look();
ok('everything is still there tomorrow', JSON.stringify(before) === JSON.stringify(after) && before.placed >= 3 && before.lamps === 1, { before, after });
// A save that makes no sense must not break the isle.
r = await run(() => { const k = Object.keys(localStorage).find((n) => n.includes('snow')), d = JSON.parse(localStorage.getItem(k)); for (const n of ['figures', 'balls', 'blocks', 'lamps', 'ice', 'sled', 'pool', 'finds', 'crystals']) d[n] = [[1, 'x'], null, { a: 1 }]; window.onpagehide = null; localStorage.setItem('bad', JSON.stringify(d)); return k; });
await ctx.addInitScript((k) => { const v = localStorage.getItem('bad'); if (v) { localStorage.setItem(k, v); localStorage.removeItem('bad'); } }, r);
await open();
ok('a broken save is no trouble', (await run(() => { __island.start(1, 'truck'); step(3); return __island.broken.length; })) === 0);
ok('no errors', errors.length === 0, errors.slice(0, 3));
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
