const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine');
const visits = require('../encounters');

// Real seeded rolls. Only the journey to the boss market is abbreviated.
const seeds = {witch:0, library:8, observatory:21, well:39, sanctuary:42, alchemist:68, mirror:73};
const resume = s => game.restore(JSON.parse(JSON.stringify(s)));
function market(n, extra = {}) {
  const run = game.newRun('VISIT-' + n);
  Object.assign(run, {phase:'payout', payout:{total:6}, blind:2, familiars:['merlin','coven']}, extra);
  assert.equal(game.cashOut(run), true);
  return run;
}
function nextHand(s) {
  assert.equal(game.leaveShop(s), true);
  assert.equal(game.startBlind(s), true);
  return [s.hand[0].id];
}

test('seven optional, seeded guests survive save, inspection and confirmation exactly once', () => {
  assert.equal(Object.keys(visits.visitors).length, 7);
  for (const [id,n] of Object.entries(seeds)) {
    const s = market(n);
    assert.equal(s.encounter.id, id);
    const quiet = market(n, {playtest:'test'});
    assert.equal(s.rng, quiet.rng);
    assert.deepEqual(s.offers, quiet.offers);
    const pending = resume(s);
    const opts = game.encounterChoices(pending);
    assert.deepEqual(opts, game.encounterChoices(s));
    const before = JSON.stringify(pending);
    const first = opts[0];
    assert.match(visits.banner(pending), /data-value="encounter"/);
    const page = visits.panel(pending, '', game);
    assert.match(page.footer, /Back to shop/);
    assert.doesNotMatch(page.footer, /visitor-accept/);
    if (first.source) assert.match(visits.panel(pending, first.source.key, game).body, /Give up/);
    const confirm = visits.panel(pending, first.key, game);
    assert.match(confirm.footer, /visitor-accept/);
    assert.equal(game.resolveEncounter(pending,'invalid'), false);
    assert.equal(JSON.stringify(pending), before);
    assert.equal(game.resolveEncounter(pending,first.key), true);
    assert.equal(pending.rng, s.rng);
    assert.equal(pending.phase, 'shop');
    assert.equal(pending.encounterLog[0].choice, first.key);
    const claimed = resume(pending);
    assert.equal(game.resolveEncounter(claimed,first.key), false);
    assert.equal(claimed.encounterLog.length, 1);
    assert.ok(visits.record(claimed).includes(visits.visitors[id].name));
    assert.match(visits.banner(claimed), /is-claimed/);
    assert.equal(game.leaveShop(claimed), true);
    assert.equal(visits.banner(claimed), '');
  }
});

test('no competing invitation, daily, challenge, practice, ordinary shop or final boss', () => {
  for (const exclusion of [{blind:0}, {blind:1}, {dailyKey:'2026-10-18'}, {sideSlot:'practice'},
    {challengeId:'test'}, {rehearsal:{}}, {playtest:'lesson'}, {ferryman:{dockedShop:1}}]) {
    assert.equal(market(0, exclusion).encounter, undefined);
  }
  const win = market(0,{ante:8});
  assert.equal(win.phase,'won');
  assert.equal(game.endless(win),true);
  assert.equal(win.encounter,undefined);
  const s = market(0);
  s.pack = {};
  assert.equal(game.resolveEncounter(s,'witch:discards'),false);
  assert.equal(game.leaveShop(s),false);
  s.pack = null;
  assert.equal(game.leaveShop(s),true);
  assert.equal(s.encounterLog[0].choice,'pass');
  assert.equal(s.witchPact,undefined);
  assert.equal(visits.record(s),'');
});

test('visitors are uncommon and never repeat, visit consecutively or exceed two per run', () => {
  let count = 0;
  for (let n=0; n<120; n++) {
    const s = market(n);
    if (s.encounter) count++;
    for (let ante=1; ante<=7; ante++) {
      if (ante > 1) {
        Object.assign(s, {phase:'payout',payout:{total:6},blind:2});
        game.cashOut(s);
      }
      game.leaveShop(s);
    }
    const log = s.encounterLog || [];
    assert.ok(log.length <= 2);
    if (log.length === 2) {
      assert.notEqual(log[0].id, log[1].id);
      assert.ok(log[1].ante - log[0].ante >= 2);
    }
  }
  assert.ok(count > 15 && count < 50);
});

test('Alchemist preserves the chosen ability, spends its partner, and scores the displayed Chimera bonus', () => {
  const s = market(seeds.alchemist);
  const offer = game.encounterChoices(s)[0];
  assert.match(offer.text,/20 Chips and ×1.25 Mult/);
  assert.equal(game.resolveEncounter(s,offer.key),true);
  assert.deepEqual(s.familiars,['merlin']);
  assert.equal(game.ownedItem(s,'familiars',0).name,'Merlin Chimera');
  const ids = nextHand(s);
  const preview = game.preview(s,ids);
  assert.ok(preview.steps.some(st=>st.label==='Merlin'));
  assert.match(preview.steps.at(-1).text,/20 Chips · x1.25 Mult/);
  assert.equal(game.play(s,ids).total,preview.total);
});

