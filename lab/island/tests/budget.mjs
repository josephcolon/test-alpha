// The heaviest pictures: every isle at every stage, both heroes in full dress, side by side up to the end of the ribbon, by day and at dusk.
//   PORT=6103 node tests/budget.mjs [isle ...]     DESIGN.md section 8: 100 calls, 150k triangles.
import { chromium } from 'playwright';

const isles = process.argv.slice(2).length ? process.argv.slice(2) : ['home', 'seaside', 'farm', 'snow', 'city'];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const TRUCK = { v: 1, wheels: ['flower', 'monster'], roof: 'rack', nose: 'horns', tail: 'flag', spray: null, patterns: { cab: ['stars', 0xffffff] }, engine: [] };
const FABRIC = { fabric: 'fur', color: 0xff8dbd, print: 'dots', ink: 0xffffff };
const UNICORN = { v: 1, garment: { kind: 'dress', hem: 'frill', sewn: [], stamps: [], ...FABRIC }, collar: { id: 'ruff', ...FABRIC }, legs: FABRIC, hair: { style: 'curls', hues: [0xff8dbd, 0x7cc8ee, 0xffc94d], tip: null }, hat: 'crown', gems: [1, 2, 3, 4] };
const OVER = {};
let bad = 0;
for (const isle of isles) {
  const p = await b.newPage({ viewport: { width: 844, height: 390 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&manual&nosave&q=0.5&seed=3`);
  await p.waitForFunction(() => window.__island);
  for (const stage of isle === 'home' ? [0, 1, 2, 3, 'party'] : [0, 1, 2, 3]) {
    const r = await p.evaluate(([stage, T, U]) => {
      const I = __island, is = I.island;
      if (stage === 0) { I.start(2); is.looks.set('truck', T, true); is.looks.set('unicorn', U, true); }
      else if (stage !== 'party') { is.grow.bloom(); I.step(12); } else {
        // All five lanterns: the guests come off the ferry and stay for the evening.
        const A = is.adventures;
        for (const id of ['home', 'seaside', 'farm', 'snow', 'city']) A.thread.win(id);
        for (const a of A.list) if (a.id !== 'party') A.kept.done[a.id] = A.thread.round;
        A.now = A.waiting = null;
        A.kept.now = '';
        I.step(3);
        if (A.now?.spec.id !== 'party') throw new Error('no party');
      }
      const worst = { calls: 0, triangles: 0, at: null, on: is.looks.state().on, stage: is.grow.stage };
      const spot = { x: 0, z: 0 };
      for (const night of [0, 1]) {
        is.day.to(night, 0.1);
        I.step(night ? 8 : 1);
        for (const apart of [3, 10, 17, 24]) for (let z = -14; z <= 14; z += 9) for (let x = -30; x <= 32; x += 10) {
          if (is.ground.land(x, z) < 0.4 || is.ground.land(x + apart, z) < 0.4) continue;
          is.ground.nearestOpen(x, z, 1, spot);
          is.heroes.truck.put(spot.x, spot.z);
          is.ground.nearestOpen(x + apart, z, 1, spot);
          is.heroes.unicorn.put(spot.x, spot.z);
          is.camera.release();
          // Let the camera frame them the way it does in play.
          I.step(2.5);
          I.draw();
          const s = I.state;
          worst.calls = Math.max(worst.calls, s.calls);
          if (s.triangles > worst.triangles) { worst.triangles = s.triangles; worst.at = [x, z, apart, night, Math.round(is.camera.dist)]; }
        }
      }
      is.day.to(0, 0.1);
      return worst;
    }, [stage, TRUCK, UNICORN]);
    const [calls, triangles] = OVER[isle] ?? [100, 150000];
    const good = r.calls <= calls && r.triangles <= triangles && r.on.truck && r.on.unicorn && !errors.length;
    if (!good) bad++;
    console.log(good ? 'ok  ' : 'FAIL', isle, 'stage', stage, `${r.calls} calls, ${(r.triangles / 1000).toFixed(1)}k`, JSON.stringify(r.at), errors.join(' | '));
  }
  await p.close();
}
await b.close();
process.exit(bad ? 1 : 0);
