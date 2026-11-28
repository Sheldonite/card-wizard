const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createHarness(file, apiName) {
  const frames = new Map();
  const timers = new Map();
  const listeners = new Map();
  const noop = () => {};
  let now = 0, nextId = 0, loadImage;
  const paints = { clears: 0, images: 0 };
  const drawing = new Proxy({
    clearRect() { paints.clears++; },
    drawImage() { paints.images++; }
  }, { get: (target, key) => target[key] ?? noop });
  const canvas = { isConnected: true, getContext: () => drawing };
  const bubble = { dataset: {}, classList: { toggle: noop, add: noop, remove: noop } };
  const text = { textContent: '' };
  const elements = {
    '.moon-cat-pet': { addEventListener: noop },
    '.moon-cat-bubble': bubble,
    '.moon-cat-bubble-text': text
  };
  const scene = {
    isConnected: true,
    firstElementChild: { querySelector: () => canvas },
    querySelector: selector => elements[selector]
  };
  const document = {
    hidden: false,
    body: { classList: { contains: () => false } },
    createElement: name => name === 'div' ? scene : { getContext: () => ({ drawImage: noop }) },
    addEventListener: (type, callback) => listeners.set(type, callback)
  };
  const motion = { matches: false, addEventListener: (type, callback) => listeners.set(type, callback) };
  const add = (queue, value) => {
    const id = ++nextId;
    queue.set(id, value);
    return id;
  };
  const sandbox = {
    document,
    matchMedia: () => motion,
    performance: { now: () => now },
    getComputedStyle: () => ({ backgroundImage: 'url("market.webp")', getPropertyValue: () => '' }),
    Image: class { set src(_) { loadImage = () => this.onload(); } },
    requestAnimationFrame: callback => add(frames, callback),
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (callback, delay) => add(timers, { callback, delay }),
    clearTimeout: id => timers.delete(id)
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox, { filename: file });
  const cat = sandbox[apiName];
  return {
    cat, canvas, frames, timers, paints,
    mount: () => cat.mount({ append: noop, querySelector: () => canvas }),
    load: () => loadImage(),
    frame(time) {
      now = time;
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback(time);
    },
    timer(delay) {
      const entry = [...timers].find(([, timer]) => timer.delay === delay);
      assert.ok(entry, `expected a ${delay} ms timer`);
      timers.delete(entry[0]);
      entry[1].callback();
    },
    setHidden(hidden) {
      document.hidden = hidden;
      listeners.get('visibilitychange')();
    },
    setReduced(reduced) {
      motion.matches = reduced;
      listeners.get('change')();
    }
  };
}

test('lobby idle rendering stops when its tab or panel is hidden', () => {
  const h = createHarness('parlor-cat.js', 'CWParlorCat');
  h.mount();
  h.load();
  h.frame(16);
  assert.equal(h.paints.clears, 1);
  assert.equal(h.frames.size, 0);
  assert.equal(h.timers.size, 1);

  h.setHidden(true);
  assert.equal(h.timers.size, 0);
  h.setHidden(false);
  assert.equal(h.frames.size, 1);
  h.cat.unmount();
  assert.equal(h.canvas.isConnected, true);
  assert.equal(h.frames.size, 0);
  h.setHidden(true);
  h.setHidden(false);
  h.frame(32);
  assert.equal(h.paints.clears, 1);
});

test('a dealer trick wakes from idle and returns to idle after the reaction', () => {
  const h = createHarness('parlor-cat.js', 'CWParlorCat');
  h.mount();
  h.load();
  h.frame(16);
  assert.equal(h.timers.size, 1);
  h.cat.react();
  assert.equal(h.timers.size, 0);
  h.frame(32);
  assert.equal(h.frames.size, 1);
  h.frame(1200);
  assert.equal(h.frames.size, 0);
  assert.equal(h.timers.size, 1);
});

test('market skips unchanged idle poses and renders a still portrait in reduced motion', () => {
  const h = createHarness('shop-cat.js', 'CWShopCat');
  h.mount();
  h.load();
  h.frame(1360);
  const firstDraws = h.paints.images;
  assert.ok(firstDraws > 0);
  assert.equal(h.frames.size, 0);
  h.timer(70);
  h.frame(1445);
  assert.equal(h.paints.images, firstDraws);

  h.setHidden(true);
  assert.equal(h.timers.size, 0);
  h.setReduced(true);
  assert.equal(h.frames.size, 0);
  h.setHidden(false);
  h.frame(1460);
  assert.equal(h.paints.images, firstDraws + 1);
  assert.equal(h.frames.size, 0);
  assert.equal(h.timers.size, 0);
  h.setReduced(false);
  h.cat.unmount();
  assert.equal(h.frames.size, 0);
});

test('an atlas finishing after panel exit cannot restart either animation', () => {
  for (const [file, apiName] of [['parlor-cat.js', 'CWParlorCat'], ['shop-cat.js', 'CWShopCat']]) {
    const h = createHarness(file, apiName);
    h.mount();
    h.cat.unmount();
    h.load();
    assert.equal(h.frames.size, 0);
    h.mount();
    assert.equal(h.frames.size, 1);
  }
});
