const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const game = require('../engine');
const catalog = require('../catalog');
const { CWDaily, CWRunHistory } = require('../daily-run');
const CWWalkthrough = require('../walkthrough');
require('../tactical-hud');

function mockStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); },
    _map: map
  };
}

function makeRun(overrides = {}) {
  const run = game.newRun(overrides.seed || 'TESTSEED', overrides.deckId || 'arcane', {
    stakeId: overrides.stakeId || 'ember'
  });
  Object.assign(run, overrides);
  if (overrides.stats) {
    run.stats = { ...run.stats, ...overrides.stats };
  }
  return run;
}

test('todayKey formats local calendar dates as YYYY-MM-DD and preserves valid keys', () => {
  assert.equal(CWDaily.todayKey(new Date(2026, 0, 5, 23, 59, 59)), '2026-01-05');
  assert.equal(CWDaily.todayKey(new Date(2026, 10, 19, 0, 1, 0)), '2026-11-19');
  assert.equal(CWDaily.todayKey('2026-02-28'), '2026-02-28');
  assert.match(CWDaily.todayKey(), /^\d{4}-\d{2}-\d{2}$/);
});

test('dailyConfig is deterministic, uses curated decks, weekend copper stake, and valid engine seed', () => {
  const curated = new Set(['arcane', 'alchemist', 'oracle', 'gossip', 'vault', 'mosaic', 'cinder', 'prism']);

  // Thursday 2026-11-19 (weekday -> ember)
  const thuA = CWDaily.dailyConfig('2026-11-19', game);
  const thuB = CWDaily.dailyConfig('2026-11-19', catalog);
  const thuC = CWDaily.dailyConfig('2026-11-19');
  assert.equal(thuA.seed, 'DAILY-20261119');
  assert.equal(thuA.deckId, thuB.deckId);
  assert.equal(thuA.deckId, thuC.deckId);
  assert.ok(curated.has(thuA.deckId));
  assert.equal(thuA.stakeId, 'ember');
  assert.equal(thuA.isWeekend, false);
  assert.ok(thuA.subtitle.includes('2026-11-19'));
  assert.equal(thuA.subtitle, thuB.subtitle);

  // Saturday 2026-11-21 & Sunday 2026-11-22 (weekend -> copper)
  const sat = CWDaily.dailyConfig('2026-11-21', game);
  const sun = CWDaily.dailyConfig('2026-11-22', game);
  const mon = CWDaily.dailyConfig('2026-11-23', game);
  assert.equal(sat.seed, 'DAILY-20261121');
  assert.equal(sat.stakeId, 'copper');
  assert.equal(sat.isWeekend, true);
  assert.equal(sun.stakeId, 'copper');
  assert.equal(sun.isWeekend, true);
  assert.equal(mon.stakeId, 'ember');
  assert.equal(mon.isWeekend, false);

  // Verify distribution across 90 days covers all 8 curated decks and only curated decks
  const seenDecks = new Set();
  const baseUtc = Date.UTC(2026, 0, 1);
  for (let i = 0; i < 90; i++) {
    const d = new Date(baseUtc + i * 86400000);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    const cfg = CWDaily.dailyConfig(key, game);
    assert.ok(curated.has(cfg.deckId), `unexpected deck ${cfg.deckId} on ${key}`);
    assert.equal(cfg.seed, 'DAILY-' + key.replace(/-/g, ''));
    seenDecks.add(cfg.deckId);
  }
  assert.equal(seenDecks.size, curated.size, 'all 8 curated decks should rotate in over 90 days');

  // Verify engine accepts the generated daily config deterministically
  const run1 = game.newRun(sat.seed, sat.deckId, { stakeId: sat.stakeId });
  const run2 = game.newRun(sat.seed, sat.deckId, { stakeId: sat.stakeId });
  assert.equal(run1.seed, 'DAILY-20261121');
  assert.equal(run1.deckId, sat.deckId);
  assert.equal(run1.stakeId, 'copper');
  assert.equal(run1.bossId, run2.bossId);
  assert.deepEqual(run1.tags, run2.tags);
});

