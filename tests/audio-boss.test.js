const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const soundSource = fs.readFileSync(path.join(__dirname, '..', 'sound.js'), 'utf8');

function createSoundHarness({
  disableAudioElement = false, initialContextState = 'running', deferResume = false,
  embeddedMusic, unsupportedSource
} = {}) {
  const audioInstances = [];
  const oscillators = [];
  const noiseSources = [];
  const contexts = [];
  const docListeners = new Map();
  const pageListeners = new Map();
  let now = 0;

  function listen(listeners, type, fn) {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(fn);
  }

  function dispatch(listeners, type, fields = {}) {
    for (const listener of listeners.get(type) || []) listener({ type, ...fields });
  }

  class FakeAudio {
    constructor() {
      this.src = '';
      this.preload = '';
      this.loop = false;
      this.volume = 1;
      this.currentTime = 0;
      this.paused = true;
      this.error = null;
      this.playCalls = 0;
      this.pauseCalls = 0;
      this.blockNextPlay = false;
      audioInstances.push(this);
    }
    play() {
      this.playCalls++;
      if (unsupportedSource && this.src === unsupportedSource) return Promise.reject({ name: 'NotSupportedError' });
      if (this.blockNextPlay) {
        this.blockNextPlay = false;
        return Promise.reject({ name: 'NotAllowedError' });
      }
      this.paused = false;
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
      this.pauseCalls++;
    }
  }

  function makeParam(initial = 0) {
    const events = [];
    return {
      value: initial,
      events,
      setValueAtTime(v, t) { this.value = v; events.push({ kind: 'set', v, t }); },
      exponentialRampToValueAtTime(v, t) { this.value = v; events.push({ kind: 'exp', v, t }); },
      setTargetAtTime(v, t, k) { this.value = v; events.push({ kind: 'target', v, t, k }); },
      cancelScheduledValues(t) { events.push({ kind: 'cancel', t }); }
    };
  }

  class FakeAudioContext {
    constructor() {
      this.state = initialContextState;
      this.currentTime = 1;
      this.sampleRate = 44100;
      this.destination = { connect() {} };
      this.onstatechange = null;
      this.resumeCalls = 0;
      this.pendingResumes = [];
      this.suspendCalls = 0;
      contexts.push(this);
    }
    createGain() {
      return { gain: makeParam(1), connect() {}, disconnect() {} };
    }
    createDelay() {
      return { delayTime: makeParam(0), connect() {}, disconnect() {} };
    }
    createBiquadFilter() {
      return { type: 'bandpass', frequency: makeParam(1000), Q: makeParam(1), connect() {}, disconnect() {} };
    }
    createBuffer(channels, length) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: makeParam(440),
        onended: null,
        startedAt: null,
        stoppedAt: null,
        connect() {},
        disconnect() {},
        start(t) { this.startedAt = t; },
        stop(t) { this.stoppedAt = t; }
      };
      oscillators.push(osc);
      return osc;
    }
    createBufferSource() {
      const src = {
        buffer: null,
        onended: null,
        connect() {},
        disconnect() {},
        start() {},
        stop() {}
      };
      noiseSources.push(src);
      return src;
    }
    resume() {
      this.resumeCalls++;
      if (deferResume) {
        return new Promise(resolve => {
          this.pendingResumes.push(() => {
            this.state = 'running';
            resolve();
          });
        });
      }
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() {
      this.suspendCalls++;
      this.state = 'suspended';
      return Promise.resolve();
    }
  }

  const document = {
    hidden: false,
    addEventListener(type, fn) {
      listen(docListeners, type, fn);
    }
  };

  const timers = new Set();
  const sandbox = {
    window: null,
    document,
    performance: { now: () => now },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setInterval(fn, ms) {
      const id = { fn, ms };
      timers.add(id);
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    Math,
    Number,
    String,
    Boolean,
    Object,
    Map,
    Set,
    Promise
  };

  sandbox.window = {
    CWEmbeddedMusic: embeddedMusic,
    Audio: disableAudioElement ? undefined : FakeAudio,
    AudioContext: FakeAudioContext,
    addEventListener: (type, fn) => listen(pageListeners, type, fn)
  };

  vm.createContext(sandbox);
  vm.runInContext(soundSource, sandbox, { filename: 'sound.js' });

  return {
    sound: sandbox.window.CWSound,
    document,
    audioInstances,
    oscillators,
    noiseSources,
    contexts,
    timers,
    advanceTime(ms) { now += ms; },
    findPlayer(fragment) {
      return audioInstances.find(a => a.src.includes(fragment));
    },
    triggerVisibility(hidden) {
      document.hidden = hidden;
      dispatch(docListeners, 'visibilitychange');
    },
    triggerPage: type => dispatch(pageListeners, type),
    gesture: (type, fields) => dispatch(docListeners, type, { isTrusted: true, button: 0, ...fields })
  };
}

