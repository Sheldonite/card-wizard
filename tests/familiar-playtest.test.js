const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const game = require('../engine.js');
const content = require('../content.js');
const progress = require('../progression.js');
const market = require('../market.js');
const grimoire = require('../grimoire.js');
const bossAtmosphere = require('../boss-atmosphere.js');
const collectionTools = require('../collection-tools.js');
require('../playtest.js');

const practice = globalThis.CWPlaytest;
const first = (s, n) => s.hand.slice(0, n).map(card => card.id);
const ranks = { A: 14, K: 13, Q: 12, J: 11 };
const byFaces = (s, faces) => faces.map(code => {
  const rank = ranks[code.slice(0, -1)] || Number(code.slice(0, -1));
  const suit = code.slice(-1);
  const card = s.hand.find(c => c.rank === rank && c.suit === suit);
  assert.ok(card, `Card ${code} should be in hand`);
  return card.id;
});

function memoryStorage() {
  const data = new Map();
  return { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
}

// --- Original 6 tests (preserved intact) ---

test('each practice deal is repeatable and all 52 cards occupy exactly one zone', () => {
  for (const id of Object.keys(practice.deals)) {
    const a = practice.start(id), b = practice.start(id);
    assert.equal(a.phase, 'play');
    assert.deepEqual(a.hand, b.hand);
    assert.deepEqual(a.draw, b.draw);
    assert.equal(a.hand.length, 8);
    assert.equal(a.draw.length, 44);
    assert.equal(new Set([...a.hand, ...a.draw].map(c => c.id)).size, 52);
  }
});

test('Royal Reader pays +13 Mult for each Queen held, including red-seal repeats', () => {
  const s = practice.start('royal_reader');
  const snapshot = JSON.stringify(s);
  const pair = game.preview(s, first(s, 2));
  assert.equal(pair.mult, 28);
  assert.equal(pair.total, 840);
  assert.equal(game.preview(s, first(s, 4)).mult, 2);
  assert.equal(JSON.stringify(s), snapshot);
  s.hand[2].seal = 'red';
  assert.equal(game.play(s, first(s, 2)).mult, 41);
});

test('Wayfinder allows multiple one-rank gaps with either Ace and can complete a Straight Flush', () => {
  for (const [rs, expected] of [
    [[4, 5, 7, 8, 9], 6], [[3, 4, 6, 8, 9], 5], [[14, 2, 4, 5, 6], 3], [[9, 10, 11, 13, 14], 12],
    [[14, 2, 3, 4, 5], null], [[9, 10, 11, 12, 13], null]
  ]) {
    const cards = rs.map((rank, i) => ({ rank, suit: i % 2 ? 'D' : 'S' }));
    const view = game.evaluate(cards, true);
    assert.equal(view.name, 'Straight');
    assert.equal(view.skippedRank ?? null, expected);
    assert.equal(game.evaluate(cards.map(c => ({ ...c, suit: 'S' })), true).name, 'Straight Flush');
  }
  for (const rs of [[3, 4, 7, 8, 9], [12, 13, 14, 2, 3], [4, 4, 5, 7, 8]]) {
    assert.doesNotMatch(game.evaluate(rs.map(rank => ({ rank, suit: 'S' })), true).name, /Straight/);
  }
  const s = practice.start('wayfinder');
  const ids = first(s, 5);
  assert.equal(game.play(s, ids).name, 'Straight');
  assert.equal(s.stats.itemUses.wayfinder, 1);
  for (const disabled of ['expired', 'boss', 'challenge']) {
    const run = practice.start('wayfinder');
    if (disabled === 'expired') {
      run.familiars[0] = market.withVariant('wayfinder', 'foil', 'perishable');
      run.jokerMemory.wayfinder = { age: 5 };
    } else if (disabled === 'boss') {
      run.blind = 2;
      run.bossId = 'hollow_crown';
    } else run.rules.noFamiliarEffects = true;
    assert.equal(game.preview(run, first(run, 5)).name, 'High Card');
  }
});

test('Dustfin repeats each scoring low card, with no repeat for a kicker', () => {
  const s = practice.start('dustfin');
  const [a, b, c] = s.hand;
  const view = game.preview(s, [a.id, b.id, c.id]);
  assert.deepEqual(view.steps.filter(step => step.fact?.retriggers).map(step => step.cardId), [a.id, b.id]);
  assert.equal(view.chips, 26);
  assert.equal(game.play(s, [a.id, b.id, c.id]).total, 52);
});

test('Fox rolls a repeatable 0-23 bonus, and spends consumables normally', () => {
  const s = practice.start('fox_in_ink');
  const restored = game.restore(JSON.parse(JSON.stringify(s)));
  const ids = first(s, 1);
  const view = game.preview(s, ids);
  assert.ok(Number.isInteger(view.mult) && view.mult >= 1 && view.mult <= 24);
  assert.equal(game.play(restored, ids).total, view.total);
  s.consumables = ['rank_stencil'];
  assert.equal(game.use(s, 0, first(s, 2)), true);
  assert.deepEqual(s.consumables, []);
});

test('a practice deal cannot overwrite a campaign or change profile progress', () => {
  const data = new Map();
  const store = progress.createStore({ getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) });
  const demo = practice.start('royal_reader');
  game.play(demo, first(demo, 2));
  assert.equal(store.saveRun(demo), false);
  assert.equal(store.getRun(), null);
  assert.equal(store.saveRun(game.newRun('EXISTING', 'gossip')), true);
  const before = [...data];
  assert.equal(store.saveRun(demo), false);
  assert.deepEqual([...data], before);
});

