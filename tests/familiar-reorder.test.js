const test = require("node:test");
const {runPhoneTable,skip} = require("./browser-fixture");

async function reorderPortraits() {
  const check=(ok,msg)=>{ if(!ok)throw Error(CWP.getPage()+' '+msg); };
  const get=s=>document.querySelector(s);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const store=CWProgress.createStore();
  function resume(view) {
    const profile=store.createProfile(view);
    const run=CW.newRun('theme13');
    run.familiars=['merlin','paper_king','coven'];
    if(view==='pack' || view==='shop') {
      Object.assign(run,{phase:'payout',payout:{total:40}});
      CW.cashOut(run);
      if(view==='pack') {
        run.offers[0]='familiar_egg';
        check(CW.buy(run,0),'open test pack');
      }
    }
    store.saveRun(run);
    CWP.open('profiles');
    get('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
    get('[data-cw="continue-run"]').click();
    check(CWP.getPage()===view,'wanted '+view);
  }
  const order=()=>store.getRun().familiars.join(',');
  const center=card=>{
    const box=card.getBoundingClientRect();
    check(box.width && box.height,'missing portrait');
    return {clientX:box.left+box.width/2,clientY:box.top+box.height/2};
  };
  function touch(type,card,point=center(card),pointerType='touch') {
    card.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:8,pointerType,button:0,
      buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true,...point}));
  }
  const click=card=>card.dispatchEvent(new MouseEvent("click",{detail:1,bubbles:true,cancelable:true}));
  const active=()=>get('.roost-dragging .lifted');
  const preview=()=>get('.moon-preview[open]');
  const before='merlin,paper_king,coven',after='paper_king,merlin,coven';
  async function exercise(selector) {
    const cards=()=>[...document.querySelectorAll(selector)];
    const [first,second]=cards();
    check(cards().length===3 && order()===before,'initial inventory');
    first.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const origin=center(first),destination=center(second);
    check(document.elementFromPoint(origin.clientX,origin.clientY)?.closest('button')===first,'portrait center obscured');
    touch('pointerdown',first);
    touch('pointermove',first,destination);
    touch('pointerup',first,destination);
    click(first);
    await wait(280);
    check(!active() && !preview() && order()===before,'scroll must never inspect or reorder');

    touch('pointerdown',first,origin);
    touch('pointerup',first,origin);
    click(first);
    check(preview(),'quick tap should inspect');
    check(get('[data-preview-action="1"]').textContent.includes('Move'),'retain one-handed move actions');
    get('.moon-preview-close').click();

    touch('pointerdown',first,origin);
    await wait(280);
    check(active(),'holding the portrait should lift it');
    const move=new TouchEvent('touchmove',{bubbles:true,cancelable:true});
    first.dispatchEvent(move);
    check(move.defaultPrevented,'held drag allowed page to scroll');
    const raised={...destination,clientY:destination.clientY-95};
    touch('pointermove',first,raised);
    const slot=active();
    const rail=slot.closest('#familiars,.companion-slots,.pack-fan-scroll').getBoundingClientRect();
    const art=first.querySelector('.grimoire-card') || first;
    const face=art.getBoundingClientRect();
    check(face.top>=rail.top-1 && face.bottom<=rail.bottom+1,'finger drift hid the portrait');
    check(parseFloat(getComputedStyle(slot).outlineWidth)>=2,'missing pickup outline');
    touch('pointercancel',first,destination);
    check(!active() && !get('.reorder-preview') && order()===before,'cancel must restore order');
    touch('pointerdown',first,origin);
    await wait(280);
    touch('pointermove',first,destination);
    check(get('.reorder-preview') && order()===before,'preview should be reversible');
    touch('pointerup',first,destination);
    click(cards()[1]);
    check(!active() && !preview() && order()===after,'drop should save once and suppress stray click');
    check(document.activeElement===cards()[1],'moved portrait must retain focus');
    cards()[1].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',altKey:true,bubbles:true,cancelable:true}));
    check(order()===before,'Alt+Arrow should also reorder');

    const handle=cards()[0].parentElement.querySelector('.familiar-drag-handle');
    if(handle?.offsetWidth) {
      touch('pointerdown',handle);
      touch('pointerup',handle);
      click(handle);
      check(preview(),'quick grip tap should also inspect');
      get('.moon-preview-close').click();
    }
    const source=handle || cards()[0], pointer=handle?'touch':'mouse';
    touch('pointerdown',source,origin,pointer);
    touch('pointermove',source,destination,pointer);
    touch('pointerup',source,destination,pointer);
    check(order()===after,'immediate grip or mouse drag must still work');
  }
  resume('select');
  await exercise('.companion-slots [data-companion]');
  get('.companion-slots [data-companion="1"]').click();
  get('[data-preview-action="0"]').click();
  check(order()===before,'move action must move left');
  get('[data-cw="start-blind"]').click();
  await exercise('#familiars [data-item]');
  resume('shop');
  await exercise('.moon-roost [data-companion]');
  resume('pack');
  const originalPack=JSON.stringify(store.getRun().pack);
  await exercise('.pack-fan-card[data-owned-category="familiars"]');
  check(JSON.stringify(store.getRun().pack)===originalPack,'reordering must leave pack choices intact');
}

test('hold a familiar portrait across blind picker, table, shop and pack inventory',{skip},t=>
  runPhoneTable(t,reorderPortraits,{sizes:[[320,568],[360,640],[844,390]],budget:24000,
    setup:()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone'})}));
