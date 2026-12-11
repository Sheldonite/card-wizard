const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../engine.js");
const hud = require("../tactical-hud.js");

function blind(upgrade, index = 0) {
  const run = game.newRun("LANTERN-CROSSING");
  run.ferryman = {upgrade};
  run.blind = index;
  run.bossDisabled = true;
  run.familiars = [];
  game.startBlind(run);
  run.target = 1e7;
  return run;
}
const restore = run => game.restore(JSON.parse(JSON.stringify(run)));
const ids = (run,n) => run.hand.slice(0,n).map(c=>c.id);

test("borrowing the third card replaces its exact draw position with a discardable IOU", () => {
  let run = blind("borrowed_tomorrows");
  const size = game.handSize(run), initialDeck = run.deck.length;
  const top = game.borrowChoices(run);
  assert.deepEqual(top,run.draw.slice(-3).reverse());
  assert.equal(game.borrowTomorrow(run,run.draw[0].id),false);
  game.borrowTomorrow(run,top[2].id);
  assert.equal(run.hand.length,size+1);
  assert.equal(game.borrowTomorrow(run,top[0].id),false);
  run = restore(run);
  game.play(run,ids(run,3));
  assert.deepEqual(run.hand.slice(-2),top.slice(0,2));
  assert.equal(run.ferryman.iouHeld,undefined);
  game.play(run,ids(run,1));
  assert.equal(run.ferryman.iouHeld,true);
  assert.equal(run.hand.length,size-1);
  run = restore(run);
  const before = JSON.stringify(run);
  assert.equal(game.play(run,[game.IOU]),null);
  assert.equal(game.preview(run,[game.IOU]),null);
  assert.equal(game.discard(run,[game.IOU,game.IOU]),false);
  assert.equal(JSON.stringify(run),before);
  const discards = run.discards;
  assert.equal(game.discard(run,[game.IOU,...ids(run,1)]),true);
  assert.equal(run.discards,discards-1);
  assert.equal(run.ferryman.iouHeld,undefined);
  assert.equal(run.hand.length,size);
  assert.equal(run.deck.length,initialDeck);
  assert.ok(!run.discardPile.some(card=>card.id===game.IOU));
  assert.equal(game.borrowChoices(run).length,0);
  run.phase="select";
  game.startBlind(run);
  assert.equal(game.borrowChoices(run).length,3);
});

test("an IOU can be the last draw, and discarded on its own", () => {
  const run=blind("borrowed_tomorrows");
  run.draw=run.draw.slice(-1);
  assert.equal(game.borrowTomorrow(run,run.draw[0].id),true);
  game.play(run,ids(run,2));
  assert.equal(run.ferryman.iouHeld,true);
  assert.equal(game.discard(run,[game.IOU]),true);
  assert.equal(run.ferryman.iouHeld,undefined);
  assert.equal(run.phase,"play");
});

test("Undertow survives shopping, skipping and restoring, caps on the actual next blind, and is consumed", () => {
  const run = blind("gleaming_undertow");
  run.target = 1;
  run.levels["High Card"]=100;
  const played=game.play(run,ids(run,1));
  assert.equal(run.ferryman.undertow,Math.floor((played.total-1)/2));
  game.cashOut(run);
  game.leaveShop(run);
  game.skipBlind(run);
  const resumed=restore(run);
  game.startBlind(resumed);
  assert.equal(resumed.score,Math.floor(resumed.target/4));
  assert.equal(resumed.ferryman.undertow,0);
  assert.equal(restore(resumed).score,resumed.score);
  const later=blind("gleaming_undertow");
  later.phase="select";
  later.ferryman.undertow=19;
  game.startBlind(later);
  assert.equal(later.score,19);
});

test("Charon takes a held card before the refill and offers exactly one final hand per boss", () => {
  const run=blind("charons_obol",2);
  run.hands=1;
  const size=run.hand.length, deckSize=run.deck.length, pile=run.draw.map(c=>c.id);
  game.play(run,ids(run,2));
  assert.equal(run.phase,"obol");
  assert.equal(run.hand.length,size-2);
  assert.deepEqual(run.draw.map(c=>c.id),pile);
  const resumed=restore(run);
  assert.equal(game.redeemObol(resumed,pile[0]),false);
  const fare=resumed.hand[0].id;
  assert.equal(game.redeemObol(resumed,fare),true);
  assert.equal(resumed.phase,"play");
  assert.equal(resumed.hand.length,size);
  assert.equal(resumed.hands,1);
  assert.equal(resumed.deck.length,deckSize-1);
  assert.ok(!resumed.deck.some(c=>c.id===fare));
  assert.equal(game.redeemObol(resumed,resumed.hand[0].id),false);
  game.play(resumed,ids(resumed,1));
  assert.equal(resumed.phase,"lost");
  assert.equal(game.declineObol(run),true);
  assert.equal(run.phase,"lost");
  assert.equal(run.deck.length,deckSize);
  const small=blind("charons_obol");
  small.hands=1;
  game.play(small,ids(small,1));
  assert.equal(small.phase,"lost");
});

test("winning on the Obol hand pays out and the coin can be used on a later boss", () => {
  const s=blind("charons_obol",2);
  s.hands=1;
  game.play(s,ids(s,1));
  game.redeemObol(s,s.hand[0].id);
  s.target=s.score+1;
  game.play(s,ids(s,1));
  assert.equal(s.phase,"payout");
  game.cashOut(s);
  game.leaveShop(s);
  s.blind=2;
  game.startBlind(s);
  assert.equal(s.ferryman.obolSpent,undefined);
});

test("the ledger shows both contributing scores for Double Exposure", () => {
  const s=blind("double_exposure");
  s.hand=s.deck.filter(card=>card.rank===7).slice(0,2);
  game.play(s,ids(s,2));
  const ledger=hud.renderScoreLedger(s);
  assert.ok(ledger.includes("Pair "+s.lastScore.primaryTotal));
  assert.ok(ledger.includes("High Card "+s.lastScore.secondary.total));
});
