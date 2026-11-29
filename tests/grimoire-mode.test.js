const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const game = require("../engine.js");
const content = require("../content.js");
const market = require("../market.js");
const grimoire = require("../grimoire.js");

function grimoireRun(seed = "GRIMOIRE-TEST", deckId = "arcane") {
  const s = game.newRun(seed, deckId);
  s.grimoireMode = true;
  return s;
}

test("Classic Mode (!run.grimoireMode) is a complete no-op across every Grimoire API", () => {
  const classic = game.newRun("CLASSIC-GUARD");
  classic.familiars = [
    "night_owl", "horizon_owl", "memorist_owlet", "opal_owl",
    "umbra_kit", "fox_in_ink", "quicksilver_lynx", "riddle_fox",
    "brass_lantern", "candle_wisp", "swamp_lantern", "wicker_lamp",
    "last_leaf", "willow_cricket", "moss_badger", "garden_almanac",
    "merlin", "pocket_grimoire", "folio", "echo_book",
    "silken_broker", "coin_cicada", "gilded_harrier", "vault_watcher"
  ];
  classic.consumables = ["blue_ink", "red_ink"];
  game.startBlind(classic);

  const before = JSON.stringify(classic);

  assert.equal(grimoire.isActive(classic), false);
  assert.equal(grimoire.isActive(null), false);
  assert.equal(grimoire.isActive({ grimoireMode: false }), false);
  assert.equal(grimoire.isActive({ grimoireMode: 1 }), false);

  assert.deepEqual(grimoire.activeCovenants(classic), []);
  assert.deepEqual(grimoire.covenantProgress(classic), []);
  assert.deepEqual(grimoire.scoreBonus(classic), { chips: 0, mult: 0, labels: [] });
  assert.deepEqual(grimoire.scoreXmult(classic, { isEdgeHand: true, enhancedScoredCount: 4 }), { xmult: 1, labels: [] });
  assert.equal(grimoire.rerollDiscount(classic), 0);
  assert.equal(grimoire.payoutBonus(classic), 0);
  assert.equal(grimoire.interestCapBonus(classic), 0);
  assert.equal(grimoire.catSaleMultiplier(classic), 1);
  assert.deepEqual(grimoire.onSpellCast(classic), { moneyDelta: 0, label: "" });

  assert.equal(grimoire.canBrew(classic), false);
  assert.equal(grimoire.brewSpells(classic, 0, 1).ok, false);

  assert.equal(grimoire.blindCurse(classic, 0), null);
  assert.equal(grimoire.blindCurse(classic, 1), null);
  assert.equal(grimoire.applyBlindStart(classic, "swift_cast"), null);
  assert.equal(grimoire.applyBlindStart(classic, "gilded_edge"), null);
  assert.equal(grimoire.applyBlindStart(classic, "glass_nerves"), null);
  assert.equal(grimoire.applyBlindStart(classic, "moonlit_tax"), null);

  assert.equal(grimoire.onDiscard(classic).moneyDelta, 0);
  assert.equal(grimoire.onFaceScore(classic, 3).moneyDelta, 0);
  assert.deepEqual(grimoire.onBlindClear(classic), { curseId: null, moneyBonus: 0, rewardPack: null, label: "" });
  assert.equal(grimoire.clearActiveCurse(classic), false);

  assert.equal(grimoire.renderCovenantBar(classic), "");
  assert.equal(grimoire.renderShopCovenantBadge(classic, "night_owl"), "");
  assert.equal(grimoire.renderCurseToggle(classic, 0, true), "");
  assert.equal(grimoire.renderBrewButton(classic), "");
  assert.equal(grimoire.renderCauldronModal(classic, [0, 1]), "");
  assert.equal(grimoire.renderActiveCurseBadge(classic), "");

  // Zero state mutation in Classic Mode.
  assert.equal(JSON.stringify(classic), before);
});

