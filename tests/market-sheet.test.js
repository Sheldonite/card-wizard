const test=require('node:test');
const {runPhoneTable,skip}=require('./browser-fixture');

async function exerciseSheet() {
  const check=(ok,msg)=>{if (!ok) throw Error(msg);};
  const get=selector=>document.querySelector(selector);
  const rect=el=>el.getBoundingClientRect();
  const store=CWProgress.createStore();
  const profile=store.createProfile('Compare');
  const run=CW.newRun('theme13');
  Object.assign(run,{phase:'payout',payout:{total:25},shopsVisited:4,familiars:['merlin'],consumables:['ascend','silver_beam']});
  CW.cashOut(run);
  run.offers.splice(0,3,'star_twins','card_H_13_mult_foil_red','familiar_egg');
  const initial=run.money;
  store.saveRun(run);
  CWP.open('profiles');
  get('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
  get('[data-cw="continue-run"]').click();
  const phone=innerWidth<1000;
  const first=get('.moon-purchase');
  check(first.dataset.cw===(phone?'inspect-offer':'buy-blocked'),'unexpected input mode');
  const body=get('.cw-body'),sheet=()=>get('dialog.market-sheet[open]');
  const tap=(node,type,x,y)=>node.dispatchEvent(new PointerEvent(type,{
    pointerId:11,clientX:x,clientY:y,isPrimary:true,pointerType:'touch',button:0,
    bubbles:true,cancelable:true,detail:type==='click'?1:0
  }));
  function contact(node,dx=0,dy=0,stop='pointerup') {
    const box=rect(node),x=box.left+box.width/2,y=box.top+box.height/2;
    tap(node,'pointerdown',x,y);
    tap(node,'pointermove',x+dx,y+dy);
    tap(node,stop,x+dx,y+dy);
    tap(node,'click',x+dx,y+dy);
  }
  const see=(name,selector)=>{
    check(sheet(),'expected preview for '+name);
    sheet().getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===1).forEach(a=>a.finish());
    const title=get('#item-preview-name').textContent;
    check(title===name,'expected '+name+' got '+title);
    const visible=el=>{
      const b=rect(el);
      return b.width>0 && b.height>0 && b.top>=-1 && b.bottom<=innerHeight+1 && b.left>=-1 && b.right<=innerWidth+1;
    };
    const face=get('.market-sheet .preview-art '+selector);
    check(face && visible(face) && rect(face).width>=65,'missing or clipped art for '+name);
    check(sheet().scrollWidth<=sheet().clientWidth+1,'sheet wider than screen');
    check(visible(get('#market-terms')) && rect(get('.market-copy')).height>=38,'hidden details');
    for (const b of sheet().querySelectorAll('button:not([inert] *)')) {
      check(visible(b) && rect(b).width>=48 && rect(b).height>=48,'small or clipped button '+b.outerHTML.slice(0,80));
    }
  };
  function swipe(dx,dy=0,stop) {
    const box=rect(get('.market-sheet .preview-art'));
    const target=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
    check(target.closest('.preview-art') && getComputedStyle(target.closest('.preview-art')).touchAction==='none',
      'a swipe on the art can be lost to native scrolling');
    contact(target,dx,dy,stop);
  }
  contact(first,0,-31);
  contact(first,0,0,'pointercancel');
  check(!sheet() && store.getRun().money===initial,'scroll or cancel opened an offer');
  contact(first);
  see('The Twins','.cw-item-image');
  check(get('[data-preview-action="0"]').disabled && !get('[data-preview-action="1"]').disabled &&
    get('#market-terms').textContent.includes('Spell slots full'),'inventory full should still allow direct cast');
  contact(get('[data-preview-action="1"]'));
  check(sheet() && store.getRun().money===initial,'rapid tap spent coins');
  swipe(-100,5,'pointercancel');
  see('The Twins','.cw-item-image');
  swipe(-95);
  see('King of Hearts','.moon-preview-card');
  check(get('#market-effects').textContent.includes('Foil'),'missing modifiers');
  get('[data-step="1"]').click();
  see('Familiar Egg','.moon-parcel');
  sheet().dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
  see('King of Hearts','.moon-preview-card');
  swipe(100);
  swipe(100);
  see('Counter Extension','.moon-warrant');
  const pos=body.scrollTop;
  swipe(4,94);
  check(!sheet() && body.scrollTop===pos && document.activeElement===first && store.getRun().money===initial,
    'downward dismissal changed focus, position or cash');
  const other=get('.moon-purchase[data-value="1"]');
  contact(other);
  see('King of Hearts','.moon-preview-card');
  swipe(100);
  see('The Twins','.cw-item-image');
  const buyCast=get('[data-preview-action="1"]');
  buyCast.click();
  buyCast.click();
  await new Promise(resolve=>setTimeout(resolve,710));
  const result=store.getRun();
  check(!sheet() && result.money===initial-3 && result.levels.Pair===2 && result.consumables.length===2 &&
    !result.offers[0] && result.offers[1],'browse then buy & cast should transact exactly once');
  if (!phone) {
    get('.moon-purchase[data-value="1"]').click();
    check(!sheet() && store.getRun().money===initial-9,'mouse lost direct purchase');
  }
}

