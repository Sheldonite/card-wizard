const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../engine");
const { CWDaily, CWRunHistory } = require("../daily-run");
const { createStore } = require("../progression");
const content = require("../content");

const memory = () => {
  const data = new Map();
  return {
    setItem: (key, value) => data.set(key, String(value)),
    getItem: key => data.get(key) ?? null
  };
};
const fresh = createStore(null).getProgress().unlocked;
test("manual practice seeds that look like Daily codes stay practice in history and share cards",()=>{
  for (const seed of ["DAILY-20261213","DAILY-G-20261213"]) {
    const storage=memory(), run=game.newRun(seed);
    const entry=CWRunHistory.recordRun("test",run,{storage});
    assert.equal(entry.dailyKey,null);
    assert.equal(entry.grimoireMode,false);
    assert.doesNotMatch(CWRunHistory.renderHistoryHTML("test",{storage}),/data-daily=|Grimoire|Daily 2026/);
    assert.doesNotMatch(CWDaily.formatShareCard(run),/Grimoire|Daily 2026/);
  }
});
const veteran = {
  decks: Object.keys(game.DECKS), stakes: Object.keys(game.STAKES),
  familiars: Object.keys(content.familiars), vouchers: Object.keys(content.vouchers)
};

function daily(date, grimoireMode, unlocked = fresh) {
  const cfg = CWDaily.dailyConfig(date, game, {grimoireMode});
  const run = game.newRun(cfg.seed, cfg.deckId, { stakeId:cfg.stakeId, dailyKey:date, grimoireMode, unlocked });
  assert.equal(run.deckId, cfg.deckId);
  assert.equal(run.stakeId, cfg.stakeId);
  assert.equal(run.sideSlot, grimoireMode ? "grimoire-daily" : "daily");
  assert.equal(run.seeded, true);
  return run;
}

test("every 2026 Daily uses its scheduled deck, stake, draw and shop regardless of profile unlocks", () => {
  for (const grim of [false, true]) {
    for (let day = 1; day <= 365; day++) {
      const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
      const a = daily(date, grim), b = daily(date, grim, veteran);
      assert.deepEqual(a.unlocks, b.unlocks);
      assert.deepEqual(a.unlocks.familiars, veteran.familiars);
      assert.deepEqual(a.unlocks.vouchers, veteran.vouchers);
      assert.equal(a.bossId, b.bossId);
      assert.deepEqual(a.tags, b.tags);
      for (const run of [a, b]) game.startBlind(run);
      assert.deepEqual(a.hand, b.hand);
      assert.deepEqual(a.draw, b.draw);
      for (const run of [a, b]) {
        run.target = 1; // Force a first-hand cash-out with identical actions on both profiles.
        game.play(run, [run.hand[0].id]);
        assert.ok(game.cashOut(run));
      }
      assert.deepEqual(a.offers, b.offers);
      assert.equal(a.rng, b.rng);
    }
  }
  const ordinary = game.newRun("PRACTICE", "cinder", {stakeId:"copper", unlocked:fresh});
  assert.equal(ordinary.deckId, "arcane");
  assert.equal(ordinary.stakeId, "ember");
  assert.deepEqual(ordinary.unlocks, fresh);
});

