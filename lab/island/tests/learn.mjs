// Every ready ask of src/learn on every isle, with both heroes, by taps alone and with a wrong choice:
// PORT=6124 node tests/learn.mjs [isle,isle]
import { chromium } from 'playwright';

const isles = (process.argv[2] ?? 'home,farm,seaside,snow,city').split(','), names = ['haul', 'sameSound', 'twoLoads', 'namePlate', 'bunting', 'matching'];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 667, height: 375 }, hasTouch: true }), errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
let bad = 0;
for (const isle of isles) {
  const row = [];
  for (const [i, who] of ['truck', 'unicorn'].entries()) {
    await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&nosave&manual&seed=${3 + i}&q=0.4`);
    await p.waitForFunction(() => window.__island);
    for (const name of names) {
      const r = await p.evaluate(([name, who]) => {
        const I = __island, is = I.island;
        if (is.party.lead !== who || !is.party.on) I.start(1, who);
        const alone = () => { for (const w of [...is.wishes.list]) if (w.id !== 'lesson-' + name) is.wishes.drop(w.id); };
        alone();
        I.step(6);
        alone();
        // No room or nobody free here and now is a fair answer: the world asks again later.
        if (!I.lesson(name)) return 'later';
        I.step(1.5);
        const w = is.wishes.list.find((v) => v.id === 'lesson-' + name), t0 = is.time;
        const job = is.learn.jobs?.at(-1);
        // First wrong on purpose, where there are several places.
        let wrong = '';
        if (job && !job.done && job.posts.length > 1 && job.cargo[0]?.state === 'lies') {
          const c = job.cargo[0], g = job.posts.find((q) => !q.fits(c));
          if (g) { job.pick(c, who); I.step(1); job.unload(who, g); I.step(2.5); wrong = c.state === 'lies' && !w.granted ? '+wrong' : '!wrong ' + c.state; }
        }
        let taps = 0;
        while (!w.granted && taps < 16) { is.folk.ask(who, w); taps++; for (let k = 0; k < 40 && !w.granted; k++) I.step(0.4); }
        const sec = Math.round(is.time - t0);
        I.step(1);
        for (const j of is.learn.jobs ?? []) j.leave();
        I.step(1.5);
        return (w.granted && !wrong.startsWith('!') ? `${taps} taps ${sec}s` : 'STUCK ' + taps) + ' ' + wrong;
      }, [name, who]);
      if (r.startsWith('STUCK')) bad++;
      row.push(`${who[0]}:${name} ${r}`);
    }
  }
  console.log(isle, row.join(' | '));
  if (row.filter((r) => r.endsWith('later')).length > 6) { bad++; console.log('FAIL', isle, 'hardly ever has room'); }
}
if (errors.length) { bad++; console.log('errors', [...new Set(errors)].slice(0, 5)); }
console.log(bad ? bad + ' FAILED' : 'all good');
await b.close();
process.exit(bad ? 1 : 0);