test("covenant catalog covers all 6 covenants cleanly across the 150 familiars", () => {
  const covenantIds = Object.keys(grimoire.COVENANTS);
  assert.deepEqual(covenantIds, [
    "night_owls",
    "hearth_cats",
    "lantern_keepers",
    "moon_botanists",
    "tome_wardens",
    "gilded_guild"
  ]);

  for (const cov of Object.values(grimoire.COVENANTS)) {
    assert.ok(cov.id && cov.name && cov.icon && cov.color && cov.perk);
    assert.equal(cov.required, 2);
    assert.equal(cov.tier2Required, 4);
    assert.ok(cov.tier2Perk && cov.tier2Bonus);
  }

  const allFamiliars = Object.values(content.familiars);
  assert.equal(allFamiliars.length, 150);

  for (const id of Object.keys(grimoire.FAMILIAR_COVENANTS)) {
    assert.ok(content.familiars[id], `Mapped familiar ${id} must exist in content.familiars`);
  }

  const counts = Object.fromEntries(covenantIds.map(id => [id, 0]));
  const commonCounts = Object.fromEntries(covenantIds.map(id => [id, 0]));
  let unaffiliated = 0;
  for (const def of allFamiliars) {
    const cov = grimoire.covenantOf(def);
    const byId = grimoire.covenantOf(def.id);
    assert.deepEqual(cov, byId);
    if (!cov) {
      unaffiliated++;
    } else {
      counts[cov.id]++;
      if (def.rarity === "Common") commonCounts[cov.id]++;
    }
  }

  for (const id of covenantIds) {
    assert.ok(counts[id] >= 18, `Expected healthy roster for ${id}, got ${counts[id]}`);
    assert.ok(commonCounts[id] >= 6, `Expected approachable Commons for ${id}, got ${commonCounts[id]}`);
  }
  assert.ok(unaffiliated > 0, "Some familiars remain unaffiliated so null path is real");

  // Variant strings, definition objects, starter Merlin, unaffiliated, non-familiars, and invalid inputs.
  assert.equal(grimoire.covenantOf("night_owl~foil~~i2").id, "night_owls");
  assert.equal(grimoire.covenantOf("merlin").id, "tome_wardens");
  assert.equal(grimoire.covenantOf("slate_salamander"), null);
  assert.equal(grimoire.covenantOf("blue_ink"), null);
  assert.equal(grimoire.covenantOf("mirror_image"), null);
  assert.equal(grimoire.covenantOf("scroll_case"), null);
  assert.equal(grimoire.covenantOf("card_S_14_plain"), null);
  assert.equal(grimoire.covenantOf(null), null);
  assert.equal(grimoire.covenantOf(""), null);
});

test("covenants activate only at 2+ distinct owned familiars and compute exact Tier 1 bonuses", () => {
  const s = grimoireRun("COV-BONUSES");

  // Duplicate copies of the same familiar do NOT activate a covenant.
  s.familiars = ["night_owl", "night_owl~foil~~i1"];
  assert.deepEqual(grimoire.activeCovenants(s), []);
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 0, mult: 0, labels: [] });
  assert.equal(grimoire.covenantProgress(s)[0].count, 1);
  assert.equal(grimoire.covenantProgress(s)[0].tier, 0);
  assert.equal(grimoire.covenantProgress(s)[0].nextRequired, 2);

  // Night Owls: +25 Chips
  s.familiars = ["night_owl", "horizon_owl~polychrome"];
  assert.deepEqual(grimoire.activeCovenants(s).map(c => c.id), ["night_owls"]);
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 25, mult: 0, labels: ["Night Owls (+25 Chips)"] });
  assert.deepEqual(grimoire.scoreXmult(s), { xmult: 1, labels: [] });
  assert.equal(grimoire.rerollDiscount(s), 0);
  assert.equal(grimoire.payoutBonus(s), 0);

  // Hearth Cats: -$1 reroll discount
  s.familiars = ["umbra_kit", "fox_in_ink"];
  assert.equal(grimoire.rerollDiscount(s), 1);
  assert.equal(grimoire.catSaleMultiplier(s), 1);
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 0, mult: 0, labels: [] });

  // Lantern Keepers: +4 Mult
  s.familiars = ["brass_lantern", "candle_wisp"];
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 0, mult: 4, labels: ["Lantern Keepers (+4 Mult)"] });

  // Moon Botanists: +$2 payout
  s.familiars = ["last_leaf", "willow_cricket"];
  assert.equal(grimoire.payoutBonus(s), 2);

  // Tome Wardens: +15 Chips & +2 Mult
  s.familiars = ["merlin", "pocket_grimoire"];
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 15, mult: 2, labels: ["Tome Wardens (+15 Chips, +2 Mult)"] });
  assert.deepEqual(grimoire.onSpellCast(s), { moneyDelta: 0, label: "" });

  // Gilded Guild: +$3 payout
  s.familiars = ["silken_broker", "coin_cicada"];
  assert.equal(grimoire.payoutBonus(s), 3);
  assert.equal(grimoire.interestCapBonus(s), 0);

  // Multiple active covenants combine cleanly.
  s.familiars = [
    "night_owl", "opal_owl",
    "brass_lantern", "wicker_lamp",
    "merlin", "echo_book",
    "last_leaf", "moss_badger",
    "silken_broker", "vault_watcher",
    "umbra_kit", "quicksilver_lynx"
  ];
  assert.equal(grimoire.activeCovenants(s).length, 6);
  assert.deepEqual(grimoire.scoreBonus(s), {
    chips: 40,
    mult: 6,
    labels: [
      "Night Owls (+25 Chips)",
      "Lantern Keepers (+4 Mult)",
      "Tome Wardens (+15 Chips, +2 Mult)"
    ]
  });
  assert.equal(grimoire.rerollDiscount(s), 1);
  assert.equal(grimoire.payoutBonus(s), 5);
});

