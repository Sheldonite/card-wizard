const test=require("node:test");
const {runPhoneTable,skip}=require("./browser-fixture");

function checkTable() {
  const el=selector=>document.querySelector(selector);
  const rect=selector=>{
    const target=el(selector);
    if(!target)throw Error('Missing '+selector);
    return target.getBoundingClientRect();
  };
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const visible=selector=>{
    const r=rect(selector);
    check(r.width>0 && r.height>0 && r.left>=-1 && r.right<=innerWidth+1 && r.top>=-1 && r.bottom<=innerHeight+1,selector+" outside phone "+[r.x,r.y,r.width,r.height].map(Math.round));
  };
  const store=CWProgress.createStore();
  const profile=store.createProfile("Table "+innerWidth);
  const run=CW.newRun("LEARN91");
  Object.assign(run,{blind:2,bossId:"sandglass",round:3,money:1234,
    familiars:["window_basilisk","coven","merlin","paper_king","twin_lights"],consumables:["ascend","star_twins"]});
  CW.startBlind(run);
  run.score=12345678;
  run.target=14554067;
  store.saveRun(run);
  CWP.open("profiles");
  el('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
  el('[data-cw="continue-run"]').click();
  for(const selector of ['.wordmark span','#table-kitten','.header-more','.blind-details-summary',
    '#target','#round-score','#hands','#discards','#money','.score-ledger-btn',
    '#familiars .familiar-slot:last-child','#spells > :last-child','#hand .playing-card:first-child',
    '#hand .playing-card:last-child','.action-btn.play','.action-btn.discard'])visible(selector);
  check(rect('.wordmark span').right<=rect('.header-tools').left+1,'Tools cover title');
  check(el('.blind-details-summary').scrollWidth<=el('.blind-details-summary').clientWidth+1,'Rule clipped');
  check(el('#familiars').scrollWidth<=el('#familiars').clientWidth+1,'Clipped Familiar');
  check(el('#spells').scrollWidth<=el('#spells').clientWidth+1,'Clipped spell');
  check(rect('#money').right<=rect('.score-ledger-btn').left,'Ledger covers money');
  check(rect('#round-score').height<52,'Score wraps');
  check(rect('#hand .playing-card').height>=43,'Ranks too small');
  const more=el('.header-more');
  more.click();
  for(const sel of ['.compact-run-info','#sound-btn','[data-action="settings"]'])visible(sel);
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));
  check(more.getAttribute('aria-expanded')==='false','Menu escape');
  el('#familiars .item-card').click();
  const settle=()=>el('.moon-preview').getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===1).forEach(a=>a.finish());
  settle();
  visible('.moon-preview .preview-art .familiar-tarot');
  visible('.moon-preview-actions button:last-child');
  check(rect('.preview-art .familiar-tarot').width>rect('#familiars .item-card').width*1.5,'Portrait did not enlarge');
  el('.moon-preview-close').click();
  const card=el('#hand .playing-card');
  const play=rect('.action-btn.play');
  card.click();
  check(card.getAttribute('aria-pressed')==='true','Card not selected');
  check(el('#table-kitten').dataset.mood==='watch','Dealer not watching');
  CWP.inspect(card);
  settle();
  visible('.moon-preview .moon-preview-card');
  el('.moon-preview-close').click();
  check(card.getAttribute('aria-pressed')==='true','Inspect lost selection');
  const last=el('#hand .playing-card:last-child');
  last.click();
  el('#hand').getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===1).forEach(a=>a.finish());
  const draw=rect('.deck-count');
  check(!draw.width || draw.bottom<=last.getBoundingClientRect().top,'Deck count overlaps selection');
  const selectedPlay=rect('.action-btn.play');
  check(Math.abs(selectedPlay.x-play.x)<1 && Math.abs(selectedPlay.width-play.width)<1,'Play moved on selection');
  check(rect('.clear-sel-btn').height>=44,'Small clear button');
}
test("mobile table keeps counts, controls, full roster and inspected portraits visible",{skip},t=>
  runPhoneTable(t,checkTable,{setup:()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone'}),
    sizes:[[320,568],[360,640],[375,667],[390,844],[412,915],[480,800],[540,960],[600,800],[568,320],[667,375],[844,390]]}));
