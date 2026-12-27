// The game is closed in the middle of a story and opened again: every step of every story has to be able to begin by itself.
//   PORT=6011 node tests/resume.mjs [isle ...] [webkit]      each step as the first thing after a start, alone and together; the clock is driven by hand
import { chromium, webkit } from 'playwright';
const args = process.argv.slice(2), safari = args.includes('webkit'), isles = args.filter((a) => a !== 'webkit');
const b = await (safari ? webkit : chromium).launch(safari ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, note); };
for (const isle of isles.length ? isles : ['home', 'farm', 'seaside', 'snow', 'city']) {
  const p = await b.newPage({ viewport: { width: 667, height: 375 }, hasTouch: true }), errors = [], wrong = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const load = async (grow) => {
    await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&manual&nosave&q=0.25&seed=4`);
    await p.waitForFunction(() => window.__island);
    await p.evaluate((n) => { for (let i = 0; i < n; i++) __island.island.grow.bloom(); __island.step(1.5); }, grow);
  };
  let n = 0;
  await load(3);
  const list = await p.evaluate(() => __island.island.adventures.list.map((a) => [a.id, a.steps.length]));
  for (const [id, steps] of list) for (let k = 0; k < steps; k++) {
    await load(3);
    errors.length = 0;
    const r = await p.evaluate(([id, k]) => {
      const I = __island, A = I.island.adventures;
      A.kept.now = id;
      A.kept.step = k;
      try { I.start(k % 2 ? 2 : 1, k % 3 ? 'unicorn' : 'truck'); I.step(4); } catch (e) { return String(e.message); }
      const w = I.way, s = [w?.truck, w?.unicorn].filter((a) => a && a.show > 0.1);
      return I.broken.length ? 'broken: ' + I.broken.join() : s.every((a) => Number.isFinite(a.x) && Number.isFinite(a.z)) ? '' : 'no place';
    }, [id, k]);
    n++;
    if (r || errors.length) wrong.push(`${id}:${k} ${r || errors[0]}`);
  }
  ok(`${isle}: all ${n} steps can be the first one after a start`, !wrong.length, wrong.join(' | '));
  await p.close();
}
await b.close();
console.log(bad ? bad + ' FAILED' : 'all good');
process.exit(bad ? 1 : 0);
