/**
 * Serves a built site the way GitHub Pages does: at /road-home/, files kept by the browser for ten
 * minutes, a folder without its slash sent on, 404 for what is not there.
 *   npm run release:serve [-- folder] [port]
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const BASE = '/road-home/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };

/** `site.dir` may be changed while it runs: that is a new release. */
export async function serve(dir, port = 6174) {
  const site = { dir: path.resolve(dir), url: '', asked: [], close: () => server.close() };
  const server = createServer(async (req, res) => {
    const end = (code, head = {}, body = '') => { res.writeHead(code, head); res.end(body); };
    try {
      const { pathname } = new URL(req.url, 'http://x');
      site.asked.push(pathname);
      if (!pathname.startsWith(BASE)) return end(404);
      let file = path.join(site.dir, decodeURIComponent(pathname.slice(BASE.length)));
      if (file !== site.dir && !file.startsWith(site.dir + path.sep)) return end(404);
      if ((await stat(file)).isDirectory()) {
        if (!pathname.endsWith('/')) return end(301, { location: `${pathname}/` });
        file = path.join(file, 'index.html');
      }
      end(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }, await readFile(file));
    } catch { end(404); }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok));
  site.url = `http://127.0.0.1:${server.address().port}${BASE}`;
  return site;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = await serve(process.argv[2] ?? 'site', Number(process.argv[3] ?? 6174));
  console.log(`${site.dir}\n${site.url}`);
}
