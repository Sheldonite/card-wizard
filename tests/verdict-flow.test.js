const test=require('node:test');
const {runTable,runPhoneTable,skip}=require('./browser-fixture');

function setup() {
  localStorage.setItem('card-wizard.settings.1',JSON.stringify({muted:true,reducedMotion:true,speed:3}));
  window.faults=[];
  addEventListener('error',e=>faults.push(e.message));
  addEventListener('unhandledrejection',e=>faults.push(e.reason?.message || String(e.reason)));
}
async function exercise() {
  const get=s=>document.querySelector(s);
  const check=(v,msg)=>{if(!v)throw Error(msg);};
  const click=selector=>{
    const element=get(selector);
    check(element?.getClientRects().length && !element.disabled,'Unavailable '+selector+' at '+CWP.getPage());
    element.click();
  };
  const action=name=>click('[data-cw="'+name+'"]');
  const play=async()=>{
    click('#hand [data-card]');
    click('[data-action="play"]');
    for(let i=0;i<100 && get('.is-resolving-hand');i++)await new Promise(resolve=>setTimeout(resolve,30));
    check(!get('.is-resolving-hand'),'Scoring never finished');
  };
  let status='passed';
  try {
    const store=CWProgress.createStore();
    click('.parlor-play');
    click('[form="cw-new-run"]');
    action('start-blind');
    for(let i=0;i<4;i++)await play();
    check(CWP.getPage()==='lost','Expected loss');
    const saved=JSON.stringify(store.getRun()), profile=JSON.stringify(store.getProgress().stats);
    const hand=()=>[...document.querySelectorAll('#hand [data-card]')].map(c=>c.dataset.card).sort().join();
    const expected=store.getRun().defeatSnapshot.hand.map(c=>c.id).sort().join();
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,'Verdict too wide');
    click('[data-cw="open"][data-value="ledger"]');
    check(CWP.getPage()==='ledger','Missing Ledger');
    click('.cw-x');
    action('practice-loss');
    check(hand()===expected,'Practice mismatch');
    await play();
    check(CWP.getPage()==='playtest-end','Missing practice recap');
    action('practice-again');
    check(hand()===expected,'Retry mismatch');
    await play();
    action('practice-return');
    check(CWP.getPage()==='lost','Missing original verdict');
    check(saved===JSON.stringify(store.getRun()) && profile===JSON.stringify(store.getProgress().stats),'Practice changed progress');
    action('replay');
    check(CWP.getPage()==='select' && store.getRun().runId!==JSON.parse(saved).runId,'Replay did not launch');
  }catch(error){status=error.message;}
  if(faults.length)status+=' '+faults.join(' / ');
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const [width,height] of [[390,844],[1366,900]])test('Defeat, Ledger, rehearsal, retry, return and replay at '+width+'px',{skip},t=>runTable(t,exercise,{width,height,budget:20000,setup}));

async function phoneResults() {
  const get=selector=>document.querySelector(selector);
  const check=(ok,text)=>{if(!ok)throw Error(CWP.getPage()+' · '+text);};
  const click=selector=>get(selector).click();
  const box=selector=>get(selector).getBoundingClientRect();
  const visible=(selector,inside='.cw-body')=>{
    const r=box(selector), area=box(inside);
    check(r.width>0 && r.height>0 && r.left>=0 && r.right<=innerWidth &&
      r.top>=Math.max(0,area.top)-1 && r.bottom<=Math.min(innerHeight,area.bottom)+1,
      selector+' clipped ('+[r.top,r.bottom,area.top,area.bottom].map(Math.round).join(',')+')');
  };
  const pinned=selector=>{
    visible(selector,'.cw-footer');
    check(box(selector).height>=44,'Small action '+selector);
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+1,'Horizontal overflow');
  };
  const store=CWProgress.createStore();
  for(const won of [true,false]) {
    const profile=store.createProfile('Finale '+innerWidth+' '+won);
    const run=CW.newRun();
    store.saveRun(run);
    Object.assign(run,{ante:8,round:24,blind:2,bossId:'mirror',familiars:['coven','window_basilisk']});
    CW.startBlind(run);
    const kings=run.deck.filter(c=>c.rank===13).slice(0,2);
    const rest=run.deck.filter(c=>!kings.includes(c));
    run.hand=[...kings,...rest.slice(0,6)];
    run.draw=rest.slice(6);
    run.hands=won?4:1;
    run.target=won?700:721;
    CW.play(run,kings.map(card=>card.id));
    store.saveRun(run);
    CWP.open('profiles');
    click('[data-cw="change-profile"][data-value="'+profile.id+'"]');
    click('[data-cw="continue-run"]');
    if(won) {
      check(CWP.getPage()==='payout','Missing receipt');
      pinned('[data-cw=cash-out]');
      visible('.astrolabe','.victory-dial');
      visible('.spoils-total');
      check(!get('.spoils-lines').innerText.includes('Interest'),'Zero interest displayed');
      click('#finishing-hand summary');
      pinned('[data-cw=cash-out]');
      click('[data-cw=cash-out]');
    }
    check(CWP.getPage()===(won?'won':'lost'),'Unexpected result');
    check(get('.panel-pages').hidden,'Run details should scroll natively');
    visible('.verdict-summary');
    visible('.verdict-highlight');
    visible('.verdict-study');
    visible('#verdict-details summary');
    if(won) pinned('[data-cw=endless]');
    else {
      check(get('.verdict-summary').innerText.includes('1 chip short'),'Incorrect margin');
      visible('[data-cw=practice-loss]');
    }
    pinned('[data-cw=replay]');
    const color=getComputedStyle(get('[data-cw=replay]')).color.match(/\d+/g);
    check(color.every(n=>n<70),'Replay label lacks dark ink');
    check(!get('#verdict-details').open,'Run details should start collapsed');
    click('#verdict-details summary');
    await new Promise(resolve=>setTimeout(resolve,30));
    visible('.verdict-share');
    check(get('.cw-end-showcase').offsetHeight,'Missing final inventory');
    pinned('[data-cw=replay]');
    click('#verdict-details summary');
    click('[data-cw=show-menu]');
  }
  check(!faults.length,faults.join(' / '));
}
test('Phone payouts, winning and losing recaps keep actions visible and details accessible',{skip},
  t=>runPhoneTable(t,phoneResults,{setup}));
