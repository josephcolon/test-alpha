// The workshop, played by hands of every kind. Build and serve first:
//   ISLAND_OUT=<dir> npx vite build --config tests/bench.vite.mjs && npx vite preview --config tests/bench.vite.mjs --outDir <dir> --port 6102 --strictPort
//   node tests/bench.mjs [part ...]      parts: tap swipe scribble hold drop idle two draft mash budget live
import { chromium, webkit } from 'playwright';

const BASE = process.env.BENCH_URL ?? 'http://127.0.0.1:6102/bench-dev.html';
const parts = process.argv.slice(2);
const wants = (name) => !parts.length || parts.includes(name);
const ok = (name, good, note = '') => {
  console.log(good ? 'ok  ' : 'FAIL', name, note);
  if (!good) process.exitCode = 1;
};
const inWebkit = process.env.BENCH_BROWSER === 'webkit'; // `live` and `budget` need Chromium
const browser = inWebkit
  ? await webkit.launch()
  : await chromium.launch({
      args: [
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--enable-precise-memory-info',
        '--js-flags=--expose-gc',
      ],
    });

/** Open the page without a running clock: the test moves time itself. */
async function open(query = 'idle', size = { width: 844, height: 390 }) {
  const page = await browser.newPage({ viewport: size });
  page.bad = [];
  page.on('pageerror', (e) => page.bad.push(e.message + ' ' + (e.stack ?? '').split('\n')[1]));
  page.on('console', (m) => {
    if (m.type() === 'error') page.bad.push(m.text().slice(0, 300));
  });
  await page.goto(`${BASE}?manual&q=0.5&${query}`);
  await page.waitForFunction(() => window.__bench);
  await page.evaluate(hands);
  return page;
}

