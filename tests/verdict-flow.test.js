const test=require('node:test');
const {runTable,skip}=require('./browser-fixture');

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