test("Tier 2 (4/4) scaling covenants track tier progress and apply exact xMult and economy bonuses", () => {
  const s = grimoireRun("COV-TIER2");

  // 3 distinct + 1 duplicate stays Tier 1 (3/4).
  s.familiars = ["night_owl", "horizon_owl", "memorist_owlet", "night_owl~foil~~i1"];
  const prog3 = grimoire.covenantProgress(s)[0];
  assert.equal(prog3.count, 3);
  assert.equal(prog3.tier, 1);
  assert.equal(prog3.nextRequired, 4);
  assert.equal(prog3.tier2Required, 4);
  assert.equal(prog3.tier2Active, false);
  assert.deepEqual(grimoire.scoreXmult(s), { xmult: 1, labels: [] });

  // 1. Night Owls Tier 2 (4/4): +25 Chips AND x1.5 Mult per hand.
  s.familiars = ["night_owl", "horizon_owl", "memorist_owlet", "opal_owl"];
  const prog4 = grimoire.covenantProgress(s)[0];
  assert.equal(prog4.count, 4);
  assert.equal(prog4.tier, 2);
  assert.equal(prog4.nextRequired, null);
  assert.equal(prog4.tier2Active, true);
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 25, mult: 0, labels: ["Night Owls (+25 Chips)"] });
  assert.deepEqual(grimoire.scoreXmult(s), { xmult: 1.5, labels: ["Night Owls II (×1.5 Mult)"] });

  // 2. Hearth Cats Tier 2 (4/4): -$2 total reroll & 2x Cat's Favor sale odds.
  s.familiars = ["quicksilver_lynx", "umbra_kit", "fox_in_ink", "riddle_fox"];
  assert.equal(grimoire.rerollDiscount(s), 2);
  assert.equal(grimoire.catSaleMultiplier(s), 2);

  // 3. Lantern Keepers Tier 2 (4/4): +4 Mult & x1.5 Mult on opening and final hands.
  s.familiars = ["brass_lantern", "swamp_lantern", "wicker_lamp", "candle_wisp"];
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 0, mult: 4, labels: ["Lantern Keepers (+4 Mult)"] });
  assert.equal(grimoire.scoreXmult(s, { isEdgeHand: true }).xmult, 1.5);
  assert.equal(grimoire.scoreXmult(s, { playedCount: 0, handsRemaining: 4 }).xmult, 1.5);
  assert.equal(grimoire.scoreXmult(s, { playedCount: 1, handsRemaining: 3 }).xmult, 1);
  assert.equal(grimoire.scoreXmult(s, { playedCount: 3, lastHand: true }).xmult, 1.5);
  assert.equal(grimoire.scoreXmult(s, { playedCount: 2, handsRemaining: 1 }).xmult, 1.5);
  // Automatic detection from active blind state when no context is passed.
  game.startBlind(s);
  assert.equal(s.playedCount, 0);
  assert.equal(grimoire.scoreXmult(s).xmult, 1.5);
  s.playedCount = 1;
  s.hands = 3;
  assert.equal(grimoire.scoreXmult(s).xmult, 1);
  s.hands = 1;
  assert.equal(grimoire.scoreXmult(s).xmult, 1.5);

  // 4. Moon Botanists Tier 2 (4/4): +$5 payout & x1.4 Mult when 2+ enhanced cards score.
  s.familiars = ["last_leaf", "garden_almanac", "golden_mycelium", "moss_badger"];
  assert.equal(grimoire.payoutBonus(s), 5);
  assert.equal(grimoire.scoreXmult(s, { enhancedScoredCount: 1 }).xmult, 1);
  assert.equal(grimoire.scoreXmult(s, { enhancedScoredCount: 2 }).xmult, 1.4);
  assert.equal(
    grimoire.scoreXmult(s, {
      scored: [
        { enhancement: "bonus", debuffed: false },
        { enhancement: "mult", debuffed: true },
        { enhancement: null, debuffed: false }
      ]
    }).xmult,
    1
  );
  assert.equal(
    grimoire.scoreXmult(s, {
      scored: [
        { enhancement: "bonus", debuffed: false },
        { enhancement: "glass", debuffed: false }
      ]
    }).xmult,
    1.4
  );

  // 5. Tome Wardens Tier 2 (4/4): +15 Chips/+2 Mult, x1.25 Mult, & +$2 when casting a Spell.
  s.familiars = ["merlin", "pocket_grimoire", "folio", "echo_book"];
  s.money = 10;
  const earnedBefore = s.stats.moneyEarned;
  assert.deepEqual(grimoire.scoreBonus(s), { chips: 15, mult: 2, labels: ["Tome Wardens (+15 Chips, +2 Mult)"] });
  assert.deepEqual(grimoire.scoreXmult(s), { xmult: 1.25, labels: ["Tome Wardens II (×1.25 Mult)"] });
  const castReward = grimoire.onSpellCast(s);
  assert.equal(castReward.moneyDelta, 2);
  assert.match(castReward.label, /Tome Wardens II/);
  assert.equal(s.money, 12);
  assert.equal(s.stats.moneyEarned, earnedBefore + 2);

  // 6. Gilded Guild Tier 2 (4/4): +$6 payout & +$3 interest cap.
  s.familiars = ["silken_broker", "coin_cicada", "gilded_harrier", "gilded_eye"];
  assert.equal(grimoire.payoutBonus(s), 6);
  assert.equal(grimoire.interestCapBonus(s), 3);

  // Multiple Tier 2 covenants stack cleanly.
  s.familiars = [
    "night_owl", "horizon_owl", "memorist_owlet", "opal_owl",
    "brass_lantern", "swamp_lantern", "wicker_lamp", "candle_wisp",
    "last_leaf", "garden_almanac", "golden_mycelium", "moss_badger",
    "merlin", "pocket_grimoire", "folio", "echo_book"
  ];
  const stacked = grimoire.scoreXmult(s, { isEdgeHand: true, enhancedScoredCount: 2 });
  assert.equal(stacked.xmult, 3.9375);
  assert.equal(stacked.labels.length, 4);
});

