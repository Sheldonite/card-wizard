const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const worker = fs.readFileSync(require.resolve('../offline-worker.js'), 'utf8');
const installer = fs.readFileSync(require.resolve('../offline-install.js'), 'utf8');
const scope = 'https://example.org/game/';

test('offline updates reuse media, resume missing art and serve partial music', async () => {
  const stores = new Map();
  const downloads = [];
  const ready = [];
  let unavailable;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Set());
      const urls = stores.get(name);
      return {
        keys: async () => [...urls].map(url => ({url})),
        match: async url => urls.has(url) && new Response('abcdef', {
          headers: {'Cache-Control': 'max-age=600', 'Content-Encoding': 'gzip', 'Content-Length': '26'}
        }),
        async addAll(requests) {
          assert.ok(requests.length <= 8);
          if (requests.some(request => request.url === unavailable)) throw new Error('offline');
          for (const request of requests) {
            downloads.push(request.url);
            urls.add(request.url);
          }
        }
      };
    }
  };
  function load(revision, artRevision = 'art1') {
    const listeners = {};
    const self = {
      registration: {scope}, clients: {claim() {}},
      skipWaiting() { ready.push(revision); },
      addEventListener(name, fn) { listeners[name] = fn; }
    };
    const release = {
      revision, artRevision, musicRevision: 'music1', shell: 'index.html',
      assets: ['game.js'], art: Array.from({length: 17}, (_, i) => i + '.png'), music: ['song.mp3']
    };
    vm.runInNewContext(worker, {self, release, caches, URL, Request, Response, Headers});
    return (event, request) => new Promise(resolve => {
      listeners[event]({request, data: 'cache-soundtrack', waitUntil: resolve, respondWith: resolve});
    });
  }
  const first = load('one');
  unavailable = scope + '16.png';
  await assert.rejects(first('install'), /offline/);
  assert.deepEqual(ready, [], 'an incomplete update must not take over');
  unavailable = null;
  await first('install');
  assert.deepEqual(ready, ['one']);
  await first('activate');
  await first('message');
  assert.equal(downloads.length, 20);
  downloads.length = 0;
  const next = load('two');
  await next('install');
  assert.deepEqual(ready, ['one', 'two'], 'updates should not wait for all tabs to close');
  assert.equal(stores.size, 4);
  await next('activate');
  await next('message');
  assert.equal(stores.size, 3);
  assert.deepEqual(downloads.sort(), [scope + 'game.js', scope + 'index.html']);
  for (const url of [scope, scope + 'index.html']) {
    const html = await next('fetch', {method: 'GET', mode: 'navigate', url});
    assert.equal(html.headers.get('cache-control'), 'no-store');
    assert.equal(html.headers.has('content-encoding'), false);
    assert.equal(html.headers.has('content-length'), false);
    assert.equal(await html.text(), 'abcdef');
  }
  const script = await next('fetch', new Request(scope + 'game.js'));
  assert.equal(script.headers.get('cache-control'), 'max-age=600');
  const range = value => next('fetch', new Request(scope + 'song.mp3', {headers: {Range: value}}));
  const response = await range('bytes=1-3');
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 1-3/6');
  assert.equal(await response.text(), 'bcd');
  assert.equal(await (await range('bytes=-2')).text(), 'ef');
  assert.equal((await range('bytes=9-')).status, 416);
  downloads.length = 0;
  for (const urls of stores.values()) urls.delete(scope + '8.png');
  await next('install');
  assert.deepEqual(downloads, [scope + '8.png']);
  downloads.length = 0;
  await load('two', 'art2')('install');
  assert.equal(downloads.length, 17);
});

test('home-screen app refreshes a replaced release only in the visible lobby', async () => {
  const events = {};
  const addEventListener = (name, fn) => { events[name] = fn; };
  let page = 'lobby', checks = 0, reloads = 0;
  const document = {hidden: false, addEventListener};
  const window = {
    isSecureContext: true, addEventListener,
    CWP: {getPage: () => page}, location: {reload() { reloads++; }}
  };
  const active = {postMessage() {}};
  const serviceWorker = {
    addEventListener, controller: null,
    async register(url, options) {
      assert.equal(url, './service-worker.js');
      assert.equal(options.updateViaCache, 'none');
    },
    ready: Promise.resolve({active, async update() { checks++; }})
  };
  vm.runInNewContext(installer, {window, document, navigator: {serviceWorker}});
  await new Promise(resolve => setImmediate(resolve));
  serviceWorker.controller = active;
  events.controllerchange();
  assert.equal(reloads, 0, 'first install should leave the page alone');
  const initialChecks = checks;
  document.hidden = true;
  events.visibilitychange();
  assert.equal(checks, initialChecks);
  document.hidden = false;
  events.visibilitychange();
  events.online();
  assert.equal(checks, initialChecks + 2);

  page = 'shop';
  serviceWorker.controller = {postMessage() {}};
  events.controllerchange();
  assert.equal(reloads, 0, 'keep a run in progress');
  page = 'lobby';
  document.hidden = true;
  events.visibilitychange();
  assert.equal(reloads, 0);
  document.hidden = false;
  events.visibilitychange();
  assert.equal(reloads, 1);
});
