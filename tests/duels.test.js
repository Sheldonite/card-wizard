const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine');
const duels=require('../duels');
const atmosphere=require('../boss-atmosphere');
const {runTable,skip}=require('./browser-fixture');

test('each boss has a distinct musical phrase, real rule and a repeatable winning exercise',()=>{
  const phrases=new Set();
  for(const id of Object.keys(game.BOSSES)){
    const s=duels.rematch(id), retry=duels.rematch(id);
    const notes=duels.motif(id);
    assert.ok(notes.every(n=>Number.isFinite(n) && n>=30 && n<=88));
    phrases.add(notes.join(','));
    assert.equal(s.bossId,id);
    assert.equal(s.blind,2);
    assert.equal(s.playtest,'boss-'+id);
    assert.equal(s.target,game.blindInfo(s).target);
    assert.equal(s.hand.length,game.handSize(s),id);
    assert.deepEqual(s.hand,retry.hand);
    assert.deepEqual(s.draw,retry.draw);
    const ids=cards=>cards.map(c=>c.id);
    assert.deepEqual(ids([...s.hand,...s.draw]).sort(),ids(s.deck).sort(),id);
    assert.equal(new Set(ids([...s.hand,...s.draw])).size,52,id);
    const original=ids(s.hand);
    const play=(...indices)=>{
      const pick=indices.map(i=>original[i]);
      const prior=structuredClone(s), preview=game.preview(s,pick);
      assert.deepEqual(s,prior);
      assert.ok(preview && !preview.blocked,id);
      assert.equal(game.play(s,pick).total,preview.total,id);
    };
    switch(id) {
      case 'thorn':case 'cinder':case 'prism':case 'spire':play(2,3);break;
      case 'veil':play(3,4);break;
      case 'paper_door':play(0,1,2);break;
      case 'quiet_bell':case 'moon':case 'eclipse':case 'silver_bolt':case 'starwell':play(0,1,2,3);break;
      case 'mirror':play(2,3);play(0,4,5,6,7);break;
      case 'echo_chamber':case 'braided_seal':play(0,1,2,3);play(4,5);break;
      case 'inkspout':play(2);play(0,1);break;
      case 'sunk_clock':play(2);play(3);play(0,1);break;
      case 'hollow_crown':game.reorder(s,2,0);play(0,1);break;
      case 'candle_eater':game.reorder(s,0,3);game.reorder(s,0,3);play(0,1);break;
      case 'turnstile':play(0,1);break;
      case 'open_circuit':case 'tollkeeper':
        assert.ok(game.discard(s,original.slice(4)));
        original[4]=s.hand[4].id;
        play(0,1,2,3,4);break;
      default:play(0,1,2,3,4);
    }
    assert.equal(s.phase,'payout',id);
    assert.equal(s.chronicle,undefined);
    assert.equal(s.defeatSnapshot,undefined);
    assert.match(duels.payout(s),s.playedCount===1?/One-hand victory/:/Boss defeated/);
  }
  assert.equal(phrases.size,Object.keys(game.BOSSES).length);
  assert.equal(duels.rematch('__proto__'),null);
});

test('boss pressure transitions are reversible and dispelling a boss removes them',()=>{
  const felt={dataset:{}};
  const run=duels.rematch('thorn');
  const apply=()=>atmosphere.applyTableTheme(felt,null,run);
  apply(); assert.equal(felt.dataset.duelPressure,undefined);
  run.score=run.target*.75; apply(); assert.equal(felt.dataset.duelPressure,'close');
  run.hands=1; apply(); assert.equal(felt.dataset.duelPressure,'last');
  run.bossDisabled=true; apply(); assert.equal(felt.dataset.duelPressure,undefined);
  run.bossDisabled=false; run.blind=0; apply(); assert.equal(felt.dataset.bossId,undefined);
  assert.equal(duels.payout(run),'');
});

function setup(){
  localStorage.setItem('card-wizard.settings.1',JSON.stringify({muted:true,reducedMotion:true,speed:3}));
}
async function exercise(){
  let status='passed';
  const get=s=>document.querySelector(s);
  const check=(v,msg)=>{if(!v)throw Error(msg);};
  const click=s=>{const btn=get(s);check(btn?.getClientRects().length && !btn.disabled,'Unavailable '+s+' at '+CWP.getPage());btn.click();};
  const action=(a,v)=>click('[data-cw="'+a+'"]'+(v?'[data-value="'+v+'"]':''));
  try {
    const store=CWProgress.createStore();
    click('.parlor-play');
    click('[form="cw-new-run"]');
    action('start-blind');
    click('[data-action="menu"]');
    const campaign=JSON.stringify(store.getRun()),records=JSON.stringify(store.getProgress().chronicle);
    action('journal');
    action('journal','bosses');
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,'Boss roster overflows');
    action('journal-duel','thorn');
    check(get('#felt').dataset.bossId==='thorn','Boss not applied');
    check(!get('.cw-boss-banner'),'Reduced motion ignored');
    for(const card of CWDuels.rematch('thorn').hand.slice(2,4))click('#hand [data-card="'+card.id+'"]');
    click('[data-action="play"]');
    for(let i=0;i<100 && get('.is-resolving-hand');i++)await new Promise(resolve=>setTimeout(resolve,30));
    check(CWP.getPage()==='playtest-end' && get('.duel-perfect'),'Missing one-hand award');
    action('practice-again');
    check(get('#felt').dataset.bossId==='thorn','No retry');
    click('#practice-tools [data-action="menu"]');
    check(get('[data-chapter="bosses"]'),'No return to records');
    check(JSON.stringify(store.getRun())===campaign && JSON.stringify(store.getProgress().chronicle)===records,'Practice changed the save');
    click('.cw-x');
    const scenes=[], original=CWSound.setScene;
    CWSound.setScene=(scene,...args)=>{scenes.push(scene);original(scene,...args);};
    const fresh=store.createProfile('Parked');
    const boss=CW.newRun();
    boss.blind=2;
    boss.bossId='thorn';
    CW.startBlind(boss);
    store.saveRun(boss);
    CWP.open('profiles');
    action('change-profile',fresh.id);
    check(!scenes.includes('boss'),'Boss audio in lobby');
    action('continue-run');
    check(scenes.at(-1)==='boss','Missing music in fight');
    click('[data-action="menu"]');
    check(scenes.at(-1)==='menu','Boss music continues over the parlor');
  }catch(error){status=error.message;}
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const width of [390,1366])test('Boss Journal, practice, award and safe return at '+width+'px',{skip},t=>runTable(t,exercise,{width,setup}));
