// Trips from isle to isle: PORT=6101 node tests/travel.mjs. The real way with fingers, what travels along,
// odd saves, and that nothing is left behind in memory after many trips.
import { chromium, webkit } from 'playwright';

const url = `http://127.0.0.1:${process.env.PORT ?? 6011}/`;
const safari = process.argv.includes('webkit');
const browser = await (safari ? webkit : chromium).launch(safari ? {} : {
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'],
});
const errors = [];
let bad = 0;
const ok = (name, value, note = '') => {
  if (!value) bad++;
  console.log(value ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note));
};

const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.stack.slice(0, 400)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<p>' }));

const open = async (query) => {
  await page.goto(url + query);
  await page.waitForFunction(() => window.__island);
};
/** Lay out a save on an empty page of the same address, where no game writes over it. */
const lay = async (save) => {
  await page.goto(url + 'blank');
  await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, save);
};
const press = (label) => page.locator(`[data-tap="${label}"]`).first().dispatchEvent('pointerdown', { pointerId: 9, bubbles: true });
/** Steps the game until the trip is in this phase. Returns the seconds it took, or -1. */
const until = (phase, most = 20) => page.evaluate(([want, max]) => {
  for (let t = 0; t < max; t += 0.1) {
    if (__island.trip.phase === want) return +t.toFixed(1);
    __island.step(0.1);
  }
  return -1;
}, [phase, most]);

// ---- The way the children go ----
await lay({});
await open('?isle=seaside&manual&seed=4&q=0.5');
await page.evaluate(() => {
  const I = __island, { is } = I.app.world;
  I.start(1, 'truck');
  const { dock } = is.def, back = 5;
  is.heroes.truck.put(dock.x - Math.sin(dock.yaw) * back, dock.z - Math.cos(dock.yaw) * back, dock.yaw);
  I.step(1);
});
const boarded = await page.evaluate(() => {
  const I = __island, is = I.island, V = document.getElementById('view'), o = { x: 0, y: 0, z: 0 }, f = I.toys.ferry;
  const ev = (t, x, y) => V.dispatchEvent(new PointerEvent('pointer' + t, { pointerId: 1, clientX: x, clientY: y, bubbles: true, pointerType: 'touch', isPrimary: true }));
  let t = 0;
  for (; t < 15 && I.trip.phase === 'home'; t += 0.1) {
    is.camera.toScreen(f.x, 1, f.z, o);
    ev(t === 0 ? 'down' : 'move', Math.min(800, o.x), Math.min(370, o.y));
    I.step(0.1);
  }
  ev('up', 0, 0);
  return +t.toFixed(1);
});
ok('a finger held towards the ferry drives on board', boarded < 14, `${boarded} s`);
ok('the ferry leaves and the map opens', (await until('map')) > 0);
const buttons = await page.evaluate(() => [...document.querySelectorAll('.isle, .stay')].map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.tap, r.left, r.top, r.right, r.bottom, Math.min(r.width, r.height)]; }));
ok('six targets, all big and on the screen', buttons.length === 6 && buttons.every((b) => b[5] >= 76 && b[1] > -30 && b[2] > -20 && b[3] < 874 && b[4] < 410), buttons.map((b) => `${b[0]} ${Math.round(b[5])}`).join(', '));
const covered = await page.evaluate(() => [...document.querySelectorAll('.isle')].filter((b) => {
  const r = b.getBoundingClientRect();
  return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button') !== b;
}).length);
ok('no isle hides under another button', covered === 0);
await press('sail to snow');
ok('it sails and lands', (await until('home')) > 3, await page.evaluate(() => __island.isle));
ok('on the isle that was touched', (await page.evaluate(() => __island.isle)) === 'snow');
await page.evaluate(() => __island.step(5));
const onLand = await page.evaluate(() => { const { truck, unicorn } = __island.state; return truck.surface !== 'wood' && unicorn.surface !== 'wood' && !truck.carried && !unicorn.carried && __island.trip.phase === 'home'; });
ok('both roll ashore by themselves and stay there', onLand);
await page.evaluate(() => __island.island.openMap());
await until('map');
await press('stay here');
ok('the arrow brings them back to the same isle', (await until('home')) > 0 && (await page.evaluate(() => __island.isle)) === 'snow');

// Mashing on the way breaks nothing.
await page.evaluate(() => __island.island.openMap());
const mashed = await page.evaluate(() => {
  const I = __island, all = () => [...document.querySelectorAll('button')];
  let s = 7;
  const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let k = 0; k < 400; k++) {
    const b = all()[Math.floor(r() * all().length)], label = b?.dataset.tap ?? '';
    if (label && !/fresh|new island|menu|who plays|moon|sound/.test(label)) b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2 + (k % 8), bubbles: true, clientX: r() * 844, clientY: r() * 390 }));
    I.step(0.1);
  }
  for (let k = 0; k < 300 && I.trip.phase !== 'home'; k++) { if (I.trip.phase === 'map') I.pick('home'); I.step(0.1); }
  return I.trip.phase;
});
ok('mashing every button all the way ends on land', mashed === 'home');

