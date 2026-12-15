const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine');
const {splitVariant} = require('../market');

function enterShop(run) {
  run.phase = 'payout';
  run.payout = {total:0};
  assert.ok(game.cashOut(run));
}

function shop(seed, extra = {}) {
  const run = Object.assign(game.newRun(seed), {money:5000}, extra);
  enterShop(run);
  return run;
}

const stock = run => run.offers.slice(0, run.shopOfferCount).map(ref => {
  const def = game.item(ref);
  return def?.kind === 'card' ? def.name : splitVariant(ref).id;
});
const resume = run => game.restore(JSON.parse(JSON.stringify(run)));

function checkFresh(run, seen) {
  for (const id of stock(run)) {
    assert.ok(id, 'expected a stocked slot');
    assert.ok(!seen.has(id), 'repeated ' + id);
    seen.add(id);
  }
}

test('free and paid rerolls remember all earlier shelves across saves and leave packs and vouchers alone', () => {
  const run = shop('MIXED-STOCK', {
    vouchers:['counter_extension','night_bazaar','ghost_routes','open_crate','refraction_lens']
  });
  const fixed = run.offers.slice(run.shopOfferCount);
  const seen = new Set();
  checkFresh(run, seen);
  run.freeReroll = 1;
  for (let i = 0; i < 15; i++) {
    const restored = resume(run);
    const balance = run.money;
    const price = game.rerollPrice(run);
    assert.ok(game.reroll(run));
    assert.ok(game.reroll(restored));
    assert.equal(run.money, balance - price);
    assert.deepEqual(restored.offers, run.offers);
    assert.equal(restored.rng, run.rng);
    assert.deepEqual(run.offers.slice(run.shopOfferCount), fixed);
    checkFresh(run, seen);
  }
});

test('a bought and sold familiar cannot reroll under another edition', () => {
  // Without protection this seed offers Negative Shopbell Sprite, then its plain version.
  const run = shop('STOCK-43', {vouchers:['refraction_lens','lamplight']});
  const first = splitVariant(run.offers[0]);
  assert.ok(first.edition);
  assert.ok(game.buy(run, 0));
  assert.ok(game.sell(run, 0));
  const restored = resume(run);
  assert.ok(game.reroll(restored));
  assert.ok(!stock(restored).includes(first.id));
});

test('loading an older save protects the offers already visible in its shop', () => {
  const legacy = game.newRun('SAVED-SHELF');
  Object.assign(legacy, {phase:'shop', money:50, shopsVisited:1});
  legacy.rules.noSpells = true;
  // Give the old save the exact stock its next random roll would otherwise produce.
  const control = structuredClone(legacy);
  assert.ok(game.reroll(control));
  legacy.offers = stock(control).map(id => id + '~foil');
  const run = resume(legacy);
  const seen = new Set(stock(run));
  assert.ok(game.reroll(run));
  checkFresh(run, seen);
});

test('specialty counters remember the actual stock displayed after each restock', () => {
  for (const seed of ['theme0','theme13','theme47']) {
    const run = shop(seed, {shopsVisited:4});
    assert.ok(run.marketNight);
    const seen = new Set();
    checkFresh(run, seen);
    for (let i = 0; i < 7; i++) {
      assert.ok(game.reroll(run));
      checkFresh(run, seen);
    }
  }
});

test('entering a blind lets the next shop offer previously seen familiars again', () => {
  // This seed naturally offers Sorrel Finch in both shops.
  const run = shop('RESET-30');
  const index = stock(run).indexOf('sorrel_finch');
  assert.ok(game.buy(run, index));
  assert.ok(game.sell(run, 0));
  assert.ok(game.leaveShop(run));
  assert.ok(game.startBlind(run));
  enterShop(run);
  assert.ok(stock(run).includes('sorrel_finch'));
});

test('Riddle Fox can offer an owned familiar once, and an exhausted shop takes no money or free roll', () => {
  const run = shop('SELL-OUT', {
    familiars:['riddle_fox','merlin'],
    vouchers:['counter_extension','night_bazaar','open_crate']
  });
  const seen = new Set();
  do {
    for (const id of stock(run).filter(Boolean)) {
      assert.ok(!seen.has(id), 'repeated ' + id);
      seen.add(id);
    }
    const before = structuredClone(run);
    const canRoll = game.canReroll(run);
    assert.deepEqual(run, before);
    if (!canRoll) break;
    assert.ok(game.reroll(run));
  } while (true);
  assert.ok(seen.has('merlin'));
  assert.ok(seen.has('Stone Card'));
  assert.equal([...seen].filter(id => id.includes(' of ')).length, 52);
  assert.ok(game.affordable(run, game.rerollPrice(run)));
  for (const free of [0,1]) {
    run.freeReroll = free;
    const before = structuredClone(run);
    assert.equal(game.canReroll(run), false);
    assert.equal(game.reroll(run), false);
    assert.deepEqual(run, before);
  }
});