// --- "Wizard's Trials" Arcane Puzzles (all 11 mathematically verified) ---

test('Wizard\'s Trials catalogs 4 basics and 11 well-formed Arcane Puzzles', () => {
  assert.equal(practice.basics.length, 4);
  assert.equal(practice.puzzles.length, 11);
  const expectedIds = [
    'order_matters', 'blueprint_baron', 'chad_photo', 'glass_steel_echo',
    'four_finger_shortcut', 'hollow_crown_dodge', 'luchador_ward',
    'blackboard_clear', 'spell_craft_lethal', 'raised_fist_order', 'tri_retrigger_finale'
  ];
  assert.deepEqual(practice.puzzles.map(p => p.id), expectedIds);

  for (const p of practice.puzzles) {
    assert.equal(p.category, 'puzzle');
    assert.equal(p.puzzle, true);
    assert.equal(p.hands, 1);
    assert.ok(['Apprentice', 'Adept', 'Archmage'].includes(p.difficulty), `Valid difficulty for ${p.id}`);
    assert.ok(p.title && p.hint && p.solutionNote && p.done, `Complete copy for ${p.id}`);
    assert.ok(Number.isFinite(p.target) && p.target > 0, `Positive target for ${p.id}`);
    assert.ok(Array.isArray(p.familiars) && p.familiars.length > 0);
    for (const fid of p.familiars) assert.ok(content.familiars[fid], `Valid familiar ${fid} in ${p.id}`);
    for (const sid of p.spells || []) assert.ok(content.spells[sid], `Valid spell ${sid} in ${p.id}`);
    if (p.bossId) assert.ok(game.BOSSES[p.bossId], `Valid boss ${p.bossId} in ${p.id}`);
  }
});

