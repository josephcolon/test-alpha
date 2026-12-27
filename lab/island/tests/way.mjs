// "They don't understand where to go." A finger that knows nothing: it follows the arrows on the ground, presses the
// button with the hand on it, touches the isle where the bird sits. In real time, from the title.
//   PORT=6151 node tests/way.mjs [isle] [truck|unicorn|two] [seconds] [folder for pictures] [query]
// Without an isle: all five with one and with two players, a while each. What happens inside a workshop is played by
// tests/hands.mjs (its own hints are the matter of tests/bench.mjs); going there and coming out is real.
// ONLY=thing: a child that never uses the big button and never steers. It only taps the thing under the arrow, once every 2 to 3 seconds,
//   not very exactly, on its way or not, and sometimes slowly. While the thing is out of the picture it taps the end of the arrows on the ground.
// ONLY=hold: the same child, but its finger stays down for 5 seconds each time, without moving: the hero arrives and stops there, it never runs past.
// ONLY=buttons: a child that never steers and only presses the big button. In the evening (query "&t=0.95") it goes home to bed and gets up again.
import { chromium } from 'playwright';
import { hands } from './hands.mjs';

const [isle, mode, seconds = '75', out = '', query = ''] = process.argv.slice(2);
const runs = isle ? [[isle, mode ?? 'truck']] : ['home', 'farm', 'seaside', 'city', 'snow'].flatMap((i) => ['truck', 'unicorn', 'two'].map((m) => [i, m]));
const TITLE = { truck: 'play as the truck', unicorn: 'play as the unicorn', two: 'play together' };
/** Nobody may look for the next step longer than this (seconds of the game). */
const BLIND = 3;
/** A step that takes longer is a place where children get stuck. */
const SLOW = 45;
/** Between two adventures there are so many calm seconds (from .. to), and never any within one. */
const REST = [7, 11];
const W = 667, H = 375, ONLY = process.env.ONLY ?? '';
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };

