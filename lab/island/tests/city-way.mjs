// The seven stories of the city from the tram to the ferry, played by a child who presses the big button without a pause.
// It goes only where the guide points. No step may take longer than a minute, and nothing built may be undone by the pressing.
//   PORT=6155 node tests/city-way.mjs [truck] [unicorn] [two]
import { chromium } from 'playwright';
import { hands } from './hands.mjs';

const modes = process.argv.slice(2), STORIES = ['tram', 'house', 'water', 'parade', 'picture', 'treasure', 'wheel'], SLOW = 60;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, v, note) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
for (const mode of modes.length ? modes : ['truck', 'unicorn', 'two']) {
  const p = await (await b.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true })).newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=city&manual&nosave&q=0.3&seed=4`);
  await p.waitForFunction(() => window.__island);
  await p.evaluate(hands);
  await p.evaluate((mode) => { __island.start(mode === 'two' ? 2 : 1, mode === 'two' ? 'truck' : mode); __island.step(0.5); window.PLAY = { t: 0, at: 0, k: '', slow: [0, ''], homes: 0, lost: 0, seen: 0 }; }, mode);
  let r;
  // In pieces, so that the page can breathe.
  for (let n = 0; n < 90; n++) {
    r = await p.evaluate((mode) => {
      const I = __island, is = I.island, P = window.PLAY, whos = mode === 'two' ? ['truck', 'unicorn'] : [mode];
      for (let i = 0; i < 40; i++) {
        if (I.trip.phase !== 'home') return { ...P, sails: true, done: Object.keys(is.adventures.kept.done) };
        if (I.shop.phase !== 'out') { W.choose(); W.work(); for (let k = 0; k < 40 && I.shop.phase !== 'out'; k++) I.step(0.25); I.step(1); continue; }
        const w = I.way, k = `${w?.id}:${w?.step} ${w?.caption}`;
        if (k !== P.k) { P.k = k; P.at = P.t; }
        if (P.t - P.at > P.slow[0]) P.slow = [Math.round(P.t - P.at), k];
        for (const v of whos) {
          const h = is.heroes[v], a = w?.[v];
          if (!a) continue;
          if (a.at || is.party.atWork[v]) { if (is.interact.offer[v]) is.interact.press(v); } else if (!is.folk.onErrand(v) && !h.going && !h.busy) h.goTo(a.x, a.z, { stop: 1.2 });
        }
        const { homes } = I.toys.machines.site;
        if (homes < P.homes) P.lost++;
        P.homes = homes;
        I.step(0.25);
        P.t += 0.25;
      }
      return { ...P, sails: false, done: Object.keys(is.adventures.kept.done) };
    }, mode);
    if (r.sails) break;
  }
  ok(`${mode}: all seven stories, the lantern, and the ferry sails`, r.sails && STORIES.every((s) => r.done.includes(s)), `${Math.round(r.t)} s, ${r.done.join(' ')}`);
  ok(`${mode}: no step takes longer than ${SLOW} s`, r.slow[0] <= SLOW, r.slow);
  ok(`${mode}: no house loses its roof`, r.lost === 0, `${r.homes} homes`);
  ok(`${mode}: no errors`, !errors.length, errors.join(' | '));
  await p.close();
}
await b.close();
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