// ---- What travels along ----
const looks = await page.evaluate(async () => {
  const I = __island;
  I.travel('seaside');
  I.start(1, 'unicorn');
  const is = I.island, see = () => { const h = I.island.heroes, on = (w) => h[w].slot.hat.children.filter((c) => c.visible).length; return { hats: [on('truck'), on('unicorn')], cape: JSON.stringify(I.island.global.get('wear', null)), colours: I.island.paint.get('truck:cab').coats.cab?.color };
  };
  is.paint.paint(is.paint.get('truck:cab'), { color: 0x7cc8ee }, 'truck', 'cab');
  is.interact.things.find((t) => t.id === 'caperack').acts.unicorn.run('unicorn');
  const hat = is.interact.things?.find?.((t) => t.id?.startsWith?.('hat'));
  hat?.acts.unicorn.run('unicorn');
  is.interact.things?.find?.((t) => t.id?.startsWith?.('hat') && t !== hat)?.acts.truck.run('truck');
  I.step(3);
  is.day.to(0.5, 0.1);
  I.step(1);
  const before = see();
  I.travel('farm');
  I.step(1);
  return { found: !!hat, before, after: see(), day: I.state.day };
});
ok('hats travel along', looks.found && looks.before.hats.join() === looks.after.hats.join() && looks.after.hats.some((n) => n > 0), { before: looks.before.hats, after: looks.after.hats });
ok('capes and painted colours too', looks.before.cape === looks.after.cape && /"cape":"/.test(looks.after.cape) && looks.after.colours === 0x7cc8ee && looks.before.colours === 0x7cc8ee, looks.after);
ok('so does the time of day', Math.abs(looks.day - 0.5) < 0.05, looks.day);

// Each isle keeps its own things.
const own = await page.evaluate(() => {
  const I = __island;
  I.travel('home');
  const a = I.island, x = -11, z = 7;
  a.sand.dig(x, z, 1.4, 0.5);
  a.events.emit('sand', { x, z, volume: -1 });
  const dug = a.sand.sample(a.sand.h, x, z);
  I.travel('city');
  const city = I.island.sand.sample(I.island.sand.h, 16, 9);
  I.travel('home');
  return { dug, back: I.island.sand.sample(I.island.sand.h, x, z), city };
});
ok('a hole at home is there after a trip', Math.abs(own.dug - own.back) < 0.06, own);

// A made thing is known on every isle.
const made = await page.evaluate(() => {
  const I = __island;
  I.island.made.add('cape', { cloth: 'dots', hex: 0xff8dbd });
  const n = I.island.made.of('cape').length;
  I.travel('snow');
  return [n, I.island.made.of('cape').length];
});
ok('made things are known on every isle', made[0] > 0 && made[1] === made[0], made);

// ---- Nothing is left behind ----
await open('?isle=home&manual&nosave&seed=2&q=0.4');
// Only Chromium can be told to collect its garbage and to weigh the heap; in Safari the counts below still hold.
const devtools = safari ? null : await context.newCDPSession(page);
/** Everything collected that can be, twice, because finalizers free the rest. */
const settle = async () => {
  if (!devtools) return { ...(await page.evaluate(() => __island.memory)), heap: 0 };
  await devtools.send('HeapProfiler.collectGarbage');
  await devtools.send('HeapProfiler.collectGarbage');
  const { usedSize, backingStorageSize = 0 } = await devtools.send('Runtime.getHeapUsage');
  return { ...(await page.evaluate(() => __island.memory)), heap: usedSize + backingStorageSize };
};
const memory = {};
await page.evaluate(() => __island.start(1, 'truck'));
// Twenty trips: every isle is seen five times.
for (let k = 0; k < 20; k++) {
  const id = ['seaside', 'farm', 'snow', 'city'][k % 4];
  await page.evaluate((to) => { __island.travel(to); __island.step(1.5); __island.draw(); }, id);
  (memory[id] ??= []).push(await settle());
}
// The isle itself weighs 4 to 10 MB, so even one that stayed behind would show. What is left to grow is
// the browser's own compiled code: about 0.1 MB a trip, less every time.
for (const [id, list] of Object.entries(memory)) {
  const first = list[1], last = list.at(-1);
  ok(`${id}: five visits leave no geometry, texture, program or element`, ['geometries', 'textures', 'programs', 'elements'].every((k) => last[k] <= first[k]), `${first.geometries}/${last.geometries} ${first.textures}/${last.textures} ${first.programs}/${last.programs} ${first.elements}/${last.elements}`);
  if (devtools) ok(`${id}: the heap stays flat`, last.heap < first.heap + 3e6, list.map((m) => (m.heap / 1e6).toFixed(1)).join(' ') + ' MB');
}

// ---- Odd saves ----
const strange = ['null', '[]', '7', '"x"', '{', '{"isle":"moon","wear":7,"made":{"a":1},"grown":[3],"heroes":null}', '{"isle":9,"grow":{"farm":"many","moon":2}}'];
let fine = 0;
for (const s of strange) {
  await lay({ 'road-home-islands-2': s, 'road-home-islands-2:farm': s, 'road-home-islands-2:home': s });
  await open('?isle=farm&manual&q=0.4');
  if (await page.evaluate(() => { const I = __island; I.start(1); I.step(1); I.travel('home'); I.step(1); return I.broken.length === 0 && I.isle === 'home'; })) fine++;
}
ok('odd saves open the game all the same', fine === strange.length, `${fine}/${strange.length}`);
await lay({ 'road-home-island-1': JSON.stringify({ wishes: ['house', 'ball'], wear: { truck: { hat: 'crown' } } }) });
await open('?isle=seaside&manual&q=0.4');
ok('the save of the first version is taken over', (await page.evaluate(() => __island.island.wishes.granted)) >= 2);

ok('no errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