/** Runs in the page: fingers made of real pointer events, and children of several temperaments. */
function hands() {
  const B = window.__bench;
  const T = {};
  window.T = T;
  T.send = (type, id, x, y) =>
    document
      .querySelector('.bn')
      .dispatchEvent(
        new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 }),
      );
  T.step = (s) => B.step(s);
  T.hint = (half) => {
    const h = {};
    return B.b.phase === 'work' && B.b.step?.hint(half, h) ? h : null;
  };
  T.arrive = () => {
    for (let i = 0; i < 200 && B.b.phase === 'arrive'; i++) B.step(0.1);
    B.step(0.6);
  };
  /** One gesture at a hint, with finger `id`. Yields after each little move so that two can run side by side. */
  T.gesture = function* (kind, h, id, rng) {
    const { x, y } = h,
      w = B.b.w,
      hh = B.b.h;
    T.send('pointerdown', id, x, y);
    yield 0.03;
    if (kind === 'swipe') {
      // One straight stroke, then lift: what small hands do when they are asked to twist.
      for (let i = 1; i <= 8; i++) {
        T.send('pointermove', id, x + i * 9, y + i * 3);
        yield 0.016;
      }
    } else if (kind === 'scribble') {
      for (let i = 1; i <= 26; i++) {
        T.send('pointermove', id, x + Math.sin(i * 1.7) * 34, y + Math.cos(i * 2.3) * 26);
        yield 0.016;
      }
    } else if (kind === 'hold') {
      for (let i = 0; i < 30; i++) yield 0.05;
    } else if (kind === 'drop') {
      // Pick it up, change your mind, let go anywhere.
      const tx = 40 + rng() * (w - 80),
        ty = 60 + rng() * (hh - 200);
      for (let i = 1; i <= 10; i++) {
        T.send('pointermove', id, x + ((tx - x) * i) / 10, y + ((ty - y) * i) / 10);
        yield 0.016;
      }
    }
    T.send('pointerup', id, B.b.fingers.get(id)?.x ?? x, B.b.fingers.get(id)?.y ?? y);
    yield 0.35;
  };
  T.rng = (s) => () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  /** Play the step in hand to its end. Returns what happened. */
  T.play = (kind, sides, limit = 60) => {
    const b = B.b,
      index = b.index,
      id = b.project.steps[index].id,
      end = b.step.end,
      rng = T.rng(index + 7);
    let t = 0,
      off = 0,
      moves = 0;
    const running = [null, null];
    while (b.phase === 'work' && b.index === index && t < limit) {
      if (
        end === 'tick' &&
        (moves >= 4 * sides || ![0, 1].slice(0, sides).some(T.hint)) &&
        b.state().ready &&
        !running[0] &&
        !running[1]
      ) {
        for (const e of document.querySelectorAll('.bn-tick.on'))
          e.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 99, bubbles: true }));
        B.step(0.1);
        t += 0.1;
        continue;
      }
      for (let s = 0; s < sides; s++) {
        if (running[s]) continue;
        const h = T.hint(s);
        if (!h) continue;
        if (h.x < 0 || h.y < 0 || h.x > b.w || h.y > b.h) off++;
        running[s] = T.gesture(kind, h, 10 + s, rng);
        moves++;
      }
      let dt = 0.1;
      for (let s = 0; s < sides; s++) {
        if (!running[s]) continue;
        const n = running[s].next();
        if (n.done) running[s] = null;
        else dt = Math.min(dt, n.value);
      }
      B.step(dt);
      t += dt;
      if (!(b.look.dist < 1e3)) throw new Error('camera lost');
    }
    for (const id of [10, 11]) if (b.fingers.has(id)) T.send('pointerup', id, 5, 5);
    const done = b.phase !== 'work' || b.index !== index;
    for (let i = 0; i < 200 && b.phase === 'next'; i++) B.step(0.05);
    B.step(0.5);
    return { id, done, t: +t.toFixed(1), moves, off };
  };
  /** A whole visit. */
  T.visit = (opts, kind, sides) => {
    B.open(opts);
    T.arrive();
    const log = [];
    for (let i = 0; i < 14 && B.b.phase === 'work'; i++) {
      const r = T.play(kind, sides);
      log.push(r);
      if (!r.done) break;
    }
    for (let i = 0; i < 100 && B.b.phase === 'depart'; i++) B.step(0.1);
    return { log, over: B.b.phase === 'over' };
  };
}
const PROJECTS = {
  'truck-garage': [
    'wash',
    'dent',
    'seam',
    'screws',
    'engine',
    'undo',
    'wheels',
    'tighten',
    'pump',
    'saw',
    'sand',
    'gadget',
    'paint',
    'test',
  ],
  'dressing-tower': [
    'comb',
    'plait',
    'style',
    'dye',
    'garment',
    'snip',
    'cloth',
    'print',
    'stamps',
    'sew',
    'buttons',
    'legs',
    'hat',
    'gems',
    'twirl',
  ],
  cake: ['eggs', 'batter', 'tin', 'bake', 'layers', 'spread', 'pipe', 'deco', 'candles', 'cut', 'eat'],
  weaving: ['thing', 'card', 'spin', 'dye', 'weave', 'stitch', 'tassels', 'try'],
  knitting: ['thing', 'wind', 'knit', 'sew', 'wrap', 'snip', 'buttons', 'try'],
  'fashion-house': ['customer', 'measure', 'draw', 'cloth', 'scissors', 'machine', 'trim', 'extras', 'runway'],
  jeweller: ['shape', 'geode', 'polish', 'beat', 'bend', 'thread', 'enamel', 'engrave', 'gems', 'wear'],
  'tractor-shop': ['gears', 'crank', 'pipes', 'wheels', 'seat', 'paint', 'outfit', 'test'],
  'boat-yard': ['plane', 'planks', 'caulk', 'paint', 'winch', 'outfit', 'chocks', 'test'],
  'snow-machine': ['dig', 'links', 'lamps', 'paint', 'tool', 'pump', 'cord', 'test'],
  'tall-machine': ['tower', 'booms', 'rivets', 'weights', 'paint', 'heads', 'haul'],
  workbench: ['idea', 'cut', 'parts', 'join', 'paint', 'odds', 'try'],
};
// BENCH_ONLY=cake,weaving plays just those.
const ONLY = process.env.BENCH_ONLY?.split(',');
if (ONLY) for (const k of Object.keys(PROJECTS)) if (!ONLY.includes(k)) delete PROJECTS[k];

