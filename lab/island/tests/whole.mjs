// One journey through the whole game: every project behind every door of every isle is really made, its result is worn,
// shown or driven outside, the learning wishes are there, everything is known on the other isles and after closing the page,
// and the pictures stay within DESIGN section 8 with all of it standing around.
//   PORT=6103 node tests/whole.mjs [isle ...] [webkit]
import { chromium, webkit } from 'playwright';
import { hands } from './hands.mjs';

const args = process.argv.slice(2), safari = args.includes('webkit'), wanted = args.filter((a) => a !== 'webkit');
const isles = wanted.length ? wanted : ['home', 'seaside', 'farm', 'snow', 'city'];
const b = await (safari ? webkit.launch() : chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const page = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true })).newPage(), errors = [];
page.on('pageerror', (e) => errors.push(e.stack.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
let bad = 0;
const ok = (name, v, note = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, typeof note === 'string' ? note : JSON.stringify(note)); };
const open = async (isle) => {
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&manual&q=0.5&seed=5`);
  await page.waitForFunction(() => window.__island);
  await page.evaluate(hands);
};

/** What lies behind each door, as DESIGN has it. */
const DOORS = {
  home: { garage: ['truck-garage', 'workbench'], tower: ['dressing-tower', 'jeweller'] },
  seaside: { garage: ['boat-yard', 'jeweller'] },
  farm: { barn: ['tractor-shop'], kitchen: ['weaving', 'cake'] },
  snow: { shop: ['snow-machine', 'truck-garage'], cabin: ['knitting'] },
  city: { garage: ['fashion-house', 'truck-garage'], bakery: ['cake'], station: ['tall-machine', 'workbench'] },
};
let turn = 0;
for (const isle of isles) {
  await open(isle);
  for (const [door, projects] of Object.entries(DOORS[isle])) for (const project of projects) {
    const count = 1 + (turn % 2), who = turn++ % 3 === 0 ? 'unicorn' : 'truck';
    const r = await page.evaluate(([door, project, count, who]) => {
      const I = __island, is = I.island, made = is.made.list.length;
      I.start(count, who);
      I.step(1);
      is.camera.release();
      W.want = project;
      W.stand(door, who);
      const sec = W.drive(door, who), got = I.shop.project;
      W.work();
      const fine = W.fine(W.after(door)), def = I.projects.of(project), last = is.made.list.at(-1), kind = def.kind ?? def.id;
      I.step(3);
      // Outside: on the hero or a friend, as something to drive or sail, or beside the door.
      const near = is.ground.colliders.some((c) => c.id === 'show'), T = I.toys, outfits = Object.keys(is.global.record('outfits'));
      const ride = ['ride-tractor', 'ride-snowcat', 'ride-crane'].find((k) => T[k]?.on), looks = is.looks.state().on;
      const seen = def.wears ? looks[def.wears] && 'worn' : def.outside === is.id ? ((T['own-boat'] ?? T.bridge?.own)?.own && 'sails') || ride : JSON.stringify(is.looks.get('unicorn') ?? {}).match(/"(neck|tiara|cap)"/)?.[1] ?? JSON.stringify(is.looks.get('truck') ?? {}).match(/"(flag|cap)"/)?.[1] ?? (outfits.length ? 'friend ' + outfits.at(-1) : near && 'table');
      return { sec, got, fine, made: is.made.list.length - made, right: last?.kind === kind, seen: seen || (near && 'table') || null };
    }, [door, project, count, who]);
    ok(`${isle} ${door}: ${project}, ${count} player(s), ${who} first`, r.sec > 0 && r.got === project && r.fine && r.made === 1 && r.right && r.seen, r);
  }

  // Everything that was made so far is here, the isle is grown up, and both are dressed: does the picture still hold?
  const worst = await page.evaluate(() => {
    const I = __island, is = I.island, spot = { x: 0, z: 0 }, w = { calls: 0, triangles: 0, at: null };
    I.start(2);
    while (is.grow.bloom()) I.step(12);
    for (const night of [0, 1]) {
      is.day.to(night, 0.1);
      I.step(night ? 8 : 1);
      for (const apart of [3, 10, 17]) for (let z = -14; z <= 14; z += 9) for (let x = -30; x <= 32; x += 10) {
        if (is.ground.land(x, z) < 0.4 || is.ground.land(x + apart, z) < 0.4) continue;
        is.ground.nearestOpen(x, z, 1, spot);
        is.heroes.truck.put(spot.x, spot.z);
        is.ground.nearestOpen(x + apart, z, 1, spot);
        is.heroes.unicorn.put(spot.x, spot.z);
        is.camera.release();
        I.step(2.5);
        I.draw();
        const s = I.state;
        if (s.calls > w.calls) { w.calls = s.calls; w.most = [x, z, apart, night]; }
        if (s.triangles > w.triangles) { w.triangles = s.triangles; w.at = [x, z, apart, night]; }
      }
    }
    is.day.to(0, 0.1);
    I.step(1);
    return w;
  });
  ok(`${isle}: with everything made and grown`, worst.calls <= 100 && worst.triangles <= 150000, `${worst.calls} calls ${JSON.stringify(worst.most)}, ${(worst.triangles / 1000).toFixed(1)}k ${JSON.stringify(worst.at)}`);

  // The learning wishes find a friend and a place, once somebody is free. After the budget: in play there is one such job at a time, here all six stand about.
  const learnt = await page.evaluate(() => {
    const I = __island;
    return ['haul', 'sameSound', 'twoLoads', 'bunting', 'matching', 'namePlate'].map((n) => {
      for (const w of I.island.wishes.list.slice()) I.island.wishes.drop(w.id);
      let yes = false;
      for (let k = 0; k < 40 && !(yes = I.lesson(n)); k++) I.step(1);
      I.step(0.5);
      I.island.wishes.drop('lesson-' + n);
      I.step(1);
      return yes ? '' : n;
    }).filter(Boolean);
  });
  ok(`${isle}: learning wishes`, learnt.length === 0, learnt.join());
  await page.evaluate(() => __island.app.book.close());
}

// ---- Closed and opened again: all of it is still there, on every isle ----
const all = Object.values(DOORS).flatMap((d) => Object.values(d).flat()).length;
for (const isle of isles) {
  await open(isle);
  const r = await page.evaluate(() => {
    const I = __island;
    I.start(2);
    I.step(3);
    I.draw();
    return { made: I.island.made.list.length, stage: I.island.grow.stage, broken: I.broken, looks: I.island.looks.state().on, bytes: Object.keys(localStorage).reduce((n, k) => n + localStorage[k].length, 0) };
  });
  ok(`${isle} after closing the page`, (wanted.length || r.made === all) && r.stage === 3 && !r.broken.length && r.bytes < 2_500_000, r);
}
ok('no errors', !errors.length, errors.slice(0, 3).join(' | '));
await b.close();
console.log(bad ? `${bad} FAILED` : 'all good');
process.exit(bad ? 1 : 0);