test('daily tracker computes consecutive-day streaks across boundaries, gaps, and same-day replays', () => {
  const storage = mockStorage();
  const tracker = CWDaily.createTracker(storage);

  // Initial empty state
  const empty = tracker.getDailyStatus('2024-02-28');
  assert.equal(empty.completed, false);
  assert.equal(empty.won, false);
  assert.equal(empty.currentStreak, 0);
  assert.equal(empty.bestStreak, 0);
  assert.deepEqual(empty.completedDates, []);

  // Day 1 (leap year boundary: 2024-02-28) — loss with 1,200 best score
  const s1 = tracker.recordDailyRun({ runId: 'd1-a', phase: 'lost', victory: false, ante: 4, stats: { bestScore: 1200, bestHand: 'Pair' } }, '2024-02-28');
  assert.equal(s1.completed, true);
  assert.equal(s1.won, false);
  assert.equal(s1.bestScore, 1200);
  assert.equal(s1.currentStreak, 1);
  assert.equal(s1.bestStreak, 1);
  assert.equal(s1.attempts, 1);

  // Same runId recorded twice (e.g. reload) should not inflate attempts
  const s1Dup = tracker.recordDailyRun({ runId: 'd1-a', phase: 'lost', victory: false, ante: 4, stats: { bestScore: 1200, bestHand: 'Pair' } }, '2024-02-28');
  assert.equal(s1Dup.attempts, 1);
  assert.equal(s1Dup.currentStreak, 1);

  // Replay same day and win with higher score -> upgrades won & bestScore without double-counting streak
  const s1Win = tracker.recordDailyRun({ runId: 'd1-b', phase: 'won', victory: true, ante: 8, stats: { bestScore: 9800, bestHand: 'Flush' } }, '2024-02-28');
  assert.equal(s1Win.won, true);
  assert.equal(s1Win.bestScore, 9800);
  assert.equal(s1Win.bestHand, 'Flush');
  assert.equal(s1Win.attempts, 2);
  assert.equal(s1Win.currentStreak, 1);

  // Replay same day and lose with lower score -> preserves won=true and higher bestScore
  const s1Lower = tracker.recordDailyRun({ runId: 'd1-c', phase: 'lost', victory: false, ante: 2, stats: { bestScore: 400, bestHand: 'High Card' } }, '2024-02-28');
  assert.equal(s1Lower.won, true);
  assert.equal(s1Lower.bestScore, 9800);
  assert.equal(s1Lower.bestHand, 'Flush');
  assert.equal(s1Lower.attempts, 3);

  // Next morning (leap day 2024-02-29) BEFORE playing: streak stays alive at 1, playedToday is false
  const leapMorning = tracker.getDailyStatus('2024-02-29');
  assert.equal(leapMorning.playedToday, false);
  assert.equal(leapMorning.currentStreak, 1);
  assert.equal(leapMorning.bestStreak, 1);

  // Complete leap day (2024-02-29) and next month (2024-03-01) -> streak hits 3
  tracker.recordDailyRun({ runId: 'd2', phase: 'won', victory: true, ante: 8, stats: { bestScore: 15000 } }, '2024-02-29');
  const s3 = tracker.recordDailyRun({ runId: 'd3', phase: 'won', victory: true, ante: 8, stats: { bestScore: 22000 } }, '2024-03-01');
  assert.equal(s3.currentStreak, 3);
  assert.equal(s3.bestStreak, 3);
  assert.deepEqual(s3.completedDates, ['2024-02-28', '2024-02-29', '2024-03-01']);

  // Skip 2024-03-02 -> on 2024-03-03 before playing, currentStreak resets to 0 while bestStreak stays 3
  const afterGap = tracker.getDailyStatus('2024-03-03');
  assert.equal(afterGap.playedToday, false);
  assert.equal(afterGap.currentStreak, 0);
  assert.equal(afterGap.bestStreak, 3);

  // Complete 2024-03-03 -> currentStreak restarts at 1, bestStreak remains 3
  const restart = tracker.recordDailyRun({ runId: 'd4', phase: 'lost', ante: 5, stats: { bestScore: 3100 } }, '2024-03-03');
  assert.equal(restart.currentStreak, 1);
  assert.equal(restart.bestStreak, 3);

  // Direct API with injectable storage key check
  assert.ok(storage.getItem('card-wizard.daily.1'));
  const direct = CWDaily.getDailyStatus('2024-03-03', storage);
  assert.equal(direct.currentStreak, 1);
  assert.equal(direct.bestStreak, 3);

  // Corrupt storage JSON degrades safely
  const broken = mockStorage();
  broken.setItem(CWDaily.STORAGE_KEY, '{not-valid-json');
  const recovered = CWDaily.getDailyStatus('2026-11-19', broken);
  assert.equal(recovered.currentStreak, 0);
  assert.equal(recovered.completed, false);
});

