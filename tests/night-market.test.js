const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine');
const market=require('../night-market');
const {runTable,runPhoneTable,skip}=require('./browser-fixture');

function store(seed='theme13',extra={}) {
  const r=game.newRun(seed);
  Object.assign(r,{phase:'payout',payout:{total:6},shopsVisited:4,familiars:['merlin'],money:54},extra);
  game.cashOut(r);
  return r;
}

test('specialty counters keep their promise through paid or free rerolls and reloads',()=>{
  for (const [seed,theme] of [['theme0','spell'],['theme13','familiar'],['theme47','star']]) {
    const r=store(seed), clone=game.restore(structuredClone(r));
    assert.equal(r.marketNight.kind,theme);
    r.freeReroll=clone.freeReroll=1;
    for(let i=0;i<5;i++) {
      const first=game.item(r.offers[0]);
      assert.equal(first.kind==='familiar'?'familiar':first.effect==='level'?'star':first.pool || 'spell',theme);
      assert.deepEqual(r.offers,clone.offers);
      assert.equal(r.rng,clone.rng);
      assert.ok(game.reroll(r));
      assert.ok(game.reroll(clone));
    }
    game.leaveShop(r);
    assert.equal(r.marketNight,undefined);
  }
  for(const extra of [{shopsVisited:0},{dailyKey:'2025-10-01'},{sideSlot:'weekly'},{playtest:'first_pair'},{challengeId:'last_petal'}]) {
    assert.equal(store('theme13',extra).marketNight,undefined);
  }
});

test('a merchant swap never sells, repeats, removes eternal cards or trades away required capacity and credit',()=>{
  const r=store();
  r.familiars=['merlin','coven~~eternal','silken_broker','mooncalf~negative','night_owl','window_basilisk'];
  r.money=-4;
  r.jokerMemory.merlin={bonus:11};
  const choices=game.tradeChoices(r);
  assert.deepEqual(choices,['merlin','night_owl','window_basilisk']);
  const from=structuredClone(r), wanted=r.offers[0];
  assert.equal(game.tradeFamiliar(r,'merlin','coven'),false);
  assert.equal(game.tradeFamiliar(r,'coven~~eternal',wanted),false);
  assert.deepEqual(r,from);
  assert.ok(game.tradeFamiliar(r,'merlin',wanted));
  assert.equal(r.offers[0],null);
  assert.ok(!r.familiars.includes('merlin'));
  assert.equal(r.jokerMemory.merlin,undefined);
  assert.equal(r.familiars.at(-1).split('~')[0],wanted);
  assert.equal(r.money,-4);
  assert.equal(r.stats.purchases,from.stats.purchases);
  r.money=10;
  assert.ok(game.reroll(r));
  assert.equal(game.tradeChoices(r).length,0);
  assert.equal(game.tradeFamiliar(r,'window_basilisk',r.offers[0]),false);
});

test('forecast follows the actual ante and boss without mutating a save or consuming RNG',()=>{
  for(const blind of [0,1,2]) {
    const r=store('forecast',{blind});
    const before=structuredClone(r);
    const view=game.shopForecast(r);
    assert.deepEqual(r,before);
    game.leaveShop(r);
    assert.equal(view.ante,r.ante);
    assert.equal(view.boss.name,game.blindInfo(r,2).name);
    game.startBlind(r);
    assert.equal(r.target,view.next.target);
  }
});

test('shop estimates share payout math for rate, cap, Gilded Guild, Mooncalf, rental, silence and debt',()=>{
  const r=store();
  r.money=21;
  const calc=(cost,id)=>game.shopQuote(r,cost,game.item(id));
  assert.equal(calc(5,'mooncalf').after,6);
  assert.equal(calc(1,'mooncalf~~rental').after,6);
  assert.equal(calc(11,'savings_bond').after,2);
  r.money=23;
  assert.equal(calc(11,'savings_bond').after,3);
  assert.equal(calc(25,'merlin').after,0);
  r.money=50;
  assert.equal(calc(10,'deep_pockets').after,8);
  r.grimoireMode=true;
  r.familiars=['silken_broker','coin_cicada','gilded_harrier'];
  assert.equal(calc(5,'gilded_eye').after,8);
  r.grimoireMode=false;
  r.vouchers=['savings_bond','silver_ledger'];
  r.familiars=['mooncalf'];
  r.money=13;
  assert.equal(calc(3,'merlin').after,6);
  r.blind=1; r.bossId='hollow_crown';
  assert.equal(calc(3,'merlin').after,3);
  r.bossDisabled=true;
  assert.equal(calc(3,'merlin').after,6);
  r.rules.noInterest=true;
  assert.equal(calc(0,'merlin').after,0);
});

test('purchase labels use the actual cost and distinguish cash left from debt',()=>{
  const r=store();
  r.money=10;
  assert.equal(market.balanceAfter(r,game.price(r,'familiar_egg')),'$4 left');
  assert.equal(market.balanceAfter(r,10),'$0 left');
  assert.equal(market.balanceAfter(r,12),'$2 in debt');
  assert.equal(r.money,10);
});