/** Visit after visit until every step of a project has come by, always with the same kind of hand. */
async function everyStep(kind, sides) {
  const page = await open('idle', sides === 2 ? { width: 667, height: 375 } : undefined);
  for (const [project, all] of Object.entries(PROJECTS)) {
    const seen = new Map(),
      fail = [];
    let visits = 0,
      off = 0,
      last = '',
      same = 0;
    while (visits < 26 && seen.size < all.length) {
      const r = await page.evaluate(
        ([p, k, s, v]) =>
          window.T.visit({ project: p, players: s, level: 1 + (v % 5), seed: 100 + v, fresh: true }, k, s),
        [project, kind, sides, visits++],
      );
      for (const s of r.log) {
        seen.set(s.id, Math.max(seen.get(s.id) ?? 0, s.t));
        off += s.off;
        if (s.off) fail.off = [...(fail.off ?? []), s.id];
        if (!s.done) fail.push(`${s.id} (${s.moves} moves)`);
      }
      if (!r.over) fail.push('visit not over');
      const plan = r.log.map((s) => s.id).join();
      if (plan === last) same++;
      last = plan;
    }
    const slow = [...seen].sort((a, b) => b[1] - a[1])[0];
    ok(
      `${kind} x${sides}: every step of ${project}`,
      !fail.length && seen.size === all.length,
      `${seen.size}/${all.length} kinds in ${visits} visits, slowest ${slow} s ${[...new Set(fail)].join(', ')} ${all.filter((a) => !seen.has(a)).join()}`,
    );
    ok(
      `   what to touch is always in the picture, plans change`,
      off === 0 && (project === 'cake' || same === 0),
      `${off} off ${fail.off ?? ''}, ${same} equal in a row`,
    );
  }
  ok(`   no errors (${kind})`, !page.bad.length, page.bad[0] ?? '');
  await page.close();
}

const jobs = [];
for (const kind of ['tap', 'swipe', 'scribble', 'hold', 'drop']) if (wants(kind)) jobs.push(() => everyStep(kind, 1));
if (wants('two')) {
  jobs.push(() => everyStep('hold', 2));
  jobs.push(() => everyStep('drop', 2));
  jobs.push(() => everyStep('tap', 2));
}

if (wants('idle'))
  jobs.push(async () => {
    // Nobody touches anything: glow, hand, and in the end the friend finishes the work. Only what a child
    // has to choose waits, with the hand showing it; then one tap at a time is enough. Nobody is ever stuck.
    const page = await open();
    for (const project of Object.keys(PROJECTS)) {
      const r = await page.evaluate((p) => {
        const B = window.__bench;
        B.open({ project: p, players: 1, level: 3, seed: 5, fresh: true });
        window.T.arrive();
        let hand = 0,
          t = 0,
          asked = 0;
        const long = {},
          waited = new Set();
        while (B.b.phase !== 'over' && t < 900) {
          B.step(0.25);
          t += 0.25;
          if (document.querySelector('.bn-hand.on')) hand++;
          const id = B.b.project.steps[B.b.index].id;
          long[id] = (long[id] ?? 0) + 0.25;
          if (long[id] < 60 || B.b.phase !== 'work' || t < asked) continue;
          waited.add(id);
          const h = window.T.hint(0);
          if (h) for (const s of window.T.gesture('tap', h, 9)) B.step(s);
          asked = t + 4;
        }
        return { over: B.b.phase === 'over', t, hand, waited: [...waited], worst: Object.entries(long).sort((a, b) => b[1] - a[1])[0] };
      }, project);
      ok(`idle: ${project} still comes to its end`, r.over && r.hand > 5, `${r.t} s, longest ${r.worst}, waited for a choice: ${r.waited}`);
    }
    ok('   no errors (idle)', !page.bad.length, page.bad[0] ?? '');
    await page.close();
  });

