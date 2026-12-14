const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine');
const records = require('../chronicle');
const {createStore} = require('../progression');

function memory() {
  const data = new Map();
  return {setItem:(key,value)=>data.set(key,value), getItem:key=>data.get(key) ?? null};
}
test('score attribution groups repeated triggers, excludes base and respects running modifiers',()=>{
  const result = {steps:[
    {chips:10,mult:2}, {chips:20,mult:2,familiarId:'owl~1'},
    {chips:30,mult:2}, {chips:30,mult:4,familiarId:'owl~2'},
    {chips:30,mult:3,familiarId:'moon'}
  ]};
  assert.deepEqual(records.contributions(result),[
    {id:'owl',points:80,triggers:2},{id:'moon',points:0,triggers:1}
  ]);
});

test('a committed one-hand win counts exactly once across repeated saves and reloads',()=>{
  const storage=memory(), store=createStore(storage), run=game.newRun();
  run.blind=2;
  game.startBlind(run);
  run.target=1;
  store.saveRun(run);
  assert.equal(run.startingRecords.bestScore,0);
  const ids=run.hand.slice(0,5).map(c=>c.id);
  game.preview(run,ids);
  assert.equal(run.chronicle,undefined);
  const result=game.play(run,ids);
  assert.equal(run.phase,'payout');
  store.saveRun(run);
  store.saveRun(run);
  const restored=createStore(storage);
  restored.saveRun(game.restore(restored.getRun()));
  const book=restored.getProgress().chronicle;
  assert.deepEqual(book.bosses[run.bossId],{faced:1,clears:1,perfect:1,best:result.total});
  assert.deepEqual(book.hands[result.name],{played:1,best:result.total});
  assert.equal(book.decks[run.deckId].clears,1);
  assert.equal(restored.getRun().startingRecords.bestScore,0);
  const second=game.newRun();
  restored.saveRun(second);
  assert.equal(second.startingRecords.bestScore,result.total);
});

test('practice, scheduled challenges and seeds cannot grant career credit',()=>{
  for (const flags of [{seeded:true},{sideSlot:'weekly'},{dailyKey:'2026-11-11'},{playtest:'example'}]) {
    const profile={};
    records.track(profile,{},flags);
    assert.equal(profile.chronicle,undefined);
  }
});

test('a pre-Journal mid-boss save can finish with a valid non-perfect record',()=>{
  const store=createStore(memory()), run=game.newRun('LEGACY-THORN');
  run.seeded=false;
  Object.assign(run,{blind:2,bossId:'thorn'});
  game.startBlind(run);
  run.target=1e6;
  game.play(run,[run.hand[0].id]);
  delete run.chronicle;
  store.saveRun(run);
  const resumed=game.restore(store.getRun());
  resumed.target=resumed.score+1;
  game.play(resumed,resumed.hand.filter(c=>c.suit!=='C').slice(0,5).map(c=>c.id));
  assert.equal(resumed.phase,'payout');
  store.saveRun(resumed);
  store.saveRun(resumed);
  assert.deepEqual(store.getProgress().chronicle.bosses.thorn,{faced:1,clears:1,perfect:0,best:resumed.score});
});

test('a loss survives save and restore with the last playable decision and matching RNG',()=>{
  const storage=memory(), store=createStore(storage), run=game.newRun();
  store.saveRun(run);
  game.startBlind(run);
  run.hands=1;
  run.target=1e7;
  const before=structuredClone(run), ids=run.hand.slice(-2).map(c=>c.id);
  const result=game.play(run,ids);
  assert.equal(run.phase,'lost');
  store.saveRun(run);
  const snapshot=game.restore(createStore(storage).getRun()).defeatSnapshot;
  assert.deepEqual(snapshot.hand,before.hand);
  assert.deepEqual(snapshot.draw,before.draw);
  assert.equal(snapshot.rng,before.rng);
  assert.equal(snapshot.phase,'play');
  assert.equal(snapshot.defeatSnapshot,undefined);
  snapshot.playtest='rematch';
  const retry=game.play(snapshot,ids);
  assert.equal(retry.total,result.total);
  assert.equal(snapshot.defeatSnapshot,undefined);
  assert.equal(store.getRun().phase,'lost');
});