test("renderShopCovenantBadge displays live draft state, activation alerts, and Showman duplicate handling", () => {
  const s = grimoireRun("SHOP-BADGES");
  s.familiars = [];

  // Non-familiars & unaffiliated return empty string.
  assert.equal(grimoire.renderShopCovenantBadge(s, "slate_salamander"), "");
  assert.equal(grimoire.renderShopCovenantBadge(s, "blue_ink"), "");
  assert.equal(grimoire.renderShopCovenantBadge(s, "card_S_14_plain"), "");

  // 0/2 owned: neutral pill.
  const b0 = grimoire.renderShopCovenantBadge(s, "night_owl");
  assert.match(b0, /class="grimoire-shop-covenant"/);
  assert.match(b0, /<button type="button"[^>]*data-cw-inspect aria-haspopup="dialog"/);
  assert.match(b0, /Night Owls/);
  assert.match(b0, /0\/2/);
  assert.doesNotMatch(b0, /will-activate/);

  // 1/2 owned: distinct familiar highlights -> 2/2!
  s.familiars = ["night_owl"];
  const b1 = grimoire.renderShopCovenantBadge(s, "horizon_owl~foil");
  assert.match(b1, /will-activate/);
  assert.match(b1, /→ 2\/2!/);

  // Duplicate of already owned familiar (Showman) does NOT claim activation.
  const bDup = grimoire.renderShopCovenantBadge(s, "night_owl~polychrome");
  assert.match(bDup, /is-owned/);
  assert.doesNotMatch(bDup, /will-activate/);
  assert.match(bDup, /1\/2/);

  // 2/4 owned: neutral progress toward Tier 2.
  s.familiars = ["night_owl", "horizon_owl"];
  const b2 = grimoire.renderShopCovenantBadge(s, "memorist_owlet");
  assert.doesNotMatch(b2, /will-activate/);
  assert.match(b2, /2\/4/);

  // 3/4 owned: distinct familiar highlights -> 4/4! Tier 2 activation.
  s.familiars = ["night_owl", "horizon_owl", "memorist_owlet"];
  const b3 = grimoire.renderShopCovenantBadge(s, "opal_owl");
  assert.match(b3, /will-activate/);
  assert.match(b3, /will-tier2/);
  assert.match(b3, /→ 4\/4!/);

  // 4/4 already owned: shows 4/4 without activation alert.
  s.familiars = ["night_owl", "horizon_owl", "memorist_owlet", "opal_owl"];
  const b4 = grimoire.renderShopCovenantBadge(s, "needle_crow");
  assert.doesNotMatch(b4, /will-activate/);
  assert.match(b4, /4\/4/);
});

