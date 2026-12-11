const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../engine.js");

function setup(upgrade, codes, familiars = []) {
  const run = game.newRun("crossing");
  run.ferryman = {upgrade};
  run.familiars = familiars;
  game.startBlind(run);
  const ranks = {J:11,Q:12,K:13,A:14};
  run.hand = codes.split(" ").map((code,index)=>({
    id:"fixture"+index,
    rank:ranks[code.slice(0,-1)] || Number(code.slice(0,-1)),
    suit:code.at(-1)
  }));
  run.deck = [...run.deck,...run.hand];
  run.draw = run.deck.filter(card=>!run.hand.includes(card));
  run.target = 1e9;
  return run;
}
const first = (run,n) => run.hand.slice(0,n).map(c=>c.id);
const save = run => game.restore(JSON.parse(JSON.stringify(run)));

test("Hollow Crown compresses only ranks gone from the entire deck, including consecutive gaps", () => {
  const run = setup("hollow_crown","5H 6D 7C 10H JS");
  run.deck = run.deck.filter(c=>c.rank !== 8);
  assert.equal(game.preview(run,first(run,5)).name,"High Card");
  run.deck = run.deck.filter(c=>c.rank !== 9);
  assert.equal(game.preview(run,first(run,5)).name,"Straight");
  run.deck.push({id:"nine",rank:9,suit:"D"});
  assert.equal(game.preview(run,first(run,5)).name,"High Card");
});

test("Painted River preserves the first played card and evaluates the best five of six", () => {
  const run = setup("painted_river","7H 3C 6D 8C 9S 10H AH");
  const river = run.hand[0].id;
  const straight = first(run,7).slice(2);
  game.play(run,first(run,2));
  assert.equal(run.ferryman.riverId,river);
  assert.ok(!run.discardPile.some(c=>c.id === river));
  assert.ok(!run.hand.some(c=>c.id === river));
  const restored = save(run);
  const result = game.play(restored,straight);
  assert.equal(result.name,"Straight");
  assert.ok(result.scoring.includes(river));
  assert.equal(result.scoring.length,5);
  assert.equal(restored.ferryman.riverId,river);
  restored.phase = "select";
  game.startBlind(restored);
  assert.equal(restored.ferryman.riverId,undefined);
});

test("Double Exposure scores a Full House and its trips at their own levels, using one hand", () => {
  const run = setup("double_exposure","4H 4S 4D 7H 7S");
  run.levels["Three of a Kind"] = 2;
  const ids = first(run,5);
  const snap = JSON.stringify(run);
  const preview = game.preview(run,ids);
  assert.equal(JSON.stringify(run),snap);
  assert.equal(preview.primaryTotal,(40 + 12 + 14)*4);
  assert.deepEqual(preview.secondary,{name:"Three of a Kind",chips:62,mult:5,total:310});
  const result = game.play(run,ids);
  assert.equal(result.total,preview.primaryTotal + 310);
  assert.equal(run.score,result.total);
  assert.equal(run.stats.handsPlayed,1);
  assert.deepEqual(run.handCounts,{"Full House":1});
  assert.equal(game.preview(run,first(run,2)).secondary,undefined);
});

test("Double Exposure reuses the five cards of a Straight Flush as a Flush", () => {
  const run = setup("double_exposure","4H 5H 6H 7H 8H");
  assert.equal(game.preview(run,first(run,5)).secondary.name,"Flush");
  assert.equal(game.preview(run,first(run,1)).secondary,undefined);
});

test("Double Exposure applies one hand's growth and each scoring pass's own contained pairs", () => {
  const run = setup("double_exposure","4H 4S 4D 7H 7S",["candle_wisp","willow_cricket"]);
  const result = game.play(run,first(run,5));
  assert.equal(result.mult,4 + 10 + 1,"the Full House qualifies for Two Pair");
  assert.equal(result.secondary.mult,3 + 1,"the three scoring fours contain only one Pair");
  assert.equal(run.jokerMemory.willow_cricket.bonus,1);
  assert.equal(run.playedCount,1);
});

test("Painted River respects five played cards for the Lock and tracks the river card as played once", () => {
  const run = setup("painted_river","KS 2C 3D 4H 5C 9D JS");
  run.seeded = false;
  run.blind = 2;
  run.bossId = "lock";
  // An opening play can be blocked and still leave its first card on the river.
  game.play(run,first(run,1));
  assert.equal(game.preview(run,first(run,4)).blocked,true);
  assert.match(game.selectionWarning(run,first(run,4)),/exactly 5/);
  const result = game.play(run,first(run,5));
  assert.ok(!result.blocked);
  assert.equal(result.name,"High Card");
  assert.deepEqual(result.scoring,[run.ferryman.riverId]);
  assert.equal(run.familiarProgress.faces,1);
  assert.equal(Object.keys(run.familiarProgress.playedCards).length,6);
});

test("Witchlight Wick skips one hand then triggers its chosen Familiar three times", () => {
  const run = setup("witchlight_wick","2H 2C KS KC 4H",["merlin"]);
  assert.deepEqual(game.wickChoices(run),["merlin"]);
  assert.equal(game.snuffWick(run,"merlin"),true);
  assert.equal(game.snuffWick(run,"merlin"),false);
  assert.equal(game.preview(run,first(run,2)).mult,2);
  game.play(run,first(run,2));
  const restored = save(run);
  assert.equal(restored.ferryman.wickStage,"lit");
  assert.equal(game.preview(restored,first(restored,2)).mult,14);
  assert.equal(game.play(restored,first(restored,2)).mult,14);
  assert.equal(restored.ferryman.wickStage,"spent");
  assert.equal(game.preview(restored,first(restored,1)).mult,5);
});

test("The Fifth Reflection counts played kickers but retriggers only a scoring card", () => {
  const run = setup("fifth_reflection","7S 7H 2D 4C");
  const ids = first(run,4);
  run.hand[1].seal = "gold";
  assert.deepEqual(game.reflectionChoices(run,ids),ids.slice(0,2));
  assert.equal(game.reflectCard(run,ids,ids[2]),false);
  assert.equal(game.reflectCard(run,ids,ids[1]),true);
  const result = game.play(run,ids);
  assert.equal(result.chips,10 + 7*3);
  assert.equal(result.money,6);
  assert.equal(run.ferryman.reflectionId,undefined);
  const wild = setup("fifth_reflection","7S 7H 2D 4D");
  assert.deepEqual(game.reflectionChoices(wild,first(wild,4)),[]);
  wild.hand[3].enhancement = "wild";
  assert.deepEqual(game.reflectionChoices(wild,first(wild,4)),first(wild,2));
});

test("The Uncut Gem awards the called opening type before scoring and never awards a preview", () => {
  const run = setup("uncut_gem","7S 7H 3D 4C");
  assert.equal(game.callGem(run,"Pair"),true);
  assert.equal(game.callGem(run,"bogus"),false);
  const ids = first(run,2);
  const view = game.preview(run,ids);
  assert.equal(view.level,2);
  assert.equal(view.baseChips,25);
  assert.equal(run.levels.Pair,1);
  assert.equal(game.play(run,ids).total,(25+14)*3);
  assert.equal(run.levels.Pair,2);
  assert.equal(game.callGem(run,"High Card"),false);
  const next = setup("uncut_gem","7S 7H 3D 4C");
  game.discard(next,first(next,1));
  assert.equal(game.callGem(next,"Pair"),false);
});
