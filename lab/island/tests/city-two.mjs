// Two children in the city, two thumbs at the same time, real touches in real time from the title.
//   PORT=6123 node tests/city-two.mjs <wall|site|apart> [667x375|844x390] [outDir]
// Only the blooms are called by hand, to have the whole city there; nobody is placed.
import { chromium } from 'playwright';

const [width, height] = (process.argv[3] ?? '667x375').split('x').map(Number), job = process.argv[2] ?? 'wall', out = process.argv[4];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width, height }, hasTouch: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
let bad = 0, n = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
p.on('pageerror', (e) => ok('no errors', false, e.message));
const wait = (ms) => p.waitForTimeout(ms), pic = async (name) => { if (out) await p.screenshot({ path: `${out}/two${width}-${n++}-${name}.png` }); };
const down = new Map();
const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, [x, y]]) => ({ id, x, y })) });
const home = { truck: [width * 0.7, height * 0.5, 1], unicorn: [width * 0.28, height * 0.5, 2] };
const put = async (w, dx, dy) => { const [x, y, id] = home[w], had = down.has(id); down.set(id, [x + dx, y + dy]); await send(had ? 'touchMove' : 'touchStart'); };
// The browser's test touch can only end all fingers at once, so the other finger comes down again right away.
const lift = async (w) => {
  if (!down.delete(home[w][2])) return;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // It starts from its middle: where a finger comes down is the middle of its stick.
  for (const [x, y, id] of Object.values(home)) if (down.has(id)) down.set(id, [x, y]);
  if (down.size) await send('touchStart');
};
const press = async (w) => { const [x, y] = await p.evaluate((w) => { const e = document.querySelector('.act.' + w).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }, w); await p.evaluate(([w, x, y]) => { const e = document.querySelector('.act.' + w); for (const t of ['pointerdown', 'pointerup']) e.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' })); }, [w, x, y]); };
const heroes = () => p.evaluate(() => Object.fromEntries(['truck', 'unicorn'].map((w) => { const h = __island.island.heroes[w].pos; return [w, [h.x, h.z]]; })));
/** Both thumbs lead towards their goals; whoever arrives lets go and presses the big button. Walks round corners by way points. */
const lead = async (ways, sec) => {
  const t0 = Date.now(), left = { truck: [...(ways.truck ?? [])], unicorn: [...(ways.unicorn ?? [])] };
  while (Date.now() - t0 < sec * 1000 && (left.truck.length || left.unicorn.length)) {
    const at = await heroes();
    for (const w of ['truck', 'unicorn']) {
      const to = left[w][0];
      if (!to) continue;
      const dx = to[0] - at[w][0], dz = to[1] - at[w][1], d = Math.hypot(dx, dz);
      if (d < (to[2] ?? 1.8)) { left[w].shift(); if (!left[w].length) {
          await lift(w);
          await wait(400);
          // Slid past it, as happens when the pictures come slowly: back again, as any child would. Only there the button is pressed.
          const [x, z] = (await heroes())[w];
          if (Math.hypot(to[0] - x, to[1] - z) > (to[2] ?? 1.8) + 0.6) left[w].push(to); else await press(w);
        }
        continue;
      }
      if (!down.has(home[w][2])) await put(w, 0, 0);
      // A thumb eases off close to where it is going.
      const lean = Math.max(26, Math.min(62, d * 9));
      await put(w, (dx / d) * lean, (dz / d) * lean);
    }
    await wait(90);
  }
  await lift('truck');
  await lift('unicorn');
  console.log('     took', ((Date.now() - t0) / 1000).toFixed(0), 's');
  return !left.truck.length && !left.unicorn.length;
};
const city = () => p.evaluate(() => __island.toys.machines);

await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=city&nosave&q=0.5&seed=3`);
await p.waitForFunction(() => window.__island);
// Free play, with the guide set to never: with it the big button belongs to the next step (tests/way.mjs, tests/first.mjs).
await p.evaluate(() => __island.app.settings.set({ way: 'never' }));
await wait(1200);
const card = await p.evaluate(() => { const e = document.querySelector('.card.both').getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; });
await p.touchscreen.tap(...card);
await wait(2500);
for (let i = 0; i < 3; i++) { await p.evaluate(() => __island.island.grow.bloom()); await wait(4500); }
await pic('city');
let c;
if (job === 'wall') {
  // The party keeps two children within 25 units of each other, so what they do together has to be close together.
  ok('both thumbs lead both heroes to the wall', await lead({ truck: [[1, 6.5], [-6, 6], [-14, 7.6], [-20.5, 8.4, 1.4]], unicorn: [[1, 6.5], [-6, 6], [-14, 7.6], [-23.5, 8.4, 1.4]] }, 80), await heroes());
  await wait(1600);
  c = await city();
  ok('both paint one wall at the same time', c.at.truck === 'mural' && c.at.unicorn === 'mural', c.at);
  const before = c.mural.full;
  for (let i = 0; i < 26; i++) { await put('unicorn', Math.sin(i / 3) * 62, Math.cos(i / 4.5) * 50); await put('truck', Math.cos(i / 3) * 62, Math.sin(i / 4) * 50); await wait(120); }
  await lift('truck');
  await lift('unicorn');
  c = await city();
  ok('paint is on the wall', c.mural.full > before + 0.01, c.mural.full);
  await pic('painted');
  // Each gets off alone: tap the ground behind oneself.
  await p.evaluate(() => 0);
  const off = async (w) => { const [x, y] = home[w]; await p.touchscreen.tap(x, height - 40 - y * 0); await wait(1500); };
  await off('truck');
  await off('unicorn');
  c = await city();
  if (c.at.truck || c.at.unicorn) { await put('truck', 0, 90); await put('unicorn', 0, 90); await wait(2500); await lift('truck'); await lift('unicorn'); await wait(800); c = await city(); }
  ok('both get off again', !c.at.truck && !c.at.unicorn, c.at);
  await pic('off');
} else if (job === 'apart') {
  // 33 units from one machine to the other: nobody may be fetched away from the work.
  ok('one goes to the wall, the other to the crane', await lead({ truck: [[1, 6.5], [-6, 6], [-14, 7.6], [-20.5, 8.4, 1.4]], unicorn: [[1, 6.5], [7, 8], [8, 13], [11.6, 13, 1.4]] }, 80), await heroes());
  await wait(5000);
  c = await city();
  ok('both are at work, far from each other', c.at.truck === 'mural' && c.at.unicorn === 'crane', { at: c.at, heroes: await heroes() });
  await pic('apart');
} else {
  // One works the crane, the other has a job of her own right beside it.
  ok('both go to the building site', await lead({ truck: [[7, 8], [8, 13], [11.6, 13, 1.4]], unicorn: [[1, 6.5], [-3, 9], [-1, 16], [2.2, 16, 1.4]] }, 80), await heroes());
  await wait(1600);
  c = await city();
  ok('one works the crane while the other turns the wheel', c.at.truck === 'crane' && c.at.unicorn === 'wheel', c.at);
  const was = [c.crane.x, c.crane.z];
  for (let i = 0; i < 16; i++) { await put('truck', -50, -30); await put('unicorn', 60, 0); await wait(120); }
  await lift('truck');
  await lift('unicorn');
  c = await city();
  ok('the hook has moved', Math.hypot(c.crane.x - was[0], c.crane.z - was[1]) > 1, c.crane);
  await pic('both-at-work');
}
console.log(bad ? bad + ' failed' : 'two get on');
await b.close();
process.exit(bad ? 1 : 0);
