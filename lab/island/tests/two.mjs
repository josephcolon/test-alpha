// Two children on one screen: thumbs on the big buttons steer, and nobody is taken along without being asked.
//   PORT=6104 node tests/two.mjs [webkit]
import { chromium, webkit } from 'playwright';

const wk = process.argv[2] === 'webkit';
const b = await (wk ? webkit.launch() : chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
let bad = 0;
const errors = [];
const ok = (name, v, note = '') => {
  if (!v) bad++;
  console.log(v ? 'ok  ' : 'FAIL', name, note);
};
const open = async (isle) => {
  const p = await (await b.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true })).newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&manual&nosave&q=0.5&seed=3`);
  await p.waitForFunction(() => window.__island);
  await p.evaluate(() => {
    /** A finger that goes down on whatever is under it and keeps talking to that. */
    const held = new Map();
    window.F = {
      ev(kind, id, x, y) { const el = kind === 'down' ? document.elementFromPoint(x, y) : held.get(id); if (kind === 'down') held.set(id, el); el?.dispatchEvent(new PointerEvent('pointer' + kind, { bubbles: true, pointerId: id, clientX: x, clientY: y, width: 24, height: 24, pointerType: 'touch' })); if (kind === 'up') held.delete(id); return el?.dataset?.tap ?? el?.id; },
      slide(id, x, y, dx, dy) { for (let i = 1; i <= 8; i++) { F.ev('move', id, x + (dx * i) / 8, y + (dy * i) / 8); __island.step(0.04); } },
      middle(name) { const el = [...document.querySelectorAll('[data-tap]')].find((e) => e.dataset.tap === name); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
      at() { const s = __island.state; return { t: { ...s.truck }, u: { ...s.unicorn } }; },
      far(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); },
    };
  });
  return p;
};

const p = await open('farm');
let r = await p.evaluate(() => {
  __island.start(1, 'truck'); __island.step(2); __island.draw();
  const m = F.middle('be the friend'), a = F.at(), lead = __island.island.party.lead, name = F.ev('down', 1, m[0], m[1]);
  F.slide(1, m[0], m[1], 190, 0); __island.step(1.6);
  const n = F.at(), same = __island.island.party.lead === lead;
  F.ev('up', 1, m[0] + 190, m[1]); __island.step(1);
  // Resting there for a while changes nobody either; a short tap does.
  F.ev('down', 2, m[0], m[1]); const t0 = performance.now(); while (performance.now() - t0 < 900); __island.step(4); F.ev('up', 2, m[0], m[1]); __island.step(0.5);
  const rested = __island.island.party.lead === lead;
  F.ev('down', 3, m[0], m[1]); F.ev('up', 3, m[0], m[1]); __island.step(0.5);
  return { name, went: F.far(a.t, n.t), same, rested, tapped: __island.island.party.lead !== lead };
});
ok('a thumb that slides off the friend button steers', r.went > 3 && r.same, JSON.stringify(r));
ok('a resting thumb there changes nobody, a tap does', r.rested && r.tapped);

r = await p.evaluate(() => {
  __island.start(2, 'truck'); __island.step(2); __island.draw(); __island.step(0.2); __island.draw();
  const A = F.middle('unicorn does it'), B = F.middle('truck does it'), a = F.at(), on = [F.ev('down', 1, ...A), F.ev('down', 2, ...B)];
  F.slide(1, ...A, 80, 0); F.slide(2, ...B, -80, 0); __island.step(2);
  const n = F.at(); F.ev('up', 1, 0, 0); F.ev('up', 2, 0, 0); __island.step(1);
  return { on, u: F.far(a.u, n.u), t: F.far(a.t, n.t) };
});
ok('two thumbs on the two big buttons steer both', r.u > 1.5 && r.t > 1.5, JSON.stringify(r));
await p.close();

/** The truck goes in while the unicorn's child is steering her somewhere else. */
const q = await open('home');
const away = () => q.evaluate(() => {
  const I = __island, is = I.island, H = is.heroes, d = is.doors.get('garage'), s = I.toys.doors.garage;
  I.start(2, 'truck'); I.step(1);
  const out = (k) => [s.x + Math.sin(s.facing) * k, s.z + Math.cos(s.facing) * k];
  H.truck.put(...out(3.4), s.facing + Math.PI); H.unicorn.put(6, 9);
  // She walks to and fro all the time.
  window.cx = 6; window.cz = 9;
  window.busy = (sec) => { for (let i = 0; i < sec * 4; i++) { H.unicorn.goTo(cx + (i % 8 < 4 ? 3 : -3), cz); H.unicorn.idle = 0; I.step(0.25); } };
  I.step(0.3);
  d.knock('truck');
  busy(3);
  return { asking: is.together.asking, invite: !!document.querySelector('.invite'), carried: H.unicorn.carried, inside: d.inside };
});
r = await away();
ok('a door asks the other child first', r.asking && r.invite && !r.carried && r.inside === null, JSON.stringify(r));
r = await q.evaluate(() => {
  const el = document.querySelector('.invite'), b = el.getBoundingClientRect(), left = b.left + b.width / 2 < innerWidth / 2;
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9 }));
  __island.step(4);
  document.querySelector('.bn-choice')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 }));
  __island.step(3);
  return { left, size: b.width, asking: __island.island.together.asking, inside: __island.island.doors.get('garage').inside, open: __island.app.shop.busy };
});
ok('its button is on her side and big, and a tap takes both in', r.left && r.size >= 72 && !r.asking && r.inside && r.open, JSON.stringify(r));

// Inside: the arrow of one child asks the other one while that one works.
r = await q.evaluate(async () => {
  const I = __island; for (let i = 0; i < 24; i++) I.step(0.25); I.draw();
  const tap = (name) => { const el = [...document.querySelectorAll('[data-tap]')].filter((e) => e.dataset.tap === name); for (const k of ['down', 'up']) el[0]?.dispatchEvent(new PointerEvent('pointer' + k, { bubbles: true, pointerId: 5 })); return el.length; };
  const names = [...document.querySelectorAll('[data-tap^="bench-exit"]')].map((e) => { const q = e.getBoundingClientRect(); return [e.dataset.tap, Math.round(q.left + q.width / 2), e.className]; });
  const work = () => { const c = document.elementFromPoint(innerWidth * 0.8, innerHeight * 0.45); for (const k of ['down', 'up']) c.dispatchEvent(new PointerEvent('pointer' + k, { bubbles: true, pointerId: 6, clientX: innerWidth * 0.8, clientY: innerHeight * 0.45, width: 20, height: 20, pointerType: 'touch' })); I.step(0.25); };
  work(); tap('bench-exit'); I.step(0.5); work(); I.step(1);
  const stays = I.app.shop.busy && I.shop.phase === 'in'; tap('bench-exit-too'); for (let i = 0; i < 40; i++) I.step(0.25);
  return { names, stays, out: !I.app.shop.busy };
});
ok('leaving the bench asks too, and two arrows end it', r.stays && r.out, JSON.stringify(r));

// Walking off calls it off; standing still says yes.
r = await away();
const off = await q.evaluate(() => { const I = __island, H = I.island.heroes; H.truck.goTo(0, 9); busy(4); return { asking: I.island.together.asking, invite: !!document.querySelector('.invite') }; });
ok('whoever asked can walk away', !off.asking && !off.invite, JSON.stringify(off));

// The ferry.
r = await q.evaluate(() => {
  const I = __island, is = I.island, H = is.heroes, f = I.toys.ferry; cx = f.land.x - 5; cz = f.land.z; H.unicorn.put(cx, cz); H.truck.put(f.land.x, f.land.z); busy(1);
  is.interact.things.find((t) => t.id === 'ferry').acts.truck?.run?.('truck'); busy(5);
  const asked = { asking: is.together.asking, sailing: I.app.trip.away, carried: H.unicorn.carried };
  // She stops: that is a yes.
  H.unicorn.idle = 9; let t = 0; while (!I.app.trip.away && t < 14) { I.step(0.25); t += 0.25; }
  return { ...asked, sails: I.app.trip.away, after: t };
});
ok('the ferry waits for the other child', r.asking && !r.sailing && !r.carried, JSON.stringify(r));
ok('and leaves when that one rests', r.sails);
ok('no errors', !errors.length, errors.join(' | '));
await b.close();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
