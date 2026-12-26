// A child who only ever taps wish bubbles: every isle must keep giving, grow three times, and go on after that.
//   PORT=6104 node tests/stages.mjs [isle ...] [webkit]
import { chromium, webkit } from 'playwright';

const args = process.argv.slice(2), safari = args.includes('webkit');
const isles = args.filter((a) => a !== 'webkit');
if (!isles.length) isles.push('home', 'seaside', 'farm', 'snow', 'city');
const b = await (safari ? webkit : chromium).launch(safari ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;

/** Seconds a single wish may take, seconds without any wish, and how long the whole isle must last at least. */
const SLOW = 75;
const EMPTY = 16;
const ISLE = 40;

for (const isle of isles) for (const who of ['truck', 'unicorn']) {
  const p = await b.newPage({ viewport: { width: 667, height: 375 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&manual&nosave&q=0.3&seed=4`);
  await p.waitForFunction(() => window.__island);
  const r = await p.evaluate((who) => {
    const I = __island, is = I.island, log = [];
    I.start(1, who);
    let t = 0, empty = 0, longest = 0, full = 0, stuck = null, after = 0;
    while (t < 900 && after < 12 && !stuck) {
      const w = is.wishes.list.find((v) => !v.granted && v.bubble);
      if (!w || is.ui.choosing || is.camera.staged) {
        I.step(0.5);
        t += 0.5;
        if (!w) { empty += 0.5; longest = Math.max(longest, empty); }
        continue;
      }
      empty = 0;
      const from = t;
      while (!w.granted && t - from < 80) { is.folk.ask(who, w); for (let k = 0; k < 8 && !w.granted; k++) { I.step(0.5); t += 0.5; } }
      const took = t - from;
      log.push(`${is.grow.stage}:${w.id} ${took}s`);
      if (!w.granted) stuck = w.id;
      if (is.grow.stage === 3) { full ||= t; if (w.id.includes('#')) after++; }
    }
    return { stage: is.grow.stage, t, full, longest, stuck, log, slowest: Math.max(...log.map((l) => +l.match(/ ([\d.]+)s/)[1])) };
  }, who);
  const good = r.stage === 3 && !r.stuck && r.longest <= EMPTY && r.slowest <= SLOW && r.full >= ISLE && !errors.length;
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'FAIL', isle, who, `stage ${r.stage}, full after ${r.full} s, longest without a wish ${r.longest} s, slowest ${r.slowest} s`, r.stuck ? 'STUCK ' + r.stuck : '', errors.slice(0, 3).join(' | '));
  if (!good || process.env.LOG) console.log('    ', r.log.join(', '));
  await p.close();
}
await b.close();
console.log(bad ? bad + ' FAILED' : 'every isle keeps giving');
process.exit(bad ? 1 : 0);
