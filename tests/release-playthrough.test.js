const test = require('node:test');
const {runTable,skip} = require('./browser-fixture');

function setup(){
  localStorage.setItem('card-wizard.settings.1',JSON.stringify({muted:true,reducedMotion:true,speed:3}));
  window.faults=[];
  addEventListener('error',e=>faults.push(e.message));
  addEventListener('unhandledrejection',e=>faults.push(e.reason?.message || String(e.reason)));
}
async function playthrough(){
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const find=s=>document.querySelector(s);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const click=s=>{
    const control=find(s);
    check(control && control.getClientRects().length && !control.disabled,'Unavailable '+s+' at '+CWP.getPage());
    control.click();
  };
  const action=(name,value)=>click('[data-cw="'+name+'"]'+(value?'[data-value="'+value+'"]':''));
  const settled=async()=>{
    for(let i=0;i<100 && find('.is-resolving-hand');i++)await wait(30);
    check(!find('.is-resolving-hand'),'Unfinished hand');
  };
  const fit=name=>{
    const body=find('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,name+' overflows ('+body.scrollWidth+' vs '+body.clientWidth+')');
  };
  let status='passed';
  try {
    const store=CWProgress.createStore();
    fit('Parlor');
    action('journal');
    fit('Index');
    const links=[...document.querySelectorAll('.journal-leaf')].map(b=>b.dataset.value);
    for(const chapter of links) {
      action('journal',chapter);
      check(find('.journal-page')?.dataset.chapter===chapter,'Missing '+chapter);
      fit(chapter);
      click('.cw-footer [data-cw="journal"]');
      check(document.activeElement?.dataset.value===chapter,'Lost focus returning from '+chapter);
    }
    click('.cw-x');
    check(document.activeElement?.classList.contains('journal-link'),'Lost Journal trigger');
    click('.parlor-play');
    action('start-practice','first_pair');
    const sample=CWPlaytest.start('first_pair');
    const discard=sample.hand.find(c=>c.rank===2).id;
    click('#hand [data-card="'+discard+'"]');
    click('[data-action="discard"]');
    await settled();
    CW.discard(sample,[discard]);
    for(const card of sample.hand.filter(c=>c.rank===13))click('#hand [data-card="'+card.id+'"]');
    click('[data-action="play"]');
    await settled();
    check(CWP.getPage()==='playtest-end' && find('.cw-body').innerText.includes('720'),'Missing lesson payoff');
    check(!store.getRun() && !store.getProgress().stats.handsPlayed,'Practice changed the profile');
    action('finish-lesson');
    click('[form="cw-new-run"]');
    action('start-blind');
    check(store.getRun()?.phase==='play','No campaign');
    click('[data-action="menu"]');
    check(CWP.getPage()==='lobby','No parlor');
  } catch(error) {status=error.message;}
  if(faults.length)status+=' '+faults.join(' / ');
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
async function victory(){
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const get=s=>document.querySelector(s);
  const click=s=>{
    const element=get(s);
    check(element?.getClientRects().length && !element.disabled,'Missing '+s+' in '+CWP.getPage());
    element.click();
  };
  let status='passed';
  try {
    const store=CWProgress.createStore();
    const profile=store.createProfile('Finale');
    const run=CW.newRun();
    store.saveRun(run);
    Object.assign(run,{ante:8,round:24,blind:2,bossId:'mirror',familiars:['coven','window_basilisk']});
    CW.startBlind(run);
    const kings=run.deck.filter(c=>c.rank===13).slice(0,2);
    const rest=run.deck.filter(c=>!kings.includes(c));
    run.hand=[...kings,...rest.slice(0,6)];
    run.draw=rest.slice(6);
    run.target=700;
    store.saveRun(run);
    CWP.open('profiles');
    click('[data-cw="change-profile"][data-value="'+profile.id+'"]');
    click('[data-cw="continue-run"]');
    for(const card of kings)click('#hand [data-card="'+card.id+'"]');
    click('[data-action="play"]');
    for(let i=0;i<120 && get('.is-resolving-hand');i++)await new Promise(r=>setTimeout(r,25));
    check(CWP.getPage()==='payout','Missing cash-out');
    click('#finishing-hand summary');
    check(get('#finishing-hand').innerText.includes('720'),'Incomplete receipt');
    click('[data-cw="cash-out"]');
    check(CWP.getPage()==='won','Missing win');
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,'Win overflows horizontally');
    check(body.innerText.includes('The Gilded Court'),'Missing build');
    check(get('.verdict-unlocks'),'Missing unlocks');
    click('[data-cw="open"][data-value="ledger"]');
    check(CWP.getPage()==='ledger','Missing victory Ledger');
    click('.cw-x');
    const progress=store.getProgress();
    check(progress.chronicle.bosses.mirror.perfect===1 && progress.stats.wins===1,'Missing perfect win');
    click('[data-cw="endless"]');
    check(store.getRun().victory && store.getProgress().stats.wins===1,'Endless repeated credit');
    click('[data-cw="show-menu"]');
    click('.dealer-window');
    check(get('.dealer-call').textContent.includes('Pair · 720') &&
      document.querySelectorAll('.dealer-hand .trick-card').length===2,'Dealer forgot the winning hand');
  } catch(error) {status=error.message;}
  if(faults.length)status+=' '+faults.join(' / ');
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const [width,height] of [[390,844],[1366,900]]) {
  test('Journal, guided synergy and campaign handoff at '+width+'px',{skip},t=>runTable(t,playthrough,{width,height,setup,budget:10000}));
  test('Boss win, final receipt, victory Ledger and Endless at '+width+'px',{skip},t=>runTable(t,victory,{width,height,setup,budget:10000}));
}