test("Wild Spell Brewing fuses non-recipe spells into 1 Spectral/Constellation, locks once per Ante, and is deterministic", () => {
  const s1 = grimoireRun("BREW-DETERMINISM");
  const s2 = grimoireRun("BREW-DETERMINISM");

  assert.equal(grimoire.canBrew(s1), false);
  s1.consumables = ["blue_ink"];
  assert.equal(grimoire.canBrew(s1), false);

  s1.consumables = ["blue_ink", "alchemy"];
  s2.consumables = ["blue_ink", "alchemy"];
  assert.equal(grimoire.canBrew(s1), true);

  const res1 = grimoire.brewSpells(s1, 0, 1);
  const res2 = grimoire.brewSpells(s2, 0, 1);

  assert.equal(res1.ok, true);
  assert.equal(res1.recipeId, null);
  assert.deepEqual(res1, res2);
  assert.deepEqual(res1.removedIds, ["blue_ink", "alchemy"]);
  assert.equal(s1.consumables.length, 1);
  assert.equal(s1.consumables[0], res1.createdId);
  assert.equal(s1.grimoireBrewedAnte, 1);
  assert.ok(res1.label.includes("Brewed "));

  const createdDef = content.spells[res1.baseId];
  assert.ok(createdDef, "Created spell must exist in content.spells");
  assert.ok(["Spectral", "Constellation"].includes(createdDef.rarity));
  assert.notEqual(res1.baseId, "old_name");

  // Locked for the rest of Ante 1 even if player holds 2+ spells again.
  s1.consumables.push("alchemy");
  assert.equal(grimoire.canBrew(s1), false);
  const blocked = grimoire.brewSpells(s1, 0, 1);
  assert.equal(blocked.ok, false);
  assert.equal(s1.consumables.length, 2);

  // Unlocks in Ante 2 and handles non-default reversed indices cleanly.
  s1.ante = 2;
  s1.consumables = ["blue_ink", "heartfire", "alchemy"];
  assert.equal(grimoire.canBrew(s1), true);
  assert.equal(grimoire.canBrew(s1, 1, 1), false);
  assert.equal(grimoire.canBrew(s1, 0, 5), false);

  const resAnte2 = grimoire.brewSpells(s1, 2, 0);
  assert.equal(resAnte2.ok, true);
  assert.deepEqual(resAnte2.removedIds, ["alchemy", "blue_ink"]);
  assert.equal(s1.consumables.length, 2);
  assert.equal(s1.consumables[0], "heartfire");
  assert.equal(s1.consumables[1], resAnte2.createdId);
  assert.equal(s1.grimoireBrewedAnte, 2);
});

test("Wild Spell Brewing splits ~60% Spectral / ~40% Constellation and honors injected marketApi", () => {
  let spectrals = 0;
  let constellations = 0;
  for (let i = 0; i < 300; i++) {
    const s = grimoireRun("BREW-DIST-" + i);
    s.consumables = ["blue_ink", "alchemy"];
    const res = grimoire.brewSpells(s, 0, 1);
    assert.equal(res.ok, true);
    assert.equal(res.recipeId, null);
    const def = content.spells[res.baseId];
    assert.ok(def);
    if (def.rarity === "Spectral") spectrals++;
    else if (def.rarity === "Constellation") constellations++;
    else assert.fail("Unexpected rarity: " + def.rarity);
  }
  assert.equal(spectrals + constellations, 300);
  assert.ok(spectrals >= 145 && spectrals <= 215, `Expected ~60% Spectrals, got ${spectrals}/300`);
  assert.ok(constellations >= 85 && constellations <= 155, `Expected ~40% Constellations, got ${constellations}/300`);

  // Injected marketApi RNG override.
  const forceSpec = grimoireRun("MOCK-API");
  forceSpec.consumables = ["blue_ink", "alchemy"];
  const rSpec = grimoire.brewSpells(forceSpec, 0, 1, { random: () => 0.15 });
  assert.equal(rSpec.ok, true);
  assert.equal(content.spells[rSpec.baseId].rarity, "Spectral");

  const forceStar = grimoireRun("MOCK-API");
  forceStar.consumables = ["blue_ink", "alchemy"];
  const rStar = grimoire.brewSpells(forceStar, 0, 1, { random: () => 0.85 });
  assert.equal(rStar.ok, true);
  assert.equal(content.spells[rStar.baseId].rarity, "Constellation");
});

