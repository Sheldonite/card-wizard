const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine');
const {createStore}=require('../progression');
const study=require('../observations');

test('the study starts empty by consent only, is local to the profile and can be erased',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=createStore(storage);
  const run=game.newRun();
  store.saveRun(run);
  store.recordFeature('ledger');
  assert.equal(store.getProgress().observations,null);
  assert.doesNotMatch([...data.values()].join(''),/"observations"/);
  store.setObservations(true);
  store.saveRun(run);
  assert.equal(store.getProgress().observations.campaigns,0);
  const fresh=game.newRun();
  store.saveRun(fresh); store.saveRun(fresh);
  store.recordFeature('ledger');
  const profile=store.current();
  const notes=createStore(storage).getProgress().observations;
  assert.equal(notes.campaigns,1);
  assert.equal(notes.features.ledger,1);
  assert.ok(!JSON.stringify(notes).includes(fresh.seed));
  store.createProfile('Other');
  assert.equal(store.getProgress().observations,null);
  store.switchProfile(profile.id);
  store.setObservations(false);
  assert.equal(createStore(storage).getProgress().observations,null);
  assert.equal(store.getRun().runId,fresh.runId);
});

test('first play, return days, retries and co-trigger time use scored hands and distinct transitions',()=>{
  const notes=study.fresh(), t=new Date(2026,2,7,11);
  let previous=null;
  function save(run,ms=0) {
    study.observe(notes,previous,run,new Date(+t+ms));
    previous=structuredClone(run);
  }
  const a=game.newRun();
  save(a);
  game.startBlind(a);
  a.hands=1; a.target=100000;
  save(a);
  game.play(a,[a.hand[0].id]);
  save(a,1000);save(a,2000);
  assert.equal(notes.first.result,'Lost');
  assert.equal(notes.losses,1);
  const b=game.newRun();
  save(b,4000);
  assert.equal(notes.retries,0);
  game.startBlind(b);
  b.familiars=['merlin','coven']; b.target=1e8;
  game.play(b,[b.hand[0].id]);
  save(b,8000); save(b,9000);
  assert.equal(notes.retries,1);
  assert.equal(notes.elapsed,4000);
  assert.equal(notes.synergies,1);
  save(b,86400000);
  assert.deepEqual(notes.returns,{});
  for(const delta of [1,7]){
    game.play(b,[b.hand[0].id]); save(b,delta*86400000);
  }
  assert.deepEqual(notes.returns,{1:true,7:true});
  assert.equal(notes.synergies,1);
});

test('shop exposures count each counter, pack and free reroll once and picks only when acquired',()=>{
  const notes=study.fresh(), s=game.newRun();
  let before=null;
  function save(){
    study.observe(notes,before,s);
    before=structuredClone(s);
  }
  save();
  Object.assign(s,{phase:'shop',money:99,offers:['merlin','coven'],shopsVisited:1});
  save();save();
  s.stockRevision=1;
  save();save();
  assert.deepEqual(notes.offers,{merlin:2,coven:2});
  assert.equal(game.buy(s,0),true);
  save();save();
  assert.deepEqual(notes.takes,{merlin:1});
  s.pack={choices:['paper_king','twin_lights'],remaining:1};
  s.stats.packsOpened++;
  save();save();
  assert.equal(game.pick(s,0),true);
  save();save();
  assert.deepEqual(notes.offers,{merlin:2,coven:2,paper_king:1,twin_lights:1});
  assert.deepEqual(notes.takes,{merlin:1,paper_king:1});
  assert.equal(notes.first.equipped,true);
});
