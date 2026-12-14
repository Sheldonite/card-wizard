// Run with node design/retention-audit.cjs. No browser, network or persisted saves.
// These are mechanics checks, not estimates of how people play or return.
const assert = require('node:assert/strict');
const game = require('../engine');
const { createStore } = require('../progression');
const { CWDaily } = require('../daily-run');
const { createWalkthrough } = require('../walkthrough');
const { computeOdds } = require('../deck-matrix');
const trials = require('../playtest');
const { unlocked } = createStore(null).getProgress();

function opening(seed) {
  const run = game.newRun(seed, 'arcane', { stakeId: 'ember', unlocked });
  run.seeded = false; // Keep deterministic deals, use campaign rules.
  game.startBlind(run);
  return run;
}

const ids = cards => cards.map(c => c.id);
const cardsIn = (run, codes) => ids(run.hand.filter(c => codes.includes(c.rank + c.suit)));

// Reconstruct only the scoring conditions seen in the browser. The original
// campaign was unseeded. These two effects do not depend on the draw order.
const example = opening('RECONSTRUCTION');
example.blind = 1;
example.hand = example.deck.filter(c => c.rank === 13 && ['H', 'C'].includes(c.suit));
const pair = ids(example.hand);
const plain = game.preview(example, pair).total;
example.familiars = ['coven', 'window_basilisk'];
const equipped = game.preview(example, pair).total;
assert.ok(game.reorder(example, 0, 1));
console.log('Two Kings', { plain, equipped, reversed: game.preview(example, pair).total });
example.familiars.reverse();
example.blind = 2;
example.bossId = 'sandglass';
example.target = 600;
example.score = 462;
example.hands = 1;
example.playedCount = 3;
example.hand = example.deck.filter(c =>
  ['13C', '11S', '11C', '10C', '10D', '6D', '5S', '3D'].includes(c.rank + c.suit));
console.log('Sandglass final choice', {
  needed: example.target - example.score,
  three: game.preview(example, cardsIn(example, ['3D'])).total,
  jacks: game.preview(example, cardsIn(example, ['11S', '11C'])).total
});

// Isolate unlocks from reaching an ante without incrementing other counters.
const milestones = createStore(null);
const campaign = game.newRun();
let previous = milestones.getProgress().unlocked;
for (const ante of [2, 3]) {
  campaign.ante = ante;
  milestones.saveRun(campaign);
  const next = milestones.getProgress().unlocked;
  const added = group => next[group].filter(id => !previous[group].includes(id));
  console.log('Reaching ante', ante, {
    decks: added('decks'), challenges: added('challenges').length, vouchers: added('vouchers')
  });
  previous = next;
}

const fives = Array.from({ length: 256 }, (_, mask) =>
  Array.from({ length: 8 }, (_, i) => i).filter(i => mask & (1 << i))
).filter(group => group.length === 5);

// Only for an unmodified level-one Arcane Small Blind. Check every play against
// the actual engine. No information from the draw pile enters the policy.
function bestFive(hand) {
  assert.equal(hand.length, 8);
  let best;
  for (const group of fives) {
    const cards = group.map(i => hand[i]);
    const { name, scoring } = game.evaluate(cards);
    const { chips, mult } = game.HANDS[name];
    const total = scoring.reduce((sum, c) =>
      sum + (c.rank === 14 ? 11 : Math.min(c.rank, 10)), chips) * mult;
    if (!best || total > best.total) best = { cards, scoring, total };
  }
  return best;
}

