const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine');
const practice = require('../playtest');
const show = require('../score-flourish');
require('../tactical-hud');

test('the 304 point Flush on FEEDBACK3 is a two-hand clear',()=>{
  const run=game.newRun('FEEDBACK3');
  game.startBlind(run);
  const play = cards=>game.play(run,run.hand.filter(c=>cards.includes(c.rank+c.suit)).map(c=>c.id));
  assert.equal(play(['3C']).total,8);
  assert.equal(play(['14S','6S','4S','11S','10S']).total,304);
  assert.equal(run.phase,'payout');
  assert.equal(show.describe(run).headline,'Blind cleared');
  assert.equal(show.describe({...run,hands:0}).headline,'Last-hand rescue');
  assert.equal(show.describe({...run,hands:0,score:120}).headline,'Blind survived');
});

test('the receipt identifies both actual Familiar bonuses and expands to the full ledger',()=>{
  const run=practice.start('first_pair');
  game.discard(run,[run.hand.find(c=>c.rank===2 && c.suit==='D').id]);
  game.play(run,run.hand.filter(c=>c.rank===13).map(c=>c.id));
  assert.equal(show.describe(run).headline,'One-hand clear');
  assert.equal(show.describe(run).combo,2);
  assert.equal(show.highlights(run.lastScore),'Window Basilisk +60 Chips · The Coven +6 Mult');
  const html=show.payout(run,String);
  assert.match(html,/<details .*?<summary>/);
  assert.match(html,/Pair · 90 × 8 = 720/);
  assert.equal((html.match(/<li class="cw-ledger-step/g)||[]).length,run.lastScore.steps.length);
  const double={...run.lastScore,primaryTotal:720,total:740,secondary:{name:'High Card',total:20}};
  assert.match(show.payout({...run,lastScore:double},String),/720 \+ 20 = 740/);
});

test('hand tiers and round overkill use separate quantities and include exact thresholds',()=>{
  const run={phase:'payout',playedCount:2,target:2000};
  const totals=[999,1000,9999,1e4,99999,1e5,999999,1e6];
  assert.deepEqual(totals.map(total=>show.describe({...run,lastScore:{total}}).tier),[0,1,1,2,2,3,3,4]);
  assert.deepEqual([3999,4000,10000,20000].map(score=>show.describe({...run,score,lastScore:{total:999}}).overkill),[0,2,5,10]);
});

test('personal bests must beat both prior hands and career, excluding side runs',()=>{
  const run={startingRecords:{bestScore:300},lastScore:{total:400}};
  assert.ok(show.newRecord(run,395));
  assert.ok(!show.newRecord(run,400));
  assert.ok(!show.newRecord({...run,lastScore:{total:300}},10));
  for(const flags of [{seeded:true},{sideSlot:'weekly'},{playtest:'first_pair'}]){
    assert.ok(!show.newRecord({...run,...flags},50));
  }
});

test('a long repeat chain preserves source debuts, the peak and finish without 200 animations',()=>{
  const steps=Array.from({length:200},()=>({familiarId:'coven'}));
  steps[115]={familiarId:'window_basilisk'};
  const beats=show.rhythm(steps,173);
  assert.ok(beats.length<25);
  assert.ok(beats.reduce((sum,b)=>sum+b.wait,0)<1500);
  for(const i of [1,115,173,199])assert.ok(beats.some(b=>b.index===i));
  assert.equal(beats.at(-1).note,24);
  assert.ok(beats[0].wait>beats.at(-1).wait);
  assert.deepEqual(show.rhythm(steps.slice(0,6),4).map(b=>b.index),[1,2,3,4,5]);
});
