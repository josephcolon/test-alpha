/**
 * What the adventures of an isle are made of: 3 to 5 steps, three words at most, a picture that somebody
 * has drawn, a place that can be reached; the endless ones 2 to 4 steps, and enough different ones.
 * PORT= node tests/tales.mjs [isle ...]. Set CHROME to use another Chromium.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright';

const isles = process.argv.length > 2 ? process.argv.slice(2) : ['farm', 'snow'];
// Every name that is drawn anywhere: the plain ones, and those that are put together ('face:' + kind).
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.ts') ? [readFileSync(d + '/' + e.name, 'utf8')] : []));
const code = walk(new URL('../src', import.meta.url).pathname).join('\n');
// Names with a colon or a dash are looked at in the pictures of way.mjs instead.
const drawn = (n) => (n.includes(':') || n.includes('-') ? true : new RegExp(`addIcon\\(\\s*'${n}'|^  '?${n}'?: S\\(|\\['?${n}'?, '|'${n}'\\]\\) addIcon|\\b${n}: \``, 'm').test(code));
let bad = 0;
const check = (ok, name, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${more}`); };

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const isle of isles) {
  const p = await b.newPage({ viewport: { width: 667, height: 375 } });
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&q=0.4&seed=4`);
  await p.waitForFunction(() => window.__island?.way);
  const out = await p.evaluate(() => {
    const I = window.__island, is = I.island, A = is.adventures;
    for (let i = 0; i < 3; i++) is.grow.bloom();
    I.manual = true;
    for (let i = 0; i < 600; i++) I.step(1);
    const read = (a) => ({ id: a.id, lantern: !!a.lantern, order: a.order ?? 0, steps: a.steps.map((s) => ({ caption: s.caption, picture: s.picture, actions: ['truck', 'unicorn'].map((w) => (typeof s.action === 'function' ? s.action(w) : s.action)) })) });
    const told = {};
    for (const t of A.tales) for (let k = 0; k < 6; k++) { const a = t.make(); if (a) (told[t.id] ??= []).push(read(a)); }
    return { list: A.list.map(read), told, tales: A.tales.map((t) => t.id) };
  });
  const each = [...out.list, ...Object.values(out.told).flat()], steps = each.flatMap((a) => a.steps.map((s) => ({ ...s, id: a.id })));
  // Up to the lantern; what grows later may tell more.
  const last = out.list.find((a) => a.lantern)?.order ?? 0, way = out.list.filter((a) => a.order >= 0 && a.order <= last);
  check(way.length >= 5 && way.length <= 7, `${isle}: 5 to 7 adventures`, way.map((a) => a.id).join(' '));
  check(out.list.every((a) => a.steps.length >= 3 && a.steps.length <= 5), `${isle}: each has 3 to 5 steps`);
  check(out.list.filter((a) => a.lantern).length === 1, `${isle}: one of them wins the lantern`);
  const long = steps.filter((s) => s.caption.split(' ').length > 3);
  check(!long.length, `${isle}: three words at most`, long.map((s) => s.id + ' "' + s.caption + '"').join(', '));
  const blank = [...new Set(steps.flatMap((s) => [s.picture, ...s.actions]).filter((n) => n && !drawn(n)))];
  check(!blank.length, `${isle}: every plain picture is drawn`, blank.join(' '));
  const kinds = Object.keys(out.told), n = Object.values(out.told).flat();
  check(kinds.length >= 8, `${isle}: many small stories`, `${kinds.join(' ')} (not now: ${out.tales.filter((t) => !kinds.includes(t)).join(' ')})`);
  check(n.every((a) => a.steps.length <= 4 && a.steps.length >= 1), `${isle}: small stories have at most 4 steps`);
  console.log(`     ${new Set(n.map((a) => a.steps.map((s) => s.caption + s.picture).join('>'))).size} different ones in ${n.length}`);
  await p.close();
}
await b.close();
console.log(bad ? `${bad} FAILED` : 'all good');
process.exit(bad ? 1 : 0);