test('sound.js never references shop.mp3 and ignores unknown shop scene', () => {
  assert.equal(soundSource.includes('shop.mp3'), false, 'sound.js must not reference shop.mp3');

  const h = createSoundHarness();
  h.sound.unlock();
  h.sound.setScene('shop');
  assert.equal(h.audioInstances.some(a => a.src.includes('shop')), false);
});

test('boss track restarts at 0:00 for a different boss but resumes for the same boss', async () => {
  const h = createSoundHarness();
  h.sound.unlock();

  h.sound.setScene('boss', 'ante1:wall');
  const boss = h.findPlayer('boss.mp3');
  assert.ok(boss, 'boss.mp3 player should be created');
  assert.equal(boss.currentTime, 0);
  assert.equal(boss.paused, false);

  // Simulate playing midway through the boss track.
  boss.currentTime = 42.5;

  // Pause via menu, then fight a DIFFERENT boss -> must reset to 0.
  h.sound.setScene('menu');
  assert.equal(boss.paused, true);
  assert.equal(boss.currentTime, 42.5);

  h.sound.setScene('boss', 'ante2:hook');
  assert.equal(boss.currentTime, 0, 'new boss must reset boss track currentTime to 0');
  assert.equal(boss.paused, false);

  // Advance into ante2:hook, pause via menu, resume SAME boss -> must NOT reset.
  boss.currentTime = 27.25;
  h.sound.setScene('menu');
  h.sound.setScene('boss', 'ante2:hook');
  assert.equal(boss.currentTime, 27.25, 'resuming same boss after menu must keep currentTime');
  assert.equal(boss.paused, false);

  // Tab hide/show during same boss must NOT reset.
  h.triggerVisibility(true);
  assert.equal(boss.paused, true);
  h.triggerVisibility(false);
  assert.equal(boss.currentTime, 27.25, 'tab visibility resume must keep currentTime');
  assert.equal(boss.paused, false);

  // Object form { key } with a different boss resets to 0.
  boss.currentTime = 51;
  h.sound.setScene('boss', { key: 'ante3:pillar' });
  assert.equal(boss.currentTime, 0, 'object option with different boss key must reset currentTime');
  assert.equal(boss.paused, false);

  // Explicit restartScene('boss') always resets to 0.
  boss.currentTime = 19;
  h.sound.restartScene('boss');
  assert.equal(boss.currentTime, 0, 'restartScene("boss") must reset currentTime to 0');
  assert.equal(boss.paused, false);

  // Backward compatibility: setScene('boss') without 2nd arg resumes without resetting.
  boss.currentTime = 33;
  h.sound.setScene('menu');
  h.sound.setScene('boss');
  assert.equal(boss.currentTime, 33, 'keyless setScene("boss") remains backward-compatible');
});

test('The Eclipse loops its own theme, resumes the same fight and restarts at a new encounter', () => {
  const h = createSoundHarness();
  h.sound.unlock();
  h.sound.setScene('boss', '8:eclipse');
  const eclipse = h.findPlayer('music/boss-eclipse.mp3');
  assert.ok(eclipse);
  assert.equal(eclipse.loop, true);
  assert.equal(eclipse.paused, false);
  assert.equal(h.findPlayer('music/boss.mp3'), undefined);

  eclipse.currentTime = 36;
  h.sound.setScene('menu');
  assert.equal(eclipse.paused, true);
  h.sound.setScene('boss', { key: '8:eclipse' });
  assert.equal(eclipse.currentTime, 36);
  assert.equal(eclipse.paused, false);
  h.sound.setScene('boss', '16:eclipse');
  assert.equal(eclipse.currentTime, 0);
  eclipse.currentTime = 15;
  h.sound.restartScene('boss');
  assert.equal(eclipse.currentTime, 0);
  assert.equal(eclipse.paused, false);

  h.sound.setScene('boss', '8:starwell');
  const standard = h.findPlayer('music/boss.mp3');
  assert.equal(standard.paused, false);
  assert.equal(eclipse.paused, true);
  h.sound.setScene('boss', '1:eclipse');
  assert.equal(standard.paused, true);
  assert.equal(eclipse.paused, false);
});

