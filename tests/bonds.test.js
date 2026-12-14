const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine');
const journal=require('../journal');
const bonds=require('../bonds');
const playtest=require('../playtest');
const {createStore}=require('../progression');
const stats=require('../chronicle');

function deal(familiars,seed='BONDS') {
  const run=game.newRun(seed);
  run.familiars=familiars;
  run.money=20;
  game.startBlind(run);
  run.target=1e8;
  return run;
}
function choose(run,faces) {
  const cards=faces.split(' ').map(code=>run.deck.find(c=>c.suit===code.at(-1) && c.rank===Number(code.slice(0,-1))));
  run.hand=cards;
  run.draw=run.deck.filter(c=>!cards.includes(c));
  return cards.map(c=>c.id);
}
test('every named bond can be performed with its two Familiars and suggests a specific partner',()=>{
  const plays=[
    '13C 13H','13C 13H','13C 13H','13C 13H','9C 9D 9H','9C 9D 5C 5H',
    '2H 3H 5H 6H 7H','3D 4H 5C 6D 7S','2H 3H 5H 6H 7H','3D 4H 5C 6D 7S',
    '3D 4H 6C 7D','7C','7C','7C','7C 13D','7C 12D','13C','13C','8H','13D',
    '3D','4H','2H 3H 5H 6H 7H','3S','9C','11D'
  ];
  assert.equal(plays.length,bonds.signatures.length);
  assert.equal(new Set(bonds.signatures.map(b=>b.id)).size,plays.length);
  for (const [i,b] of bonds.signatures.entries()) {
    const run=deal(b.ids);
    assert.match(bonds.suggestion({familiars:[b.ids[0]+'~foil']},b.ids[1]),new RegExp(game.item(b.ids[0]).name));
    const ids=choose(run,plays[i]);
    if (b.ids.includes('night_scintilla')) ids.pop();
    if (b.ids.includes('vesper')) run.hands=1;
    if (b.ids.includes('memorist_owlet')) run.handCounts['High Card']=run.seenHands['High Card']=1;
    const result=game.preview(run,ids);
    assert.equal(run.chronicle,undefined);
    assert.deepEqual(bonds.matches(result).map(p=>p.id),[b.id],b.name);
    game.play(run,ids);
    assert.equal(bonds.identity(run),b.name);
    assert.equal(run.chronicle.pairs[b.id],1,b.name);
  }
});
test('a retrigger must affect the partner card, and edition bonuses cannot complete a bond',()=>{
  const run=deal(['porcelain_wyrm','crown_glass']);
  const ids=choose(run,'4S 6S 8S 10S 13S');
  assert.deepEqual(bonds.matches(game.preview(run,ids)),[]);
  assert.equal(bonds.matches(game.preview(run,ids.reverse()))[0].name,'The Glass Throne');
  const foil=deal(['merlin','plume_ferret~foil']);
  assert.deepEqual(bonds.matches(game.play(foil,choose(foil,'8C'))),[]);
  assert.equal(bonds.suggestion(foil,'ivy_telescope'),'');
  const expired=deal(['coven~~perishable']);
  expired.jokerMemory.coven={age:5};
  assert.equal(bonds.suggestion(expired,'window_basilisk'),'');
});

test('campaign discoveries persist once, evolve after three hands and reset only the halos on the next run',()=>{
  const db=new Map();
  const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  const store=createStore(storage);
  const f=['merlin~foil','vault_watcher'];
  const run=deal(f);
  run.seeded=false;
  for (let n=1;n<=3;n++) {
    game.play(run,[run.hand[0].id]);
    const reward=bonds.takeNotice(run,()=>store.getProgress());
    if(n!==2) assert.match(reward.title,n===1?/New bond/:/evolved/);
    else assert.equal(reward,null);
    assert.equal(bonds.takeNotice(run,()=>store.getProgress()),null);
    store.saveRun(run);
    store.saveRun(run);
    assert.equal(bonds.evolved(run,f[0]),n===3);
    assert.equal(bonds.evolved(run,f[1]),n===3);
  }
  const reload=createStore(storage);
  const data=reload.getProgress();
  const loaded=game.restore(reload.getRun());
  assert.equal(data.chronicle.pairs['merlin+vault_watcher'],3);
  assert.equal(bonds.leading(loaded).count,3);
  assert.equal(bonds.evolved(loaded,'merlin'),true);
  const view=journal.view({s:loaded,data,detail:'bonds',esc:String,num:String,button:()=>''});
  assert.match(view.body,/Other scoring duos · 1/);
  assert.match(view.body,/Merlin \+ Vault Watcher/);
  const fresh=deal(f);
  fresh.seeded=false;
  game.play(fresh,[fresh.hand[0].id]);
  assert.equal(bonds.evolved(fresh,'merlin'),false);
  assert.equal(bonds.takeNotice(fresh,()=>data),null);
  reload.createProfile('Other');
  assert.deepEqual(reload.getProgress().chronicle.pairs,{});
});
test('the tutorial Kings have a real MVP and a reproducible build, with no practice or side-run collection credit',()=>{
  const r=playtest.start('first_pair');
  game.discard(r,[r.hand.find(c=>c.rank===2).id]);
  const ids=r.hand.filter(c=>c.rank===13).map(c=>c.id);
  const weekly=structuredClone(r);
  delete weekly.playtest;
  weekly.sideSlot='weekly';
  game.play(r,ids);
  assert.equal(r.chronicle,undefined);
  const result=game.play(weekly,ids);
  assert.equal(result.total,720);
  assert.deepEqual(bonds.mvp(weekly),{id:'coven',name:'The Coven',points:540,hands:1});
  assert.equal(bonds.identity(weekly),'The Gilded Court');
  const profile={};
  stats.track(profile,{},weekly);
  assert.equal(profile.chronicle,undefined);
});
