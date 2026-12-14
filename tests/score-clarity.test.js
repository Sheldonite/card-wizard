const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine');
const deck=require('../deck-matrix');
const {renderScoreLedger}=require('../tactical-hud');

function setup(bossId, familiars=[]) {
  const run=game.newRun('CW-TRUST');
  game.startBlind(run);
  if (bossId) Object.assign(run,{bossId,blind:2});
  run.familiars=familiars;
  run.hand=[
    {id:'h',rank:13,suit:'H',enhancement:'bonus'},
    {id:'d',rank:13,suit:'D'},
    {id:'c',rank:8,suit:'C'},
    {id:'w',rank:4,suit:'C',enhancement:'wild'}
  ];
  run.draw=[
    {id:'a',rank:12,suit:'D'},
    {id:'b',rank:9,suit:'H'},
    {id:'x',rank:5,suit:'S',enhancement:'wild'},
    {id:'y',rank:5,suit:'D',enhancement:'stone'}
  ];
  run.deck=[...run.hand,...run.draw];
  return run;
}
const flush=(s,ids)=>deck.computeOdds(s,ids).outs.find(o=>o.kind==='flush');
const straight=s=>deck.computeOdds(s,s.hand.map(c=>c.id)).outs.find(o=>o.kind==='straight');

test('Flush odds respect colour matching, four-card hands, disabled Wilds and a silenced or sleeping Familiar',()=>{
  const s=setup(null,['lattice_toad','iridescent_loom']);
  const ids=['h','d','w'];
  const before=structuredClone(s);
  assert.equal(flush(s,ids).needed,1);
  assert.equal(flush(s,ids).pct1,75);
  assert.equal(flush(s,['h','d']).needed,2);
  assert.equal(flush(s,['h','d']).pct1,0);
  assert.deepEqual(s,before);
  s.blind=2;
  s.bossId='hollow_crown';
  assert.equal(flush(s,ids).needed,2);
  s.bossId='thorn';
  assert.equal(flush(s,ids).needed,2);
  assert.equal(deck.computeOdds(s).wildCount,0);
  assert.equal(deck.computeOdds(s).suits.H.count,2);
  assert.equal(flush(s,ids).outs,2);
  s.bossDisabled=true;
  assert.equal(flush(s,ids).needed,1);
  s.ferryman={upgrade:'witchlight_wick',wickStage:'asleep',wickRef:'lattice_toad'};
  assert.equal(flush(s,ids).needed,2);
});

test('Straight outs and suit counts agree with real single-card completions across modifiers',()=>{
  for(const familiars of [[],['lattice_toad'],['wayfinder'],['lattice_toad','wayfinder','iridescent_loom']]){
    const s=setup(null,familiars);
    s.hand=[4,6,8,10].slice(0,familiars.includes('lattice_toad')?3:4)
      .map((rank,i)=>({id:'h'+i,rank,suit:'H'}));
    s.draw=Array.from({length:13},(_,i)=>({id:'x'+i,rank:i+2,suit:i%2?'D':'H'}));
    s.deck=[...s.hand,...s.draw];
    const ids=s.hand.map(c=>c.id), before=structuredClone(s);
    const actual=straight(s);
    const completions=s.draw.filter(c=>game.evaluateRunHand(s,[...s.hand,c]).contains.Straight);
    assert.equal(actual?.outs||0,completions.length);
    assert.equal(flush(s,ids).outs,s.draw.filter(c=>game.evaluateRunHand(s,[...s.hand,c]).contains.Flush).length);
    assert.deepEqual(s,before);
  }
});

test('a saved Ledger names the actual suppression even when cards or Familiars leave the table',()=>{
  for(const [id,pattern] of [
    ['sandglass',/No rank Chips from K♥/], ['cinder',/No card Chips or effects from K♥/],
    ['copper_fog',/Enhancements off for K♥/], ['hollow_crown',/Silenced Merlin/],
    ['inkspout',/half Chips/], ['sunk_clock',/30 Chips/], ['twilight_prism',/65% of Mult/],
    ['dust_lantern',/70% of Chips/], ['lock',/exactly 5 cards \(scores 0\)/]
  ]){
    const s=setup(id,['merlin','coven']), ids=['h','d'];
    const before=structuredClone(s), preview=game.preview(s,ids);
    assert.deepEqual(s,before);
    assert.match(preview.ruling,pattern);
    assert.equal(game.selectionWarning(s,ids),preview.ruling);
    const played=game.play(s,ids);
    assert.equal(played.ruling,preview.ruling);
    assert.equal(played.total,preview.total);
    s.familiars=[];
    s.bossDisabled=true;
    assert.match(renderScoreLedger(JSON.parse(JSON.stringify(s))),pattern);
  }
});

test('a dispelled rule is distinguished from a blocked play and a zero after a penalty',()=>{
  const ids=['c'];
  const s=setup('sunk_clock');
  const r=game.preview(s,ids);
  assert.equal(r.total,0);
  assert.equal(!!r.blocked,false);
  assert.match(renderScoreLedger(r),/Lose up to 30 Chips/);
  s.bossDisabled=true;
  const win=game.preview(s,ids);
  assert.ok(win.total>0);
  assert.equal(win.ruling,undefined);
  assert.match(renderScoreLedger(win),/The Sunk Clock was dispelled/);
  s.bossDisabled=false;
  s.playedCount=2;
  assert.equal(game.preview(s,ids).ruling,undefined);
});
