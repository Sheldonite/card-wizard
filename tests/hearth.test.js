const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine');
const {createStore} = require('../progression');
const {week} = require('../almanac');
require('../mastery');
const hearth = require('../hearth');
const {runTable,skip} = require('./browser-fixture');

test('the hearth follows campaign milestones without changing the run or profile',()=>{
  const store=createStore(null), campaign=game.newRun();
  const fresh=hearth.room(store.getProgress());
  assert.equal(fresh.flame,0);
  assert.equal(fresh.next.how,'Clear your first blind.');
  assert.deepEqual(fresh.guests,[]);
  store.saveRun(campaign);
  game.startBlind(campaign);
  campaign.target=1;
  game.play(campaign,campaign.hand.slice(0,5).map(c=>c.id));
  store.saveRun(campaign);
  const p=store.getProgress();
  const first=hearth.room(p);
  assert.equal(first.flame,1);
  assert.equal(first.next.how,'Reach Ante 2.');
  assert.deepEqual(store.getProgress(),p);
  p.chronicle.bosses.thorn={clears:3};
  assert.equal(hearth.room(p).flame,2);
  p.stats.wins=1;
  assert.equal(hearth.room(p).flame,3);
  p.stats.bestEndlessAnte=9;
  const id=week().code;
  p.weekly[id]={goal:false};
  const before=hearth.room(p);
  p.weekly[id].goal=true;
  p.collection.find(g=>g.key==='spectral').entries[0].discovered=true;
  const veteran=hearth.room(p);
  assert.equal(veteran.flame,4);
  assert.equal(veteran.cups[0].gold,true);
  assert.equal(veteran.cups[0].name,game.BOSSES.thorn.name);
  assert.equal(veteran.spells.length,1);
  assert.equal(veteran.ornaments.length,before.ornaments.length+1);
  assert.match(hearth.lobby(p,{},String),new RegExp(week().season.prize));
});

test('visitors can be pinned only from the active collection and pinned choices stay local to that profile',()=>{
  const store=createStore(null), data=store.getProgress(), prefs={};
  const options={getSettings:()=>prefs,setSetting:(k,v)=>prefs[k]=v};
  const guest=hearth.room(data,options);
  assert.equal(guest.visitor,undefined);
  const invite=(value,name='journal-invite')=>hearth.act({name,value,options,data,announce:()=>{}});
  const entries=data.collection.find(g=>g.key==='familiars').entries;
  const rare=entries.find(e=>e.rarity==='Rare' && !e.locked);
  invite(rare.id);
  assert.equal(prefs.parlorGuests,undefined);
  rare.discovered=true;
  entries[0].discovered=true;
  assert.equal(hearth.room(data,options).visitor.id,rare.id);
  invite(entries[0].id);
  assert.equal(hearth.room(data,options).visitor.id,entries[0].id);
  store.createProfile('New visitor');
  assert.equal(hearth.room(store.getProgress(),options).visitor,undefined);
  invite(null,'journal-rotate');
  assert.equal(hearth.room(data,options).pinned,undefined);
  assert.equal(hearth.room(data,options).visitor.id,rare.id);
});

function checkLobby(){
  let status='passed';
  try {
    const find=s=>document.querySelector(s);
    const visible=s=>{
      const el=find(s), rect=el.getBoundingClientRect();
      const target=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
      if(!el.contains(target))throw Error(s+' covered by '+target?.className+' at '+innerWidth+' x '+innerHeight);
    };
    visible('.hearth-seal');
    visible('.dealer-window');
    visible('.parlor-play');
    find('.hearth-seal').click();
    if(!find('.journal-page[data-chapter="hearth"]'))throw Error('No chapter');
    find('.cw-x').click();
    if(CWP.getPage()!=='lobby')throw Error('Missing parlor');
    if(document.activeElement!==find('.hearth-seal'))throw Error('Hearth focus was lost');
    const store=CWProgress.createStore(), profile=store.createProfile('Guests');
    const run=CW.newRun();
    run.familiars=['merlin','coven'];
    run.discovered.push(...run.familiars);
    store.saveRun(run);
    CWP.open('profiles');
    find('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
    find('.hearth-seal').click();
    find('#hearth-guests summary').click();
    find('#hearth-library summary').click();
    const target='#hearth-guests [data-value="coven"]';
    find(target).focus();
    find(target).click();
    if(!find('#hearth-guests').open || !find('#hearth-library').open ||
        document.activeElement!==find(target) || find(target).getAttribute('aria-pressed')!=='true')
      throw Error('Pinning a guest lost focus or collapsed the gallery');
    find('[data-cw="journal-rotate"]').click();
    if(document.activeElement!==find('#hearth-guests summary') || !find('#hearth-guests').open)
      throw Error('Rotating visitors lost keyboard focus');
  } catch(error) {status=error.message;}
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const [width,height] of [[390,844],[844,480],[1280,800]]) {
  test('mantel, dealer and play action remain available at '+width+'px',{skip},t=>runTable(t,checkLobby,{width,height}));
}
