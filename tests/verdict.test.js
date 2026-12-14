const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine');
const {createStore} = require('../progression');
const verdict = require('../verdict');
const trials = require('../playtest');
require('../bonds');

test('discarding the last playable card also leaves a recoverable decision',()=>{
  const run=game.newRun();
  game.startBlind(run);
  run.draw=[];
  run.hand=run.hand.slice(0,1);
  const id=run.hand[0].id;
  assert.ok(game.discard(run,[id]));
  assert.equal(run.phase,'lost');
  const practice=verdict.rehearse(run);
  assert.match(practice.rehearsal.hint,/discard/);
  assert.deepEqual(practice.hand.map(c=>c.id),[id]);
  assert.ok(game.play(practice,[id]));
  assert.equal(practice.defeatSnapshot,undefined);
});

const view=(run,data)=>verdict.render(run,data,{num:String,esc:String,button:(action,label,style,value)=>[action,label,value].join(' ')});
function deal(){
  const run=game.newRun('RETURN');
  run.seeded=false;
  game.startBlind(run);
  run.familiars=['coven','window_basilisk'];
  const held=run.deck.filter(c=>c.rank===11 || (c.rank===3 && c.suit==='D')).slice(0,5);
  run.hand=held;
  run.draw=run.deck.filter(c=>!held.includes(c));
  run.hands=1;
  run.score=462;
  run.target=600;
  const three=held.find(c=>c.rank===3);
  return {run,three};
}
test('a losing selection suggests a visible alternative and rehearses without changing the result',()=>{
  const {run,three}=deal();
  const score=game.play(run,[three.id]);
  assert.equal(run.phase,'lost');
  const saved=JSON.stringify(run);
  const restored=game.restore(JSON.parse(saved));
  assert.match(verdict.advice(restored),/pair of Jacks/);
  const replay=verdict.rehearse(restored);
  assert.equal(replay.playtest,'last-chance');
  assert.equal(replay.phase,'play');
  assert.equal(replay.hands,1);
  assert.equal(replay.score,462);
  assert.deepEqual(replay.hand,restored.defeatSnapshot.hand);
  assert.deepEqual(replay.draw,restored.defeatSnapshot.draw);
  assert.equal(replay.rng,restored.defeatSnapshot.rng);
  assert.equal(game.play(replay,[three.id]).total,score.total);
  assert.equal(replay.phase,'lost');
  const retry=verdict.rehearse(restored);
  game.play(retry,retry.hand.filter(c=>c.rank===11).slice(0,2).map(c=>c.id));
  assert.equal(retry.phase,'payout');
  assert.equal(JSON.stringify(run),saved);
  assert.deepEqual(restored.defeatSnapshot.hand,run.defeatSnapshot.hand);
  assert.equal(verdict.rehearse({...run,defeatSnapshot:null}),null);
});
test('campaign hand record, real contributors and new unlocks are visible on the verdict',()=>{
  const store=createStore(null), {run}=deal();
  store.saveRun(run);
  run.ante=3;
  run.target=5000;
  game.play(run,run.hand.filter(c=>c.rank===11).slice(0,2).map(c=>c.id));
  store.saveRun(run);
  const data=store.getProgress();
  const html=view(run,data);
  for (const text of ['Personal best','The Coven','The Gilded Court','Unlocked','Last hand Ledger','Practice this hand','Try something new']) {
    assert.ok(html.includes(text),text);
  }
  const next=verdict.recommend(run,data);
  assert.ok(['decks','challenges'].includes(next.group));
  assert.ok(data.unlocked[next.group].includes(next.id));
  assert.ok(!run.startingRecords.unlocked[next.group].includes(next.id));
  const won={...run,phase:'won'};
  assert.match(view(won,data),/Last hand Ledger/);
  assert.doesNotMatch(view(won,data),/Practice this hand/);
  assert.equal(verdict.rehearse(won),null);
});
test('challenge slots and seeds never suggest replacing the campaign or claim career records',()=>{
  const store=createStore(null),{run,three}=deal();
  store.saveRun(run);
  run.ante=5;
  game.play(run,[three.id]);
  store.saveRun(run);
  const data=store.getProgress();
  for (const flags of [{sideSlot:'daily'},{sideSlot:'weekly'},{seeded:true}]) {
    const side={...run,...flags};
    assert.deepEqual(verdict.rewards(side,data),[]);
    assert.doesNotMatch(view(side,data),/Unlocked|Personal best|verdict-recommend/);
    const suggestion=verdict.recommend(side,data);
    assert.ok(trials.deals[suggestion.id]?.puzzle);
    assert.notEqual(verdict.recommend(side,{...data,puzzleWins:{[suggestion.id]:1}}).id,suggestion.id);
  }
});