test("all 10 Alchemical Recipes match order-independently, handle variants, brew deterministically, and record discoveries", () => {
  assert.equal(grimoire.RECIPES.length, 10);

  for (const recipe of grimoire.RECIPES) {
    assert.ok(content.spells[recipe.result], `Recipe result ${recipe.result} must exist in content.spells`);
    for (const ing of recipe.ingredients) {
      assert.ok(content.spells[ing], `Recipe ingredient ${ing} must exist in content.spells`);
    }
  }

  const cases = [
    ["alchemical_glass", "Tempered Glass", "blue_ink", "red_ink", "glasswork"],
    ["prismatic_blend", "Prismatic Blend", "heartfire", "duskwater", "prism_dye"],
    ["gilded_steel", "Gilded Stamp", "iron_skin", "sunwash", "coin_stamp"],
    ["eternal_stone", "Runed Cornerstone", "basalt_imprint", "iron_skin", "cornerstone"],
    ["lucky_star", "Comet's Favor", "rabbit_chalk", "alchemy", "jackpot_comet"],
    ["rank_alchemy", "Balanced Stencil", "ascend", "turnback", "rank_stencil"],
    ["astral_convergence", "Astral Convergence", "star_twins", "star_chalice", "threefold_moon"],
    ["shattered_mirror", "Shattered Reflection", "mirror_image", "unwrite", "mantle_exchange"],
    ["spectral_foil", "Silvered Mirror", "blue_ink", "mirror_image", "silver_beam"],
    ["crimson_hologram", "Crimson Shimmer", "red_ink", "mirror_image", "shimmer_cut"]
  ];

  for (const [id, name, a, b, expectedResult] of cases) {
    // Order-independent & variant-safe matching.
    const fwd = grimoire.matchRecipe(a + "~negative", b + "~~i1");
    const rev = grimoire.matchRecipe(b, a);
    assert.equal(fwd?.id, id, `Forward match failed for ${id}`);
    assert.equal(rev?.id, id, `Reverse match failed for ${id}`);
    assert.equal(fwd.name, name);
    assert.equal(fwd.result, expectedResult);

    // Full brewSpells execution.
    const s = grimoireRun("RECIPE-" + id);
    s.consumables = [a + "~negative", b];
    const res = grimoire.brewSpells(s, 0, 1);
    assert.equal(res.ok, true);
    assert.equal(res.baseId, expectedResult);
    assert.equal(res.recipeId, id);
    assert.equal(res.recipeName, name);
    assert.equal(res.label, "Brewed " + content.spells[expectedResult].name + " (" + name + ")");
    assert.ok(s.grimoireRecipes.includes(id));
    assert.ok(s.discovered.includes("recipe_" + id));
    assert.ok(s.discovered.includes(expectedResult));
    assert.equal(s.consumables.length, 1);
    assert.equal(s.consumables[0], res.createdId);
  }

  // Non-matching edge cases: identical suit spells do NOT trigger prismatic_blend.
  assert.equal(grimoire.matchRecipe("heartfire", "heartfire"), null);
  assert.equal(grimoire.matchRecipe("blue_ink", "alchemy"), null);
  assert.equal(grimoire.matchRecipe(null, "blue_ink"), null);

  // Two identical Constellations DO trigger astral_convergence.
  assert.equal(grimoire.matchRecipe("star_candle", "star_candle")?.id, "astral_convergence");

  // getRecipeBook reflects discovered vs undiscovered hints cleanly.
  const emptyBook = grimoire.getRecipeBook([]);
  assert.equal(emptyBook.length, 10);
  assert.ok(emptyBook.every(r => r.discovered === false && r.hint === r.clue));

  const partialBook = grimoire.getRecipeBook(["recipe_alchemical_glass", "recipe_lucky_star"]);
  const glassEntry = partialBook.find(r => r.id === "alchemical_glass");
  const mirrorEntry = partialBook.find(r => r.id === "shattered_mirror");
  assert.equal(glassEntry.discovered, true);
  assert.equal(glassEntry.hint, glassEntry.formula);
  assert.equal(mirrorEntry.discovered, false);
  assert.equal(mirrorEntry.hint, mirrorEntry.clue);
});

test("renderCauldronModal previews hidden recipes, discovered recipes, wild brews, and spent state", () => {
  const s = grimoireRun("CAULDRON-UI");
  s.consumables = ["blue_ink", "red_ink", "alchemy"];

  // Undiscovered recipe match (slots 0 + 1).
  const mysteryHtml = grimoire.renderCauldronModal(s, [0, 1]);
  assert.match(mysteryHtml, /class="grimoire-cauldron"/);
  assert.match(mysteryHtml, /data-cw="cauldron-pick"/);
  assert.match(mysteryHtml, /data-cw="cauldron-brew"/);
  assert.match(mysteryHtml, /✦ Hidden Alchemical Recipe!/);
  assert.match(mysteryHtml, /data-value="0,1"/);
  assert.doesNotMatch(mysteryHtml, /Glasswork/);

  // Non-recipe wild brew (slots 0 + 2).
  const wildHtml = grimoire.renderCauldronModal(s, [0, 2]);
  assert.match(wildHtml, /Wild Brew · 60% Spectral \/ 40% Constellation/);
  assert.match(wildHtml, /data-value="0,2"/);

  // Discovered recipe match shows recipe name + result.
  const discoveredHtml = grimoire.renderCauldronModal(s, [0, 1], ["recipe_alchemical_glass"]);
  assert.match(discoveredHtml, /Tempered Glass/);
  assert.match(discoveredHtml, /Glasswork/);
  assert.match(discoveredHtml, /is-discovered/);

  // After brewing, cauldron reflects spent state and disables brew button.
  grimoire.brewSpells(s, 0, 1);
  s.consumables.push("red_ink");
  const spentHtml = grimoire.renderCauldronModal(s, [0, 1]);
  assert.match(spentHtml, /is-spent/);
  assert.match(spentHtml, /Already Brewed/);
  assert.match(spentHtml, /disabled/);
});

test("blindCurse deterministically picks distinct curses for Small & Big Blinds and null for Boss", () => {
  const s1 = grimoireRun("CURSE-SEED");
  const s2 = grimoireRun("CURSE-SEED");

  const small1 = grimoire.blindCurse(s1, 0);
  const big1 = grimoire.blindCurse(s1, 1);
  const boss1 = grimoire.blindCurse(s1, 2);

  assert.ok(small1 && grimoire.CURSES[small1.id]);
  assert.ok(big1 && grimoire.CURSES[big1.id]);
  assert.notEqual(small1.id, big1.id, "Small and Big blinds in the same Ante offer distinct curses");
  assert.equal(boss1, null);
  assert.equal(grimoire.blindCurse(s1, -1), null);

  assert.deepEqual(small1, grimoire.blindCurse(s2, 0));
  assert.deepEqual(big1, grimoire.blindCurse(s2, 1));

  // All 4 curses appear across seeds/antes.
  const seen = new Set();
  for (let ante = 1; ante <= 20; ante++) {
    s1.ante = ante;
    seen.add(grimoire.blindCurse(s1, 0).id);
    seen.add(grimoire.blindCurse(s1, 1).id);
  }
  assert.equal(seen.size, 4);
});