test('daily tracker handles year boundary consecutive streaks (Dec 31 -> Jan 1)', () => {
  const storage = mockStorage();
  CWDaily.recordDailyRun({ runId: 'nye', phase: 'won', victory: true, ante: 8, stats: { bestScore: 10000 } }, '2025-12-31', storage);
  const nyd = CWDaily.recordDailyRun({ runId: 'nyd', phase: 'won', victory: true, ante: 8, stats: { bestScore: 12000 } }, '2026-01-01', storage);
  assert.equal(nyd.currentStreak, 2);
  assert.equal(nyd.bestStreak, 2);
});

test('formatShareCard produces clean multi-line summaries for Daily, Classic, Grimoire, and Endless runs', () => {
  const itemName = ref => game.item(ref)?.name || String(ref);

  const dailyWin = makeRun({
    seed: 'DAILY-20261121',
    dailyKey: '2026-11-21',
    deckId: 'gossip',
    stakeId: 'copper',
    phase: 'won',
    victory: true,
    ante: 8,
    round: 24,
    familiars: ['merlin', 'royal_reader~foil'],
    stats: { bestHand: 'Flush', bestScore: 18420 }
  });
  const dailyCard = CWDaily.formatShareCard(dailyWin, { decks: game.DECKS, stakes: game.STAKES, itemName });
  assert.ok(dailyCard.includes('Card Wizard'));
  assert.ok(dailyCard.includes('Daily 2026-11-21'));
  assert.ok(dailyCard.includes('Victory'));
  assert.ok(dailyCard.includes('Ante 8/8'));
  assert.ok(dailyCard.includes('✦✦✦✦✦✦✦✦'));
  assert.ok(dailyCard.includes('Court Gossip'));
  assert.ok(dailyCard.includes('Copper'));
  assert.ok(dailyCard.includes('Flush'));
  assert.ok(dailyCard.includes('18,420'));
  assert.ok(dailyCard.includes('Merlin'));
  assert.ok(dailyCard.includes('Royal Reader'));
  assert.ok(dailyCard.includes('DAILY-20261121'));
  assert.equal(dailyCard.split('\n').length, 6);

  const classicLoss = makeRun({
    seed: 'AB12CD34',
    deckId: 'arcane',
    stakeId: 'ember',
    phase: 'lost',
    victory: false,
    ante: 5,
    round: 14,
    familiars: [],
    stats: { bestHand: 'Full House', bestScore: 4850 }
  });
  const classicCard = CWDaily.formatShareCard(classicLoss, { decks: game.DECKS, stakes: game.STAKES, itemName });
  assert.ok(classicCard.includes('Classic'));
  assert.ok(classicCard.includes('Defeat'));
  assert.ok(classicCard.includes('Ante 5/8'));
  assert.ok(classicCard.includes('✦✦✦✦✕✧✧✧'));
  assert.ok(classicCard.includes('Familiars: None'));
  assert.ok(classicCard.includes('Seed: AB12CD34'));

  const grimoireEndless = makeRun({
    seed: 'GRIM99',
    deckId: 'vault',
    stakeId: 'obsidian',
    grimoireMode: true,
    phase: 'lost',
    victory: true,
    ante: 10,
    round: 30,
    familiars: ['vault_watcher'],
    stats: { bestHand: 'Four of a Kind', bestScore: 250000 }
  });
  const grimCard = CWDaily.formatShareCard(grimoireEndless, { decks: game.DECKS, stakes: game.STAKES, itemName });
  assert.ok(grimCard.includes('Grimoire'));
  assert.ok(grimCard.includes('Victory (Endless)'));
  assert.ok(grimCard.includes('✦✦✦✦✦✦✦✦ +2'));
  assert.ok(grimCard.includes('Vault Charter'));
  assert.ok(grimCard.includes('Obsidian'));
  assert.ok(grimCard.includes('250,000'));
});

