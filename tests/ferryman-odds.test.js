const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../engine.js");
const matrix = require("../deck-matrix.js");

function blind(upgrade, handRanks, drawRanks, tableRanks = []) {
  const run = game.newRun("ferry-odds");
  const suits = ["S","H","C","D"];
  const cards = [...handRanks,...drawRanks,...tableRanks].map((rank,i) => ({id:"r"+i,rank,suit:suits[i%4]}));
  run.phase = "play";
  run.ferryman = {upgrade};
  run.hand = cards.slice(0,handRanks.length);
  run.draw = cards.slice(handRanks.length,handRanks.length+drawRanks.length);
  run.deck = cards;
  return run;
}
const outs = (run,kind) => matrix.computeOdds(run,run.hand.map(c=>c.id)).outs.find(out=>out.kind===kind);

test("Flush completion counts both required cards, including an IOU inside the five draws",()=>{
  const run=game.newRun("CW-AUDIT-0");
  game.startBlind(run);
  const ids=run.hand.filter(c=>c.suit==="C" && [3,7,14].includes(c.rank)).map(c=>c.id);
  const flush=()=>matrix.computeOdds(run,ids).outs.find(o=>o.kind==="flush");
  assert.equal(flush().needed,2);
  assert.equal(flush().pct1,0);
  assert.equal(flush().pct5,31.7);
  assert.match(flush().label,/need 2/);
  run.ferryman={upgrade:"borrowed_tomorrows",iouIndex:run.draw.length-3};
  assert.ok(Math.abs(flush().prob5 - (1 - (46376 + 10*5984)/135751)) < 1e-12);
});

test("short piles, either side of certainty, and no replacement",()=>{
  assert.equal(matrix.hypergeoAtLeast(3,2,5,2),1);
  assert.equal(matrix.hypergeoAtLeast(3,1,5,2),0);
  assert.equal(matrix.hypergeoAtLeast(4,2,3,2),0.5);
  assert.equal(matrix.hypergeoAtLeast(0,0,0,1),0);
});

test("Hollow Crown outs combine one free skip, absent ranks and four-card Straight rules", () => {
  const run = blind("hollow_crown",[5,6,7,9],[4,10,12],[11]);
  assert.deepEqual(outs(run,"straight").neededRanks,[4,10,11]);
  assert.equal(outs(run,"straight").outs,2);
  run.hand.pop();
  run.familiars = ["lattice_toad"];
  assert.deepEqual(outs(run,"straight").neededRanks,[4,9,10]);
  assert.equal(outs(run,"straight").outs,2);
});

test("Hollow Crown can draw into a Straight across a rank still in the draw pile", () => {
  const run = blind("hollow_crown",[9,10,11,13],[8,12,14]);
  assert.deepEqual(outs(run,"straight").neededRanks,[8,12,14]);
  assert.equal(outs(run,"straight").pct1,100);
});

test("a Painted River card contributes to Straight outs and has its own location", () => {
  const run = blind("painted_river",[5,6,7],[4,9,9,14],[8]);
  run.ferryman.riverId = run.deck.at(-1).id;
  const straight = outs(run,"straight");
  assert.deepEqual(straight.neededRanks,[4,9]);
  assert.equal(straight.outs,3);
  assert.equal(straight.pct1,75);
  assert.match(matrix.render(run),/1 on the Painted River/);
  delete run.ferryman.riverId;
  assert.equal(outs(run,"straight"),undefined);
});

test("an IOU takes exactly its reserved draw slot for both one- and five-draw odds", () => {
  const run = blind("borrowed_tomorrows",[13,13],[13,2,3,4,5,6]);
  run.ferryman.iouIndex = run.draw.length;
  const odds = matrix.computeOdds(run);
  assert.equal(odds.iouDraw,1);
  assert.equal(odds.face.pct,0);
  assert.equal(odds.suits.C.pct,0);
  assert.equal(outs(run,"trips").pct1,0);
  assert.equal(outs(run,"trips").pct5,66.7);
  run.ferryman.iouIndex--;
  assert.equal(outs(run,"trips").pct1,16.7);
  assert.equal(outs(run,"trips").pct5,66.7);
  run.ferryman.iouIndex = 0;
  assert.equal(outs(run,"trips").pct5,83.3);
  delete run.ferryman.iouIndex;
  run.ferryman.iouHeld = true;
  assert.equal(outs(run,"trips").pct5,83.3);
});
