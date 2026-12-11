const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const worker = fs.readFileSync(require.resolve('../offline-worker.js'), 'utf8');
const scope = 'https://example.org/game/';

test('offline updates reuse media, resume missing art and serve partial music', async () => {
  const stores = new Map();
  const downloads = [];
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Set());
      const urls = stores.get(name);
      return {
        keys: async () => [...urls].map(url => ({url})),
        match: async url => urls.has(url) && new Response('abcdef'),
        async addAll(requests) {
          assert.ok(requests.length <= 8);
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
  await first('install');
  await first('activate');
  await first('message');
  assert.equal(downloads.length, 20);
  downloads.length = 0;
  const next = load('two');
  await next('install');
  assert.equal(stores.size, 4);
  await next('activate');
  await next('message');
  assert.equal(stores.size, 3);
  assert.deepEqual(downloads.sort(), [scope + 'game.js', scope + 'index.html']);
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