test('Mirror preserves the exact instance and growth, excludes restricted partners and rechecks availability', () => {
  const s = market(seeds.mirror);
  const original = game.encounterChoices(s)[0];
  s.familiars = ['merlin~foil','coven','ruby_jay~~eternal','marrow_lark~negative','ember_moth~~perishable'];
  s.jokerMemory = {merlin:{age:2},ember_moth:{age:5}};
  assert.equal(game.resolveEncounter(s,original.key),false);
  const opts = game.encounterChoices(s);
  assert.equal(opts.length,2);
  assert.equal(game.resolveEncounter(s,opts[0].key),true);
  assert.equal(s.familiars.length,5);
  assert.match(s.familiars.at(-1),/^merlin~foil~~i1$/);
  assert.equal(s.jokerMemory.i1.age,2);
  s.jokerMemory.i1.age++;
  assert.equal(s.jokerMemory.merlin.age,2);
});

test('Library upgrades one known hand, Observatory upgrades all and only the named group', () => {
  const s = market(seeds.library);
  assert.equal(game.resolveEncounter(s,'library:Flush Five'),false);
  assert.equal(game.resolveEncounter(s,'library:Pair'),true);
  assert.equal(s.levels.Pair,3);
  assert.equal(s.levels['Two Pair'],1);
  const o = market(seeds.observatory);
  assert.equal(game.resolveEncounter(o,'observatory:The River'),true);
  assert.deepEqual([o.levels.Straight,o.levels.Flush,o.levels['Straight Flush'],o.levels.Pair],[2,2,3,1]);
});

test('both permanent pacts apply their displayed cost and score benefit after resume', () => {
  for (const key of ['discards','handSize']) {
    const s = market(seeds.witch);
    const before = s.rules[key];
    assert.equal(game.resolveEncounter(s,'witch:'+key),true);
    const signed = resume(s);
    const ids = nextHand(signed);
    assert.equal(key==='discards'?signed.discards:signed.hand.length,before-1);
    const p = game.preview(signed,ids);
    assert.match(p.steps.at(-1).text,key==='discards'?/x1.4 Mult/:/55 Chips · \+6 Mult/);
    assert.equal(game.play(signed,ids).total,p.total);
  }
});

test('Wishing Well rejects unaffordable purchases, reveals deterministic gifts and charges once', () => {
  const s = market(seeds.well);
  s.money = 3;
  assert.ok(game.encounterChoices(s).every(o=>o.disabled));
  assert.equal(game.resolveEncounter(s,'well:hands'),false);
  s.money = 4;
  for (const key of ['hands','levels','freeReroll']) {
    const a = resume(s), b = resume(s);
    for (const r of [a,b]) {
      assert.equal(game.resolveEncounter(r,'well:'+key),true);
      assert.equal(r.money,0);
    }
    assert.deepEqual(a,b);
    if (key==='hands') {
      const extra = a.nextBlind.hands;
      assert.ok([1,2].includes(extra));
      nextHand(a);
      assert.equal(a.hands,4+extra);
    } else if (key==='levels') assert.ok([2,4].includes(a.levels['High Card']));
    else {
      assert.ok([1,3].includes(a.freeReroll));
      assert.equal(game.reroll(a),true);
      assert.equal(a.money,0);
    }
  }
});

test('Sanctuary shortlist is fixed, respects slots, and grows on a real win up to the advertised cap', () => {
  const s = market(seeds.sanctuary);
  const opts = game.encounterChoices(s);
  assert.equal(opts.length,3);
  assert.equal(game.reroll(s),true);
  assert.deepEqual(game.encounterChoices(s),opts);
  s.rules.familiarCap = 2;
  assert.equal(game.resolveEncounter(s,opts[0].key),false);
  s.rules.familiarCap = 3;
  assert.equal(game.resolveEncounter(s,opts[0].key),true);
  assert.equal(game.ownedItem(s,'familiars',2).stackAmount,'+10');
  const ids = nextHand(s);
  assert.ok(game.matchingFamiliars(s,ids).includes(s.familiars[2]));
  s.target = 1;
  assert.match(game.play(s,ids).steps.at(-1).text,/10 Chips/);
  assert.equal(game.ownedItem(resume(s),'familiars',2).stackAmount,'+20');
  s.stats.roundsWon = 25;
  assert.equal(game.ownedItem(s,'familiars',2).stackAmount,'+100');
});