/** Only what can be seen: buttons and pictures from the page, the arrows on the ground as points of the screen. */
const look = ([whos, only]) => {
  const I = __island, is = I.island, way = I.way;
  if (!way) return null;
  const seen = (e) => { if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.visibility === 'hidden' || +c.opacity < 0.3 || !r.width ? null : [r.left + r.width / 2, r.top + r.height / 2]; };
  const inside = ([x, y]) => x > 4 && y > 4 && x < innerWidth - 4 && y < innerHeight - 4;
  const act = {}, goes = {}, dots = {}, arrow = {}, thing = {}, face = {}, moving = {}, whole = {};
  for (const w of whos) {
    act[w] = seen(document.querySelector(`.act.${w}.on.step`));
    goes[w] = seen(document.querySelector(`.act.${w}.on.goes`));
    dots[w] = way[w].show > 0.15 ? way[w].dots.filter(inside) : [];
    // Whoever is there already and has nothing to press does not know what to do next either.
    arrow[w] = way[w].show > 0.15 && (!way[w].at || only) && inside(way[w].arrow) ? way[w].arrow : null;
    // The big arrow is always in the picture, whole, and not under a button or the card.
    const [ax, ay] = way[w].arrow, menu = ay < 60 && ax > innerWidth - 60;
    whole[w] = way[w].finished || (ax > 20 && ay > 20 && ax < innerWidth - 20 && ay < innerHeight - 10 && !menu && !(ay < 92 && Math.abs(ax - innerWidth / 2) < 130));
    const q = { x: 0, y: 0, z: 0 };
    is.camera.toScreen(way[w].x, Math.max(0, is.ground.height(way[w].x, way[w].z)) + 1, way[w].z, q);
    thing[w] = q.z > 1 && inside([q.x, q.y]) ? [q.x, q.y] : null;
    const f = is.ui.faceAt[w === 'truck' ? 0 : 1];
    face[w] = [f.x, f.y];
    // Aboard a train or a sled that rolls, the ride is what happens.
    const h = is.heroes[w].pos, was = (window.wasAt ??= {})[w], rolls = is.party.atWork[w] && !is.adventures.current?.drive && was && Math.hypot(h.x - was[0], h.z - was[1]) > 0.05;
    window.wasAt[w] = [h.x, h.z];
    moving[w] = is.heroes[w].busy || is.folk.onErrand(w) || rolls;
  }
  return { t: is.time, way, act, goes, whole, busy: !!is.adventures.current?.rides?.() || is.input.fingers.length > 0, sun: seen(document.querySelector('[data-tap="good morning"]')), dots, arrow, thing, face, moving, card: !!seen(document.querySelector('.way-card')), say: document.querySelector('.way-say')?.textContent ?? '', invite: seen(document.querySelector('.invite')), resting: !!way.resting, menu: is.ui.paused, staged: is.camera.staged, phase: I.shop.phase, trip: I.trip.phase, map: seen(document.querySelector('.way-here .halo')), here: is.id, broken: I.broken, pos: whos.map((w) => { const p = is.heroes[w].pos; return [+p.x.toFixed(1), +p.z.toFixed(1)]; }) };
};

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [where, how] of runs) {
  const whos = how === 'two' ? ['truck', 'unicorn'] : [how], label = `${where}, ${how}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true }), p = await ctx.newPage(), errors = [], pts = {};
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${where}&q=0.4&seed=4${query}`);
  await p.waitForFunction(() => window.__island);
  await p.evaluate(hands);
  // Somewhere in the middle of the game: DONE=garage,tower (adventures of this isle), WON=home,farm (lanterns).
  await p.evaluate(([done, won]) => { const A = __island.island.adventures; for (const id of done) A.kept.done[id] = 0; for (const id of won) A.thread.win(id); }, [process.env.DONE, process.env.WON].map((v) => v?.split(',') ?? []));
  // GROW=2: the isle has grown that far already.
  await p.evaluate((n) => { for (let i = 0; i < n; i++) __island.island.grow.bloom(); }, Number(process.env.GROW ?? 0));
  await p.waitForTimeout(700);
  const cdp = await ctx.newCDPSession(p);
  // A real browser is told of one finger at a time: "touchEnd" lifts exactly the points it lists, and the others stay down.
  const held = new Set(), point = (id) => ({ id: +id, x: pts[id][0], y: pts[id][1] });
  const send = async () => {
    const all = Object.keys(pts);
    if (!all.length) return;
    const fresh = all.some((id) => !held.has(id));
    for (const id of all) held.add(id);
    await cdp.send('Input.dispatchTouchEvent', { type: fresh ? 'touchStart' : 'touchMove', touchPoints: all.map(point) });
  };
  const lift = async (k) => {
    if (!pts[k]) return;
    const at = point(k), was = held.delete(String(k));
    delete pts[k];
    if (was) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [at] });
  };
  const tap = async (k, at) => { await lift(k); pts[k] = at; await send(); await p.waitForTimeout(90); await lift(k); };
  await p.locator(`[data-tap="${TITLE[how]}"]`).tap();

  const start = Date.now(), trace = [], said = [], wait = {}, ids = new Set(), base = {};
  let last = null, wasDark = false, dark = 0, worst = 0, worstAt = '', glow = null, t0 = null, shots = 0, sailed = 0, shops = 0, presses = 0, stepT = 0, slow = 0, slowAt = '', isleT = 0, slept = false, restT = 0, restKey = '', gap = '';
  let bare = 0, worstBare = 0, bareAt = '';
  const past = [], rests = [], taps = {}, count = {};
  /** Never quite the same place, never quite the same time; the same in every run. */
  let dice = 7;
  const roll = (a, b) => { dice = (dice * 16807) % 2147483647; return a + (dice / 2147483647) * (b - a); };
  while ((Date.now() - start) / 1000 < +seconds) {
    const s = await p.evaluate(look, [whos, ONLY === 'thing' || ONLY === 'hold']);
    if (!s) { await p.waitForTimeout(150); continue; }
    if (s.here !== isleT) { isleT = s.here; last = null; stepT = s.t; }
    t0 ??= s.t;
    if (s.phase !== 'out') {
      for (const w of whos) await lift(w === 'truck' ? 1 : 2);
      if (s.phase === 'in' || s.phase === 'choosing') {
        if (out) await p.screenshot({ path: `${out}/${where}-${how}-shop${shops}.png` });
        shops++;
        await p.evaluate(() => { __island.manual = true; W.choose(); W.work(); for (let i = 0; i < 40 && __island.shop.phase !== 'out'; i++) __island.step(0.25); __island.manual = false; });
      } else await p.waitForTimeout(120);
      last = null;
      continue;
    }
    if (s.trip !== 'home') {
      for (const w of whos) await lift(w === 'truck' ? 1 : 2);
      if (s.trip === 'map' && s.map) { await p.waitForTimeout(700); if (out) await p.screenshot({ path: `${out}/${where}-${how}-map${sailed}.png` }); sailed++; await tap(1, s.map); }
      await p.waitForTimeout(200);
      last = null;
      continue;
    }
    // They slept: the sun is the only thing to press, and then it is a new day.
    if (s.sun) { await tap(1, s.sun); await p.waitForTimeout(400); last = null; stepT = s.t; slept = true; continue; }
    // Is there something that says where to go, or what to press? While the hero does it, or all look at something, there need not be.
    const plain = whos.some((w) => s.act[w] || s.goes[w] || s.arrow[w] || s.dots[w].length > 1), show = (s.card && plain) || whos.some((w) => s.moving[w]) || s.staged || s.invite || s.resting;
    if (plain && s.card && glow === null) glow = s.t - t0;
    if (last !== null) { dark = show ? 0 : wasDark ? dark + Math.max(0, s.t - last) : 0; if (dark > worst) { worst = dark; worstAt = `${s.way.id} ${s.say}`; } }
    // Only what lies between two looks that both saw nothing: the card fading in for a moment after a slow picture is no gap.
    wasDark = !show;
    last = s.t;
    // Seconds in which a child who stands and looks sees no whole arrow for it. (The camera needs a moment after each step.)
    const sees = whos.every((w) => s.whole[w] || s.moving[w]) || s.staged || s.resting || s.busy || s.invite || !s.way.id;
    bare = sees ? 0 : bare + Math.min(0.5, s.t - (sees ? s.t : trace.b ?? s.t));
    trace.b = s.t;
    if (bare > worstBare) { worstBare = bare; bareAt = `${s.way.id} ${s.say} ${whos.map((w) => s.way[w].arrow)}`; }
    if (process.env.TRACE && s.t - (trace.t ?? -9) > 3) { trace.t = s.t; trace.push(`${s.t.toFixed(0)} ${s.way.caption} ${JSON.stringify(s.pos)} ${whos.map((w) => { const a = s.way[w]; return `${a.at ? 'AT' : ''} to ${a.x},${a.z} left ${a.left} ${a.reached} act ${!!s.act[w]} ${a.icon} moving ${s.moving[w]}`; }).join(' / ')}`); }
    // The breath between two adventures: how long it is, and that there is none in the middle of one.
    if (s.resting) { restT ||= s.t; restKey = said.at(-1)?.key ?? ''; } else if (restT) { rests.push(+(s.t - restT).toFixed(1)); if (s.way.id && restKey.startsWith(s.way.id + ':')) gap = restKey; restT = 0; stepT = s.t; }
    if (!s.way.id) { for (const w of whos) await lift(w === 'truck' ? 1 : 2); await p.waitForTimeout(150); continue; }
    const key = s.way.id + ':' + s.way.step;
    if (said.at(-1)?.key !== key) { stepT = s.t; said.push({ key, say: s.way.caption, t: +(s.t - t0).toFixed(0) }); ids.add(s.way.id); if (out) { await p.waitForTimeout(Number(process.env.LOOK ?? 500)); await p.screenshot({ path: `${out}/${where}-${how}-${String(shots++).padStart(2, '0')}-${s.way.caption.replace(/\W+/g, '-')}.png` }); wasDark = false; } }
    if (s.t - stepT > slow) { slow = s.t - stepT; slowAt = key + ' ' + s.way.caption; }
    for (const w of whos) {
      const k = w === 'truck' ? 1 : 2;
      if (ONLY === 'thing' || ONLY === 'hold') {
        if ((taps[w] ?? 0) > s.t) continue;
        // Under the menu button nobody sees a thing.
        const free = (q) => (q && !(q[1] < 70 && q[0] > W - 75) ? q : null), thing = free(s.thing[w]), to = free(s.arrow[w]) ?? thing ?? s.dots[w].at(-1);
        if (!to) continue;
        const [x, y] = roll(0, 1) < 0.5 && thing ? thing : to;
        pts[k] = [Math.max(6, Math.min(W - 6, x + roll(-28, 28))), Math.max(6, Math.min(H - 6, y + roll(-28, 28)))];
        // It misses the thing when a button of the page lies there: then that is what it has touched, as in life.
        count[w] = (count[w] ?? 0) + 1;
        await send();
        if (ONLY === 'hold') {
          let near = 99, far = 0, name = '';
          let mark = null;
          for (let i = 0; i < 20; i++) {
            await p.waitForTimeout(250);
            const [d, key, off, more, tx, tz, kept] = await p.evaluate((v) => { const I = __island, h = I.island.heroes[v]; const a = I.way[v]; return [Math.hypot(h.pos.x - a.x, h.pos.z - a.z), I.way.id + I.way.step + I.way.caption, I.shop.phase !== 'out' || I.trip.phase !== 'home' || h.busy || I.island.party.atWork[v] || I.way.resting, [I.island.input.fingers.map((f) => `${f.kept} ${f.t.toFixed(1)}`).join(), h.going, I.way[v].at, I.way[v].x, I.way[v].z, h.pos.x.toFixed(1), h.pos.z.toFixed(1)].join(' '), a.x, a.z, I.island.input.fingers.some((f) => f.who === v && f.kept) && h.going]; }, w);
            if (off || (name && key !== name)) break;
            name = key;
            // A ball that rolls away, or a cat that strolls on, is no hero who runs past: then it is measured anew from there.
            if (!mark || Math.hypot(mark[0] - tx, mark[1] - tz) > 1) { mark = [tx, tz]; near = d; }
            // Only what it goes away again counts: on the first look it may not have set off yet.
            if (d <= near) near = far = d;
            // On its way there by itself: the road may bend away for a moment.
            if (!kept) far = d;
            if (process.env.TRACE) console.log(`  held ${pts[k]?.map(Math.round)} ${key} ${d.toFixed(1)} ${more}`);
          }
          if (far - near > 3.5 || !near) past.push(`${name} ${near.toFixed(1)} > ${far.toFixed(1)}`);
        } else await p.waitForTimeout(roll(70, 420));
        await lift(k);
        taps[w] = s.t + roll(2, 3);
        // The other child looks again first: after five seconds the thing is somewhere else in the picture. And they take turns.
        if (ONLY === 'hold') { whos.reverse(); break; }
        continue;
      }
      if (s.invite) { await tap(3, s.invite); break; }
      if ((wait[w] ?? 0) > s.t || s.moving[w] || s.staged) { await lift(k); continue; }
      if (s.act[w]) {
        if (out && presses % 4 === 0) await p.screenshot({ path: `${out}/${where}-${how}-press${presses}.png` });
        presses++;
        await tap(k, s.act[w]);
        wait[w] = s.t + 1.3;
        continue;
      }
      // A child that never steers: only ever the big button.
      if (ONLY === 'buttons') { await lift(k); if (s.goes[w]) { await tap(k, s.goes[w]); wait[w] = s.t + 1; } continue; }
      const f = s.face[w], far = s.dots[w].find(([x, y]) => Math.hypot(x - f[0], y - f[1]) > 95) ?? s.dots[w].at(-1) ?? null;
      if (!far) { await lift(k); continue; }
      const dx = far[0] - f[0], dy = far[1] - f[1] - 22, l = Math.hypot(dx, dy) || 1;
      if (how === 'two') {
        // Two children: each finger is a little stick on its own side. Which side is whose, the buttons show.
        base[w] ??= [W * (w === 'truck' ? 0.72 : 0.28), H * 0.6];
        pts[k] = pts[k] ? [base[w][0] + (dx / l) * 58, base[w][1] + (dy / l) * 58] : [...base[w]];
      } else pts[k] = [Math.max(8, Math.min(W - 8, f[0] + (dx / l) * 125)), Math.max(8, Math.min(H - 8, f[1] + 22 + (dy / l) * 125))];
      await send();
    }
    await p.waitForTimeout(110);
  }
  for (const k of Object.keys(pts)) await lift(k);
  await p.waitForFunction(() => __island.way);
  const end = await p.evaluate(look, [whos, ONLY === 'thing']), over = said.map((v) => v.key.split(':').slice(0, -1).join(':')).filter((v, i, a) => i && v !== a[i - 1]).length;
  console.log(`---- ${label}: ${((end.t ?? 0) - t0).toFixed(0)} s played, ${said.length} steps, ${over} adventures, ${shops} workshops, ${sailed} sailings${slept ? ', a night' : ''}, won ${end.way.won}`);
  if (process.env.TRACE) console.log(trace.join('\n'));
  console.log(said.map((v) => `${v.t}s ${v.key} "${v.say}"`).join('\n'));
  ok(`${label}: something glows within 3 seconds`, glow !== null && glow <= (ONLY === 'hold' ? 12 * whos.length : 3) /* That child looks up only between two long presses, and the first one may lead it straight into a workshop. */, glow?.toFixed(1) ?? 'never');
  ok(`${label}: never longer than ${BLIND} s without a next step`, worst <= BLIND, `${worst.toFixed(1)} s ${worstAt}`);
  ok(`${label}: the big arrow is in the picture`, worstBare <= 2.5, `longest without ${worstBare.toFixed(1)} s ${bareAt}`);
  ok(`${label}: goes on and on`, said.length > 2 && over > 0 && slow < SLOW, `slowest step ${slow.toFixed(0)} s (${slowAt})`);
  ok(`${label}: no errors`, !errors.length && !end.broken.length, [...errors, ...end.broken].join(' | '));
  ok(`${label}: a breath between adventures, none within one`, !gap && rests.every((v) => v >= REST[0] && v <= REST[1]), gap || rests.join(' '));
  if (ONLY === 'hold') ok(`${label}: a finger that is held on it never leads past it`, !past.length, past.join(' | '));
  if (ONLY === 'thing') console.log(`taps ${JSON.stringify(count)}, a step every ${(((end.t ?? 0) - t0) / Math.max(1, said.length)).toFixed(0)} s`);
  if (out) await p.screenshot({ path: `${out}/${where}-${how}-end.png` });
  if (slow > 30) console.log(JSON.stringify(end.way), JSON.stringify(end.pos));
  await ctx.close();
}
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
