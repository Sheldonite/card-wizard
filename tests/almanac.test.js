const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine');
const book=require('../almanac');
const deals=require('../playtest');
const {createStore}=require('../progression');
const weekRun = (cfg, unlocked) => game.newRun(cfg.code,undefined,{unlocked,challengeId:cfg.challengeId,sideSlot:'weekly'});

test('the same UTC week always has one code which can be replayed from the archive',()=>{
  const d='2025-01-05T23:59:59Z';
  const cfg=book.week(d);
  assert.equal(cfg.start,'2024-12-30');
  assert.deepEqual(book.parse('  '+cfg.code.toLowerCase()+' ',d),cfg);
  assert.deepEqual(book.week('2025-01-06',-1),cfg);
  for (const bad of ['CW1-20250106','CW1-20241231','CW1-20240230','CW1-20250101x','not a code']) {
    assert.equal(book.parse(bad,d),null);
  }
});

test('every rotation launches a valid challenge, featured Familiar and puzzle on fresh and unrestricted profiles',()=>{
  const fresh=createStore(null).getProgress();
  const seasons=new Set(), challenges=new Set(), puzzles=new Set();
  for (let i=0;i<54;i++) {
    const cfg=book.week(undefined,-i);
    const a=weekRun(cfg,fresh.unlocked), b=weekRun(cfg);
    assert.ok(deals.deals[cfg.puzzle]?.puzzle);
    assert.equal(a.challengeId,cfg.challengeId);
    assert.ok(a.familiars.includes(cfg.featured));
    game.startBlind(a); game.startBlind(b);
    assert.deepEqual(a.hand,b.hand);
    assert.deepEqual(a.unlocks,b.unlocks);
    assert.equal(a.bossId,b.bossId);
    seasons.add(cfg.season.id); challenges.add(cfg.challengeId); puzzles.add(cfg.puzzle);
  }
  assert.equal(seasons.size,4);
  assert.equal(challenges.size,15);
  assert.equal(puzzles.size,11);
});
test('goals and personal bests persist per profile and week while retries keep the campaign intact',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=createStore(storage), cfg=book.week(), campaign=game.newRun();
  store.saveRun(campaign);
  const before=store.getProgress(), run=weekRun(cfg,before.unlocked);
  run.blind=2;
  game.startBlind(run);
  run.target=1;
  game.play(run,run.hand.slice(0,5).map(c=>c.id));
  assert.equal(run.phase,'payout');
  assert.ok(run.weeklyGoal);
  store.saveRun(run);
  const descriptor=store.getProgress().weekly[cfg.code];
  assert.equal(descriptor.best,run.stats.bestScore);
  assert.equal(descriptor.goal,true);
  store.saveRun(weekRun(cfg,before.unlocked));
  assert.deepEqual(createStore(storage).getProgress().weekly[cfg.code],descriptor);
  assert.equal(store.getRun().runId,campaign.runId);
  assert.deepEqual(store.getProgress().stats,before.stats);
  store.createProfile('Other');
  assert.equal(store.getSideRun('weekly'),null);
  assert.deepEqual(store.getProgress().weekly,{});
});