test("all 4 Blind Curses apply start, discard, face-score, and blind-clear effects accurately", () => {
  // 1. Moonlit Tax: -$1 per discard (clamped at $0), +$6 clear bonus.
  {
    const s = grimoireRun("CURSE-TAX");
    game.startBlind(s);
    s.money = 2;
    const baseTarget = s.target;
    const baseHands = s.hands;

    const applied = grimoire.applyBlindStart(s, "moonlit_tax");
    assert.equal(applied.curseId, "moonlit_tax");
    assert.equal(s.activeCurse, "moonlit_tax");
    assert.equal(s.target, baseTarget);
    assert.equal(s.hands, baseHands);

    assert.equal(grimoire.onDiscard(s).moneyDelta, -1);
    assert.equal(s.money, 1);
    assert.equal(grimoire.onDiscard(s).moneyDelta, -1);
    assert.equal(s.money, 0);
    // Clamps at $0 without going negative.
    assert.equal(grimoire.onDiscard(s).moneyDelta, 0);
    assert.equal(s.money, 0);

    // Non-matching hook is a no-op.
    assert.equal(grimoire.onFaceScore(s, 2).moneyDelta, 0);

    const cleared = grimoire.onBlindClear(s);
    assert.equal(cleared.curseId, "moonlit_tax");
    assert.equal(cleared.moneyBonus, 6);
    assert.equal(cleared.rewardPack, null);
    assert.equal(s.earnedBonus, 6);
    assert.equal(s.activeCurse, null);

    // Calling onBlindClear a second time does not double-pay.
    assert.equal(grimoire.onBlindClear(s).moneyBonus, 0);
    assert.equal(s.earnedBonus, 6);
  }

  // 2. Swift Cast: -1 hand (min 1), +$7 clear bonus.
  {
    const s = grimoireRun("CURSE-SWIFT");
    game.startBlind(s);
    assert.equal(s.hands, 4);
    grimoire.applyBlindStart(s, "swift_cast");
    assert.equal(s.hands, 3);
    assert.equal(s.activeCurse, "swift_cast");

    const cleared = grimoire.onBlindClear(s);
    assert.equal(cleared.moneyBonus, 7);
    assert.equal(s.earnedBonus, 7);
    assert.equal(s.activeCurse, null);

    // Floor at 1 hand when starting with 1 hand.
    s.hands = 1;
    grimoire.applyBlindStart(s, "swift_cast");
    assert.equal(s.hands, 1);
  }

  // 3. Gilded Edge: Target +20%, scoring face cards earn +$1.
  {
    const s = grimoireRun("CURSE-GILDED");
    game.startBlind(s);
    s.target = 300;
    s.money = 4;
    const earnedBefore = s.stats.moneyEarned;

    grimoire.applyBlindStart(s, "gilded_edge");
    assert.equal(s.target, 360);
    assert.equal(s.activeCurse, "gilded_edge");

    assert.equal(grimoire.onFaceScore(s).moneyDelta, 1);
    assert.equal(s.money, 5);
    assert.equal(grimoire.onFaceScore(s, 2).moneyDelta, 2);
    assert.equal(s.money, 7);
    assert.equal(s.stats.moneyEarned, earnedBefore + 3);
    assert.equal(grimoire.onDiscard(s).moneyDelta, 0);

    const cleared = grimoire.onBlindClear(s);
    assert.equal(cleared.curseId, "gilded_edge");
    assert.equal(cleared.moneyBonus, 0);
    assert.equal(cleared.rewardPack, null);
    assert.equal(s.activeCurse, null);
  }

  // 4. Glass Nerves: Target +25%, free Arcane Pack on clear (claimable in shop!).
  {
    const s = grimoireRun("CURSE-GLASS");
    game.startBlind(s);
    s.target = 800;

    grimoire.applyBlindStart(s, "glass_nerves");
    assert.equal(s.target, 1000);
    assert.equal(s.activeCurse, "glass_nerves");

    const cleared = grimoire.onBlindClear(s);
    assert.equal(cleared.curseId, "glass_nerves");
    assert.equal(cleared.moneyBonus, 0);
    assert.equal(cleared.rewardPack, "scroll_case");
    assert.deepEqual(s.rewardPacks, ["scroll_case"]);
    assert.equal(s.activeCurse, null);

    // Verify native engine compatibility of the granted Arcane Pack.
    const packDef = game.item(cleared.rewardPack);
    assert.ok(packDef && packDef.kind === "pack" && packDef.pool === "spell");
    s.target = 1;
    game.play(s, [s.hand[0].id]);
    assert.equal(game.cashOut(s), true);
    assert.equal(s.phase, "shop");
    assert.equal(game.claimRewardPack(s), true);
    assert.equal(s.pack.id, "scroll_case");
  }

  // Refuses Boss blind and unknown curse IDs cleanly.
  {
    const s = grimoireRun("CURSE-BOSS");
    s.blind = 2;
    s.target = 600;
    assert.equal(grimoire.applyBlindStart(s, "glass_nerves"), null);
    assert.equal(s.target, 600);
    assert.equal(s.activeCurse, null);

    s.blind = 0;
    assert.equal(grimoire.applyBlindStart(s, "nonexistent_curse"), null);
    assert.equal(s.activeCurse, null);
  }
});

