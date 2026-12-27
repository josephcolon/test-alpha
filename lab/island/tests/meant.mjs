// What a small child touches is what was meant: the thing on the picture, not only what stands under the arrow; and nothing under a corner button is lost.
//   PORT=6011 node tests/meant.mjs [name ...]     real touches in real time from the title; only where in the game it begins, and where they stand, is set
import { chromium, webkit } from 'playwright';
const args = process.argv.slice(2), safari = args.includes('webkit'), only = args.filter((a) => a !== 'webkit'), W = 844, H = 390;
const b = await (safari ? webkit : chromium).launch(safari ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };

/** `how` plays on `isle`; the stories in `done` are over, `now` is next, from its step `at`. */
async function open(isle, how, { done = [], grow = 0, now = '', at = 0, put = null } = {}) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true }), p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&q=0.4&seed=4`);
  await p.waitForFunction(() => window.__island);
  await p.evaluate(([done, grow, now, at]) => { const A = __island.island.adventures; for (const id of done) A.kept.done[id] = 0; for (let i = 0; i < grow; i++) __island.island.grow.bloom(); A.kept.now = now; A.kept.step = at; }, [done, grow, now, at]);
  // What has grown stands a moment later (longer in a slow browser), and only then its story can be told.
  await p.waitForTimeout(grow ? 3500 : 600);
  await p.locator(`[data-tap="${{ truck: 'play as the truck', unicorn: 'play as the unicorn', two: 'play together' }[how]}"]`).tap();
  await p.waitForTimeout(500);
  if (put) await p.evaluate((put) => { for (const w in put) __island.island.heroes[w].put(...put[w]); }, put);
  await p.waitForTimeout(2200);
  const S = {
    p, errors,
    tap: (x, y) => p.touchscreen.tap(x, y),
    look: () => p.evaluate(() => { const is = __island.island, w = __island.way, one = (k) => ({ ...w[k], pos: [is.heroes[k].pos.x, is.heroes[k].pos.z] }); return w && { t: is.time, id: w.id, step: w.step, say: w.caption, rest: w.resting, lead: is.party.lead, menu: is.ui.paused, night: is.day.night, truck: one('truck'), unicorn: one('unicorn'), under: ['room', 'nook'].filter((c) => document.getElementById('ui').classList.contains(c)) }; }),
    see: (x, z, up = 0.8) => p.evaluate(([x, z, up]) => { const q = { x: 0, y: 0, z: 0 }, is = __island.island; is.camera.toScreen(x, Math.max(0, is.ground.height(x, z)) + up, z, q); return [q.x, q.y]; }, [x, z, up]),
    async until(f, sec) { const end = Date.now() + sec * 1000; for (;;) { const s = await S.look(); if (s && f(s)) return s; if (Date.now() > end) return null; await p.waitForTimeout(120); } },
    /** Taps on the thing or on the end of the arrows until it is so; how many, or -1. */
    async on(who, f, sec) { const end = Date.now() + sec * 1000, fits = (q) => q[0] > 24 && q[0] < W - 24 && q[1] > 64 && q[1] < H - 20; for (let n = 0; Date.now() < end;) { const s = await S.look(); if (s && f(s)) return n; const a = s?.[who], to = a && !s.rest && (fits(a.arrow) ? a.arrow : a.dots.filter(fits).at(-1)); if (to) { await S.tap(...to); n++; } await p.waitForTimeout(1500); } return -1; },
    async over(name) { ok(name + ': no errors', !errors.length, errors.join(' | ')); await ctx.close(); },
  };
  return S;
}

const all = {
  async crane() {
    const S = await open('city', 'two', { done: ['tram'], now: 'house', put: { truck: [13, 0.5], unicorn: [10, 0.5] } });
    // Some part of it that does not lie under a big button.
    let at = null;
    for (let end = Date.now() + 6000; !at && Date.now() < end; await S.p.waitForTimeout(150)) for (let up = 1; up < 13 && !at; up++) { const q = await S.see(18, 5.7, up); if (q[0] > 150 && q[0] < W - 20 && q[1] > 80 && q[1] < H - 20 && !(q[0] > W - 170 && q[1] > H - 170)) at = q; }
    await S.tap(...(at ?? await S.see(18, 5.7, 6)));
    ok('crane: a touch on the crane itself, not on its pad, is enough', await S.until((s) => s.say === 'build a house', 12));
    await S.over('crane');
  },
  async drum() {
    const S = await open('city', 'two', { done: ['tram', 'house', 'water', 'picture'], grow: 2, now: 'parade', at: 1, put: { truck: [-4, 14], unicorn: [-5, 17] } });
    await S.p.evaluate(() => { window.heard = 0; __island.island.events.on('city:band', (e) => { window.heard = e.on; }); });
    await S.tap(...await S.see(-8.6, 15.4, 1.2));
    ok('music: the big drum in front counts as an instrument', await S.p.waitForFunction(() => window.heard > 0, null, { timeout: 10000 }).then(() => true, () => false));
    ok('music: then the parade begins', (await S.on('truck', (s) => s.say === 'lead the parade', 40)) >= 0);
    const t = (await S.look()).t, n = await S.on('unicorn', (s) => s.say !== 'lead the parade', 40);
    ok('parade: a few touches lead it all the way', n >= 0 && n < 9, `${n} touches, ${((await S.look()).t - t).toFixed(0)} s`);
    await S.over('drum');
  },
  async house() {
    const S = await open('city', 'two', { done: ['tram', 'house'], now: 'water' });
    ok('water: fetched', (await S.on('unicorn', (s) => s.say !== 'fetch some water', 30)) >= 0);
    await S.p.waitForTimeout(1200);
    const at = await S.p.evaluate(() => { const m = __island.island.paint.get('house2').mesh.position; return [m.x, m.z, 2]; });
    await S.tap(...await S.see(...at));
    ok('house: the first touch on the muddy house washes it, whoever has fetched the water', await S.until((s) => s.say !== 'wash the house', 12));
    await S.over('house');
  },
  async sheep() {
    const S = await open('farm', 'truck', { done: ['train', 'tractor'], now: 'sheep' });
    // The river far away from the arrow.
    const at = await S.p.evaluate(() => { const { ground, camera } = __island.island, q = { x: 0, y: 0, z: 0 }, a = __island.way.truck.arrow; let best = null; for (let z = -10; z < 10; z++) for (let x = 0; x < 20; x += 0.5) { if (ground.depth(x, z) < 0.3) continue; camera.toScreen(x, 0, z, q); if (q.x > 130 && q.x < 690 && q.y > 110 && q.y < 330 && Math.hypot(q.x - a[0], q.y - a[1]) > 130) best = [q.x, q.y]; } return best; });
    if (at) await S.tap(...at);
    ok('water: any part of the river will do', at && await S.until((s) => s.say === 'wash the sheep', 16), at ?? 'no river in sight');
    const t = (await S.look()).t, n = await S.on('truck', (s) => s.say !== 'wash the sheep', 30), white = await S.p.evaluate(() => __island.toys.flock?.sheep?.filter((s) => s.mud > 0.05).length ?? -1);
    ok('sheep: one white sheep, and it is done', n >= 0 && (await S.look()).t - t < 20, `${n} touches, ${((await S.look()).t - t).toFixed(0)} s, still muddy ${white}`);
    await S.over('sheep');
  },
  async paint() {
    const S = await open('seaside', 'two'), t = (await S.look()).t, n = await S.on('truck', (s) => s.say !== 'fetch some paint', 25);
    ok('paint: two children do not stand in each other\'s way', n >= 0 && n < 4, `${n} touches, ${((await S.look()).t - t).toFixed(0)} s`);
    await S.over('paint');
  },
  async egg() {
    const S = await open('home', 'truck', { done: ['garage', 'tower', 'garden'], now: 'egg' });
    ok('egg: into the nest', (await S.on('truck', (s) => s.step === 2, 40)) >= 0);
    await S.p.waitForTimeout(1500);
    const s = await S.look();
    if (s.step === 2) await S.tap(...s.truck.arrow);
    ok('egg: one touch hatches it', await S.until((q) => q.step !== 2 || q.rest, 9));
    await S.over('egg');
  },
  async corner() {
    const S = await open('snow', 'truck', { done: ['sled'], now: 'snowman', at: 2, put: { truck: [7, 12], unicorn: [9, 13] } }), s = await S.look();
    await S.tap(36, 36);
    await S.p.waitForTimeout(900);
    const q = await S.look();
    ok('corner: whoever touches the arrows under the picture stays who it is, and goes', s.under.includes('room') && q.lead === 'truck' && Math.hypot(q.truck.pos[0] - s.truck.pos[0], q.truck.pos[1] - s.truck.pos[1]) > 1, s.under.join());
    ok('corner: and the snowman is dressed', (await S.on('truck', (v) => v.step > 2, 30)) >= 0);
    await S.p.waitForTimeout(4000);
    // Nothing under it: then it is the picture that changes places again.
    const free = await S.until((v) => !v.under.includes('room'), 12);
    if (free) await S.tap(36, 36);
    ok('corner: with nothing under it, it changes places as ever', free && await S.until((v) => v.lead === 'unicorn', 3));
    await S.over('corner');
  },
  /** A thing that is for both: one touch, and it does not matter in whose half, takes both of them there. */
  async both() {
    for (const [side, at] of [['left', [9, 0.6]], ['right', [-2, 3.6]]]) {
      const S = await open('home', 'two', { now: 'garage', put: { truck: [at[0], at[1]], unicorn: [at[0] + (side === 'left' ? 3 : -3), at[1] - 1] } }), s = await S.look();
      const far = (q, w) => Math.hypot(q[w].pos[0] - s[w].pos[0], q[w].pos[1] - s[w].pos[1]);
      await S.tap(...s.truck.arrow);
      // Said hello, both of them or one and a little later the other; the step is over long before anybody would wonder.
      const q = await S.until((v) => v.say !== 'say hello', 9);
      ok(`both: one touch in the ${s.truck.arrow[0] < W / 2 ? 'left' : 'right'} half sends both, and it is done`, q && (far(q, 'truck') > 0.5 || s.truck.at) && (far(q, 'unicorn') > 0.5 || s.unicorn.at), q ? `${(q.t - s.t).toFixed(1)} s, truck ${far(q, 'truck').toFixed(1)}, unicorn ${far(q, 'unicorn').toFixed(1)}` : 'not done');
      await S.over('both, ' + side);
    }
  },
  async rain() {
    const S = await open('home', 'unicorn', { now: 'garden' });
    ok('rain: sown', (await S.on('unicorn', (s) => s.say === 'make it rain', 45)) >= 0);
    await S.p.waitForTimeout(1200);
    const s = await S.look();
    await S.tap(...s.unicorn.arrow);
    const q = await S.until((v) => v.say !== 'make it rain', 14);
    ok('rain: one touch on the cloud, and it rains on the plant', q, q ? `${(q.t - s.t).toFixed(0)} s` : 'no rain');
    await S.over('rain');
  },
  async wash() {
    const S = await open('farm', 'unicorn', { done: ['train', 'tractor'], now: 'sheep', at: 1 });
    await S.p.waitForTimeout(2500);
    const s = await S.look();
    ok('wash: the way leads to a sheep, not to the water', s.say === 'wash the sheep' && s.unicorn.icon === 'rain', s.unicorn.icon);
    await S.tap(...s.unicorn.arrow);
    const q = await S.until((v) => v.say !== 'wash the sheep', 16);
    ok('wash: one touch washes it', q, q ? `${(q.t - s.t).toFixed(0)} s` : 'still muddy');
    await S.over('wash');
  },
  /** At sea: what is touched is done on arrival, however long the boat takes. */
  async sail() {
    const S = await open('seaside', 'two', { done: ['rabbit'], now: 'boat', at: 1, put: { truck: [-33, 3], unicorn: [-31, 1.5] } });
    ok('sail: hop on board', (await S.on('truck', (s) => s.say === 'ring the bell', 30)) >= 0);
    for (const say of ['ring the bell', 'call the whale']) {
      await S.p.waitForTimeout(2500);
      const s = await S.look();
      ok(`sail: ${say}: the arrow is in the picture`, s.say === say && s.truck.arrow[0] > 20 && s.truck.arrow[0] < W - 20 && s.truck.arrow[1] > 20 && s.truck.arrow[1] < H - 10, s.truck.arrow);
      await S.tap(...s.truck.arrow);
      const q = await S.until((v) => v.say !== say, 14);
      ok(`sail: ${say}: one touch is enough`, q, q ? `${(q.t - s.t).toFixed(0)} s` : 'not done');
    }
    await S.over('sail');
  },
  /** High up in the tree when the ferry is next: down they slide, and the sea on the picture means the ferry. */
  async tree() {
    const S = await open('home', 'unicorn', { done: ['garage', 'tower', 'garden', 'puppy', 'egg'], now: 'treehouse', at: 1 });
    ok('tree: the lantern hangs', (await S.on('unicorn', (s) => s.rest || s.id === 'ferry', 50)) >= 0);
    const s = await S.until((v) => v.id === 'ferry', 16);
    ok('tree: then to the ferry', s);
    await S.p.waitForTimeout(5500);
    const q = await S.look();
    ok('tree: nobody is left up there, and the arrow is in the picture', q.unicorn.arrow[0] > 20 && q.unicorn.arrow[0] < W - 20 && q.unicorn.arrow[1] > 20 && q.unicorn.arrow[1] < H - 10 && await S.p.evaluate(() => __island.toys.treehouse.unicorn < 0), q.unicorn.arrow);
    const sea = await S.p.evaluate(() => { const { ground, camera } = __island.island, g = { x: 0, z: 0 }; for (let x = 800; x > 40; x -= 20) for (let y = 90; y < 220; y += 20) if (camera.toGround(x, y, 0, g) && ground.depth(g.x, g.z) > 1.5) return [x, y]; return null; });
    if (sea) await S.tap(...sea);
    ok('tree: a touch on the sea means the ferry', sea && await S.p.waitForFunction(() => __island.trip.phase !== 'home', null, { timeout: 16000 }).then(() => true, () => false), sea);
    await S.over('tree');
  },
  /** The truck on the picture stands right beside them; the workshop is meant. */
  async own() {
    const S = await open('home', 'truck', { now: 'garage', at: 1 }), at = (await S.look()).truck.pos;
    await S.tap(...await S.see(at[0], at[1], 1.1));
    ok('own: a touch on the truck itself leads into its workshop', await S.p.waitForFunction(() => __island.shop.phase !== 'out', null, { timeout: 15000 }).then(() => true, () => false));
    await S.over('own');
  },
  async menu() {
    const S = await open('home', 'truck');
    await S.tap(W - 36, 36);
    ok('menu: opens', await S.until((s) => s.menu, 3));
    await S.over('menu');
  },
  async dusk() {
    const S = await open('farm', 'truck', { done: ['train', 'tractor', 'sheep', 'yarn', 'mill'], grow: 2, now: 'picnic' }), a = (await S.look()).truck.pos;
    // The evening that comes by itself, a moment from now.
    await S.p.evaluate(() => { __island.island.session.play = 619; });
    await S.until((s) => s.night > 0.9, 45);
    await S.p.waitForTimeout(8000);
    const s = await S.look();
    ok('dusk: nobody is taken away from the middle of a story', s.step === 0 && s.night > 0.9 && Math.hypot(s.truck.pos[0] - a[0], s.truck.pos[1] - a[1]) < 3, [s.night.toFixed(1), s.truck.pos.map((v) => +v.toFixed(1))]);
    ok('dusk: the tree is shaken', (await S.on('truck', (q) => q.step > 0, 30)) >= 0);
    await S.over('dusk');
  },
};
for (const k of only.length ? only : Object.keys(all)) await all[k]();
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
