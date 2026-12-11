// build.mjs prepends the exact file list and revision for the hosted release.
const scope = new URL(self.registration.scope);
const cachePrefix = `card-wizard:${encodeURIComponent(scope.href)}:`;
const cacheName = cachePrefix + release.revision;
const artCache = cachePrefix + 'art:' + release.artRevision;
const musicCache = cachePrefix + 'music:' + release.musicRevision;
const currentCaches = new Set([cacheName, artCache, musicCache]);
const shell = new URL(release.shell, scope);
const urlFor = path => new URL(path, scope).href;
const assets = new Set(release.assets.map(urlFor));
const art = new Set(release.art.map(urlFor));
const music = new Set(release.music.map(urlFor));
const freshRequest = url => new Request(url, { cache: 'reload' });

// Each cache is content-versioned. Resume interrupted installs in small batches.
async function fillCache(name, urls, batchSize) {
  const cache = await caches.open(name);
  const existing = new Set((await cache.keys()).map(request => request.url));
  const missing = [...urls].filter(url => !existing.has(url));
  for (let i = 0; i < missing.length; i += batchSize) {
    try {
      await cache.addAll(missing.slice(i, i + batchSize).map(freshRequest));
    } catch (error) {
      // One unavailable optional song shouldn't block the remaining tracks.
      if (name !== musicCache) throw error;
    }
  }
}

self.addEventListener('install', event => {
  event.waitUntil(Promise.all([
    fillCache(cacheName, [shell.href, ...assets], 4),
    fillCache(artCache, art, 8)
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const versions = await caches.keys();
    await Promise.all(versions.filter(name => name.startsWith(cachePrefix) && !currentCaches.has(name)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

let warmingMusic;
self.addEventListener('message', event => {
  if (event.data !== 'cache-soundtrack') return;
  warmingMusic ??= fillCache(musicCache, music, 1).finally(() => { warmingMusic = null; });
  event.waitUntil(warmingMusic);
});

async function withRange(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return response;

  const bytes = await response.blob();
  const size = bytes.size;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (start >= size || end < start) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }

  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
}

async function cacheFirst(request, url, range = null) {
  const cache = await caches.open(art.has(url) ? artCache : music.has(url) ? musicCache : cacheName);
  const response = await cache.match(url);
  if (!response) return fetch(request);
  if (url === shell.href) {
    // WebKit can reuse a previous navigation without consulting the new worker.
    // Only the release cache should retain the HTML. Its body is already decoded.
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-store');
    headers.delete('Content-Encoding');
    headers.delete('Content-Length');
    return new Response(response.body, { headers });
  }
  return range ? withRange(response, range) : response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === shell.pathname)) {
    event.respondWith(cacheFirst(request, shell.href));
  } else if (assets.has(url.href) || art.has(url.href)) {
    event.respondWith(cacheFirst(request, url.href));
  } else if (music.has(url.href)) {
    event.respondWith(cacheFirst(request, url.href, request.headers.get('Range')));
  }
});
