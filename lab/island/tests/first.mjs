// A new game by a child who does not steer at all, with real taps in real time: PORT=6151 node tests/first.mjs [out dir for pictures]
// Touching the card (or the bird) drives there, the button with the hand does the rest. And with the setting "never" nothing
// of the guide is seen, and tapping the pictures over the friends grants wishes as it always did.
import { chromium } from 'playwright';

const out = process.argv[2] ?? '', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
const open = async (label) => {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }), p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?q=0.4&seed=3`);
  await p.waitForFunction(() => window.__island);
  await p.waitForTimeout(700);
  return { ctx, p, errors, start: () => p.locator(`[data-tap="${label}"]`).tap() };
};

{
  const { ctx, p, errors, start } = await open('play as the truck');
  await start();
  const said = [];
  let inside = false;
  for (let i = 0; i < 24 && !inside; i++) {
    const s = await p.evaluate(() => {
      const mid = (e) => { const r = e?.getBoundingClientRect(); return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
      return { say: __island.way.caption, act: mid(document.querySelector('.act.truck.on.step')), card: mid(document.querySelector('.way.on .way-card')), phase: __island.shop.phase };
    });
    if (said.at(-1) !== s.say) said.push(s.say);
    inside = s.phase === 'in';
    const at = s.act ?? s.card;
    if (at && s.phase === 'out') await p.touchscreen.tap(...at);
    if (out && i < 8) await p.screenshot({ path: `${out}/tap-${i}.png` });
    await p.waitForTimeout(1300);
  }
  ok('taps on the card and the button lead to the puppy and into the garage', inside, said.join(' > '));
  ok('no errors', !errors.length, errors.join(' | '));
  await ctx.close();
}

{
  const { ctx, p, errors, start } = await open('play as the truck');
  await p.evaluate(() => __island.app.settings.set({ way: 'never' }));
  await start();
  await p.waitForTimeout(5000);
  const seen = await p.evaluate(() => ({ card: document.querySelector('.way').classList.contains('on'), bird: __island.way.bird, pieces: __island.way.pieces, bubbles: __island.island.ui.bubbles.filter((v) => v.vis).length }));
  ok('never: no card, no bird, no trail, the pictures over the friends are there', !seen.card && !seen.bird && !seen.pieces && seen.bubbles > 0, seen);
  const count = () => p.evaluate(() => __island.island.wishes.list.filter((v) => v.granted).length), before = await count();
  for (let i = 0; i < 24 && (await count()) === before; i++) {
    const at = await p.evaluate((k) => { const l = __island.island.ui.bubbles.filter((v) => v.vis), q = l[k % Math.max(1, l.length)]; return q && [q.px, q.py - 30]; }, i >> 2);
    if (at && at[0] > 4 && at[1] > 4 && at[0] < 840 && at[1] < 386) await p.touchscreen.tap(at[0], at[1]);
    await p.waitForTimeout(1500);
  }
  ok('never: tapping pictures grants wishes', (await count()) > before);
  ok('no errors', !errors.length, errors.join(' | '));
  await ctx.close();
}
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