test("UI fragment helpers render accessible markup in Grimoire Mode and CSS respects reduced motion & high contrast", () => {
  const s = grimoireRun("UI-CHECK");
  // Starter Merlin (Tome Wardens 1/2) + 2 Night Owls (2/2 active).
  s.familiars = ["merlin", "night_owl", "horizon_owl"];
  const bar = grimoire.renderCovenantBar(s);
  assert.match(bar, /class="grimoire-covenant-bar"/);
  assert.match(bar, /<button type="button"[^>]*data-cw-inspect aria-haspopup="dialog"/);
  assert.match(bar, /class="grimoire-covenant is-active"[^>]*data-covenant="night_owls"/);
  assert.match(bar, /2\/2/);
  assert.match(bar, /class="grimoire-covenant is-near"[^>]*data-covenant="tome_wardens"/);
  assert.match(bar, /1\/2/);
  assert.match(bar, /data-card-tip="/);

  // Intermediate 3/4 and Tier 2 4/4 golden glow in Covenant bar.
  s.familiars = ["night_owl", "horizon_owl", "memorist_owlet", "merlin", "pocket_grimoire", "folio", "echo_book"];
  const barTier2 = grimoire.renderCovenantBar(s);
  assert.match(barTier2, /class="grimoire-covenant is-active is-tier2"[^>]*data-covenant="tome_wardens"/);
  assert.match(barTier2, /4\/4/);
  assert.match(barTier2, /3\/4/);

  // Curse toggles for Small (disarmed) and Big (armed), empty for Boss.
  const smallToggle = grimoire.renderCurseToggle(s, 0, false);
  const bigToggle = grimoire.renderCurseToggle(s, 1, true);
  assert.match(smallToggle, /class="grimoire-curse-card"/);
  assert.match(smallToggle, /aria-pressed="false"/);
  assert.match(smallToggle, /Opt-in/);
  assert.match(bigToggle, /class="grimoire-curse-card is-armed"/);
  assert.match(bigToggle, /aria-pressed="true"/);
  assert.match(bigToggle, /Armed/);
  assert.equal(grimoire.renderCurseToggle(s, 2, false), "");

  // Brew button: locked -> ready -> spent.
  s.consumables = ["blue_ink"];
  const lockedBtn = grimoire.renderBrewButton(s);
  assert.match(lockedBtn, /grimoire-brew-btn is-locked/);
  assert.match(lockedBtn, /disabled/);

  s.consumables = ["blue_ink", "red_ink"];
  const readyBtn = grimoire.renderBrewButton(s);
  assert.match(readyBtn, /grimoire-brew-btn is-ready/);
  assert.doesNotMatch(readyBtn, /\sdisabled[\s>]/);

  grimoire.brewSpells(s, 0, 1);
  const spentBtn = grimoire.renderBrewButton(s);
  assert.match(spentBtn, /grimoire-brew-btn is-spent/);
  assert.match(spentBtn, /Brewed/);
  assert.match(spentBtn, /disabled/);

  // Active curse badge.
  assert.equal(grimoire.renderActiveCurseBadge(s), "");
  game.startBlind(s);
  grimoire.applyBlindStart(s, "gilded_edge");
  const activeBadge = grimoire.renderActiveCurseBadge(s);
  assert.match(activeBadge, /grimoire-active-curse/);
  assert.match(activeBadge, /Gilded Edge/);

  // Stylesheet exists, is scoped, and honors reduced motion & high contrast.
  const css = fs.readFileSync(path.join(__dirname, "..", "grimoire.css"), "utf8");
  assert.match(css, /\.grimoire-covenant-bar/);
  assert.match(css, /\.grimoire-covenant\.is-tier2/);
  assert.match(css, /\.grimoire-shop-covenant\.will-activate/);
  assert.match(css, /\.grimoire-cauldron/);
  assert.match(css, /\.grimoire-curse-toggle/);
  assert.match(css, /\.grimoire-brew-btn/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /body\.still/);
  assert.match(css, /body\.high-contrast/);
});
