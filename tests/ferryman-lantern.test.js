const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../engine.js");

function shop(...packs) {
  const run = game.newRun("lantern-run");
  run.phase = "shop";
  run.ferryman = {upgrade:"smugglers_lantern"};
  run.offers = [...packs];
  run.shopsVisited = 1;
  run.money = 50;
  return run;
}

const families = ["travelers_trunk", "scroll_vault", "star_archive", "familiar_roost", "veil_rift"];
for (const packId of families) {
  test("full purchase of a revealed "+packId+" preserves its choices and normal picks", () => {
    const run = shop(packId);
    const rng = run.rng;
    const choices = [...game.lanternPack(run,0).choices];
    assert.ok(choices.length >= 2);
    assert.equal(run.rng,rng,"preview is independent of gameplay RNG");
    const saved = game.restore(JSON.parse(JSON.stringify(run)));
    assert.deepEqual(game.lanternPack(saved,0).choices,choices);
    assert.ok(game.buy(saved,0));
    assert.deepEqual(saved.pack.choices,choices);
    assert.equal(saved.pack.remaining,2);
    assert.equal(Boolean(saved.pack.hand.length),["spell","spectral"].includes(saved.pack.pool));
    assert.equal(saved.stats.packsOpened,1);
    assert.equal(saved.ferryman.lantern.spent,false);
  });
}

test("a single-card sale rounds up, stores the exact card, consumes its pack and survives reloads", () => {
  for (const id of families) {
    const run = shop(id,"travelers_pack");
    const {choices,cost} = game.lanternPack(run,0);
    const selected = game.item(choices[1]);
    const oldDeck = run.deck.length;
    assert.equal(cost,Math.ceil(game.price(run,id)/2));
    run.money = cost;
    assert.ok(game.buyLanternCard(run,0,1));
    assert.equal(run.money,0);
    assert.equal(run.pack,null);
    assert.equal(run.offers[0],null);
    if (selected.kind === "card") {
      assert.equal(run.deck.length,oldDeck+1);
      const card = run.deck.at(-1);
      for (const field of ["suit","rank","enhancement","edition","seal"]) assert.equal(card[field] ?? null,selected[field] ?? null);
    } else {
      const inventory = selected.kind === "familiar" ? run.familiars : run.consumables;
      assert.equal(inventory.at(-1),selected.id);
    }
    assert.equal(run.stats.purchases,1);
    assert.ok(!game.buyLanternCard(run,0,1),"cannot buy from a washed-away pack");
    const saved = game.restore(JSON.parse(JSON.stringify(run)));
    saved.money = 50;
    assert.ok(game.reroll(saved));
    saved.offers = [null,"travelers_pack"];
    assert.ok(!game.buyLanternCard(saved,1,0),"reroll and reload do not reset the single-card purchase");
    assert.ok(game.buy(saved,1),"unused packs remain available at full price");
    game.closePack(saved);
    saved.shopsVisited++;
    saved.offers = ["travelers_pack"];
    assert.ok(game.buyLanternCard(saved,0,0),"the next visit grants a new single-card purchase");
  }
});

test("purchase checks the effective pack price and slot capacity without consuming the offer", () => {
  const run = shop("scroll_case","familiar_egg");
  run.catSale = true;
  run.money = 0;
  assert.equal(game.lanternPack(run,0).cost,1);
  assert.ok(!game.buyLanternCard(run,0,0));
  run.money = 10;
  run.consumables = ["ascend","red_ink"];
  assert.ok(!game.buyLanternCard(run,0,0));
  run.rules.familiarCap = 0;
  const regular = game.lanternPack(run,1).choices.findIndex(ref=>game.item(ref).edition !== "negative");
  assert.ok(regular >= 0);
  assert.ok(!game.buyLanternCard(run,1,regular));
  assert.equal(run.ferryman.lantern.spent,false);
  assert.deepEqual(run.offers,["scroll_case","familiar_egg"]);
  assert.equal(run.money,10);
  run.consumables = [];
  assert.ok(game.buyLanternCard(run,0,0));
  assert.equal(run.money,9);
});

test("a voucher bought after revealing adds a choice without replacing the displayed ones", () => {
  const run = shop("scroll_case","loose_wrapping");
  const first = [...game.lanternPack(run,0).choices];
  assert.ok(game.buy(run,1));
  const expanded = game.lanternPack(run,0).choices;
  assert.deepEqual(expanded.slice(0,first.length),first);
  assert.equal(expanded.length,first.length+1);
  assert.equal(new Set(expanded).size,expanded.length);
  assert.ok(game.buy(run,0));
  assert.deepEqual(run.pack.choices,expanded);
});

test("other upgrades cannot reveal packs or buy individual cards", () => {
  const run = shop("travelers_pack");
  run.ferryman.upgrade = "borrowed_tomorrows";
  assert.equal(game.lanternPack(run,0),null);
  assert.ok(!game.buyLanternCard(run,0,0));
  assert.ok(game.buy(run,0));
  assert.equal(run.pack.choices.length,3);
});