if (wants('draft'))
  jobs.push(async () => {
    const page = await open();
    for (const project of Object.keys(PROJECTS))
      for (const players of [1, 2]) {
        const r = await page.evaluate(
          ([p, n]) => {
            const B = window.__bench,
              T = window.T,
              bad = [];
            let steps = 0;
            B.open({ project: p, players: n, level: 4, seed: 3, fresh: true });
            T.arrive();
            for (let i = 0; i < 14 && B.b.phase === 'work'; i++) {
              // Half way in, press the arrow; come back; everything stands as it stood.
              for (let k = 0; k < 2; k++) {
                const h = T.hint(0);
                if (h && B.b.phase === 'work' && B.b.index === i) for (const s of T.gesture('tap', h, 9)) B.step(s);
              }
              if (B.b.phase !== 'work' || B.b.index !== i) {
                for (let q = 0; q < 60 && B.b.phase === 'next'; q++) B.step(0.05);
                steps++;
                continue;
              }
              B.step(1);
              const before = JSON.stringify([
                  B.b.index,
                  B.b.step.pack?.() ?? null,
                  B.b.project.result(),
                  B.b.project.steps.map((s) => s.id),
                ]),
                left = B.left;
              const e = document.querySelector('.bn-exit'),
                at = e.getBoundingClientRect();
              for (const t of ['pointerdown', 'pointerup'])
                e.dispatchEvent(
                  new PointerEvent(t, { pointerId: 3, clientX: at.x + 30, clientY: at.y + 30, bubbles: true }),
                );
              // The other child is asked first when it is working; its own arrow says yes.
              if (n === 2 && B.left === left)
                for (const t of ['pointerdown', 'pointerup']) {
                  const also = document.querySelector('.bn-also'), a2 = also.getBoundingClientRect();
                  also.dispatchEvent(
                    new PointerEvent(t, { pointerId: 4, clientX: a2.x + 30, clientY: a2.y + 30, bubbles: true }),
                  );
                }
              if (B.left !== left + 1) bad.push('arrow ' + i);
              B.open({ project: p, players: n, level: 1, seed: 999 });
              B.step(0.02);
              const after = JSON.stringify([
                B.b.index,
                B.b.step?.pack?.() ?? null,
                B.b.project.result(),
                B.b.project.steps.map((s) => s.id),
              ]);
              if (after !== before)
                bad.push(`${B.b.project.steps[i].id}: ${before.slice(0, 160)} -> ${after.slice(0, 160)}`);
              B.step(0.5);
              const q = T.play('tap', n);
              if (!q.done) bad.push('stuck after coming back: ' + q.id);
              steps++;
            }
            for (let i = 0; i < 100 && B.b.phase === 'depart'; i++) B.step(0.1);
            if (B.b.phase !== 'over') bad.push('not over: ' + B.b.phase);
            if (B.store.get('bench:draft:' + p)) bad.push('draft left behind');
            return { bad, steps };
          },
          [project, players],
        );
        ok(
          `draft: ${project} x${players} left and taken up again in each step`,
          !r.bad.length,
          `${r.steps} steps ${r.bad.slice(0, 2).join(' | ')}`,
        );
      }
    const odd = await page.evaluate(() => {
      const B = window.__bench,
        bad = [];
      let n = 0;
      for (const p of ['truck-garage', 'dressing-tower', 'cake']) {
        const good = () => {
          B.open({ project: p, players: 1, level: 3, seed: 8, fresh: true });
          window.T.arrive();
          B.b.saveDraft();
          return JSON.parse(JSON.stringify(B.store.get('bench:draft:' + p)));
        };
        const base = good();
        for (const d of [
          5,
          'x',
          [],
          {},
          { v: 2 },
          { ...base, i: 99 },
          { ...base, i: -4 },
          { ...base, half: 'odd' },
          { ...base, half: [null, {}, 'a'] },
          { ...base, level: 'high' },
          { ...base, i: 3, store: {} },
          {
            ...base,
            i: 4,
            store: { cloth: 7, garment: { x: { y: 'z' } }, paint: 12, wheels: null, stamps: [1, null, {}] },
          },
        ]) {
          n++;
          B.store.set('bench:draft:' + p, d);
          B.store.set('look:truck', d);
          B.looks.truck = d;
          B.looks.unicorn = d;
          try {
            B.open({ project: p, players: 1, level: 2, seed: 4 });
            window.T.arrive();
            if (!window.T.play('tap', 1).done) bad.push(p + ' stuck ' + JSON.stringify(d).slice(0, 60));
          } catch (e) {
            bad.push(p + ' ' + e.message + JSON.stringify(d).slice(0, 60));
          }
        }
      }
      B.looks.truck = B.looks.unicorn = null;
      return { bad, n };
    });
    ok('draft: odd and broken saves do no harm', !odd.bad.length, `${odd.n} kinds ${odd.bad.slice(0, 3).join(' | ')}`);
    ok('   no errors (draft)', !page.bad.length, page.bad[0] ?? '');
    await page.close();
  });

