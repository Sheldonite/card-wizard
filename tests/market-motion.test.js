const test=require('node:test');
const {runPhoneTable,skip}=require('./browser-fixture');

function transfers() {
  const get=s=>document.querySelector(s);
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const click=s=>{check(get(s),'Missing '+s);get(s).click();};
  CWWalkthrough.init({storage:null});
  const store=CWProgress.createStore();
  const profile=store.createProfile('Transfers');
  const run=CW.newRun('theme13');
  Object.assign(run,{phase:'payout',payout:{total:6},money:42,familiars:['merlin']});
  CW.cashOut(run);
  run.offers.splice(0,2,'plume_ferret','winter_stamp');
  run.freeReroll=1;
  store.saveRun(run);
  CWP.open('profiles');
  click('[data-cw="change-profile"][data-value="'+profile.id+'"]');
  click('[data-cw="continue-run"]');
  get('.cw-walkthrough:not([hidden]) .cw-wt-skip')?.click();
  function purchase(index) {
    const prior=get('.market-flight,.market-spend');
    const onBottom=phone && index===1;
    if (onBottom) {
      click(owned);
      const stock=get('.moon-stock .moon-art').getBoundingClientRect();
      check(stock.bottom<get('.market-jumps').getBoundingClientRect().bottom,'Expected offscreen stock');
      click('.moon-vouchers .moon-purchase');
      click('.market-sheet [data-step="1"]');
    } else click('.moon-purchase[data-value="'+index+'"]');
    if (get('.moon-preview[open]')) {
      check(get('.market-flight,.market-spend')===prior,'Inspection spent coins');
      const start=get('.market-sheet .preview-art').getBoundingClientRect();
      const faceWidth=get('.market-sheet .preview-art').firstElementChild.offsetWidth;
      click('[data-preview-action="0"]');
      const sprite=get('.market-flight')?.getBoundingClientRect();
      const artwork=get('.market-flight > .moon-art');
      check(artwork && Math.abs(artwork.offsetWidth-faceWidth)<2,'Flying art stretched beyond the preview');
      check(sprite && Math.abs(sprite.x+sprite.width/2-start.x-start.width/2)<2 &&
        Math.abs(sprite.y+sprite.height/2-start.y-start.height/2)<2,'Transfer did not start at the visible preview');
    }
  }
  const owned='.market-jumps [data-value="moon-roost"]';
  const phone=innerWidth<900;
  purchase(0);
  check(store.getRun().familiars[1]==='plume_ferret','Purchase failed');
  const face=get('.market-flight');
  check(face?.inert && !face.querySelector('button') && getComputedStyle(face).pointerEvents==='none','Flight can capture taps or is missing');
  check(get('.market-spend') && get('[data-market-glow="balance"]'),'Missing visible payment');
  check(get('.moon-roost [data-companion="0"]').dataset.marketGlow==='pair','Missing Merlin synergy');
  const target=get(phone ? owned : '.moon-roost [data-companion="1"]');
  check(target.dataset.marketGlow==='pair','Pair did not land on its visible target');
  const animation=face.getAnimations()[0];
  check(animation,'Missing flight animation');
  animation.pause();
  animation.currentTime=animation.effect.getTiming().duration;
  const end=face.getBoundingClientRect(), rect=target.getBoundingClientRect();
  check(Math.abs(end.x+end.width/2-rect.x-rect.width/2)<2 &&
    Math.abs(end.y+end.height/2-rect.y-rect.height/2)<2,'Transfer missed the receiving slot');

  purchase(1);
  check(!face.isConnected,'Stale flight after second action');
  check(store.getRun().consumables[0]==='winter_stamp','Spell purchase failed');
  check(get('.moon-roost [data-slot="0"]').dataset.marketGlow==='arrived' ||
    (phone && get(owned).dataset.marketGlow==='arrived'),'Spell missed inventory');
  click('.moon-reroll');
  check(!get('.market-flight,.market-spend,[data-market-glow="balance"]'),'Free roll looked paid');
  check(get('.moon-reroll[data-market-glow]'),'Missing free reroll cue');
  check([...document.querySelectorAll('.moon-stock .moon-art')].every(el=>el.getAnimations().length),'No reroll animation');
  check(!get('.moon-packs .moon-art').getAnimations().length,'Unchanged pack was animated');
  click('.moon-reroll');
  check(get('.market-spend'),'Missing paid reroll feedback');
  const media=window.matchMedia;
  window.matchMedia=q=>q.includes('prefers-reduced-motion') ? {matches:true} : media(q);
  click('.moon-reroll');
  check(!get('.market-flight,.market-spend') && !get('.moon-stock .moon-art').getAnimations().length,'Reduced motion ignored');
  check(get('.moon-reroll[data-market-glow]') && get('[data-market-glow="balance"]'),'Missing stationary cues');
}

test('shop transactions animate the real destination and distinguish free, paid and reduced motion rerolls',
  {skip},t=>runPhoneTable(t,transfers,{
    sizes:[[320,568],[390,844],[568,320],[844,390],[1366,900]],
    setup:()=>{if (innerWidth<900) Object.defineProperty(navigator,'userAgent',{value:'iPhone'});}
  }));