test('embedded music resolves The Eclipse independently of the default boss theme', () => {
  const standard = 'data:audio/mpeg;base64,Ym9zcw==';
  const eclipse = 'data:audio/mpeg;base64,ZWNsaXBzZQ==';
  const h = createSoundHarness({ embeddedMusic: { boss: standard, 'boss:eclipse': eclipse } });
  h.sound.setScene('boss', '8:eclipse');
  h.sound.unlock();
  assert.equal(h.findPlayer(eclipse).paused, false);
  h.sound.setScene('boss', '1:thorn');
  assert.equal(h.findPlayer(eclipse).paused, true);
  assert.equal(h.findPlayer(standard).paused, false);
});

test('a missing Eclipse recording falls back to the default boss theme before the synth', () => {
  const h = createSoundHarness();
  h.sound.unlock();
  h.sound.setScene('boss', '7:moon');
  const standard = h.findPlayer('music/boss.mp3');
  standard.currentTime = 39;
  h.sound.setScene('boss', '8:eclipse');
  const eclipse = h.findPlayer('music/boss-eclipse.mp3');
  eclipse.error = { code: 4 };
  eclipse.onerror();
  assert.equal(eclipse.paused, true);
  assert.equal(standard.currentTime, 0, 'fallback starts at the beginning for a new fight');
  assert.equal(standard.paused, false);
  assert.equal(h.timers.size, 0);
  standard.error = { code: 4 };
  standard.onerror();
  assert.equal(standard.paused, true);
  assert.equal(h.timers.size, 1, 'synth takes over only after both recordings fail');
});

test('an unsupported Eclipse recording also falls back when play() rejects', async () => {
  const h = createSoundHarness({ unsupportedSource: 'music/boss-eclipse.mp3' });
  h.sound.unlock();
  h.sound.setScene('boss', '8:eclipse');
  assert.equal(h.findPlayer('music/boss-eclipse.mp3')?.playCalls, 1);
  await Promise.resolve();
  assert.equal(h.findPlayer('music/boss.mp3').paused, false);
  assert.equal(h.timers.size, 0);
});

test('a late Eclipse load error leaves the menu playing and resets the previous boss recording on return', () => {
  const h = createSoundHarness();
  h.sound.unlock();
  h.sound.setScene('boss', '7:moon');
  const standard = h.findPlayer('music/boss.mp3');
  standard.currentTime = 34;
  h.sound.setScene('boss', '8:eclipse');
  const eclipse = h.findPlayer('music/boss-eclipse.mp3');
  h.sound.setScene('menu');
  eclipse.error = { code: 4 };
  eclipse.onerror();
  assert.equal(h.findPlayer('music/rewards.wav').paused, false);
  assert.equal(standard.paused, true);
  h.sound.setScene('boss', '8:eclipse');
  assert.equal(standard.paused, false);
  assert.equal(standard.currentTime, 0);
});

test('pagehide and visibility suspend audio once, then pageshow restores previously unlocked audio', async () => {
  const h = createSoundHarness();
  h.triggerVisibility(false);
  h.triggerPage('pageshow');
  h.gesture('touchend', { isTrusted: false });
  assert.equal(h.contexts.length, 0);
  h.gesture('touchend');
  const context = h.contexts[0];
  const track = h.findPlayer('table.mp3');
  track.currentTime = 12;
  h.sound.setVolumes(.5, .4);
  assert.equal(track.volume, .115);
  h.sound.event('coin');

  h.triggerPage('pagehide');
  h.triggerVisibility(true);
  assert.equal(context.suspendCalls, 1);
  assert.equal(context.state, 'suspended');
  assert.equal(track.paused, true);
  assert.ok(h.oscillators.every(oscillator => oscillator.stoppedAt === undefined));
  const oscillatorCount = h.oscillators.length;
  h.sound.event('coin');
  assert.equal(h.oscillators.length, oscillatorCount);

  h.triggerVisibility(false);
  h.gesture('touchend');
  assert.equal(context.resumeCalls, 0, 'a hidden page cannot resume before pageshow');
  h.triggerPage('pageshow');
  await Promise.resolve();
  assert.equal(context.resumeCalls, 1);
  assert.equal(track.playCalls, 2);
  assert.equal(track.paused, false);
  assert.equal(track.currentTime, 12);
  assert.equal(track.volume, .115);
});