function exercise() {
  let status='passed';
  try {
    const get=s=>document.querySelector(s);
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const click=s=>{check(get(s)?.getClientRects().length,'Missing '+s+' at '+CWP.getPage());get(s).click();};
    const store=CWProgress.createStore();
    const profile=store.createProfile('Merchant test');
    const run=CW.newRun('theme13');
    Object.assign(run,{phase:'payout',payout:{total:6},shopsVisited:4,familiars:['merlin']});
    CW.cashOut(run);
    run.offers[0]='plume_ferret';
    run.offers[1]='paper_king';
    run.offers[2]='familiar_egg';
    store.saveRun(run);
    CWP.open('profiles');
    click('[data-cw="change-profile"][data-value="'+profile.id+'"]');
    click('[data-cw="continue-run"]');
    check(get('.moon-outlook').textContent.includes('450'),'Wrong next blind');
    check(!/interest/i.test(get('.moon-outlook').textContent),'Shop still forecasts interest');
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,'Shop overflows horizontally');
    const offer=get('.moon-stock .moon-purchase');
    const egg=get('.moon-packs .moon-purchase[data-value="2"]');
    check(get('[data-rare] .moon-pin')?.textContent.includes('Rare'),'Rare find is not marked');
    check(get('[data-pairing] .moon-pin')?.textContent.includes('Pairing'),'Pairing is not marked');
    if(offer.dataset.cw==='inspect-offer'){
      egg.click();
      const eggText=get('.moon-preview-body').textContent;
      check(eggText.includes('$4 left after purchase') && !/interest|purse/i.test(eggText),'Confusing Egg preview '+eggText);
      check(get('[data-preview-action="0"]').textContent.includes('$6'),'Missing Egg price');
      click('.moon-preview-close');
      offer.click();
      check(get('.moon-preview-body').textContent.includes('$7 left after purchase'),'Wrong touch balance');
      check(get('.moon-preview-body').textContent.includes('Merlin'),'Missing touch combination');
      click('.moon-preview-close');
    } else {
      egg.focus();
      const eggText=get('#cw-card-tooltip').textContent;
      check(eggText.includes('Buy for $6 · $4 left') && !/interest|purse/i.test(eggText),'Confusing Egg tooltip '+eggText);
      offer.focus();
      check(get('#cw-card-tooltip').textContent.includes('Buy for $3 · $7 left'),'Wrong keyboard balance');
      check(get('#cw-card-tooltip').textContent.includes('Merlin'),'Missing keyboard combination');
    }
    click('[data-cw="night-trade"]');
    click('[data-preview-action="0"]');
    check(get('.moon-preview-body').textContent.includes('growth'),'No preview');
    click('[data-preview-action="1"]');
    check(store.getRun().familiars[0]==='merlin','Cancel changed roost');
    click('[data-cw="night-trade"]');
    click('[data-preview-action="0"]');
    click('[data-preview-action="0"]');
    check(store.getRun().marketNight.traded && !get('.moon-swap'),'Trade did not persist');
  } catch(e) {status=e.message;}
  document.body.replaceChildren(Object.assign(document.createElement('output'),{id:'gesture-result',textContent:status}));
}
for(const width of [390,1366]) {
  test('market inspection, preview, cancellation and confirmed trade at '+width+'px',{skip},t=>runTable(t,exercise,{width}));
}

function phoneMarket() {
  const get=selector=>document.querySelector(selector);
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  CWWalkthrough.init({storage:null});
  const store=CWProgress.createStore();
  const profile=store.createProfile('Market '+innerWidth);
  const run=CW.newRun('theme13');
  Object.assign(run,{phase:'payout',payout:{total:6},shopsVisited:4,familiars:['merlin']});
  CW.cashOut(run);
  run.offers.splice(0,3,'plume_ferret','paper_king','familiar_egg');
  store.saveRun(run);
  CWP.open('profiles');
  get('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
  get('[data-cw="continue-run"]').click();
  const body=get('.cw-body');
  const nav=get('.market-jumps');
  const visible=el=>{
    const rect=el.getBoundingClientRect();
    return rect.height>0 && rect.width>0 && rect.left>=0 && rect.right<=innerWidth &&
      rect.top>=nav.getBoundingClientRect().bottom && rect.bottom<=body.getBoundingClientRect().bottom;
  };
  const checkCounter=()=>{
    check(body.scrollWidth<=body.clientWidth+1,'Counter overflows');
    check(nav.getBoundingClientRect().height>=44,'Navigation is missing');
    check(nav.querySelector('[aria-current="location"]')?.dataset.value==='moon-stock','Shop opened on the wrong section');
    check(!get('.moon-roost .roost-purse').offsetHeight,'Balance is duplicated');
    const prices=[...document.querySelectorAll('.moon-stock .moon-price')];
    check(prices.length===2 && prices.every(visible),'Opening prices obscured');
  };
  checkCounter();
  const skipGuide=get('.cw-walkthrough:not([hidden]) .cw-wt-skip');
  check(skipGuide && visible(skipGuide),'Guide cannot be dismissed');
  skipGuide.click();
  checkCounter();
  for (const [jump,child] of [['moon-packs','.moon-price'],['moon-vouchers','.moon-price'],
      ['moon-roost','.moon-companion'],['moon-stock','.moon-price']]) {
    get('[data-cw="market-jump"][data-value="'+jump+'"]').click();
    check(visible(get('.'+jump+' '+child)),jump+' hidden after section jump');
  }
}
test('phone market opens on prices and links reach every shelf and the inventory',{skip},t=>
  runPhoneTable(t,phoneMarket));