test('copyShareCard supports navigator.clipboard and degrades safely without DOM/clipboard', async () => {
  // In Node without DOM or clipboard override -> returns false safely
  assert.equal(await CWDaily.copyShareCard(''), false);

  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let copied = '';
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        clipboard: {
          writeText: async value => { copied = value; }
        }
      }
    });
    const ok = await CWDaily.copyShareCard('✦ Card Wizard Share');
    assert.equal(ok, true);
    assert.equal(copied, '✦ Card Wizard Share');
  } finally {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('CWRunHistory deduplicates by runId, isolates profiles, and caps at 20 newest-first runs', () => {
  const storage = mockStorage();
  const history = CWRunHistory.createStore(storage);
  const itemName = ref => game.item(ref)?.name || String(ref);

  // Deduplication by runId + in-place endless update
  const r1 = makeRun({
    runId: 'run-alpha',
    seed: 'SEED-ALPHA',
    deckId: 'arcane',
    stakeId: 'ember',
    phase: 'won',
    victory: true,
    ante: 8,
    round: 22,
    familiars: ['merlin', 'paper_king~holographic'],
    stats: { bestScore: 14000, bestHand: 'Straight' }
  });
  const saved1 = history.recordRun('apprentice', r1, { won: true, itemName, date: '2026-11-19T12:00:00.000Z' });
  assert.deepEqual(saved1, {
    id: 'run-alpha',
    date: '2026-11-19T12:00:00.000Z',
    deckId: 'arcane',
    stakeId: 'ember',
    won: true,
    ante: 8,
    round: 22,
    bestScore: 14000,
    bestHand: 'Straight',
    seed: 'SEED-ALPHA',
    grimoireMode: false,
    dailyKey: null,
    familiars: ['Merlin', 'Paper King']
  });

  // Duplicate finish of same runId (e.g. page reload or endless progression) does not duplicate row
  r1.ante = 10;
  r1.round = 28;
  r1.stats.bestScore = 88000;
  r1.stats.bestHand = 'Full House';
  history.recordRun('apprentice', r1, { won: true, itemName });
  const afterDup = history.getHistory('apprentice');
  assert.equal(afterDup.length, 1);
  assert.equal(afterDup[0].ante, 10);
  assert.equal(afterDup[0].bestScore, 88000);
  assert.equal(afterDup[0].bestHand, 'Full House');

  // Playtest runs and prototype-polluting profileIds are ignored
  assert.equal(history.recordRun('apprentice', { ...r1, runId: 'pt-1', playtest: 'merlin' }), null);
  assert.equal(history.recordRun('__proto__', r1), null);
  assert.equal(history.getHistory('__proto__').length, 0);

  // Record 25 unique runs on a second profile -> newest-first and capped at 20
  for (let i = 1; i <= 25; i++) {
    const run = makeRun({
      runId: 'run-' + i,
      seed: 'SEED-' + i,
      deckId: i % 2 === 0 ? 'oracle' : 'alchemist',
      stakeId: 'ember',
      phase: i % 3 === 0 ? 'won' : 'lost',
      victory: i % 3 === 0,
      ante: (i % 8) + 1,
      round: i,
      grimoireMode: i === 25,
      dailyKey: i === 24 ? '2026-11-19' : undefined,
      stats: { bestScore: i * 1000, bestHand: 'Pair' }
    });
    history.recordRun('wizard-two', run, { won: i % 3 === 0, itemName });
  }

  const list = history.getHistory('wizard-two');
  assert.equal(list.length, 20);
  assert.equal(list[0].id, 'run-25');
  assert.equal(list[0].grimoireMode, true);
  assert.equal(list[1].id, 'run-24');
  assert.equal(list[1].dailyKey, '2026-11-19');
  assert.equal(list[19].id, 'run-6');
  assert.ok(!list.some(entry => entry.id === 'run-5'));

  // Profile isolation verified
  assert.equal(history.getHistory('apprentice').length, 1);
  assert.ok(storage.getItem('card-wizard.history.1'));
});

test('CWRunHistory.renderHistoryHTML matches Career .cw-profile-row, includes replay-seed button, and escapes HTML', () => {
  const storage = mockStorage();

  // Empty history renders clean explain message
  const emptyHtml = CWRunHistory.renderHistoryHTML('fresh', { decks: game.DECKS, stakes: game.STAKES, storage });
  assert.ok(emptyHtml.includes('cw-explain'));

  const stdRun = makeRun({
    runId: 'html-1',
    seed: 'DAILY-20261119',
    dailyKey: '2026-11-19',
    grimoireMode: true,
    deckId: 'mosaic',
    stakeId: 'copper',
    phase: 'won',
    victory: true,
    ante: 8,
    round: 23,
    familiars: ['merlin', 'twin_lights'],
    stats: { bestScore: 31400, bestHand: 'Two Pair' }
  });
  CWRunHistory.recordRun('p1', stdRun, { won: true, itemName: ref => game.item(ref)?.name, storage });

  // Challenge run should NOT emit a replay-seed button
  const chalRun = makeRun({
    runId: 'html-2',
    seed: 'CHAL-SEED',
    challengeId: 'quiet_study',
    deckId: 'arcane',
    stakeId: 'ember',
    phase: 'lost',
    ante: 3,
    round: 8
  });
  CWRunHistory.recordRun('p1', chalRun, { won: false, storage });

  // Malicious seed & hand name to verify HTML escaping
  const xssRun = makeRun({
    runId: 'html-3',
    seed: '"><img src=x onerror=alert(1)>',
    deckId: 'arcane',
    stakeId: 'ember',
    phase: 'lost',
    ante: 2,
    round: 4,
    stats: { bestScore: 500, bestHand: '<script>evil()</script>' }
  });
  CWRunHistory.recordRun('p1', xssRun, { won: false, storage });

  // Standard (non-Grimoire) run for replay-seed attribute verification
  const classicRun = makeRun({
    runId: 'html-classic',
    seed: 'CLASSIC-77',
    grimoireMode: false,
    deckId: 'arcane',
    stakeId: 'ember',
    phase: 'won',
    victory: true,
    ante: 8,
    round: 21
  });
  CWRunHistory.recordRun('p1', classicRun, { won: true, storage });

  const html = CWRunHistory.renderHistoryHTML('p1', { decks: game.DECKS, stakes: game.STAKES, storage });

  assert.ok(html.includes('class="cw-profile-row'));
  assert.ok(html.includes('Mosaic'));
  assert.ok(html.includes('Copper'));
  assert.ok(html.includes('Daily 2026-11-19'));
  assert.ok(html.includes('Grimoire'));
  assert.ok(html.includes('31,400'));
  assert.ok(
    html.includes(
      '<button type="button" class="cw-btn cw-replay-seed" data-cw="replay-seed" data-value="DAILY-20261119" data-deck="mosaic" data-stake="copper" data-grimoire="true">Replay seed</button>'
    )
  );
  assert.ok(
    html.includes(
      '<button type="button" class="cw-btn cw-replay-seed" data-cw="replay-seed" data-value="CLASSIC-77" data-deck="arcane" data-stake="ember">Replay seed</button>'
    )
  );
  // Challenge entry should not have a replay-seed button
  assert.ok(!html.includes('data-value="CHAL-SEED"'));
  // XSS payload must be escaped, never raw HTML
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;script&gt;evil()&lt;/script&gt;'));
  assert.ok(html.includes('&quot;&gt;&lt;img'));
});

test('Grimoire Daily config, tracker status, share card, and history replay work alongside standard daily', () => {
  const storage = mockStorage();
  const tracker = CWDaily.createTracker(storage);

  // grimoireDailyConfig & dailyConfig(..., { grimoireMode: true }) match and produce DAILY-G-YYYYMMDD seeds.
  const grimA = CWDaily.grimoireDailyConfig('2026-11-19', game);
  const grimB = CWDaily.dailyConfig('2026-11-19', game, { grimoireMode: true });
  const std = CWDaily.dailyConfig('2026-11-19', game);

  assert.equal(grimA.seed, 'DAILY-G-20261119');
  assert.equal(grimA.grimoireMode, true);
  assert.equal(std.grimoireMode, false);
  assert.equal(grimA.deckId, grimB.deckId);
  assert.equal(grimA.title, grimB.title);
  assert.equal(grimA.stakeId, 'ember');
  assert.ok(CWDaily.CURATED_DECKS.includes(grimA.deckId));
  assert.ok(grimA.subtitle.includes('2026-11-19'));

  // Weekend Grimoire Daily uses copper stake.
  const grimSat = CWDaily.grimoireDailyConfig('2026-11-21', game);
  assert.equal(grimSat.seed, 'DAILY-G-20261121');
  assert.equal(grimSat.stakeId, 'copper');
  assert.equal(grimSat.isWeekend, true);
  assert.equal(grimSat.grimoireMode, true);

  // Engine accepts Grimoire Daily deterministically.
  const gRun = game.newRun(grimA.seed, grimA.deckId, { stakeId: grimA.stakeId, grimoireMode: true });
  assert.equal(gRun.seed, 'DAILY-G-20261119');
  assert.equal(gRun.grimoireMode, true);

  // Recording a Grimoire Daily does not falsely complete Standard Daily, and tracks grimoireCompleted/grimoireWon.
  const sGrim1 = tracker.recordDailyRun({
    runId: 'g1',
    seed: 'DAILY-G-20261119',
    grimoireMode: true,
    phase: 'lost',
    victory: false,
    ante: 5,
    stats: { bestScore: 6400, bestHand: 'Flush' }
  }, '2026-11-19');
  assert.equal(sGrim1.completed, false);
  assert.equal(sGrim1.won, false);
  assert.equal(sGrim1.grimoireCompleted, true);
  assert.equal(sGrim1.grimoireWon, false);
  assert.equal(sGrim1.grimoireBestScore, 6400);
  assert.equal(sGrim1.grimoireStreak, 1);

  // Winning Grimoire Daily on the same day upgrades grimoireWon and preserves Standard Daily independence.
  const sGrim2 = tracker.recordDailyRun({
    runId: 'g2',
    seed: 'DAILY-G-20261119',
    grimoireMode: true,
    phase: 'won',
    victory: true,
    ante: 8,
    stats: { bestScore: 42000, bestHand: 'Full House' }
  }, '2026-11-19');
  assert.equal(sGrim2.grimoireCompleted, true);
  assert.equal(sGrim2.grimoireWon, true);
  assert.equal(sGrim2.grimoireBestScore, 42000);
  assert.equal(sGrim2.grimoireAttempts, 2);
  assert.equal(sGrim2.completed, false);

  // Recording Standard Daily on the same day preserves Grimoire Daily status!
  const sStd = tracker.recordDailyRun({
    runId: 's1',
    seed: 'DAILY-20261119',
    grimoireMode: false,
    phase: 'won',
    victory: true,
    ante: 8,
    stats: { bestScore: 15000, bestHand: 'Straight' }
  }, '2026-11-19');
  assert.equal(sStd.completed, true);
  assert.equal(sStd.won, true);
  assert.equal(sStd.bestScore, 15000);
  assert.equal(sStd.grimoireCompleted, true);
  assert.equal(sStd.grimoireWon, true);
  assert.equal(sStd.grimoireBestScore, 42000);

  // Consecutive Grimoire Daily streak across days.
  const sNext = tracker.recordDailyRun({
    runId: 'g3',
    seed: 'DAILY-G-20261120',
    grimoireMode: true,
    phase: 'won',
    victory: true,
    ante: 8,
    stats: { bestScore: 51000 }
  });
  assert.equal(sNext.dateKey, '2026-11-20');
  assert.equal(sNext.grimoireStreak, 2);
  assert.equal(sNext.grimoireBestStreak, 2);

  // Share card & Run History recognize DAILY-G- seeds cleanly.
  const share = CWDaily.formatShareCard({
    seed: 'DAILY-G-20261119',
    deckId: grimA.deckId,
    stakeId: grimA.stakeId,
    phase: 'won',
    victory: true,
    ante: 8,
    round: 24,
    familiars: ['merlin'],
    stats: { bestScore: 42000, bestHand: 'Full House' }
  }, { decks: game.DECKS, stakes: game.STAKES });
  assert.ok(share.includes('Daily 2026-11-19'));
  assert.ok(share.includes('Grimoire'));
  assert.ok(share.includes('DAILY-G-20261119'));

  const histStorage = mockStorage();
  const saved = CWRunHistory.recordRun('p-grim', {
    runId: 'grim-daily-1',
    seed: 'DAILY-G-20261119',
    deckId: 'oracle',
    stakeId: 'ember',
    phase: 'won',
    victory: true,
    ante: 8,
    round: 22
  }, { won: true, storage: histStorage });
  assert.equal(saved.grimoireMode, true);
  assert.equal(saved.dailyKey, '2026-11-19');
  const histHtml = CWRunHistory.renderHistoryHTML('p-grim', { decks: game.DECKS, stakes: game.STAKES, storage: histStorage });
  assert.ok(histHtml.includes('Daily 2026-11-19'));
  assert.ok(histHtml.includes('Grimoire'));
  assert.ok(histHtml.includes('data-grimoire="true"'));
});

test('CWWalkthrough progresses through play -> shop -> reorder, persists state, and supports dismiss/restart', () => {
  const storage = mockStorage();
  const wt = CWWalkthrough.createWalkthrough(storage);
  wt.init();

  assert.equal(wt.isActive(), true);

  // Hidden on lobby and playtest
  const freshRun = makeRun({ phase: 'play', familiars: ['merlin'], stats: { handsPlayed: 0, purchases: 0 } });
  assert.equal(wt.sync({ page: 'lobby', run: freshRun }), null);
  assert.equal(wt.sync({ page: '', run: { ...freshRun, playtest: 'merlin' } }), null);

  // Step 1 shows on play table
  assert.equal(wt.sync({ page: '', run: freshRun }), 'play');

  // Step 1 auto-completes once handsPlayed >= 1
  freshRun.stats.handsPlayed = 1;
  assert.equal(wt.sync({ page: 'play', run: freshRun }), null);
  assert.equal(wt.getState().completed.play, true);

  // Step 2 shows in Moonlit Market shop
  const shopRun = makeRun({ phase: 'shop', money: 10, offers: ['merlin', 'familiar_egg'],
    familiars: ['wisp_weaver'], stats: { handsPlayed: 3, purchases: 0 } });
  assert.equal(wt.sync({ page: 'shop', run: shopRun }), 'shop');

  // Merlin adds Mult after Wisp Weaver's multiplier, so there is an actionable order tip.
  assert.ok(game.buy(shopRun, 0));
  assert.equal(wt.onAction('bought'), 'reorder');
  assert.equal(wt.getState().completed.shop, true);

  // Step 3 also shows on the table while this order can improve.
  const tableRun = makeRun({ phase: 'play', familiars: [...shopRun.familiars], stats: { handsPlayed: 4, purchases: 1 } });
  assert.equal(wt.sync({ page: '', run: tableRun }), 'reorder');

  // Reordering completes Step 3 and finishes walkthrough
  assert.ok(game.reorder(tableRun, 1, 0));
  assert.equal(wt.onAction('reordered'), null);
  assert.equal(wt.isActive(), false);

  // Persisted across reload
  const reloaded = CWWalkthrough.createWalkthrough(storage);
  reloaded.init();
  assert.equal(reloaded.isActive(), false);
  assert.equal(reloaded.sync({ page: '', run: tableRun }), null);

  // restart() re-enables mid-run without immediately skipping Step 1 due to existing handsPlayed
  reloaded.sync({ page: '', run: tableRun });
  assert.equal(reloaded.restart(), 'play');
  assert.equal(reloaded.isActive(), true);
  assert.equal(reloaded.sync({ page: '', run: tableRun }), 'play');
  // Playing another hand completes Step 1 again
  assert.ok(game.reorder(tableRun, 1, 0));
  tableRun.stats.handsPlayed = 5;
  assert.equal(reloaded.sync({ page: '', run: tableRun }), 'reorder');

  // dismiss() deactivates and persists
  reloaded.dismiss();
  assert.equal(reloaded.isActive(), false);
  const afterDismiss = CWWalkthrough.createWalkthrough(storage);
  afterDismiss.init();
  assert.equal(afterDismiss.isActive(), false);
});

test('walkthrough.css is non-blocking and respects reduced motion', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'walkthrough.css'), 'utf8');
  assert.ok(css.includes('pointer-events: none'), 'outer walkthrough wrapper must not block clicks');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'must respect prefers-reduced-motion');
  assert.ok(css.includes('body.still'), 'must respect in-game reduced motion toggle');
});