test('the first mouse action plays after a delayed initial context resume', async () => {
  const h = createSoundHarness({ initialContextState: 'suspended', deferResume: true });
  h.gesture('pointerdown', { pointerType: 'touch' });
  h.gesture('pointerdown', { pointerType: 'mouse', button: 2 });
  h.gesture('keydown', { key: 'Escape' });
  h.gesture('pointerup', { isPrimary: false });
  assert.equal(h.contexts.length, 0);
  h.gesture('pointerdown', { pointerType: 'mouse' });
  const context = h.contexts[0];
  h.gesture('pointerup', { pointerType: 'mouse' });
  assert.equal(context.resumeCalls, 1);

  h.sound.event('select', 0);
  h.sound.event('error');
  assert.equal(h.oscillators.length, 0);
  context.pendingResumes.shift()();
  await Promise.resolve();
  context.onstatechange();
  assert.equal(h.oscillators.length, 1);
  assert.equal(h.noiseSources.length, 1, 'the queued selection sound includes a brush');
});

test('touch retries a pending automatic resume and plays the triggering action once', async () => {
  const h = createSoundHarness({ deferResume: true });
  h.gesture('touchend');
  const context = h.contexts[0];
  h.triggerVisibility(true);
  h.triggerVisibility(false);
  assert.equal(context.resumeCalls, 1);

  h.sound.event('deal');
  h.gesture('pointerdown', { pointerType: 'touch' });
  assert.equal(context.resumeCalls, 1);
  h.gesture('pointerup', { pointerType: 'touch' });
  h.gesture('touchend');
  assert.equal(context.resumeCalls, 2);
  h.sound.event('error');
  assert.equal(h.oscillators.length, 0);

  for (const resume of context.pendingResumes) resume();
  await Promise.resolve();
  context.onstatechange();
  assert.deepEqual(h.oscillators.map(osc => osc.type), ['triangle']);
});

test('recorded music retries on a trusted gesture if the browser rejects automatic playback', async () => {
  const h = createSoundHarness();
  h.gesture('keydown');
  const track = h.findPlayer('table.mp3');
  await Promise.resolve();
  h.triggerVisibility(true);
  track.blockNextPlay = true;
  h.triggerVisibility(false);
  await Promise.resolve();
  assert.equal(track.paused, true);
  assert.equal(track.playCalls, 2);

  h.gesture('pointerdown', { pointerType: 'mouse' });
  assert.equal(track.paused, false);
  assert.equal(track.playCalls, 3);
});

test('a queued action sound is dropped when it expires or the player mutes or leaves', async () => {
  for (const invalidate of [
    h => h.advanceTime(1000),
    h => { h.sound.setMuted(true); h.sound.setMuted(false); },
    h => { h.triggerVisibility(true); h.triggerVisibility(false); }
  ]) {
    const h = createSoundHarness({ initialContextState: 'suspended', deferResume: true });
    h.gesture('keydown');
    h.sound.event('select', 0);
    invalidate(h);
    for (const resume of h.contexts[0].pendingResumes) resume();
    await Promise.resolve();
    assert.equal(h.oscillators.length, 0);
  }
});

test('muted preferences survive a keyboard resume and the synth has one clock', async () => {
  const h = createSoundHarness({ disableAudioElement: true });
  h.gesture('keydown');
  assert.equal(h.timers.size, 1);
  h.triggerVisibility(true);
  assert.equal(h.timers.size, 0);
  h.sound.setMuted(true);
  h.triggerVisibility(false);
  h.gesture('keydown');
  await Promise.resolve();
  assert.equal(h.timers.size, 0);
  h.sound.setMuted(false);
  assert.equal(h.timers.size, 1);
  h.gesture('touchend');
  assert.equal(h.timers.size, 1);
});

