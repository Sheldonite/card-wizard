const test=require('node:test');
const {runPhoneTable,skip}=require('./browser-fixture');

function browseMarket() {
  const get=selector=>document.querySelector(selector);
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const rect=el=>el.getBoundingClientRect();
  const hit=(x,y)=>document.elementFromPoint(x,y)?.closest('button');
  const center=el=>hit(rect(el).left+rect(el).width/2,rect(el).top+rect(el).height/2);
  CWWalkthrough.init({storage:null});
  const store=CWProgress.createStore();
  const profile=store.createProfile('Browsing '+innerWidth);
  const run=CW.newRun('theme13');
  Object.assign(run,{phase:'payout',payout:{total:6},shopsVisited:4,familiars:['merlin']});
  CW.cashOut(run);
  run.offers.splice(0,3,'plume_ferret','card_H_13_mult_foil_red','familiar_egg');
  Object.assign(run,{money:0,catSale:true,freeReroll:1});
  store.saveRun(run);
  CWP.open('profiles');
  get('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
  get('[data-cw="continue-run"]').click();
  const header=rect(get('.cw-head')), title=rect(get('#cw-panel-title')), cat=rect(get('.moon-cat-pet'));
  check(cat.width>=48 && cat.height>=48 && cat.right<title.left,'Pet control overlaps title or is too small');
  for (const event of ['buy','pet','reroll']) {
    CWShopCat.react(event,event==='reroll'?4:undefined);
    const speech=rect(get('.moon-cat-bubble'));
    check(speech.left>=header.left && speech.right<cat.left && speech.top>=header.top && speech.bottom<=header.bottom,
      'Reaction clipped or obscured '+event);
  }
  get('.cw-walkthrough:not([hidden]) .cw-wt-skip')?.click();
  const body=get('.cw-body'), nav=get('.market-jumps'), footer=get('.cw-footer');
  const bottom=rect(footer).top, top=rect(nav).bottom;
  const current=()=>nav.querySelector('[aria-current="location"]')?.dataset.value;
  const jump=name=>{
    nav.querySelector('[data-value="'+name+'"]').click();
    body.dispatchEvent(new Event('scroll'));
    check(current()===name,'Current section after jumping to '+name);
    check(Math.abs(rect(nav).bottom-top)<1,'Sticky sections shifted');
    check(Math.abs(rect(footer).top-bottom)<1,'Footer shifted');
  };
  const reroll=footer.querySelector('.moon-reroll');
  check(reroll?.textContent.includes('FREE') && !reroll.disabled,'Free reroll missing from footer');
  check(rect(reroll).right+96<rect(get('.moon-next')).left,'Reroll and exit are too close');
  for(const el of document.querySelectorAll('.market-jumps button,.cw-footer button')) {
    const r=rect(el);
    check(r.width>=48 && r.height>=48 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight,
      'Clipped or small control '+el.textContent);
    check(center(el)===el,'Covered action '+el.textContent);
  }
  check(body.scrollWidth<=body.clientWidth+1 && footer.scrollWidth<=footer.clientWidth+1,'Sideways overflow');
  check(get('.moon-art .playing-card') && !get('.moon-purchase :is(button,[tabindex])'),'Nested card control');
  check(get('.moon-pin') && get('.moon-price del'),'Fixture needs a badge and sale prices');
  for (const tile of document.querySelectorAll('.moon-purchase')) {
    check(tile.dataset.cw==='inspect-offer' && tile.hasAttribute('data-unavailable') && !tile.disabled,
      'Unavailable item cannot be inspected');
    check(tile.scrollWidth<=tile.clientWidth+1,'Overflowing tile '+tile.innerText);
    for(const part of tile.querySelectorAll('.moon-art,.moon-pin,.moon-title,.moon-price,.moon-unavailable')) {
      const r=rect(part);
      body.scrollTop+=r.top+r.height/2-(top+bottom)/2;
      check(center(part)===tile,'Missed '+part.className+' for '+tile.innerText);
    }
    for(const edge of ['top','bottom']) {
      body.scrollTop+=rect(tile)[edge]-(top+bottom)/2;
      const r=rect(tile), y=edge==='top'?r.top+8:r.bottom-8;
      check(hit(r.left+8,y)===tile && hit(r.right-8,y)===tile,'Missed '+edge+' corners');
    }
  }

  jump('moon-packs');
  const scroll=body.scrollTop;
  center(get('.moon-packs .moon-art')).click();
  check(get('.moon-preview[open]') && get('.moon-preview-reason'),'Tap on unavailable pack did not show details');
  get('.moon-preview-close').click();
  check(store.getRun().money===0 && body.scrollTop===scroll,'Dismissing preview moved the shelf or spent coins');
  get('.cw-footer [data-value="deck"]').click();
  get('.cw-dialog [data-cw="close"]').click();
  check(CWP.getPage()==='shop' && body.scrollTop===scroll,'Returning from deck lost scroll');
  body.scrollTop=body.scrollHeight;
  body.dispatchEvent(new Event('scroll'));
  check(get('.market-jumps [aria-current]')?.dataset.value==='moon-roost','Free scrolling missed Owned');
  check(center(get('.cw-footer .moon-reroll'))===get('.moon-reroll'),'Reroll is covered while browsing Owned');
}

test('phone shop uses whole buttons for stock and keeps controls reachable while browsing',{skip},t=>
  runPhoneTable(t,browseMarket,{setup:()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone'})}));