test('all 11 Arcane Puzzles clear in 1 hand via intended play and fail on naive plays', () => {
  // 1. order_matters: drag ×Mult (wisp_weaver) right of +Mult (merlin, twin_lights)
  {
    const naive = practice.start('order_matters');
    assert.equal(naive.hands, 1);
    game.play(naive, byFaces(naive, ['KS', 'KH']));
    assert.ok(naive.score < naive.target, `naive ${naive.score} should be < ${naive.target}`);
    assert.equal(naive.phase, 'lost');

    const smart = practice.start('order_matters');
    assert.equal(game.reorder(smart, 0, 2), true);
    game.play(smart, byFaces(smart, ['KS', 'KH']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 2. blueprint_baron: move Blueprint next to Baron and play a single non-King High Card
  {
    const naivePlayKings = practice.start('blueprint_baron');
    game.play(naivePlayKings, byFaces(naivePlayKings, ['KS', 'KH', 'KD', 'KC']));
    assert.ok(naivePlayKings.score < naivePlayKings.target);
    assert.equal(naivePlayKings.phase, 'lost');

    const naiveNoReorder = practice.start('blueprint_baron');
    game.play(naiveNoReorder, byFaces(naiveNoReorder, ['AS']));
    assert.ok(naiveNoReorder.score < naiveNoReorder.target);
    assert.equal(naiveNoReorder.phase, 'lost');

    const smart = practice.start('blueprint_baron');
    assert.equal(game.reorder(smart, 2, 0), true);
    game.play(smart, byFaces(smart, ['AS']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 3. chad_photo: reorder K♠ to leftmost scoring slot so Hanging Chad retriggers Photograph 3x
  {
    const naive = practice.start('chad_photo');
    game.play(naive, byFaces(naive, ['4S', '6S', '8S', '10S', 'KS']));
    assert.ok(naive.score < naive.target);
    assert.equal(naive.phase, 'lost');

    const smart = practice.start('chad_photo');
    game.play(smart, byFaces(smart, ['KS', '4S', '6S', '8S', '10S']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 4. glass_steel_echo: play Pair of Aces (Glass Red Seal + Ace) while holding all 4 Steel cards
  {
    const naiveTwoPair = practice.start('glass_steel_echo');
    game.play(naiveTwoPair, byFaces(naiveTwoPair, ['AS', 'AH', 'KS', 'KH']));
    assert.ok(naiveTwoPair.score < naiveTwoPair.target);
    assert.equal(naiveTwoPair.phase, 'lost');

    const naiveHighCard = practice.start('glass_steel_echo');
    game.play(naiveHighCard, byFaces(naiveHighCard, ['AS']));
    assert.ok(naiveHighCard.score < naiveHighCard.target);

    const smart = practice.start('glass_steel_echo');
    game.play(smart, byFaces(smart, ['AS', 'AH']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 5. four_finger_shortcut: craft 4 Hearts + 5th off-suit Ace for a 5-card gapped Straight Flush
  {
    const naiveFour = practice.start('four_finger_shortcut');
    game.play(naiveFour, byFaces(naiveFour, ['6H', '8H', '10H', 'QH']));
    assert.ok(naiveFour.score < naiveFour.target);
    assert.equal(naiveFour.phase, 'lost');

    const smart = practice.start('four_finger_shortcut');
    const res = game.play(smart, byFaces(smart, ['6H', '8H', '10H', 'QH', 'AS']));
    assert.equal(res.name, 'Straight Flush');
    assert.equal(res.scoring.length, 5);
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 6. hollow_crown_dodge: drag Merlin into slot 0 to absorb Hollow Crown silence
  {
    const naive = practice.start('hollow_crown_dodge');
    assert.equal(naive.blind, 2);
    assert.equal(naive.bossId, 'hollow_crown');
    assert.equal(game.ownedItem(naive, 'familiars', 0).bossMuted, true);
    game.play(naive, byFaces(naive, ['QS', 'QH', 'QD', 'QC']));
    assert.ok(naive.score < naive.target);
    assert.equal(naive.phase, 'lost');

    const smart = practice.start('hollow_crown_dodge');
    assert.equal(game.reorder(smart, 1, 0), true);
    game.play(smart, byFaces(smart, ['QS', 'QH', 'QD', 'QC']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 7. luchador_ward: sell Pale Axolotl during Veil boss blind to restore royal Full House
  {
    const naive = practice.start('luchador_ward');
    assert.equal(naive.blind, 2);
    assert.equal(naive.bossId, 'veil');
    game.play(naive, byFaces(naive, ['KS', 'KH', 'KD', 'QS', 'QH']));
    assert.ok(naive.score < naive.target);
    assert.equal(naive.phase, 'lost');

    const smart = practice.start('luchador_ward');
    const targetBefore = smart.target;
    assert.equal(game.sell(smart, 0), true);
    assert.equal(smart.bossDisabled, true);
    assert.equal(smart.target, targetBefore, 'target remains unchanged after dispelling The Veil');
    game.play(smart, byFaces(smart, ['KS', 'KH', 'KD', 'QS', 'QH']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 8. blackboard_clear: play Pair of Aces + K♥ kicker so only Spades/Clubs remain held
  {
    const naive = practice.start('blackboard_clear');
    game.play(naive, byFaces(naive, ['AH', 'AD']));
    assert.ok(naive.score < naive.target);
    assert.equal(naive.phase, 'lost');

    const smart = practice.start('blackboard_clear');
    game.play(smart, byFaces(smart, ['AH', 'AD', 'KH']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 9. spell_craft_lethal: cast glasswork on leftmost Ace + iron_skin on held card, then play Pair
  {
    const naiveNoSpells = practice.start('spell_craft_lethal');
    game.play(naiveNoSpells, byFaces(naiveNoSpells, ['AS', 'AH']));
    assert.ok(naiveNoSpells.score < naiveNoSpells.target);

    const naiveWrongOrder = practice.start('spell_craft_lethal');
    assert.equal(game.use(naiveWrongOrder, 0, byFaces(naiveWrongOrder, ['AH'])), true);
    assert.equal(game.use(naiveWrongOrder, 0, byFaces(naiveWrongOrder, ['KD'])), true);
    game.play(naiveWrongOrder, byFaces(naiveWrongOrder, ['AS', 'AH']));
    assert.ok(naiveWrongOrder.score < naiveWrongOrder.target);

    const smart = practice.start('spell_craft_lethal');
    assert.equal(game.use(smart, 0, byFaces(smart, ['AS'])), true); // glasswork on leftmost Ace
    assert.equal(game.use(smart, 0, byFaces(smart, ['KD'])), true); // iron_skin on held King
    game.play(smart, byFaces(smart, ['AS', 'AH']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 10. raised_fist_order: play Pair of Aces + dump 2, 3, 4 so lowest held card is 10♥
  {
    const naive = practice.start('raised_fist_order');
    game.play(naive, byFaces(naive, ['AS', 'AH']));
    assert.ok(naive.score < naive.target);
    assert.equal(naive.phase, 'lost');

    const smart = practice.start('raised_fist_order');
    game.play(smart, byFaces(smart, ['AS', 'AH', '2C', '3D', '4S']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }

  // 11. tri_retrigger_finale: Blueprint on Triboulet (not Sock & Buskin) + royal Full House
  {
    const naiveNoMove = practice.start('tri_retrigger_finale');
    game.play(naiveNoMove, byFaces(naiveNoMove, ['KS', 'KH', 'KD', 'QS', 'QH']));
    assert.ok(naiveNoMove.score < naiveNoMove.target);
    assert.equal(naiveNoMove.phase, 'lost');

    const naiveBlueprintOnSock = practice.start('tri_retrigger_finale');
    assert.equal(game.reorder(naiveBlueprintOnSock, 2, 1), true);
    game.play(naiveBlueprintOnSock, byFaces(naiveBlueprintOnSock, ['KS', 'KH', 'KD', 'QS', 'QH']));
    assert.ok(naiveBlueprintOnSock.score < naiveBlueprintOnSock.target);
    assert.equal(naiveBlueprintOnSock.phase, 'lost');

    const smart = practice.start('tri_retrigger_finale');
    assert.equal(game.reorder(smart, 2, 0), true);
    game.play(smart, byFaces(smart, ['KS', 'KH', 'KD', 'QS', 'QH']));
    assert.ok(smart.score >= smart.target, `smart ${smart.score} should beat ${smart.target}`);
    assert.equal(smart.phase, 'payout');
  }
});

// --- Any-Familiar Sandbox ---

test('startSandbox launches clean playable deals for all 150 familiars without polluting profile stats', () => {
  const store = progress.createStore(memoryStorage());
  assert.equal(practice.startSandbox('not_a_real_familiar'), null);
  assert.equal(practice.startSandbox('blue_ink'), null);

  const allFamiliars = Object.values(content.familiars);
  assert.equal(allFamiliars.length, 150);

  const raritiesSeen = new Set();
  for (const def of allFamiliars) {
    raritiesSeen.add(def.rarity);
    const s = practice.startSandbox(def.id);
    assert.ok(s, `startSandbox(${def.id}) should succeed`);
    assert.equal(s.phase, 'play');
    assert.equal(s.playtest, 'sandbox:' + def.id);
    assert.equal(s.playtestFamiliar, def.id);
    assert.ok(s.familiars.some(ref => market.splitVariant(ref).id === def.id), `${def.id} is equipped`);
    assert.ok(s.hand.length >= 1, `${def.id} dealt cards`);
    assert.equal(store.saveRun(s), false, `sandbox run for ${def.id} never saves over campaign`);
  }
  assert.deepEqual([...raritiesSeen].sort(), ['Common', 'Legendary', 'Rare', 'Uncommon']);

  // Verify retry via start('sandbox:...') & getDeal metadata & real play execution across all 4 rarities.
  for (const sampleId of ['merlin', 'paper_king', 'mirror_grebe', 'aurelia_of_the_eclipse']) {
    const run = practice.start('sandbox:' + sampleId);
    assert.equal(run.playtest, 'sandbox:' + sampleId);
    const meta = practice.getDeal(run.playtest);
    assert.equal(meta.sandbox, true);
    assert.equal(meta.familiarId, sampleId);
    assert.ok(meta.title.includes(content.familiars[sampleId].name));
    const played = game.play(run, [run.hand[0].id]);
    assert.ok(played && Number.isFinite(played.total));
  }
  assert.equal(store.getProgress().stats.runsStarted, 0);
  assert.equal(store.getProgress().stats.handsPlayed, 0);
});

// --- Boss Atmosphere, 28 Boss Sigils & Endless Milestones ---

test('CWBossAtmosphere covers all 28 Boss Blinds with distinct SVG sigils, themes, and tips', () => {
  const bossIds = Object.keys(game.BOSSES);
  assert.equal(bossIds.length, 28);
  const validArchetypes = new Set(['suit', 'silence', 'restriction', 'drain', 'tax', 'finale']);
  const sigils = new Set();

  for (const id of bossIds) {
    const theme = bossAtmosphere.themeFor(id);
    assert.equal(theme.id, id);
    assert.ok(validArchetypes.has(theme.archetype), `Valid archetype for ${id}: ${theme.archetype}`);
    assert.match(theme.accent, /^#[0-9a-f]{6}$/i);
    assert.ok(theme.accentSoft && theme.tip.length > 10);
    assert.match(theme.sigil, /^<svg[\s\S]+<\/svg>$/);
    assert.ok(theme.sigil.includes(`data-boss-sigil="${id}"`));
    sigils.add(theme.sigil);

    const badge = bossAtmosphere.renderBossSigilBadge(id, game.BOSSES[id]);
    assert.match(badge, /cw-boss-sigil-badge/);
    assert.ok(badge.includes(game.BOSSES[id].name));
  }
  assert.equal(sigils.size, 28, 'All 28 Boss Blinds must have distinct SVG sigils');

  // Unknown boss falls back safely without throwing.
  const fallback = bossAtmosphere.themeFor('unknown_boss');
  assert.match(fallback.sigil, /^<svg[\s\S]+<\/svg>$/);
});

test('CWBossAtmosphere.applyTableTheme toggles table/blind themes and restores defaults cleanly', () => {
  const makeStyle = () => {
    const map = new Map();
    return {
      setProperty: (k, v) => map.set(k, v),
      removeProperty: k => map.delete(k),
      getPropertyValue: k => map.get(k) || ''
    };
  };
  const feltEl = { dataset: {}, style: makeStyle() };
  const tokenImg = { hidden: false };
  const sigilSlot = { hidden: true, innerHTML: '', style: makeStyle() };
  const blindBoxEl = {
    dataset: {},
    style: makeStyle(),
    querySelector: sel => (sel === '#blind-token' ? tokenImg : sel === '.cw-boss-token-svg' ? sigilSlot : null)
  };

  const run = game.newRun('BOSS-THEME');
  run.blind = 2;
  run.bossId = 'eclipse';
  game.startBlind(run);

  const applied = bossAtmosphere.applyTableTheme(feltEl, blindBoxEl, run);
  assert.equal(applied.archetype, 'finale');
  assert.equal(feltEl.dataset.bossTheme, 'finale');
  assert.equal(feltEl.dataset.bossId, 'eclipse');
  assert.equal(blindBoxEl.dataset.bossTheme, 'finale');
  assert.ok(feltEl.style.getPropertyValue('--boss-accent'));
  assert.equal(tokenImg.hidden, true);
  assert.equal(sigilSlot.hidden, false);
  assert.match(sigilSlot.innerHTML, /<svg[\s\S]+<\/svg>/);

  // Dispelled boss or non-boss blind restores defaults cleanly.
  run.bossDisabled = true;
  const restored = bossAtmosphere.applyTableTheme(feltEl, blindBoxEl, run);
  assert.equal(restored, null);
  assert.equal(feltEl.dataset.bossTheme, undefined);
  assert.equal(blindBoxEl.dataset.bossTheme, undefined);
  assert.equal(feltEl.style.getPropertyValue('--boss-accent'), '');
  assert.equal(tokenImg.hidden, false);
  assert.equal(sigilSlot.hidden, true);
  assert.equal(sigilSlot.innerHTML, '');

  // showBossBanner respects reducedMotion.
  assert.equal(bossAtmosphere.showBossBanner({}, game.BOSSES.eclipse, 'eclipse', { reducedMotion: true }), null);
});

test('CWBossAtmosphere exposes Endless Milestones for Antes 10, 12, 15, and 20 plus stylesheet', () => {
  assert.deepEqual(
    bossAtmosphere.ENDLESS_MILESTONES.map(m => [m.ante, m.title]),
    [
      [10, 'Astral Wanderer'],
      [12, 'Eclipse Sovereign'],
      [15, 'Starbreaker'],
      [20, 'Archmage Eternal']
    ]
  );
  assert.equal(bossAtmosphere.endlessMilestone(8), null);
  assert.equal(bossAtmosphere.endlessMilestone(9), null);
  assert.equal(bossAtmosphere.endlessMilestone(10).title, 'Astral Wanderer');
  assert.equal(bossAtmosphere.endlessMilestone(11), null);
  assert.equal(bossAtmosphere.endlessMilestone(12).title, 'Eclipse Sovereign');
  assert.equal(bossAtmosphere.endlessMilestone(15).title, 'Starbreaker');
  assert.equal(bossAtmosphere.endlessMilestone(20).title, 'Archmage Eternal');

  assert.equal(bossAtmosphere.highestEndlessMilestone(9), null);
  assert.equal(bossAtmosphere.highestEndlessMilestone(11).title, 'Astral Wanderer');
  assert.equal(bossAtmosphere.highestEndlessMilestone(14).title, 'Eclipse Sovereign');
  assert.equal(bossAtmosphere.highestEndlessMilestone(25).title, 'Archmage Eternal');

  const css = fs.readFileSync(path.join(__dirname, '..', 'boss-atmosphere.css'), 'utf8');
  assert.match(css, /\.felt\[data-boss-theme\]/);
  assert.match(css, /\.cw-boss-banner/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /body\.still/);
});

// --- Collection Search, Rarity/Covenant Filters & Sandbox Button ---

test('CWCollectionTools filters by search, rarity, covenant, and discovery state cleanly', () => {
  const entries = Object.values(content.familiars).map((def, i) => ({
    id: def.id,
    name: def.name,
    description: def.description,
    kind: 'familiar',
    rarity: def.rarity,
    discovered: i < 20 || def.id === 'aurelia_of_the_eclipse',
    locked: Boolean(def.unlock) && def.id !== 'aurelia_of_the_eclipse'
  }));

  // Substring search across name, description, and rarity (case-insensitive).
  const byName = collectionTools.filterEntries(entries, 'merlin', { tabKey: 'familiars', grimoire });
  assert.equal(byName.length, 1);
  assert.equal(byName[0].id, 'merlin');

  const byDesc = collectionTools.filterEntries(entries, 'RETRIGGER', { tabKey: 'familiars', grimoire });
  assert.ok(byDesc.length >= 4 && byDesc.some(e => e.id === 'dustfin'));

  const byRaritySearch = collectionTools.filterEntries(entries, 'legendary', { tabKey: 'familiars', grimoire });
  assert.equal(byRaritySearch.length, 5);

  // Rarity chip filter.
  for (const rarity of ['Common', 'Uncommon', 'Rare', 'Legendary']) {
    const matched = collectionTools.filterEntries(entries, '', { tabKey: 'familiars', rarity, grimoire });
    assert.ok(matched.length > 0);
    assert.ok(matched.every(e => e.rarity === rarity));
  }

  // Covenant filter (including unaffiliated 'none').
  const owls = collectionTools.filterEntries(entries, '', { tabKey: 'familiars', covenant: 'night_owls', grimoire });
  assert.ok(owls.length >= 18);
  assert.ok(owls.every(e => grimoire.covenantOf(e.id)?.id === 'night_owls'));

  const unaffiliated = collectionTools.filterEntries(entries, '', { tabKey: 'familiars', covenant: 'none', grimoire });
  assert.ok(unaffiliated.length > 0);
  assert.ok(unaffiliated.every(e => grimoire.covenantOf(e.id) === null));

  // Combined search + rarity + covenant + discovery filter.
  const combo = collectionTools.filterEntries(entries, 'mult', {
    tabKey: 'familiars',
    filter: 'known',
    rarity: 'Common',
    covenant: 'tome_wardens',
    grimoire
  });
  assert.ok(combo.some(e => e.id === 'merlin'));
  assert.ok(combo.every(e => e.discovered && e.rarity === 'Common' && grimoire.covenantOf(e.id)?.id === 'tome_wardens'));

  // Toolbar HTML markup & escaping.
  const toolbar = collectionTools.renderToolbar({
    tabKey: 'familiars',
    query: 'king <script>',
    rarity: 'Rare',
    covenant: 'tome_wardens',
    grimoire,
    totalCount: 150,
    matchCount: 2
  });
  assert.match(toolbar, /id="cw-collection-search"/);
  assert.match(toolbar, /data-cw="collection-rarity"/);
  assert.match(toolbar, /data-cw="collection-covenant"/);
  assert.match(toolbar, /Showing 2 of 150/);
  assert.doesNotMatch(toolbar, /<script>/);

  const spellToolbar = collectionTools.renderToolbar({ tabKey: 'spells', query: '', grimoire });
  assert.match(spellToolbar, /id="cw-collection-search"/);
  assert.doesNotMatch(spellToolbar, /data-cw="collection-rarity"/);

  // Sandbox button only for discovered, unlocked familiars.
  const merlin = entries.find(e => e.id === 'merlin');
  const btn = collectionTools.sandboxButton(merlin);
  assert.match(btn, /data-cw="sandbox-familiar"/);
  assert.match(btn, /data-value="merlin"/);
  assert.equal(collectionTools.sandboxButton({ ...merlin, discovered: false }), '');
  assert.equal(collectionTools.sandboxButton({ ...merlin, locked: true }), '');
  assert.equal(collectionTools.sandboxButton({ ...merlin, kind: 'spell' }), '');

  const css = fs.readFileSync(path.join(__dirname, '..', 'collection-tools.css'), 'utf8');
  assert.match(css, /\.cw-collection-toolbar/);
  assert.match(css, /\.cw-sandbox-btn/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /body\.still/);
});

// --- Progression: Puzzle Wins, Grimoire Wins/Brews, Endless Records & Backward Compatibility ---

test('progression.js tracks puzzleWins, grimoireWins, grimoireBrews, and Endless records cleanly', () => {
  const db = memoryStorage();
  const store = progress.createStore(db);

  // Puzzle wins are per-profile, persisted, and never touch campaign stats or cosmetics.
  assert.equal(store.recordPuzzleWin(''), false);
  assert.equal(store.recordPuzzleWin('toString'), false);
  for (const id of ['order_matters', 'blueprint_baron', 'chad_photo', 'glass_steel_echo']) {
    assert.equal(store.recordPuzzleWin(id), true);
  }
  let p = store.getProgress();
  assert.equal(Object.keys(p.puzzleWins).length, 4);
  assert.equal(p.puzzleWins.order_matters, 1);
  assert.equal(p.achievements.find(a => a.id === 'puzzle_scholar').earned, false);
  assert.equal(p.stats.runsStarted, 0);

  assert.equal(store.recordPuzzleWin('luchador_ward'), true);
  p = store.getProgress();
  assert.equal(Object.keys(p.puzzleWins).length, 5);
  assert.equal(p.achievements.find(a => a.id === 'puzzle_scholar').earned, true);

  // Grimoire win + brews + Endless Ante & Score tracking.
  const grimRun = game.newRun(undefined, 'arcane', { grimoireMode: true });
  grimRun.grimoireBrewCount = 3;
  grimRun.ante = 8;
  grimRun.phase = 'won';
  grimRun.victory = true;
  assert.equal(store.saveRun(grimRun), true);
  p = store.getProgress();
  assert.equal(p.stats.grimoireWins, 1);
  assert.equal(p.stats.grimoireBrews, 3);
  assert.equal(p.stats.bestEndlessAnte, 0);
  assert.equal(p.achievements.find(a => a.id === 'grimoire_initiate').earned, true);
  assert.equal(p.achievements.find(a => a.id === 'grimoire_alchemist').earned, true);

  // Continue into Endless (Ante 12) after winning Ante 8 -> records bestEndlessAnte & bestEndlessScore!
  grimRun.phase = 'play';
  grimRun.ante = 12;
  grimRun.score = 450000;
  grimRun.stats.bestScore = 320000;
  assert.equal(store.saveRun(grimRun), true);
  p = store.getProgress();
  assert.equal(p.stats.bestEndlessAnte, 12);
  assert.equal(p.stats.bestEndlessScore, 450000);
  assert.equal(p.stats.grimoireWins, 1, 'continuing endless does not double-count grimoireWins');

  // Seeded runs never advance Endless or Grimoire stats.
  const seeded = game.newRun('SEEDED-ENDLESS', 'arcane', { grimoireMode: true });
  seeded.ante = 20;
  seeded.score = 9999999;
  seeded.phase = 'won';
  seeded.victory = true;
  assert.equal(store.saveRun(seeded), true);
  p = store.getProgress();
  assert.equal(p.stats.bestEndlessAnte, 12);
  assert.equal(p.stats.grimoireWins, 1);

  // Legacy saved profile without new fields migrates cleanly.
  const raw = JSON.parse(db.getItem('card-wizard.profiles.1'));
  delete raw.profiles[0].stats.puzzleWins;
  delete raw.profiles[0].stats.bestEndlessAnte;
  delete raw.profiles[0].stats.bestEndlessScore;
  delete raw.profiles[0].stats.grimoireWins;
  delete raw.profiles[0].stats.grimoireBrews;
  db.setItem('card-wizard.profiles.1', JSON.stringify(raw));

  const reopened = progress.createStore(db);
  const migrated = reopened.getProgress();
  assert.deepEqual(migrated.puzzleWins, {});
  assert.equal(migrated.stats.bestEndlessAnte, 0);
  assert.equal(migrated.stats.bestEndlessScore, 0);
  assert.equal(migrated.stats.grimoireWins, 0);
  assert.equal(reopened.recordPuzzleWin('order_matters'), true);
  assert.equal(reopened.getProgress().puzzleWins.order_matters, 1);
});