test('boss track synth fallback resets tick on different boss and restartScene', () => {
  const h = createSoundHarness({ disableAudioElement: true });
  h.sound.unlock();
  h.oscillators.length = 0;

  h.sound.setScene('boss', 'ante1:wall');
  const firstBatchFreqs = h.oscillators.map(o => o.frequency.events[0]?.v);
  assert.ok(firstBatchFreqs.length > 0, 'synth fallback should schedule oscillators');

  h.oscillators.length = 0;
  h.sound.setScene('menu');
  h.oscillators.length = 0;
  h.sound.setScene('boss', 'ante2:hook');
  const restartedFreqs = h.oscillators.map(o => o.frequency.events[0]?.v);
  assert.deepEqual(restartedFreqs, firstBatchFreqs, 'different boss should restart synth from tick 0');

  h.oscillators.length = 0;
  h.sound.restartScene('boss');
  const explicitRestartFreqs = h.oscillators.map(o => o.frequency.events[0]?.v);
  assert.deepEqual(explicitRestartFreqs, firstBatchFreqs, 'restartScene("boss") should restart synth from tick 0');
});

test('escalating score pitch climbs smoothly past step 8 up to 24+ without piercing frequencies', () => {
  const h = createSoundHarness();
  h.sound.unlock();

  function mainScoreFreq(step) {
    const start = h.oscillators.length;
    h.sound.event('score', step);
    const created = h.oscillators.slice(start);
    assert.ok(created.length > 0, `score step ${step} should create oscillators`);
    return {
      fundamental: created[0].frequency.events[0].v,
      maxFreq: Math.max(...created.map(o => o.frequency.events[0].v))
    };
  }

  const f0 = mainScoreFreq(0);
  const f8 = mainScoreFreq(8);
  const f12 = mainScoreFreq(12);
  const f18 = mainScoreFreq(18);
  const f24 = mainScoreFreq(24);
  const f30 = mainScoreFreq(30);

  assert.ok(f8.fundamental > f0.fundamental, 'step 8 should be higher than step 0');
  assert.ok(f12.fundamental > f8.fundamental, 'step 12 should climb past step 8');
  assert.ok(f18.fundamental > f12.fundamental, 'step 18 should climb past step 12');
  assert.ok(f24.fundamental > f18.fundamental, 'step 24 should climb past step 18');
  assert.ok(f24.maxFreq <= 3500, `step 24 max frequency (${f24.maxFreq}) should stay below piercing range`);
  assert.ok(f30.maxFreq <= 3500, `step 30 max frequency (${f30.maxFreq}) should stay below piercing range`);
});

test('hand tiers extend the win cadence, with a separate lower pickup for a rescue', () => {
  const h = createSoundHarness();
  h.sound.unlock();
  function notes(event,tier) {
    const before = h.oscillators.length;
    h.sound.event(event,tier);
    const voices=h.oscillators.slice(before);
    voices.forEach(o=>o.onended?.());
    return voices.map(o=>o.frequency.events[0].v);
  }
  const wins = [0,1,2,3,4].map(tier=>notes('win',tier));
  for(let i=1;i<wins.length;i++)assert.ok(wins[i].length>wins[i-1].length);
  assert.ok(notes('rescue',0)[0]<wins[0][0]);
  assert.ok(notes('flourish',1).length<wins[1].length);
  h.sound.setMuted(true);
  assert.equal(notes('flourish',4).length,0);
});

test('boss entrances, last-hand pulse and defeat phrases respect mute and effect volume',()=>{
  const h=createSoundHarness();
  h.sound.unlock();
  function voices(name) {
    const start=h.oscillators.length;
    h.sound.event(name,[50,57,53]);
    return h.oscillators.slice(start);
  }
  const opening=voices('boss-entry');
  assert.ok(opening.length>=4 && opening[2].startedAt>opening[1].startedAt);
  assert.equal(voices('last-stand').length,2);
  assert.equal(voices('boss-fall').length,3);
  h.sound.setMuted(true);
  assert.equal(voices('boss-entry').length,0);
  h.sound.setMuted(false);
  h.sound.setVolumes(1,0);
  assert.equal(voices('last-stand').length,0);
  assert.equal(voices('boss-fall').length,0);
});

test('xmult, purr, and brew events schedule audio cleanly without throwing', () => {
  const h = createSoundHarness();
  h.sound.unlock();

  for (const [name, arg] of [
    ['xmult', undefined],
    ['xmult', 1.5],
    ['xmult', 4],
    ['purr', undefined],
    ['brew', undefined]
  ]) {
    const oscBefore = h.oscillators.length;
    assert.doesNotThrow(() => h.sound.event(name, arg));
    assert.ok(h.oscillators.length > oscBefore, `event('${name}') should synthesize voices`);
  }
});