if (wants('mash'))
  jobs.push(async () => {
    const page = await open('idle', { width: 667, height: 375 });
    for (const project of Object.keys(PROJECTS)) {
      const r = await page.evaluate((p) => {
        const B = window.__bench,
          T = window.T,
          rng = T.rng(77),
          bad = [];
        let events = 0,
          visits = 0;
        for (let v = 0; v < 6; v++) {
          B.open({ project: p, players: 1 + (v % 2), level: 1 + (v % 5), seed: 40 + v, fresh: true });
          visits++;
          for (let i = 0; i < 1500 && B.b.phase !== 'over'; i++) {
            // ten fingers and two palms
            const id = Math.floor(rng() * 12),
              x = rng() * 667,
              y = rng() * 375,
              q = rng();
            T.send(
              q < 0.3 ? 'pointerdown' : q < 0.7 ? 'pointermove' : q < 0.9 ? 'pointerup' : 'pointercancel',
              id,
              x,
              y,
            );
            events++;
            if (rng() < 0.03)
              for (const e of document.querySelectorAll('.bn-tick.on'))
                e.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 40, bubbles: true }));
            B.step(0.02);
          }
          const b = B.b;
          if (![b.look.x, b.look.dist, b.time].every(Number.isFinite)) bad.push('camera');
          b.scene.traverse((o) => {
            if (!Number.isFinite(o.position.x + o.scale.x + o.quaternion.x)) bad.push('nan ' + o.type);
          });
          for (let id = 0; id < 12; id++) T.send('pointerup', id, 5, 5);
          if (b.fingers.size) bad.push('fingers left');
          for (let i = 0; i < 14 && b.phase !== 'over' && b.phase !== 'depart'; i++) {
            for (let k = 0; k < 60 && b.phase !== 'work' && b.phase !== 'depart'; k++) B.step(0.1);
            if (b.phase === 'work' && !T.play('tap', b.players).done) {
              bad.push('stuck ' + b.project.steps[b.index].id);
              break;
            }
          }
          B.step(5);
          if (b.phase !== 'over') bad.push('phase ' + b.phase);
        }
        return { bad: [...new Set(bad)], events, visits };
      }, project);
      ok(
        `mash: ${project} survives and can be finished`,
        !r.bad.length,
        `${r.events} events, ${r.visits} visits ${r.bad.slice(0, 4).join(', ')}`,
      );
    }
    ok('   no errors (mash)', !page.bad.length, page.bad[0] ?? '');
    await page.close();
  });