function simulate(redraw, useKickers, count) {
  const results = { redraw, useKickers, clears: 0, oneHand: 0, noDirect: 0, noAffordableDirect: 0, affordableEgg: 0 };
  const scores = [];
  for (let i = 0; i < count; i++) {
    const run = opening('CW-AUDIT-' + i);
    while (run.phase === 'play') {
      const pick = bestFive(run.hand);
      if (!run.playedCount && !run.discardCount) scores.push(pick.total);
      if (redraw && run.discards && pick.total < Math.min(120, run.target - run.score)) {
        const suits = Object.keys(game.SUITS);
        const size = suit => run.hand.filter(c => c.suit === suit).length;
        const keep = suits.sort((a, b) => size(b) - size(a))[0];
        const drop = run.hand.filter(c => c.suit !== keep).slice(0, 5);
        assert.ok(game.discard(run, ids(drop)));
      } else {
        const result = game.play(run, ids(useKickers ? pick.cards : pick.scoring));
        assert.equal(result.total, pick.total);
      }
    }
    if (run.phase !== 'payout') continue;
    results.clears++;
    if (run.playedCount === 1) results.oneHand++;
    game.cashOut(run);
    const direct = [0, 1].filter(slot => game.item(run.offers[slot])?.kind === 'familiar');
    if (!direct.length) results.noDirect++;
    if (!direct.some(slot => game.canBuy(run, slot))) results.noAffordableDirect++;
    if (game.canBuy(run, run.offers.indexOf('familiar_egg'))) results.affordableEgg++;
  }
  assert.equal(scores.length, count);
  if (!redraw && !useKickers) {
    scores.sort((a, b) => a - b);
    console.log('Opening best scores', {
      count, median: (scores[count / 2 - 1] + scores[count / 2]) / 2,
      below75: scores.filter(x => x < 75).length, atLeast300: scores.filter(x => x >= 300).length
    });
  }
  return results;
}

function launchDaily(key, grimoireMode) {
  const config = CWDaily.dailyConfig(key, game, { grimoireMode });
  const run = game.newRun(config.seed, config.deckId, {
    dailyKey: key, grimoireMode, stakeId: config.stakeId, unlocked
  });
  return { config, run };
}

for (const grimoireMode of [false, true]) {
  let deck = 0, stake = 0, either = 0;
  for (let day = 1; day <= 365; day++) {
    const key = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
    const { config, run } = launchDaily(key, grimoireMode);
    const wrongDeck = config.deckId !== run.deckId;
    const wrongStake = config.stakeId !== run.stakeId;
    if (wrongDeck) deck++;
    if (wrongStake) stake++;
    if (wrongDeck || wrongStake) either++;
  }
  console.log('2026 fresh profile substitutions', { grimoireMode, deck, stake, either });
}

const store = createStore(null);
store.saveRun(opening('ACTIVE-CAMPAIGN'));
const { config, run: daily } = launchDaily('2026-12-13', false);
store.saveRun(daily);
console.log('Daily after a saved campaign', {
  scheduled: [config.deckName, config.stakeName],
  launched: [game.DECKS[daily.deckId].name, game.STAKES[daily.stakeId].name],
  savedSeed: store.getRun().seed, abandoned: store.getProgress().stats.runsAbandoned
});

const shop = opening('LEARN91');
const guide = createWalkthrough(null);
guide.sync({ run: shop });
game.play(shop, cardsIn(shop, ['10H', '11S', '12S', '13H', '14H']));
game.cashOut(shop);
guide.sync({ run: shop, page: 'shop' });
const counter = shop.offers.slice(0, 2).map(ref => game.item(ref).name);
assert.ok(game.buy(shop, 0));
guide.sync({ run: shop, page: 'shop' });
console.log('LEARN91', { counter, familiars: shop.familiars.length, shopComplete: guide.getState().completed.shop });

const draw = opening('CW-AUDIT-0');
const flush = computeOdds(draw, cardsIn(draw, ['3C', '7C', '14C'])).outs.find(o => o.kind === 'flush');
function choose(n, k) {
  let result = 1;
  for (let i = 1; i <= k; i++) result = result * (n - i + 1) / i;
  return result;
}
const off = flush.poolSize - flush.outs;
const complete = 1 - (choose(off, 5) + flush.outs * choose(off, 4)) / choose(flush.poolSize, 5);
console.log('CW-AUDIT-0', { needed: flush.needed, pctShown: flush.pct5, pctTwoOrMore: +(complete * 100).toFixed(1) });

const finish = opening('FEEDBACK3');
const first = game.play(finish, cardsIn(finish, ['3C'])).total;
const last = game.play(finish, cardsIn(finish, ['14S', '6S', '4S', '11S', '10S'])).total;
console.log('FEEDBACK3', { first, last, target: finish.target, handsPlayed: finish.playedCount });

const order = trials.start('order_matters');
const kings = ids(order.hand.filter(c => c.rank === 13));
const before = game.preview(order, kings).total;
assert.ok(game.reorder(order, 0, 2));
console.log('Order of Operations', { before, after: game.play(order, kings).total, target: order.target });

console.table([false, true].flatMap(useKickers =>
  [false, true].map(redraw => simulate(redraw, useKickers, 2000))));
