const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../engine.js");
const ferry = require("../ferryman.js");

function enterShop(s) {
  s.phase = "payout";
  s.payout = {total:0};
  assert.equal(game.cashOut(s), true);
}

function landingShop(seed = "FERRY-0") {
  const s = game.newRun(seed);
  s.ante = 2;
  s.blind = 0;
  s.phase = "shop";
  s.shopsVisited = 4;
  return game.restore(s);
}

function visits(seed, expected, skipOptional, challengeId) {
  const s = game.newRun(seed, "arcane", {challengeId});
  const stops = [];
  while (s.phase !== "won") {
    const landing = expected && s.ante === 2 && s.blind === 0;
    assert.equal(ferry.docked(s), landing, "blind selection");
    if (landing) {
      stops.push([...s.ferryman.offers]);
      assert.equal(new Set(s.ferryman.offers).size, 3);
      assert.ok(s.ferryman.offers.every(id => ferry.upgrades[id]));
      const restored = game.restore(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(restored.ferryman, s.ferryman);
      assert.equal(restored.rng, s.rng);
    }
    if (skipOptional && s.blind < 2) {
      assert.equal(game.skipBlind(s), true);
      if (landing) assert.equal(ferry.docked(s), false);
      continue;
    }
    assert.equal(game.startBlind(s), true);
    assert.equal(ferry.docked(s), landing, "at the table");
    enterShop(s);
    if (s.phase === "won") break;
    assert.equal(ferry.docked(s), landing, "at the market");
    if (s.ante === 2 && s.blind === 0) {
      if (landing) assert.deepEqual(s.ferryman.offers, stops[0]);
      const restored = game.restore(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(restored.ferryman, s.ferryman);
      assert.equal(restored.rng, s.rng);
      assert.equal(ferry.docked(restored), landing);
    }
    assert.equal(game.leaveShop(s), true);
  }
  if (game.endless(s)) assert.equal(ferry.docked(s), false);
  return stops;
}

test("the Ferryman visits about one in ten seeds and offers all upgrades across runs", () => {
  const offers = new Set();
  let count = 0;
  for (let i = 0; i < 2000; i++) {
    const s = landingShop("FERRY-" + i);
    if (!ferry.docked(s)) continue;
    count++;
    for (const id of s.ferryman.offers) offers.add(id);
  }
  assert.ok(count >= 160 && count <= 240, String(count));
  assert.equal(offers.size, 10);
});

test("the seeded visit or absence persists through Ante 2 Small Blind, skips and restores", () => {
  const short = Object.keys(game.CHALLENGES).find(id => game.CHALLENGES[id].rules?.anteLimit === 5);
  assert.ok(short);
  for (const [seed, expected] of [["FERRY-0", true], ["FERRY-2", false]]) {
    const stops = visits(seed, expected, false);
    assert.equal(stops.length, Number(expected));
    assert.deepEqual(visits(seed, expected, false), stops);
    assert.deepEqual(visits(seed, expected, true, short), stops);
  }
});

test("legacy saves honor an existing market visit without creating another later", () => {
  const s = game.newRun("OLD-RIVER");
  s.phase = "shop";
  s.ante = 1;
  s.blind = 2;
  s.shopsVisited = 3;
  s.ferryman = {dockedShop:3, offers:["painted_river","uncut_gem","witchlight_wick"]};
  game.restore(s);
  assert.equal(ferry.docked(s), true);
  const original = JSON.stringify(s.ferryman);
  s.money = 100;
  assert.equal(game.reroll(s), true);
  assert.equal(JSON.stringify(s.ferryman), original);
  assert.equal(game.leaveShop(s), true);
  assert.equal(s.ante, 2);
  assert.equal(ferry.docked(s), false);
  enterShop(s);
  assert.equal(ferry.docked(s), false);
  assert.equal(JSON.stringify(s.ferryman), original);

  const past = game.newRun("PAST-CROSSING");
  past.phase = "shop";
  past.ante = 3;
  game.restore(past);
  assert.equal(ferry.docked(past), false);
  const owned = game.newRun("PRIOR-PURCHASE");
  owned.ante = 2;
  owned.ferryman = {upgrade:"fifth_reflection"};
  game.restore(owned);
  assert.deepEqual(owned.ferryman, {upgrade:"fifth_reflection"});
});

test("every listed fare accepts exactly its required cards and rejects duplicates, missing cards and kickers", () => {
  const examples = {
    "Four of a Kind":["c1","c14","c27","c40"], "Two Pair":["c1","c14","c2","c15"],
    Flush:["c1","c3","c4","c7","c9"], Pair:["c1","c14"],
    "Full House":["c1","c14","c27","c2","c15"], "Three of a Kind":["c1","c14","c27"],
    Straight:["c13","c1","c15","c3","c4"]
  };
  for (const [id, offer] of Object.entries(ferry.upgrades)) {
    const s = landingShop();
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
  const s = landingShop();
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

test("the same fare can be paid before or during the Small Blind and leaves a playable hand", () => {
  for (const duringPlay of [false, true]) {
    const s = game.newRun("FERRY-0");
    s.ante = 2;
    game.restore(s);
    s.ferryman.offers = ["smugglers_lantern","painted_river","uncut_gem"];
    const pair = ["c1","c14"];
    if (duringPlay) {
      game.startBlind(s);
      s.hand = pair.map(id => s.deck.find(c => c.id === id));
      s.draw = [];
      assert.equal(game.buyFerryman(s, "smugglers_lantern", pair), false, "cannot leave the blind unplayable");
      s.draw = s.deck.filter(c => !pair.includes(c.id));
    }
    assert.equal(game.buyFerryman(s, "smugglers_lantern", pair), true);
    if (duringPlay) assert.equal(s.hand.length, game.handSize(s));
    else game.startBlind(s);
    assert.ok(!s.hand.some(c => pair.includes(c.id)));
    enterShop(s);
    assert.equal(game.buyFerryman(s, "uncut_gem", ["c4","c17","c30"]), false);
  }
});

test("shop picker discloses enhanced cards, previews payment, and confirms the chosen hand only once", () => {
  const s = landingShop();
  s.ferryman.offers = ["smugglers_lantern", "hollow_crown", "uncut_gem"];
  s.deck[0].edition = "foil";
  assert.equal((ferry.renderShop(s).match(/data-cw="ferry-choose"/g) || []).length, 3);
  assert.match(ferry.renderShop(s), /art\/ferryman.png/);
  assert.match(ferry.renderShop(s, true), /aria-labelledby="cw-panel-title"/);
  assert.doesNotMatch(ferry.renderShop(s, true), /id="ferry-heading"/);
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
