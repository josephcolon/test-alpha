// Two small children mash the glass for a while, with real touches: nothing may break, freeze or get lost. node tests/mash.mjs [chromium|webkit] (PORT)
import { chromium, webkit } from 'playwright';
const kind = process.argv[2] ?? 'chromium', b = await (kind === 'webkit' ? webkit : chromium).launch(kind === 'webkit' ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const bad = [];
let fail = 0; const ok = (n, v, x = '') => { if (!v) fail = 1; console.log(v ? 'ok  ' : 'FAIL', n, x); };
for (const [count, seed] of [[2, 3], [1, 4], [2, 5]]) {
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }); p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=seaside&manual&nosave&q=0.4&seed=${seed}`); await p.waitForFunction(() => window.__island);
  const r = await p.evaluate(({ count, seed }) => {
    const I = window.__island, is = I.island; I.start(count, 'truck'); let s = seed * 7919; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, W = innerWidth, H = innerHeight, live = new Map(), odd = []; let id = 1, stuck = 0, worst = 0, seen = {}; const hist = [];
    const fire = (type, el, i, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: i, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: false }));
    for (let k = 0; k < 14400; k++) {
      if (rnd() < 0.09 && live.size < 10) { const act = rnd() < 0.45, w = rnd() < 0.5 ? 'truck' : 'unicorn', btn = act ? document.querySelector('.act.' + w) : null, x = rnd() * W, y = 60 + rnd() * (H - 60), el = btn && btn.classList.contains('on') ? btn : document.querySelector('canvas'); fire('pointerdown', el, ++id, x, y); live.set(id, { el, x, y, left: rnd() < 0.5 ? 6 : 90 * rnd() + 10 }); }
      for (const [i, t] of live) { t.x += (rnd() - 0.5) * 30; t.y += (rnd() - 0.5) * 30; fire('pointermove', t.el, i, t.x, t.y); if (--t.left < 0) { fire(rnd() < 0.1 ? 'pointercancel' : 'pointerup', t.el, i, t.x, t.y); live.delete(i); } }
      I.step(1 / 60); if (k % 120 === 0) I.draw();
      if (k % 30 === 0) for (const w of ['truck', 'unicorn']) { const h = is.heroes[w], q = h.pos; if (![q.x, q.y, q.z, h.heading].every(Number.isFinite) || Math.abs(q.x) > 49 || Math.abs(q.z) > 37 || q.y < -3) odd.push([k, w, q.x, q.y, q.z]); seen[is.interact.offer[w]?.icon] = 1; worst = Math.max(worst, Math.hypot(is.heroes.truck.pos.x - is.heroes.unicorn.pos.x, is.heroes.truck.pos.z - is.heroes.unicorn.pos.z)); }
    }
    for (const [i, t] of live) fire('pointerup', t.el, i, t.x, t.y); I.step(8);
    // They may have mashed their way onto the ferry: then the trip ends first, back where it began.
    let away = 0; for (; away < 400 && I.trip.phase !== 'home'; away++) { if (I.trip.phase === 'map') I.pick(null); I.step(0.1); } if (away) I.step(4);
    // Or into a workshop: the arrow leads out again.
    const leave = () => { if (I.app.shop.busy) { I.step(4); if (I.app.shop.bench) I.app.shop.bench.leave(); else for (const t of ['pointerdown', 'pointerup']) document.querySelector('.bn-exit')?.dispatchEvent(new PointerEvent(t, { pointerId: 5, bubbles: true })); for (let k = 0; k < 100 && I.app.shop.busy; k++) I.step(0.1); I.step(4); } };
    leave();
    // Afterwards each hero still goes where it is told.
    const free = {}; for (const w of ['truck', 'unicorn']) { const h = is.heroes[w], x = h.pos.x, z = h.pos.z, busy = h.busy; let far = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { for (let k = 0; k < 90; k++) { h.idle = 0; h.steer(dx, dz, 1); I.step(1 / 60); far = Math.max(far, Math.hypot(h.pos.x - x, h.pos.z - z)); } } free[w] = [busy, +far.toFixed(1), +is.heroes[w].rig.root.scale.x.toFixed(2)];
      // Led straight up in front of a door it goes in, and takes the other along: that is an answer too.
      if (h.busy) I.step(2);
      leave(); }
    return { odd: odd.slice(0, 3), free, worst: +worst.toFixed(1), seen: Object.keys(seen), broken: I.broken, toys: JSON.stringify(I.toys).slice(0, 900) };
  }, { count, seed });
  ok(`${count} player(s), four minutes of mashing: heroes stay on the map`, r.odd.length === 0, JSON.stringify(r.odd)); ok('they are free and answer afterwards', Object.values(r.free).every((f) => !f[0] && f[1] > 2), JSON.stringify(r.free)); ok('many different things were offered', r.seen.length > 7, r.seen.join(' ')); ok('never far apart', r.worst < 32, r.worst); console.log('     ', r.toys); await p.close();
}
ok('no errors', bad.length === 0, bad.slice(0, 2).join(' | ')); await b.close(); process.exit(fail);
