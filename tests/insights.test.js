const test=require('node:test');
const assert=require('node:assert/strict');
const {runTable,skip}=require('./browser-fixture');
const game=require('../engine');
const {createStore}=require('../progression');
const study=require('../observations');
const insights=require('../insights');

test('return windows compare local dates and only mark a missed day after it closes',()=>{
  const notes=study.fresh();
  assert.equal(insights.returnStatus(notes,1),'Awaiting first hand');
  notes.dayZero=study.day(new Date(2026,2,7,23,50));
  const check=(offset,d)=>insights.returnStatus(notes,offset,new Date(2026,2,d,0,10));
  assert.equal(check(1,7),'Pending');
  assert.equal(check(1,8),'Today · awaiting play');
  assert.equal(check(1,9),'Missed');
  assert.equal(check(7,13),'Pending');
  assert.equal(check(7,14),'Today · awaiting play');
  notes.returns[7]=true;
  assert.equal(check(7,15),'Played');
  assert.equal(insights.duration(67000),'1m 7s');
  assert.equal(insights.duration(4210000),'1h 10m');
});

test('switching modes records only starts outside Classic and never counts a side run as an abandoned campaign',()=>{
  const store=createStore(null);
  store.setObservations(true);
  const a=game.newRun();
  store.saveRun(a);
  const trial=game.newRun('example','arcane',{sideSlot:'weekly'});
  store.saveRun(trial);
  game.startBlind(trial);
  game.play(trial,[trial.hand[0].id]);
  store.saveRun(trial);
  const notes=()=>store.getProgress().observations;
  assert.deepEqual(notes().modes,{classic:1,weekly:1});
  assert.deepEqual(notes().first,{});
  store.recordFeature('arbitrary-private-text');
  assert.deepEqual(notes().features,{});
  const seed=game.newRun('SANDBOX');
  store.saveRun(seed);
  assert.equal(notes().first.result,'Replaced');
  assert.equal(notes().campaigns,1);
  assert.equal(notes().current,undefined);
  assert.equal(notes().modes.seed,1);
});

test('loss counts once per boss and late replays do not count as immediate retries',()=>{
  const notes=study.fresh();
  let prev;
  const save=(run,t)=>{study.observe(notes,prev,run,new Date(t));prev=structuredClone(run);};
  const lost=game.newRun();
  save(lost,0);
  lost.blind=2;
  game.startBlind(lost);
  lost.hands=1;lost.target=1e9;
  save(lost,10);
  game.play(lost,[lost.hand[0].id]);
  save(lost,20);save(lost,30);
  assert.deepEqual(notes.bosses[lost.bossId],{faced:1,lost:1,cleared:0});
  const next=game.newRun();
  save(next,40);
  game.startBlind(next);
  game.play(next,[next.hand[0].id]);
  save(next,600021);
  assert.equal(notes.retries,0);
  assert.equal(notes.first.result,'Lost');
});

function setup(){
  localStorage.setItem('card-wizard.settings.1',JSON.stringify({muted:true,reducedMotion:true,speed:3}));
}
async function exercise(){
  const $=s=>document.querySelector(s);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const click=s=>{
    const el=$(s);
    check(el?.getClientRects().length&&!el.disabled,'Missing '+s+' at '+CWP.getPage());
    el.click();
  };
  const open=()=>{click('.journal-link');click('.journal-leaf[data-value="insights"]');};
  const panel=()=>$('.cw-body');
  const fit=()=>check(panel().scrollWidth<=panel().clientWidth+2,'Study overflows');
  const store=CWProgress.createStore();
  const notes=()=>store.getProgress().observations;
  let status='passed';
  try{
    open();fit();
    check(notes()===null,'Opening notes enabled tracking');
    click('[data-cw="journal-notes-enable"]');fit();
    check(notes()?.campaigns===0 && document.activeElement===$('.study-info h3'),'Consent failed');
    click('.cw-x');
    click('.parlor-play');
    click('[form="cw-new-run"]');
    click('[data-cw="start-blind"]');
    click(innerWidth<600?'[data-action="deck-odds"]':'[data-action="deck"]');
    if($('[data-cw="deck-section"]').getClientRects().length){
      click('[data-cw="deck-section"]');
      click('[data-cw="deck-section"]');
    }
    else check($('.deck-matrix').getClientRects().length,'Missing odds');
    click('.cw-x');
    click('#hand [data-card]');
    click('[data-action="play"]');
    for(let i=0;i<120 && $('.is-resolving-hand');i++)await new Promise(done=>setTimeout(done,25));
    click('[data-action="ledger"]');
    click('.cw-x');
    click('[data-action="menu"]');
    open();
    const run=JSON.stringify(store.getRun());
    check(notes().campaigns===1 && notes().features.ledger===1 && notes().features.odds===1,'Unexpected usage');
    click('.study-info details:nth-last-child(2) summary');
    fit();
    const confirm='.study-info details:last-child summary';
    click(confirm);fit();
    check(notes()?.campaigns===1,'Erased without confirmation');
    click(confirm);
    check(notes()?.campaigns===1,'Erased on cancellation');
    click(confirm);
    click('[data-cw="journal-notes-erase"]');
    check(notes()===null && document.activeElement===$('.study-info h3'),'Erase failed');
    check(JSON.stringify(store.getRun())===run,'Campaign changed');
    click('.cw-x');
    click('[data-cw="continue-run"]');
    click('[data-action="ledger"]');
    check(notes()===null,'Tracking resumed after erasing');
  }catch(e){status=e.message;}
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const width of [390,1366])test('Local consent, tool usage, cancellation and erase without losing campaign at '+width+'px',{skip},t=>runTable(t,exercise,{width,setup,budget:10000}));
