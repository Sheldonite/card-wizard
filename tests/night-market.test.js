const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine');
const market=require('../night-market');
const {runTable,skip}=require('./browser-fixture');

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
  assert.match(market.offerAdvice(r,game.item('merlin'),calc(0,'merlin')).lines.at(-1),/No interest/);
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
    store.saveRun(run);
    CWP.open('profiles');
    click('[data-cw="change-profile"][data-value="'+profile.id+'"]');
    click('[data-cw="continue-run"]');
    check(get('.moon-outlook').textContent.includes('450'),'Wrong next blind');
    const body=get('.cw-body');
    check(body.scrollWidth<=body.clientWidth+2,'Shop overflows horizontally');
    const offer=get('.moon-stock .moon-purchase');
    check(get('[data-rare] .moon-pin')?.textContent.includes('Rare'),'Rare find is not marked');
    check(get('[data-pairing] .moon-pin')?.textContent.includes('Pairing'),'Pairing is not marked');
    if(offer.dataset.cw==='inspect-offer'){
      offer.click();
      check(get('.moon-preview-body').textContent.includes('Est. interest'),'No touch interest');
      check(get('.moon-preview-body').textContent.includes('Merlin'),'Missing touch combination');
      click('.moon-preview-close');
    } else {
      offer.focus();
      check(get('#cw-card-tooltip').textContent.includes('Est. interest'),'No keyboard interest');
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
