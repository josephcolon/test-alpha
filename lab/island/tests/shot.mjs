// node tests/shot.mjs <outDir> [query] [steps.json] : drives the built page and takes pictures
import { chromium, webkit } from 'playwright';
const [, , out, q = '', plan = '[]', br = 'chromium'] = process.argv;
const b = await (br === 'webkit' ? webkit : chromium).launch(br === 'webkit' ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true });
p.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?manual&q=${process.env.Q ?? 1.5}&${q}`);
await p.waitForFunction(() => window.__island, null, { timeout: 60000 });
let i = 0;
for (const s of JSON.parse(plan)) { const r = await p.evaluate(`(async()=>{const I=__island, is=I.island; ${s.js ?? ''}; I.draw(); return r=typeof r==='undefined'?null:r; var r;})()`).catch((e) => 'ERR ' + e.message.slice(0, 300)); if (r) console.log(JSON.stringify(r)); await p.waitForTimeout(s.wait ?? 450); await p.evaluate(() => __island.draw()); if (s.name) await p.screenshot({ path: `${out}/${s.name}.png` }); i++; }
await b.close();
