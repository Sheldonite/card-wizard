// build.mjs prepends the exact file list and revision for the hosted release.
const scope = new URL(self.registration.scope);
const cachePrefix = `card-wizard:${encodeURIComponent(scope.href)}:`;
const cacheName = cachePrefix + release.revision;
const shell = new URL(release.shell, scope);
const urlFor = path => new URL(path, scope).href;
const assets = new Set(release.assets.map(urlFor));
const music = new Set(release.music.map(urlFor));
const freshRequest = url => new Request(url, { cache: 'reload' });

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([shell.href, ...assets].map(freshRequest))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const versions = await caches.keys();
    await Promise.all(versions.filter(name => name.startsWith(cachePrefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

let warmingMusic;
self.addEventListener('message', event => {
  if (event.data !== 'cache-soundtrack') return;
  warmingMusic ??= caches.open(cacheName).then(cache => Promise.allSettled([...music].map(async url => {
    if (!await cache.match(url)) await cache.add(freshRequest(url));
  }))).finally(() => { warmingMusic = null; });
  event.waitUntil(warmingMusic);
});

async function withRange(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return response;

  const bytes = await response.arrayBuffer();
  const size = bytes.byteLength;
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
  const cache = await caches.open(cacheName);
  const response = await cache.match(url);
  if (!response) return fetch(request);
  return range ? withRange(response, range) : response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === shell.pathname)) {
    event.respondWith(cacheFirst(request, shell.href));
  } else if (assets.has(url.href)) {
    event.respondWith(cacheFirst(request, url.href));
  } else if (music.has(url.href)) {
    event.respondWith(cacheFirst(request, url.href, request.headers.get('Range')));
  }
});
