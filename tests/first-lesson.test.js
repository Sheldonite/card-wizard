const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine');
const practice = require('../playtest');
const tutorial = require('../walkthrough');
require('../tactical-hud');

test('The Two Kings uses a real discard, two scoring cards and both Familiar effects', () => {
  const run = practice.start('first_pair');
  const guide = tutorial.createWalkthrough(null);
  assert.equal(guide.sync({run, page: 'play'}), null);
  const start = guide.getState();
  const two = run.hand.find(c => c.rank === 2 && c.suit === 'D');
  const king = run.hand.find(c => c.rank === 13);
  assert.match(guide.lessonTip(run, []), /2♦/);
  assert.match(guide.lessonTip(run, [king.id]), /Deselect/);
  assert.match(guide.lessonTip(run, [two.id]), /Discard/);
  assert.ok(game.discard(run, [two.id]));
  assert.equal(run.hands, 1);
  assert.equal(run.discards, 0);
  const pair = run.hand.filter(c => c.rank === 13).map(c => c.id);
  assert.equal(pair.length, 2);
  assert.match(guide.lessonTip(run, [king.id]), /two Kings/);
  assert.match(guide.lessonTip(run, pair), /Play Hand/);
  const plain = game.preview({...run, familiars: []}, pair);
  assert.deepEqual([plain.chips, plain.mult, plain.total], [30, 2, 60]);
  const view = game.preview(run, pair);
  assert.deepEqual(view.scoring, pair);
  assert.deepEqual([view.chips, view.mult, view.total], [90, 8, 720]);
  assert.deepEqual(view.steps.filter(s => s.familiarId).map(s => s.familiarId),
    ['window_basilisk', 'window_basilisk', 'coven']);
  assert.ok(game.play(run, pair));
  assert.equal(run.phase, 'payout');
  assert.equal(run.lastScore.total, 720);
  guide.onAction('hand-played');
  guide.sync({run, page: 'playtest-end'});
  assert.deepEqual(guide.getState(), start);
  const retry = practice.start('first_pair');
  game.discard(retry, [king.id]);
  assert.match(guide.lessonTip(retry, []), /Retry/);
});

test('live prompts distinguish kickers and available discards using the real preview', () => {
  const run = game.newRun('LEARN91');
  game.startBlind(run);
  const guide = tutorial.createWalkthrough(null);
  const high = run.hand.filter(c => [4, 11].includes(c.rank)).map(c => c.id);
  const view = game.preview(run, high);
  assert.equal(view.scoring.length, 1);
  const tip = guide.selectionTip(run, high, view);
  assert.match(tip, /Only the gold-edged card scores/);
  assert.match(tip, /Discard/);
  run.discards = 0;
  assert.doesNotMatch(guide.selectionTip(run, high, view), /Discard/);
  guide.dismiss();
  assert.equal(guide.selectionTip(run, high, view), '');
});

test('first-market coaching follows a real affordable offer until a Familiar joins', () => {
  const guide = tutorial.createWalkthrough(null);
  const run = game.newRun('LEARN91');
  game.startBlind(run);
  guide.sync({run, page: 'play'});
  const straight = [10,11,12,13,14].map(rank => run.hand.find(c => c.rank === rank).id);
  assert.ok(game.play(run, straight));
  assert.ok(game.cashOut(run));
  assert.equal(guide.sync({run, page: 'shop'}), 'shop');
  const choice = guide.shopChoice(run);
  assert.equal(choice.item.id, 'familiar_egg');
  assert.equal(choice.index, 2);
  assert.ok(game.buy(run, 0)); // The Mirrors
  assert.equal(guide.onAction('bought'), 'shop');
  assert.ok(game.buy(run, choice.index));
  assert.equal(guide.onAction('bought'), null);
  assert.equal(guide.getState().completed.shop, false);
  assert.ok(game.pick(run, 0));
  assert.equal(guide.sync({run, page: 'shop'}), null);
  assert.equal(guide.getState().completed.shop, true);
});

test('shop assistance respects capacity, price, purchase type and useful ordering', () => {
  const run = Object.assign(game.newRun('FIRST'), {
    phase: 'shop', money: 10, offers: ['familiar_egg', 'merlin'], familiars: ['coven', 'window_basilisk']
  });
  const guide = tutorial.createWalkthrough(null);
  assert.equal(guide.shopChoice(run).index, 1);
  run.money = 0;
  assert.equal(guide.sync({run, page: 'shop'}), null);
  assert.equal(guide.getState().completed.shop, false);
  run.money = 10;
  run.rules.familiarCap = 2;
  assert.equal(guide.shopChoice(run), null);
  run.familiars = ['wisp_weaver', 'merlin'];
  assert.equal(guide.sync({run, page: 'shop'}), 'reorder');
  assert.equal(guide.onAction('reordered'), 'reorder');
  game.reorder(run, 1, 0);
  assert.equal(guide.onAction('reordered'), null);
  assert.equal(guide.getState().completed.reorder, true);
});