test('compare shop items in place with swipes, cancellation and direct casting on phones and hybrid screens',{skip},t=>
  runPhoneTable(t,exerciseSheet,{sizes:[[320,568],[390,844],[430,932],[568,320],[844,390],[1366,900]],
    setup:()=>{if(innerWidth<1000) Object.defineProperty(navigator,'userAgent',{value:'iPhone'});}}));

async function lantern() {
  const check=(ok,msg)=>{if (!ok) throw Error(msg);};
  const get=selector=>document.querySelector(selector);
  const store=CWProgress.createStore();
  const profile=store.createProfile('Lantern');
  const run=CW.newRun('theme13');
  Object.assign(run,{phase:'payout',payout:{total:25}});
  CW.cashOut(run);
  run.ferryman={upgrade:'smugglers_lantern'};
  run.offers[2]='familiar_egg';
  run.offers[3]='scroll_case';
  const initial=run.money, single=CW.lanternPack(run,2), full=CW.lanternPack(run,3);
  store.saveRun(run);
  CWP.open('profiles');
  get('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
  get('[data-cw="continue-run"]').click();
  get('[data-cw="market-jump"][data-value="moon-packs"]').click();
  const body=get('.cw-body'), buy=()=>get('.market-sheet [data-preview-action="0"]');
  get('[data-cw="inspect-lantern"][data-value="2,0"]').click();
  check(get('#market-effects').textContent.includes('removes the rest'),'missing single-card warning');
  await new Promise(resolve=>setTimeout(resolve,320));
  // Repeated taps on the right of the old Buy button overlap Next blind.
  const bounds=buy().getBoundingClientRect();
  const touch=node=>{
    for(const type of ['pointerdown','pointerup','click']) node.dispatchEvent(new PointerEvent(type,{
      isPrimary:true,pointerId:4,pointerType:'touch',button:0,bubbles:true,cancelable:true,
      detail:type==='click'?1:0,clientX:bounds.right-19,clientY:bounds.top+bounds.height/2
    }));
  };
  touch(buy());
  touch(get('.moon-next'));
  const result=store.getRun();
  check(CWP.getPage()==='shop' && result.money===initial-single.cost && result.familiars.includes(single.choices[0]),
    'single card was charged incorrectly or repeated tap left shop');
  get('[data-cw="inspect-lantern"][data-value="3,0"]').click();
  check(buy().disabled && get('#market-terms').textContent.includes('Lantern used'),'spent Lantern was actionable');
  get('.moon-preview-close').click();
  const top=body.scrollTop;
  get('[data-cw="inspect-offer"][data-value="3"]').click();
  buy().click();
  check(CWP.getPage()==='pack' && JSON.stringify(store.getRun().pack.choices)===JSON.stringify(full.choices),
    'full pack lost revealed cards');
  get('[data-cw="close-pack"]').click();
  check(CWP.getPage()==='shop' && body.scrollTop===Math.min(top,body.scrollHeight-body.clientHeight),
    'leaving pack lost shop position');
}

test('revealed packs protect against duplicate taps and keep full-pack purchases available',{skip},t=>
  runPhoneTable(t,lantern,{sizes:[[320,568],[390,844],[844,390]],
    setup:()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone'})}));
