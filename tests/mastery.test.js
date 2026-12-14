const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../engine');
const journal=require('../journal');
const mastery=require('../mastery');
const {createStore}=require('../progression');
const {runTable,skip}=require('./browser-fixture');
const memory=()=>{const items=new Map();return {getItem:id=>items.get(id)??null,setItem:(id,value)=>items.set(id,value)};};

test('every deck has its own engraved back and each hand has an attainable seal',()=>{
  assert.equal(new Set(Object.keys(g.DECKS).map(mastery.back)).size,Object.keys(g.DECKS).length);
  for(const id of Object.keys(g.DECKS)){
    assert.match(mastery.back(id),/<svg/);
    assert.ok(mastery.deckEarned({stats:{deckWins:{[id]:1}}},id));
  }
  for(const name of Object.keys(g.HANDS))assert.match(mastery.stamp(name),/class="master-seal"/);
  assert.equal(mastery.back('constructor'),'');
  assert.equal(mastery.stamp('constructor'),'');
});

test('campaign hand and deck mastery accumulate across saves. Back selection is cosmetic and per profile',()=>{
  const storage=memory(), store=createStore(storage), profile=store.current();
  const before=store.getMastery();
  assert.ok(!store.equipMasteryBack('arcane'));
  for (const extra of [{seeded:true},{sideSlot:'weekly'},{dailyKey:'2026-10-10'},{playtest:'first_pair'}]) {
    const r=Object.assign(g.newRun(),extra);
    r.stats.roundsWon=12; r.seenHands.Pair=20;
    store.saveRun(r);
    assert.deepEqual(store.getMastery(),before);
  }
  for(let i=0;i<2;i++){
    const r=g.newRun();
    r.stats.roundsWon=6; r.seenHands.Pair=10;
    r.chronicle={fired:{merlin:6}};
    store.saveRun(r);
    store.saveRun(r);
    if(!i)assert.deepEqual(store.getMastery(),before);
  }
  const grown=store.getMastery();
  assert.deepEqual(grown.hands,['Pair']);
  assert.deepEqual(grown.familiars,['merlin']);
  assert.deepEqual(grown.decks,['arcane']);
  assert.equal(mastery.milestone(before,grown).title,'Deck mastery');
  assert.equal(mastery.milestone(grown,grown),undefined);
  const run=store.getRun();
  assert.ok(store.equipMasteryBack('arcane'));
  assert.deepEqual(createStore(storage).getRun(),run);
  assert.equal(createStore(storage).getMastery().back,'arcane');
  assert.ok(!store.equipMasteryBack('oracle'));
  assert.ok(!store.equipMasteryBack('__proto__'));
  store.createProfile('Fresh');
  assert.deepEqual(store.getMastery(),before);
  store.switchProfile(profile.id);
  assert.equal(store.getMastery().back,'arcane');
  assert.ok(store.equipCardStyle('classic'));
  assert.equal(store.getMastery().back,'');
  assert.deepEqual(store.getRun(),run);
});

test('the journal distinguishes actual one-hand clears, trophies, challenge and collection awards and Endless',()=>{
  const store=createStore(memory()), data=store.getProgress();
  assert.equal(mastery.title(data),'Apprentice');
  assert.equal(mastery.rewards(data).filter(r=>r.earned).length,0);
  data.chronicle.bosses.thorn={clears:1,faced:1,perfect:0};
  assert.equal(mastery.bossRank(data,'thorn'),1);
  data.chronicle.bosses.thorn.perfect=1;
  assert.equal(mastery.bossRank(data,'thorn'),2);
  data.chronicle.bosses.cinder={clears:3,faced:4};
  assert.equal(mastery.bossRank(data,'cinder'),2);
  data.chronicle.familiarHands.merlin=12;
  data.stats.bestEndlessAnte=12;
  data.stats.challengeWins={last_petal:1};
  data.discovered=Object.fromEntries(Array.from({length:20},(_,i)=>['entry'+i,1]));
  const earned=mastery.rewards(data).filter(r=>r.earned).map(r=>r.id);
  for(const key of ['sky','ink','banner','stars'])assert.ok(earned.includes(key));
  assert.equal(mastery.title(data),'Walker of Stars');
  assert.ok(mastery.palette(data).sky);
  const page=journal.view({data,detail:'mastery',esc:String,button:()=>''});
  assert.match(page.body,/Gold · 3 clears/);
  assert.match(page.body,/Walker of Stars/);
  assert.match(page.body,/Merlin/);
});

function exercise(){
  let status='passed';
  try {
    const check=(test,msg)=>{if(!test)throw Error(msg);};
    const get=s=>document.querySelector(s);
    const click=s=>{const btn=get(s); check(btn?.getClientRects().length,'Missing '+s); btn.click();};
    const store=CWProgress.createStore(), profile=store.createProfile('Master');
    const r=CW.newRun();
    r.stats.roundsWon=12; r.seenHands['High Card']=25;
    r.chronicle={fired:{merlin:12},impact:{},bosses:{}};
    r.familiars=['merlin']; r.ante=9; r.victory=true;
    CW.startBlind(r);
    store.saveRun(r);
    CWP.open('profiles');
    click('[data-cw="change-profile"][data-value="'+profile.id+'"]');
    click('[data-cw="journal"]');
    click('[data-cw="journal"][data-value="mastery"]');
    for(const section of document.querySelectorAll('.journal-page details'))section.open=true;
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,'Expanded mastery overflows on this display');
    click('[data-cw="journal-back"][data-value="arcane"]');
    check(store.getMastery().back==='arcane','Back choice was not saved');
    const backControl=()=>get('.master-deck[data-plate="arcane"] button');
    check(backControl().closest('details').open && document.activeElement===backControl() &&
      backControl().textContent==='Unequip','Equipping a mastery back lost the player’s place');
    backControl().click();
    check(backControl().closest('details').open && document.activeElement===backControl() &&
      backControl().textContent==='Equip' && !store.getMastery().back,'Unequipping lost the player’s place');
    backControl().click();
    click('.cw-x');
    check(get('.run-deck-art .master-plate'),'Missing carousel art');
    click('[data-cw="continue-run"]');
    check(get('.deck-art .master-plate'),'Missing deck art');
    check(get('.master-portrait'),'Missing gilded portrait');
    check(get('.master-sky'),'Missing celestial veil');
    click('#hand [data-card]');
    check(get('#cast-prompt .master-seal'),'Missing score seal');
  } catch(e){status=e.message;}
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const width of [390,1366]){
  test('equipped rewards appear on the table and in the deck picker at '+width+'px',{skip},t=>runTable(t,exercise,{width}));
}