if (wants('budget'))
  jobs.push(async () => {
    let calls = 0,
      tris = 0,
      where = '',
      whereT = '',
      small = [],
      near = [];
    for (const size of [
      { width: 667, height: 375 },
      { width: 932, height: 430 },
    ]) {
      const page = await open('idle', size);
      for (const project of Object.keys(PROJECTS))
        for (const [players, level, seed] of size.width > 900
          ? [
              [1, 5, 3],
              [1, 5, 7],
            ]
          : [
              [2, 5, 4],
              [1, 5, 3],
            ]) {
          const r = await page.evaluate(
            ([p, n, l, s]) => {
              const B = window.__bench,
                T = window.T,
                out = [];
              B.looks.unicorn = {
                garment: { kind: 'dress', fabric: 'fur', hex: 0xff8a7a, trim: 'pompoms' },
                collar: { id: 'ruff', fabric: 'knit' },
                legs: { fabric: 'fur' },
                hair: { style: 'curls', hues: [1, 2, 3] },
                hat: 'wreath',
              };
              B.looks.truck = {
                wheels: ['flower', 'candy'],
                roof: 'rack',
                nose: 'bull',
                tail: 'flag',
                engine: ['fan', 'gear', 'piston', 'spring', 'kettle'],
              };
              B.open({ project: p, players: n, level: l, seed: s, fresh: true });
              T.arrive();
              for (let i = 0; i < 14 && B.b.phase === 'work'; i++) {
                B.step(5);
                const g = B.draw(),
                  id = B.b.project.steps[B.b.index].id,
                  tray = B.b.tray.items.filter((q) => !q.gone);
                const pads = tray.map((q) => q.hx).sort((a, c) => a - c);
                let gap = 999;
                for (let k = 1; k < pads.length; k++) gap = Math.min(gap, pads[k] - pads[k - 1]);
                const box = [...document.querySelectorAll('.bn-exit, .bn-tick.on')]
                  .map((e) => e.getBoundingClientRect())
                  .map((q) => [q.width, q.height, q.left, q.right, q.top, q.bottom]);
                const h = [0, 1]
                  .slice(0, n)
                  .map((k) => T.hint(k))
                  .filter(Boolean)
                  .map((q) => [q.x, q.y]);
                out.push({ id, calls: g.calls, tris: g.triangles, gap, box, h });
                T.play('tap', n);
              }
              return out;
            },
            [project, players, level, seed],
          );
          for (const s of r) {
            if (s.calls > 60 && process.env.LIST) console.log('     ', project, s.id, s.calls, 'players', players, 'level', level, 'seed', seed);
            if (s.calls > calls) {
              calls = s.calls;
              where = `${project} ${s.id}`;
            }
            if (s.tris > tris) {
              tris = s.tris;
              whereT = `${project} ${s.id}`;
            }
            if (s.gap < 80) small.push(`${s.id} ${s.gap.toFixed(0)}`);
            for (const q of s.box)
              if (Math.min(q[0], q[1]) < 72 || q[2] < 0 || q[3] > size.width || q[4] < 0 || q[5] > size.height)
                small.push('button ' + q.map(Math.round));
            for (const [x, y] of s.h)
              for (const q of s.box) if (x > q[2] - 4 && x < q[3] + 4 && y > q[4] - 4 && y < q[5] + 4) near.push(s.id);
          }
        }
      ok(`   no errors (budget ${size.width})`, !page.bad.length, page.bad[0] ?? '');
      await page.close();
    }
    ok('budget: at most 60 draw calls', calls <= 60, `${calls} at ${where}`);
    ok('budget: at most 80k triangles', tris <= 80000, `${tris} at ${whereT}`);
    ok(
      'buttons at least 72 px and inside, tray things at least 80 px apart',
      !small.length,
      [...new Set(small)].slice(0, 5).join(' | '),
    );
    ok('nothing to touch lies under a button', !near.length, [...new Set(near)].join());
    const page = await open();
    const m = await page.evaluate(() => {
      const B = window.__bench,
        T = window.T,
        out = {};
      let worst = 0;
      for (const p of ['truck-garage', 'dressing-tower']) {
        B.open({ project: p, players: 2, level: 5, seed: 3, fresh: true });
        T.arrive();
        for (let i = 0; i < 12 && B.b.phase === 'work'; i++) {
          const t = performance.now();
          for (let k = 0; k < 120; k++) B.step(1 / 60);
          worst = Math.max(worst, (performance.now() - t) / 120);
          T.play('tap', 2);
        }
      }
      out.ms = worst;
      B.open({ project: 'dressing-tower', players: 1, level: 3, seed: 3, fresh: true });
      T.arrive();
      B.b.packed = -1e9;
      B.step(5);
      gc();
      const h = performance.memory.usedJSHeapSize;
      for (let i = 0; i < 1200; i++) {
        B.b.quiet[0] = 3;
        B.b.update(1 / 60);
      }
      out.kb = (performance.memory.usedJSHeapSize - h) / 1024 / 1200;
      const n = [];
      for (let i = 0; i < 5; i++) {
        T.visit(
          { project: i % 2 ? 'truck-garage' : 'dressing-tower', players: 1, level: 5, seed: 3 + (i % 2), fresh: true },
          'tap',
          1,
        );
        const g = B.draw();
        n.push([g.geometries, g.textures]);
      }
      for (let i = 0; i < 6; i++) {
        B.open({ project: 'cake', fresh: true });
        B.step(1);
      }
      n.push(Object.values(B.draw()).slice(2, 4));
      for (let i = 0; i < 20; i++) {
        B.open({ project: i % 2 ? 'truck-garage' : 'dressing-tower', seed: 5, fresh: true });
        B.step(1);
        B.draw();
      }
      B.open({ project: 'cake', fresh: true });
      B.step(1);
      n.push(Object.values(B.draw()).slice(2, 4));
      out.mem = n;
      out.nodes = document.querySelectorAll('.bn').length;
      return out;
    });
    ok('a step of time is cheap', m.ms < 1.5, `${m.ms.toFixed(3)} ms in the worst step`);
    ok('resting makes next to no garbage', m.kb < 3, `${m.kb.toFixed(2)} kB a frame`);
    ok(
      'opening and closing twenty times leaves nothing behind',
      Math.abs(m.mem.at(-1)[0] - m.mem.at(-2)[0]) <= 2 &&
        Math.abs(m.mem.at(-1)[1] - m.mem.at(-2)[1]) <= 1 &&
        m.nodes === 1,
      JSON.stringify(m.mem),
    );
    await page.close();
  });

