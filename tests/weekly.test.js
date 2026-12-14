const test=require('node:test');
const assert=require('node:assert/strict');
const {runTable,skip}=require('./browser-fixture');
const game=require('../engine');
const calendar=require('../almanac');
const weekly=require('../weekly');

test('previously visited weeks stay playable outside the recent rotation and verdicts show their best',()=>{
  const now=calendar.week(), old=calendar.week(now.start,-70);
  const data={weekly:{[old.code]:{best:12345,goal:true},[now.code]:{best:99999},bogus:{best:1}}};
  const past=weekly.archive(data,now);
  assert.equal(past.length,13);
  assert.deepEqual(past.at(-1),old);
  const run=game.newRun(old.code,undefined,{sideSlot:'weekly',challengeId:old.challengeId});
  const html=weekly.verdict(run,data,String,String);
  assert.ok(html.includes(old.code) && html.includes('12345') && html.includes(old.season.prize));
  assert.equal(weekly.verdict(game.newRun(old.code),data,String,String),'');
});

function exercise(){
  const get=s=>document.querySelector(s);
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const click=s=>{
    const control=get(s);
    check(control?.getClientRects().length && !control.disabled,'Unavailable '+s+' at '+CWP.getPage());
    control.click();
  };
  const action=(a,v)=>click('[data-cw="'+a+'"]'+(v?'[data-value="'+v+'"]':''));
  const trial=()=>{action('journal');action('journal','weekly');};
  const code=()=>get('.weekly-sheet')?.dataset.code;
  const fit=()=>{
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,'Weekly trial overflows horizontally');
  };
  const menu=()=>click('[data-action="menu"]');
  let status='passed';
  try {
    const store=CWProgress.createStore();
    const now=CWAlmanac.week(),old=CWAlmanac.week(now.start,-26);
    click('.parlor-play');
    click('[form="cw-new-run"]');
    action('start-blind');
    const original=JSON.stringify(store.getRun());
    menu();
    action('open','playtest');
    action('journal','weekly');
    check(code()===now.code,'Wrong week');
    const challenge=CW.CHALLENGES[now.challengeId];
    check(get('.weekly-heading').textContent.includes(CW.STAKES[challenge.stake].name),'Hidden difficulty');
    fit();
    action('journal-week-play');
    action('start-blind');
    const parked=store.getSideRun('weekly');
    check(parked.challengeId===now.challengeId && parked.seed===now.code,'Official scenario missing');
    menu();trial();
    action('journal-week-resume');
    check(store.getSideRun('weekly').runId===parked.runId && !CWP.getPage(),'Resume mismatch');
    menu();trial();
    click('.weekly-sheet summary');
    fit();
    const last=CWAlmanac.week(now.start,-1);
    action('journal-week-view',last.code);
    check(code()===last.code,'Could not preview archive');
    get('#cw-week-code').value='CW1-20260230';
    click('#cw-week-invite button');
    check(code()===last.code && get('.weekly-feedback').textContent,'Invalid invitation accepted');
    get('#cw-week-code').value=' '+old.code.toLowerCase();
    click('#cw-week-invite button');
    check(code()===old.code,'Invitation was not previewed');
    action('journal-week-play');
    check(get('.weekly-warning') && store.getSideRun('weekly').runId===parked.runId,'Missing confirmation');
    fit();
    action('journal-week-view',old.code);
    check(!get('.weekly-warning') && store.getSideRun('weekly').runId===parked.runId,'Cancel failed');
    action('journal-week-play');
    action('journal-week-replace');
    action('start-blind');
    const replacement=store.getSideRun('weekly');
    check(replacement.seed===old.code && replacement.challengeId===old.challengeId,'Replacement failed');
    menu();trial();
    check(get('.weekly-saved')?.textContent.includes(old.code),'Parked archive hidden');
    action('start-practice',now.puzzle);
    check(!CWP.getPage() && !get('#practice-tools').hidden,'Puzzle did not launch');
    menu();
    check(JSON.stringify(store.getRun())===original,'Campaign was overwritten');
    check(store.getSideRun('weekly').runId===replacement.runId,'Puzzle replaced the Weekly');
  } catch(e){ status=e.message; }
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const width of [390,1366]) {
  test('Weekly preview, archive, invitation, resume, cancellation, replacement and puzzle at '+width+'px',{skip},t=>runTable(t,exercise,{width}));
}