test("Classic and Grimoire Dailies preserve each other and an active campaign across reloads", () => {
  const storage = memory();
  const store = createStore(storage);
  const campaign = game.newRun(undefined, "arcane", {unlocked:fresh});
  game.startBlind(campaign);
  game.discard(campaign, [campaign.hand[0].id]);
  store.saveRun(campaign);
  const before = store.getRun();
  const career = store.getProgress();
  const classic = daily("2026-12-13", false);
  const grim = daily("2026-12-13", true);
  for (const run of [classic, grim]) {
    game.startBlind(run);
    game.discard(run, [run.hand[0].id]);
    store.saveRun(run);
    const restored = game.restore(createStore(storage).getSideRun(run.sideSlot));
    assert.deepEqual(restored.hand, run.hand);
    assert.deepEqual(restored.draw, run.draw);
    assert.equal(restored.rng, run.rng);
    assert.deepEqual(restored.unlocks, run.unlocks);
    restored.target = 1;
    game.play(restored, [restored.hand[0].id]);
    game.cashOut(restored);
    assert.ok(store.saveRun(restored));
    const reopened = game.restore(createStore(storage).getSideRun(run.sideSlot));
    assert.equal(reopened.phase, "shop");
    assert.deepEqual(reopened.offers, restored.offers);
    assert.deepEqual(reopened.unlocks, restored.unlocks);
    assert.ok(game.buy(reopened, reopened.offers.indexOf("familiar_egg")));
    assert.ok(game.buy(restored, restored.offers.indexOf("familiar_egg")));
    assert.deepEqual(reopened.pack, restored.pack);
    store.saveRun(reopened);
  }
  const reloaded = createStore(storage);
  assert.deepEqual(reloaded.getRun(), before);
  assert.deepEqual(reloaded.getProgress(), career);
  assert.equal(reloaded.getSideRun("daily").runId, classic.runId);
  assert.equal(reloaded.getSideRun("grimoire-daily").runId, grim.runId);
  const retry = daily(classic.dailyKey, false);
  reloaded.saveRun(retry);
  assert.equal(reloaded.getSideRun("daily").runId, retry.runId);
  assert.equal(reloaded.getSideRun("grimoire-daily").runId, grim.runId);
  reloaded.saveRun(game.restore(reloaded.getRun()));
  assert.equal(reloaded.getProgress().stats.runsAbandoned, 0);
  assert.equal(reloaded.getProgress().stats.runsStarted, 1);
});

test("older single-slot Dailies remain resumable when a new campaign is started", () => {
  const storage = memory();
  createStore(storage);
  const key = "card-wizard.profiles.1";
  const old = JSON.parse(storage.getItem(key));
  const run = daily("2026-12-13", true);
  game.startBlind(run);
  delete run.sideSlot;
  run.unlocks = fresh;
  old.profiles[0].run = run;
  old.profiles[0].tracking = {id:run.runId, practice:true, finished:false};
  storage.setItem(key, JSON.stringify(old));
  const store = createStore(storage);
  assert.equal(store.getRun(), null);
  const campaign = game.newRun();
  assert.ok(store.saveRun(campaign));
  const loaded = createStore(storage);
  const recovered = game.restore(loaded.getSideRun("grimoire-daily"));
  assert.equal(recovered.runId, run.runId);
  assert.equal(recovered.sideSlot, "grimoire-daily");
  assert.deepEqual(recovered.hand, run.hand);
  assert.deepEqual(recovered.unlocks.familiars, veteran.familiars);
  assert.equal(loaded.getRun().runId, campaign.runId);
  assert.equal(loaded.getProgress().stats.runsAbandoned, 0);
});

test("each profile owns separate saves and Daily records, including the original profile's streak", () => {
  const storage = memory();
  const store = createStore(storage);
  const first = store.current().id;
  const date = "2026-12-13";
  const run = daily(date, false);
  store.saveRun(run);
  CWDaily.recordDailyRun({...run, phase:"lost"}, date, storage);
  const second = store.createProfile("Moon").id;
  assert.equal(store.getSideRun("daily"), null);
  const tracker = CWDaily.createTracker(storage, second);
  assert.equal(tracker.getDailyStatus(date).attempts, 0);
  const other = daily(date, true);
  tracker.recordDailyRun({...other, phase:"won", victory:true}, date);
  store.saveRun(other);
  assert.equal(tracker.getDailyStatus(date).grimoireWon, true);
  store.switchProfile(first);
  const status = CWDaily.createTracker(storage, first).getDailyStatus(date);
  assert.equal(status.attempts, 1);
  assert.equal(status.currentStreak, 1);
  assert.equal(status.grimoireCompleted, false);
  assert.equal(store.getSideRun("daily").runId, run.runId);
  assert.equal(store.getSideRun("grimoire-daily"), null);
});

test("a side run stays separate even when local persistence is unavailable", () => {
  const store = createStore(null);
  const campaign = game.newRun();
  store.saveRun(campaign);
  const side = game.newRun("WEEKLY", "arcane", {sideSlot:"weekly"});
  assert.equal(store.saveRun(side), false);
  assert.equal(store.getSideRun("weekly").runId, side.runId);
  assert.equal(store.getRun().runId, campaign.runId);
  assert.equal(store.getProgress().stats.runsAbandoned, 0);
  assert.equal(store.saveRun({...side, sideSlot:"__proto__"}), false);
  assert.equal(store.getSideRun("__proto__"), null);
});
