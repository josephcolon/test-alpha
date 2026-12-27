/**
 * The whole public site in one folder: the islands at the root, the first game under classic/, and
 * one service worker for both. Nothing is published by this.
 *
 *   npm run release:build                 into site/
 *   npm run release:build -- --out DIR    into another folder
 *   npm run release:build -- --no-check   without the type checks
 *
 * Needs `npm ci` here and in lab/island.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const island = path.join(root, 'lab', 'island');
const args = process.argv.slice(2);
const at = args.indexOf('--out');
if (at >= 0 && !args[at + 1]) throw new Error('--out needs a folder');
const out = path.resolve(at >= 0 ? args[at + 1] : path.join(root, 'site'));
const classic = path.join(out, 'classic');

const stop = (why) => { console.error(`release: ${why}`); process.exit(1); };
const run = (cwd, tool, ...rest) => {
  const r = spawnSync(process.execPath, [path.join(cwd, 'node_modules', tool), ...rest], { cwd, stdio: 'inherit', env: { ...process.env, VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' } });
  if (r.status !== 0) stop(`${tool} failed in ${path.relative(root, cwd) || '.'}`);
};
const VITE = 'vite/bin/vite.js', TSC = 'typescript/bin/tsc';

// The folder is emptied: make sure it is one of ours.
if (existsSync(out) && readdirSync(out).length && !existsSync(path.join(classic, 'index.html'))) stop(`${out} holds something else; give an empty folder`);
for (const dir of [root, island]) if (!existsSync(path.join(dir, 'node_modules', VITE))) stop(`run "npm ci" in ${dir} first`);

if (!args.includes('--no-check')) for (const dir of [root, island]) run(dir, TSC, '--noEmit');
run(island, VITE, 'build', '--mode', 'site', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn');
run(root, VITE, 'build', '--config', path.join(root, 'scripts', 'release', 'classic.config.ts'), '--outDir', classic, '--emptyOutDir', '--logLevel', 'warn');

// ---- Everything in the folder goes into the service worker ----
const walk = (dir) => readdirSync(dir).sort().flatMap((n) => {
  const p = path.join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = {};
let bytes = 0;
for (const p of walk(out)) {
  const data = readFileSync(p), name = path.relative(out, p).split(path.sep).join('/');
  if (name === 'sw.js' || path.basename(name).startsWith('.')) continue;
  files[name] = createHash('sha256').update(data).digest('hex');
  bytes += data.length;
}
const list = JSON.stringify(files, null, 1);
const template = readFileSync(path.join(root, 'scripts', 'release', 'sw.js'), 'utf8');
// The version covers the worker as well, so a change of its own ways is a new version too.
const version = createHash('sha256').update(list).update(template).digest('hex').slice(0, 12);
const worker = template
  .replace("const FILES = {}; /* filled in */", () => `const FILES = ${list};`)
  .replace("const VERSION = 'dev'; /* filled in */", () => `const VERSION = '${version}';`);
if (worker.includes('/* filled in */')) stop('the service worker was not filled in');
writeFileSync(path.join(out, 'sw.js'), worker);

// ---- A last look: what must be there, and nothing from elsewhere ----
const wrong = [];
const page = readFileSync(path.join(out, 'index.html'), 'utf8'), board = readFileSync(path.join(classic, 'index.html'), 'utf8');
const need = (text, what, name) => { if (!text.includes(what)) wrong.push(`${name} lacks ${what}`); };
need(page, '<meta name="classic" content="classic/">', 'index.html');
need(page, 'rel="manifest"', 'index.html');
need(page, "register('sw.js'", 'index.html');
need(board, '<meta name="islands" content="../" />', 'classic/index.html');
const SITE = '/road-home/';
for (const [name, text, base] of [['index.html', page, SITE], ['classic/index.html', board, `${SITE}classic/`]]) {
  for (const [, ref] of text.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const u = new URL(ref, `https://site.test${base}`);
    if (u.origin !== 'https://site.test') wrong.push(`${name} points outside: ${ref}`);
    else if (!u.pathname.startsWith(base) || !(u.pathname.slice(SITE.length) in files)) wrong.push(`${name} points to nothing: ${ref}`);
  }
}
const manifest = JSON.parse(readFileSync(path.join(out, 'manifest.webmanifest'), 'utf8'));
for (const i of manifest.icons) if (!(i.src in files)) wrong.push(`the manifest points to nothing: ${i.src}`);
for (const f of Object.keys(files)) if (f.endsWith('.map')) wrong.push(`a source map: ${f}`);
if (existsSync(path.join(classic, 'sw.js'))) wrong.push('classic/ has a service worker of its own');
if (wrong.length) stop(`\n  ${wrong.join('\n  ')}`);

console.log(`release: ${out}\n  ${Object.keys(files).length} files, ${(bytes / 1e6).toFixed(1)} MB, version ${version}`);