if (wants('live'))
  jobs.push(async () => {
    // With the real clock and the browser's own touches: hold a bolt, drag a wheel, reload the page in the middle.
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }),
      page = await ctx.newPage(),
      bad = [];
    page.on('pageerror', (e) => bad.push(e.message));
    await page.goto(`${BASE}?keep&q=0.3&project=truck-garage&seed=13&level=1`);
    await page.waitForFunction(() => window.__bench.b?.phase === 'work', null, { timeout: 60000 });
    const cdp = await ctx.newCDPSession(page);
    const where = () =>
      page.evaluate(() => {
        const h = {};
        const b = window.__bench.b;
        return b.step?.hint(0, h) ? { x: h.x, y: h.y, i: b.index, id: b.project.steps[b.index].id } : null;
      });
    const touch = (type, p) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] });
    await page.waitForTimeout(1500);
    let h = await where();
    await touch('touchStart', h);
    await page.waitForFunction(() => window.__bench.b.index === 1, null, { timeout: 60000 });
    await touch('touchEnd');
    ok('live: one finger held down undoes all bolts', true, h.id);
    await page.waitForTimeout(1800);
    h = await where();
    await touch('touchStart', h);
    for (let i = 1; i <= 6; i++) {
      await touch('touchMove', { x: h.x + i * 12, y: h.y - i * 30 });
      await page.waitForTimeout(40);
    }
    await touch('touchEnd');
    await page.waitForTimeout(2500);
    const was = await page.evaluate(() => JSON.stringify(window.__bench.b.store.wheels));
    await page.waitForTimeout(1800);
    await page.reload();
    await page.waitForFunction(() => window.__bench.b?.phase === 'work', null, { timeout: 60000 });
    const now = await page.evaluate(() => [window.__bench.b.index, JSON.stringify(window.__bench.b.store.wheels)]);
    ok(
      'live: a dragged wheel stays, also when the page is loaded again',
      now[0] === 1 && !!was && now[1] === was,
      `${was} ${now}`,
    );
    ok('   no errors (live)', !bad.length, bad[0] ?? '');
    await ctx.close();
  });

const lanes = Number(process.env.LANES ?? 3);
await Promise.all(
  Array.from({ length: lanes }, async () => {
    while (jobs.length) {
      const j = jobs.shift();
      try {
        await j();
      } catch (e) {
        ok('ran', false, e.message.slice(0, 600));
      }
    }
  }),
);
await browser.close();
