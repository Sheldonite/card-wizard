const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../engine.js");
const ferry = require("../ferryman.js");

function enterShop(s) {
  s.phase = "payout";
  s.payout = {total:0};
  assert.equal(game.cashOut(s), true);
}

function legacyShop() {
  const s = game.newRun("OLD-RIVER");
  s.ante = s.rules.anteLimit - 1;
  s.blind = 2;
  s.phase = "shop";
  s.shopsVisited = 8;
  return game.restore(s);
}

function visits(seed, skipOptional, challengeId) {
  const s = game.newRun(seed, "arcane", {challengeId});
  const stops = [];
  while (s.phase !== "won") {
    if (skipOptional && s.blind < 2) {
      assert.equal(game.skipBlind(s), true);
      continue;
    }
    enterShop(s);
    if (s.phase === "won") break;
    if (ferry.docked(s)) {
      stops.push({shop:s.shopsVisited, offers:[...s.ferryman.offers]});
      assert.equal(new Set(s.ferryman.offers).size, 3);
      assert.equal(s.ferryman.offers.every(id => ferry.upgrades[id]), true);
      const rng = s.rng;
      const restored = game.restore(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(restored.ferryman, s.ferryman);
      assert.equal(restored.rng, rng);
      assert.equal(ferry.docked(restored), true);
    }
    assert.equal(game.leaveShop(s), true);
    assert.equal(ferry.docked(s), false);
  }
  if (game.endless(s)) assert.equal(ferry.docked(s), false);
  return stops;
}

test("one seeded visit and three stable offers, including skipped shops, short challenges and endless", () => {
  const short = Object.keys(game.CHALLENGES).find(id => game.CHALLENGES[id].rules?.anteLimit === 5);
  assert.ok(short);
  const shops = new Set();
  const offers = new Set();
  for (let i = 0; i < 18; i++) {
    const seed = "FERRY-" + i;
    const [dock, ...later] = visits(seed, false);
    assert.ok(dock);
    assert.deepEqual(later, []);
    assert.deepEqual(visits(seed, false), [dock]);
    assert.equal(visits(seed, true, short).length, 1);
    shops.add(dock.shop);
    for (const id of dock.offers) offers.add(id);
  }
  assert.ok(shops.size > 1);
  assert.equal(offers.size, 10);
});

test("legacy shop saves past the landing receive one visit immediately", () => {
  const s = legacyShop();
  assert.equal(ferry.docked(s), true);
  const original = JSON.stringify(s.ferryman);
  s.money = 100;
  assert.equal(game.reroll(s), true);
  assert.equal(JSON.stringify(s.ferryman), original);
  assert.equal(game.leaveShop(s), true);
  enterShop(s);
  assert.equal(ferry.docked(s), false);
  assert.equal(JSON.stringify(s.ferryman), original);
});

test("every listed fare accepts exactly its required cards and rejects duplicates, missing cards and kickers", () => {
  const examples = {
    "Four of a Kind":["c1","c14","c27","c40"], "Two Pair":["c1","c14","c2","c15"],
    Flush:["c1","c3","c4","c7","c9"], Pair:["c1","c14"],
    "Full House":["c1","c14","c27","c2","c15"], "Three of a Kind":["c1","c14","c27"],
    Straight:["c13","c1","c15","c3","c4"]
  };
  for (const [id, offer] of Object.entries(ferry.upgrades)) {
    const s = legacyShop();
    s.ferryman.offers = [id];
    const fare = examples[offer.fare];
    const before = JSON.stringify(s);
    assert.equal(game.buyFerryman(s, id, [...fare, "c50"]), false);
    assert.equal(game.buyFerryman(s, id, fare.slice(1)), false);
    assert.equal(game.buyFerryman(s, id, ["gone", ...fare.slice(1)]), false);
    assert.equal(game.buyFerryman(s, id, Array(fare.length).fill(fare[0])), false);
    assert.equal(JSON.stringify(s), before);
    assert.equal(game.buyFerryman(s, id, fare), true, offer.name);
    assert.equal(s.ferryman.upgrade, id);
    assert.equal(s.deck.length, 52 - fare.length);
    const bought = JSON.stringify(s);
    assert.equal(game.buyFerryman(s, id, fare), false);
    assert.equal(JSON.stringify(s), bought);
  }
});

test("only docked offers may be paid, using live card properties and whole hands", () => {
  const s = legacyShop();
  s.ferryman.offers = ["painted_river"];
  const flush = ["c1","c2","c3","c4","c19"];
  assert.equal(game.buyFerryman(s, "painted_river", flush), false);
  s.deck.find(c => c.id === "c19").enhancement = "wild";
  s.deck[0].enhancement = "stone";
  assert.equal(game.buyFerryman(s, "painted_river", flush), false);
  delete s.deck[0].enhancement;
  assert.equal(game.buyFerryman(s, "fifth_reflection", ["c1","c2","c3","c4","c5"]), false);
  assert.equal(game.buyFerryman(s, "toString", []), false);
  s.pack = {choices:[]};
  assert.equal(game.buyFerryman(s, "painted_river", flush), false);
  s.pack = null;
  s.hand = s.deck.slice(0, 7);
  s.discardPile = [s.deck[18]];
  const funds = s.money;
  const slots = game.capacity(s);
  assert.equal(game.buyFerryman(s, "painted_river", flush), true);
  for (const zone of ["deck","draw","hand","discardPile"]) assert.equal(s[zone].some(c => flush.includes(c.id)), false);
  assert.equal(s.money, funds);
  assert.equal(s.stats.purchases, 1);
  assert.deepEqual(game.capacity(s), slots);
});

test("shop picker discloses enhanced cards, previews payment, and confirms the chosen hand only once", () => {
  const s = legacyShop();
  s.ferryman.offers = ["smugglers_lantern", "hollow_crown", "uncut_gem"];
  s.deck[0].edition = "foil";
  assert.equal((ferry.renderShop(s).match(/data-cw="ferry-choose"/g) || []).length, 3);
  assert.match(ferry.renderShop(s), /art\/ferryman.png/);
  ferry.handle(s, "ferry-choose", "smugglers_lantern", game);
  ferry.handle(s, "ferry-sort", "suit", game);
  ferry.handle(s, "ferry-card", "c1", game);
  ferry.handle(s, "ferry-card", "c2", game);
  assert.match(ferry.renderShop(s), /These cards do not form the fare/);
  assert.match(ferry.renderShop(s), /aria-label="2 of Spades, foil"/);
  ferry.handle(s, "ferry-pay", "", game);
  assert.equal(s.deck.length, 52);
  ferry.handle(s, "ferry-back", "", game);
  assert.match(ferry.renderShop(s), /data-cw="ferry-choose"/);
  ferry.handle(s, "ferry-choose", "smugglers_lantern", game);
  ferry.handle(s, "ferry-card", "c1", game);
  ferry.handle(s, "ferry-card", "c14", game);
  assert.match(ferry.renderShop(s), /Fare accepted/);
  assert.equal(ferry.handle(s, "ferry-pay", "", game), "bought");
  assert.match(ferry.renderShop(s), /Prismatic upgrade acquired/);
  ferry.handle(s, "ferry-pay", "", game);
  assert.equal(s.deck.length, 50);
  assert.equal(game.restore(JSON.parse(JSON.stringify(s))).ferryman.upgrade, "smugglers_lantern");
});
