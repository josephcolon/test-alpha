/**
 * The service worker of the whole site: the islands at the root and the first game under classic/.
 * scripts/release-build.mjs fills in FILES (path below the scope -> sha256) and VERSION.
 *
 * It lies at the same address as the worker of the first game (sw.js), so a phone that has that one
 * installed finds this one by itself at its next visit with a connection:
 *   install    every file is fetched past the browser's own cache and checked against its hash. A file
 *              that has not changed is taken from the cache of the version before. One wrong or missing
 *              file and nothing happens: the version before stays whole, and the files that did
 *              arrive are there for the next attempt.
 *   activate   the older caches go, and a page of the first game that is still open at the root is
 *              moved on to the islands.
 * It never touches localStorage: what the children made stays where it is.
 */
const FILES = {}; /* filled in */
const VERSION = 'dev'; /* filled in */

const SCOPE = self.registration.scope;
const OURS = `road-home ${SCOPE} `;
const CACHE = OURS + VERSION;
/** Caches are shared by every site of the same address, so only names with exactly our scope are ours. */
const isFirst = (name) => name.startsWith('workbox-') && name.endsWith(SCOPE);
const isOlder = (name) => (name.startsWith(OURS) && name !== CACHE) || isFirst(name);
const urlOf = (file) => new URL(file, SCOPE).href;

async function hashOf(bytes) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function take(file, cache, older) {
  const url = urlOf(file);
  const right = async (res) => {
    if (!res || !res.ok) return false;
    const bytes = await res.arrayBuffer();
    if ((await hashOf(bytes)) !== FILES[file]) return false;
    // Made anew: a stored answer that was redirected may not be given to a page.
    await cache.put(url, new Response(bytes, { headers: { 'content-type': res.headers.get('content-type') || 'application/octet-stream' } }));
    return true;
  };
  for (const c of older) if (await right(await c.match(url))) return;
  if (!(await right(await fetch(url, { cache: 'reload', credentials: 'same-origin' })))) throw new Error(`not the expected file: ${file}`);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const older = await Promise.all((await caches.keys()).filter((n) => n.startsWith(OURS)).map((n) => caches.open(n)));
    const cache = await caches.open(CACHE);
    const all = Object.keys(FILES);
    // A few at a time: kind to a slow connection and to the memory of a phone.
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let f = all.shift(); f !== undefined; f = all.shift()) await take(f, cache, older);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const names = await caches.keys(), wasFirst = names.some(isFirst);
    await self.clients.claim();
    await Promise.all(names.filter(isOlder).map((n) => caches.delete(n)));
    if (!wasFirst) return; // an open page of the islands plays on; it is new at the next start
    // Not waited for: a page can only load once this worker is active.
    for (const c of await self.clients.matchAll({ type: 'window' })) {
      if (!c.url.startsWith(urlOf('classic/'))) c.navigate(SCOPE).catch(() => { /* at the next start, then */ });
    }
  })());
});

/** The file for an address, or an address to go to instead, or nothing of ours. */
function find(url, page) {
  let path;
  try { path = decodeURIComponent(url.pathname.slice(new URL(SCOPE).pathname.length)); } catch { return {}; }
  if (path === '' || path.endsWith('/')) path += 'index.html';
  if (Object.prototype.hasOwnProperty.call(FILES, path)) return { file: path };
  if (page) return { go: urlOf(/^classic(\/|$)/.test(path) ? 'classic/' : './') };
  return {};
}

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(SCOPE)) return;
  const { file, go } = find(url, request.mode === 'navigate');
  if (go) e.respondWith(Response.redirect(go, 302));
  else if (file) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(urlOf(file))) || fetch(request);
    })());
  }
});
