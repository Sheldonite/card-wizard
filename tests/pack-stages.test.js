const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const game = require("../engine.js");
const content = require("../content.js");
const market = require("../market.js");
const grimoire = require("../grimoire.js");
const stages = require("../pack-stages.js");
const { runPhoneTable, skip } = require("./browser-fixture.js");

function makePanelsCtx(run, overrides = {}) {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
  const num = value => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(Number(value) || 0);
  const item = ref => {
    const id = ref?.id ?? ref;
    const base = game.item(ref) || game.item(id) || { id, name: String(id || ""), kind: "item", description: "" };
    return ref && typeof ref === "object" ? { ...base, ...ref } : base;
  };
  const ownedItem = (s, category, i) => game.ownedItem(s, category, i) || item(s[category][i]);
  const button = (action, label, variant = "", value = "", disabled = false) =>
    '<button class="cw-btn ' + variant + '" type="button" data-cw="' + action + '" data-value="' + esc(value) + '"' + (disabled ? " disabled" : "") + ">" + esc(label) + "</button>";
  const badges = d => {
    const list = [d.editionName || d.edition, d.stickerName || d.sticker].filter(Boolean);
    return list.length ? '<span class="cw-badges">' + list.map(x => "<span>" + esc(x) + "</span>").join("") + "</span>" : "";
  };
  const itemDescription = d => esc(d?.description || "");
  const cardTip = d => ' data-card-tip="' + esc((d?.name || "") + "\n" + (d?.description || "")) + '"';
  const familiarCard = d => '<span class="grimoire-card familiar-tarot" data-family="familiar" data-rarity="' + esc(d.rarity || "Common") + '"><span class="familiar-tarot-name">' + esc(d.name) + "</span></span>";
  const picture = d => d.kind === "card"
    ? '<div class="card-display"><button type="button" class="playing-card" data-suit="' + esc(d.suit) + '">' + esc(d.name) + "</button></div>"
    : '<div class="cw-item-image" data-family="' + esc(content.cardType(d)) + '">' + esc(d.name) + "</div>";
  const targetCards = (cards, d, action = "pack-target") =>
    '<div class="spell-hand-heading"><h3 class="cw-subheading">Your hand</h3><span class="spell-hand-count">0 selected</span></div>' +
    '<div class="spell-hand-scroll"><div class="pack-playing-cards">' +
    cards.map(c => '<div class="spell-hand-slot"><button type="button" class="playing-card" data-cw="' + esc(action) + '" data-value="' + esc(c.id) + '">' + esc(c.rank + c.suit) + "</button></div>").join("") +
    "</div></div>";
  const packInventoryFan = (s, category, cap) =>
    '<section class="pack-inventory-group" data-group="' + esc(category) + '">' +
    (s[category] || []).map((ref, i) => '<button type="button" class="pack-fan-card" data-owned-category="' + esc(category) + '" data-slot="' + i + '">' + esc(item(ref).name) + "</button>").join("") +
    "<span>" + (s[category]?.length || 0) + " / " + cap + "</span></section>";
  const marketPurse = money => '<div class="cw-purse roost-purse pack-purse"><strong class="stat-money">$' + esc(num(money)) + "</strong></div>";

  return {
    api: game,
    item,
    ownedItem,
    familiarCard,
    picture,
    badges,
    itemDescription,
    cardTip,
    targetCards,
    packInventoryFan,
    marketPurse,
    button,
    esc,
    num,
    detail: "",
    targets: [],
    speed: 1,
    elapsed: 1000,
    mobile: false,
    grimoire,
    ...overrides
  };
}

function makeShopRun(seed = "PACK-STAGES", opts = {}) {
  const s = game.newRun(seed, "arcane", opts);
  s.phase = "shop";
  s.money = 25;
  return s;
}

test("constellationDelta computes exact level, Chips x Mult before/after, steps, plays, and most-played status", () => {
  const s = makeShopRun("DELTA-TEST");
  s.levels["Flush"] = 2;
  s.seenHands["Flush"] = 4;
  s.seenHands["Pair"] = 2;

  const flush = stages.constellationDelta(s, "Flush");
  assert.deepEqual(flush, {
    handName: "Flush",
    level: 2,
    nextLevel: 3,
    chips: 50,
    mult: 6,
    nextChips: 65,
    nextMult: 8,
    chipStep: 15,
    multStep: 2,
    played: 4,
    isMostPlayed: true
  });

  const pair = stages.constellationDelta(s, "Pair");
  assert.deepEqual(pair, {
    handName: "Pair",
    level: 1,
    nextLevel: 2,
    chips: 10,
    mult: 2,
    nextChips: 25,
    nextMult: 3,
    chipStep: 15,
    multStep: 1,
    played: 2,
    isMostPlayed: false
  });

  // Unplayed hand never claims isMostPlayed even when no hands were played at all.
  const fresh = makeShopRun("DELTA-FRESH");
  const highCard = stages.constellationDelta(fresh, "High Card");
  assert.equal(highCard.played, 0);
  assert.equal(highCard.isMostPlayed, false);
  assert.equal(highCard.chips, 5);
  assert.equal(highCard.mult, 1);
  assert.equal(highCard.nextChips, 15);
  assert.equal(highCard.nextMult, 2);

  // Unknown hand name returns null safely.
  assert.equal(stages.constellationDelta(s, "Nonexistent Hand"), null);
  assert.equal(stages.constellationDelta(s, ""), null);
});

test("renderConstellationMeta outputs legible phrasing markup with Top Hand badge, delta, and play count", () => {
  const s = makeShopRun("META-RENDER");
  s.levels["Flush"] = 2;
  s.seenHands["Flush"] = 4;
  s.seenHands["Pair"] = 1;

  const flushHtml = stages.renderConstellationMeta(s, "Flush");
  assert.ok(flushHtml.includes("celestial-top-badge"));
  assert.ok(flushHtml.includes("Top Hand"));
  assert.ok(flushHtml.includes("Flush"));
  assert.ok(flushHtml.includes("Lv. 2 → Lv. 3"));
  assert.ok(flushHtml.includes("50×6 → 65×8"));
  assert.ok(flushHtml.includes("+15 Chips · +2 Mult"));
  assert.ok(flushHtml.includes("Played 4×"));
  // Valid phrasing content inside <button class="celestial-card"> (no block <div> or <p>).
  assert.equal(/<(?:div|p|section)\b/i.test(flushHtml), false);

  const pairHtml = stages.renderConstellationMeta(s, "Pair");
  assert.equal(pairHtml.includes("Top Hand"), false);
  assert.ok(pairHtml.includes("Played 1×"));

  const straightHtml = stages.renderConstellationMeta(s, "Straight");
  assert.equal(straightHtml.includes("Top Hand"), false);
  assert.equal(straightHtml.includes("Played"), false);
  assert.ok(straightHtml.includes("Lv. 1 → Lv. 2"));
  assert.ok(straightHtml.includes("30×4 → 60×7"));

  // Unknown hand falls back cleanly and escapes HTML.
  const xssFallback = stages.renderConstellationMeta(s, "<script>alert(1)</script>");
  assert.equal(xssFallback.includes("<script>"), false);
  assert.ok(xssFallback.includes("&lt;script&gt;"));
});

test("spellTargetPreview covers enhancements, suits, rank wrap-around, removal, copies, seals, editions, modify, copy-rank/suit, swap, and Stone guards", () => {
  const queenHearts = { id: "c1", rank: 12, suit: "H" };
  const aceSpades = { id: "c2", rank: 14, suit: "S" };
  const twoClubs = { id: "c3", rank: 2, suit: "C" };
  const stoneCard = { id: "c4", rank: 7, suit: "D", enhancement: "stone" };

  assert.equal(stages.spellTargetPreview(content.get("blue_ink"), queenHearts), "→ Bonus (+30 Chips)");
  assert.equal(stages.spellTargetPreview(content.get("red_ink"), queenHearts), "→ Mult (+4 Mult)");
  assert.equal(stages.spellTargetPreview(content.get("glasswork"), queenHearts), "→ Glass (×2 Mult)");
  assert.equal(stages.spellTargetPreview(content.get("iron_skin"), queenHearts), "→ Steel (×1.5 Held)");
  assert.equal(stages.spellTargetPreview(content.get("prism_dye"), queenHearts), "→ Wild (Any Suit)");
  assert.equal(stages.spellTargetPreview(content.get("basalt_imprint"), queenHearts), "→ Stone (+50 Chips)");
  assert.equal(stages.spellTargetPreview(content.get("sunwash"), queenHearts), "→ Gold (+$3 Held)");
  assert.equal(stages.spellTargetPreview(content.get("rabbit_chalk"), queenHearts), "→ Lucky (+20 Mult / $20)");

  assert.equal(stages.spellTargetPreview(content.get("heartfire"), aceSpades), "→ Hearts ♥");
  assert.equal(stages.spellTargetPreview(content.get("thorncall"), aceSpades), "→ Clubs ♣");
  assert.equal(stages.spellTargetPreview(content.get("duskwater"), queenHearts), "→ Spades ♠");
  assert.equal(stages.spellTargetPreview(content.get("goldwake"), aceSpades), "→ Diamonds ♦");

  assert.equal(stages.spellTargetPreview(content.get("ascend"), queenHearts), "→ Rank +1 (Q→K)");
  assert.equal(stages.spellTargetPreview(content.get("ascend"), aceSpades), "→ Rank +1 (A→2)");
  assert.equal(stages.spellTargetPreview(content.get("turnback"), twoClubs), "→ Rank -1 (2→A)");

  assert.equal(stages.spellTargetPreview(content.get("unwrite"), queenHearts), "→ Destroyed");
  assert.equal(stages.spellTargetPreview(content.get("quiet_ash"), queenHearts), "→ Destroyed");
  assert.equal(stages.spellTargetPreview(content.get("mirror_image"), queenHearts), "→ +1 Copy");
  assert.equal(stages.spellTargetPreview(content.get("paper_swarm"), queenHearts), "→ +2 Copies");
  assert.equal(stages.spellTargetPreview(content.get("mantle_exchange"), queenHearts), "→ Swap Modifiers");

  assert.equal(stages.spellTargetPreview(content.get("sanguine_wax"), queenHearts), "→ Red Seal (Retrigger)");
  assert.equal(stages.spellTargetPreview(content.get("coin_stamp"), queenHearts), "→ Gold Seal (+$3)");
  assert.equal(stages.spellTargetPreview(content.get("winter_stamp"), queenHearts), "→ Blue Seal (Constellation)");
  assert.equal(stages.spellTargetPreview(content.get("violet_post"), queenHearts), "→ Purple Seal (Spell)");

  assert.equal(stages.spellTargetPreview(content.get("silver_beam"), queenHearts), "→ Foil (+50 Chips)");
  assert.equal(stages.spellTargetPreview(content.get("shimmer_cut"), queenHearts), "→ Holographic (+10 Mult)");
  assert.equal(stages.spellTargetPreview(content.get("dawn_fracture"), queenHearts), "→ Polychrome (×1.5 Mult)");

  assert.equal(stages.spellTargetPreview(content.get("cornerstone"), queenHearts), "→ Stone + Red Seal");
  assert.equal(stages.spellTargetPreview(content.get("jackpot_comet"), queenHearts), "→ Lucky Ace + Purple Seal");

  // Source-to-target rankCopy / suitCopy previews.
  assert.equal(stages.spellTargetPreview(content.get("rank_stencil"), queenHearts, [queenHearts, twoClubs]), "Source Rank (Q)");
  assert.equal(stages.spellTargetPreview(content.get("rank_stencil"), twoClubs, [queenHearts, twoClubs]), "→ Rank Q (2→Q)");
  assert.equal(stages.spellTargetPreview(content.get("quarter_turn"), queenHearts, [queenHearts, twoClubs]), "Source Suit (Hearts ♥)");
  assert.equal(stages.spellTargetPreview(content.get("quarter_turn"), twoClubs, [queenHearts, twoClubs]), "→ Hearts ♥");

  // Stone cards rejected for suit/rank spells, allowed for enhance/remove/copy/modify.
  assert.equal(stages.spellTargetPreview(content.get("ascend"), stoneCard), "✕ Stone has no rank");
  assert.equal(stages.spellTargetPreview(content.get("heartfire"), stoneCard), "✕ Stone has no suit");
  assert.equal(stages.spellTargetPreview(content.get("unwrite"), stoneCard), "→ Destroyed");
});

test("enhancement previews match the card before and after casting without changing its edition or seal", () => {
  const s = game.newRun("enhancement-preview");
  game.startBlind(s);
  const card = s.hand[0];
  Object.assign(card, { enhancement: "lucky", edition: "foil", seal: "red" });
  s.consumables = ["prism_dye", "rabbit_chalk"];

  for (const [spell, change, result] of [
    ["prism_dye", "Lucky → Wild", "wild"],
    ["rabbit_chalk", "Wild → Lucky", "lucky"]
  ]) {
    const def = content.get(spell);
    assert.equal(stages.replacesEnhancement(def, [card]), true);
    assert.ok(stages.renderSpellPreviewBar(def, [card]).includes(change));
    assert.equal(game.use(s, 0, [card.id]), true);
    for (const zone of [s.hand, s.deck]) {
      const updated = zone.find(c => c.id === card.id);
      assert.equal(updated.enhancement, result);
      assert.equal(updated.edition, "foil");
      assert.equal(updated.seal, "red");
    }
    assert.equal(stages.replacesEnhancement(def, [card]), false);
    assert.match(stages.spellTargetPreview(def, card), /^Already /);
  }

  const wild = { ...card, id: "other", enhancement: "wild" };
  assert.match(stages.spellTargetPreview(content.get("jackpot_comet"), wild), /Wild → Lucky Ace/);
  assert.match(stages.renderSpellPreviewBar(content.get("mantle_exchange"), [card, wild]), /Lucky ↔ Wild/);
  assert.equal(stages.replacesEnhancement(content.get("silver_beam"), [card]), false);
});

test("renderSpellPreviewBar renders idle, waiting, ready, swap, invalid, and risk states cleanly", () => {
  const idle = stages.renderSpellPreviewBar(null, []);
  assert.ok(idle.includes("is-idle"));
  assert.ok(idle.includes("data-pack-spell-preview"));

  const ascend = content.get("ascend");
  const waiting = stages.renderSpellPreviewBar(ascend, []);
  assert.ok(waiting.includes("is-waiting"));
  assert.ok(waiting.includes("Ascend"));

  const qH = { id: "c1", rank: 12, suit: "H" };
  const sC = { id: "c2", rank: 7, suit: "C" };
  const ready = stages.renderSpellPreviewBar(ascend, [qH]);
  assert.ok(ready.includes("is-ready"));
  assert.ok(ready.includes("Q♥"));
  assert.ok(ready.includes("→ Rank +1 (Q→K)"));

  const swap = stages.renderSpellPreviewBar(content.get("mantle_exchange"), [qH, sC]);
  assert.ok(swap.includes("is-ready"));
  assert.ok(swap.includes("↔"));
  assert.ok(swap.includes("→ Swap Modifiers"));

  const wildQueen = { ...qH, enhancement: "wild" };
  const wildReady = stages.renderSpellPreviewBar(ascend, [wildQueen]);
  const wildSwap = stages.renderSpellPreviewBar(content.get("mantle_exchange"), [wildQueen, sC]);
  for (const preview of [wildReady, wildSwap]) {
    assert.match(preview, /<b class="pack-preview-card">Q Wild<\/b>/);
    assert.ok(!preview.includes("Q♥"));
  }

  const quietAsh = stages.renderSpellPreviewBar(content.get("quiet_ash"), [qH]);
  assert.ok(quietAsh.includes("→ Destroyed"));
  assert.ok(quietAsh.includes("-$6"));

  const invalid = stages.renderSpellPreviewBar(content.get("heartfire"), [{ id: "c9", rank: 5, suit: "S", enhancement: "stone" }]);
  assert.ok(invalid.includes("is-invalid"));
  assert.ok(invalid.includes("Stone has no suit"));

  // updateSpellPreview mutates live region in place without replacing the node.
  const fakeSlot = { className: "", innerHTML: "" };
  const fakeContainer = { querySelector: sel => (sel === "[data-pack-spell-preview]" ? fakeSlot : null) };
  assert.equal(stages.updateSpellPreview(fakeContainer, ascend, [qH]), true);
  assert.equal(fakeSlot.className, "pack-spell-preview is-ready");
  assert.ok(fakeSlot.innerHTML.includes("→ Rank +1 (Q→K)"));
  assert.equal(stages.updateSpellPreview(null, ascend, [qH]), false);
});

test("standardCardContext counts suit and rank accurately across standard, modified, and Stone decks", () => {
  const s = makeShopRun("STD-CTX");
  const kingHearts = game.item("card_H_13_plain");
  const ctx = stages.standardCardContext(s, kingHearts);

  assert.equal(ctx.suit, "H");
  assert.equal(ctx.suitGlyph, "♥");
  assert.equal(ctx.suitCount, 13);
  assert.equal(ctx.rank, 13);
  assert.equal(ctx.rankCount, 4);
  assert.equal(ctx.deckSize, 52);
  assert.equal(ctx.isStone, false);
  assert.equal(ctx.summary, "13 ♥ in deck · 4 Kings");

  // Remove 3 Aces and turn one Heart into Stone to verify exclusions & singular pluralization.
  s.deck = s.deck.filter(c => !(c.rank === 14 && c.suit !== "S"));
  const someHeart = s.deck.find(c => c.suit === "H");
  someHeart.enhancement = "stone";
  const aceHearts = game.item("card_H_14_bonus");
  const modCtx = stages.standardCardContext(s, aceHearts);
  assert.equal(modCtx.suitCount, 11); // 13 - 1 removed A♥ - 1 converted to stone
  assert.equal(modCtx.rankCount, 1);
  assert.equal(modCtx.summary, "11 ♥ in deck · 1 Ace");

  // Stone card candidate reports stone count instead of suit/rank.
  const stoneDef = game.item("card_S_9_stone");
  const stoneCtx = stages.standardCardContext(s, stoneDef);
  assert.equal(stoneCtx.isStone, true);
  assert.equal(stoneCtx.stoneCount, 1);
  assert.ok(stoneCtx.summary.includes("1 Stone in deck"));
});

test("spectralRiskInfo and renderSpectralRiskBadge flag downsides and Witch's Tally without false positives", () => {
  const collar = stages.spectralRiskInfo(content.get("midnight_collar"));
  assert.equal(collar.severity, "high");
  assert.equal(collar.label, "-1 Hand Size");
  assert.ok(stages.renderSpectralRiskBadge(content.get("midnight_collar")).includes("⚠"));
  assert.ok(stages.renderSpectralRiskBadge(content.get("midnight_collar")).includes("-1 Hand Size"));

  const ash = stages.spectralRiskInfo(content.get("quiet_ash"));
  assert.equal(ash.severity, "medium");
  assert.equal(ash.label, "-$6");

  const comet = stages.spectralRiskInfo(content.get("jackpot_comet"));
  assert.equal(comet.label, "-$5");

  const tally = stages.spectralRiskInfo(content.get("witch_tally"));
  assert.equal(tally.severity, "high");
  assert.equal(tally.label, "3/4 destroy · 1/4 edition");

  // Safe spells / spectrals return null and empty HTML.
  assert.equal(stages.spectralRiskInfo(content.get("sanguine_wax")), null);
  assert.equal(stages.renderSpectralRiskBadge(content.get("sanguine_wax")), "");
  assert.equal(stages.spectralRiskInfo(content.get("buried_tithe")), null);
  assert.equal(stages.spectralRiskInfo(content.get("blue_ink")), null);
});

test("renderFamiliarCovenant is a strict no-op in Classic Mode and renders Covenant pills in Grimoire Mode", () => {
  const classic = makeShopRun("COV-CLASSIC", { grimoireMode: false });
  assert.equal(stages.renderFamiliarCovenant(classic, "night_owl", game.item("night_owl"), grimoire), "");

  const grim = makeShopRun("COV-GRIM", { grimoireMode: true });
  grim.familiars = ["night_owl"];

  // Adding a second distinct Night Owl triggers 2/2 activation!
  const pill = stages.renderFamiliarCovenant(grim, "horizon_owl", game.item("horizon_owl"), grimoire);
  assert.ok(pill.includes("Night Owls"));
  assert.ok(pill.includes("will-activate"));
  assert.ok(pill.includes("→ 2/2!"));

  // Unaffiliated familiar returns empty string even in Grimoire Mode.
  assert.equal(stages.renderFamiliarCovenant(grim, "slate_salamander", game.item("slate_salamander"), grimoire), "");

  // Prefers grimoire.renderShopCovenantBadge when available.
  let badgeCalled = false;
  const customGrimoire = {
    isActive: () => true,
    renderShopCovenantBadge: (run, ref) => {
      badgeCalled = true;
      return '<span class="grimoire-shop-covenant" data-ref="' + ref + '">Custom Badge</span>';
    },
    covenantOf: grimoire.covenantOf
  };
  const customHtml = stages.renderFamiliarCovenant(grim, "horizon_owl", game.item("horizon_owl"), customGrimoire);
  assert.equal(badgeCalled, true);
  assert.ok(customHtml.includes("Custom Badge"));
});

test("renderPackStage returns ceremonial stage views for all 4 pack pools with exact panels.js data-cw hooks", () => {
  // 1. Familiar Pack (Grimoire Mode + opening reveal burst)
  const famRun = makeShopRun("STAGE-FAM", { grimoireMode: true });
  famRun.familiars = ["night_owl"];
  famRun.pack = {
    id: "familiar_egg",
    name: "Familiar Egg",
    pool: "familiar",
    choices: ["horizon_owl~foil", "slate_salamander", "merlin"],
    remaining: 1,
    hand: []
  };
  const famView = stages.renderPackStage(famRun, makePanelsCtx(famRun, { elapsed: 100 }));
  assert.equal(famView.packStageTheme, "familiar");
  assert.equal(famView.castingPack, false);
  assert.equal(famView.constellationPack, false);
  assert.equal(famView.kicker, "Choose one Familiar");
  assert.equal(famView.title, "Familiar Egg");
  assert.ok(famView.body.includes("pack-reveal-shell"), "Opening reveal renders when elapsed < 650/speed");
  assert.ok(famView.body.includes('data-cw="pick"'));
  assert.ok(famView.body.includes("familiar-tarot"));
  assert.ok(famView.body.includes("Night Owls"), "Grimoire Covenant pill rendered in Grimoire Mode");
  assert.ok(famView.body.includes("Foil"));
  assert.ok(famView.footer.includes('data-cw="close-pack"'));
  assert.ok(famView.footer.includes('data-owned-category="familiars"'));
  assert.ok(famView.headerEnd.includes("pack-remaining"));

  // After reveal window elapses, reveal overlay disappears.
  const famSettled = stages.renderPackStage(famRun, makePanelsCtx(famRun, { elapsed: 900 }));
  assert.equal(famSettled.body.includes("pack-reveal-shell"), false);

  // Classic Mode Familiar Pack has zero Covenant markup.
  const famClassic = makeShopRun("STAGE-FAM-CLASSIC", { grimoireMode: false });
  famClassic.pack = { ...famRun.pack };
  const famClassicView = stages.renderPackStage(famClassic, makePanelsCtx(famClassic));
  assert.equal(famClassicView.body.includes("pack-covenant-pill"), false);

  // 2. Spectral Pack (Veil Casket with downsides & pack hand)
  const specRun = makeShopRun("STAGE-SPEC");
  specRun.pack = {
    id: "veil_casket",
    name: "Veil Casket",
    pool: "spectral",
    choices: ["midnight_collar", "quiet_ash", "sanguine_wax"],
    remaining: 1,
    hand: specRun.deck.slice(0, 6)
  };
  const specView = stages.renderPackStage(specRun, makePanelsCtx(specRun, { detail: "1", targets: [specRun.deck[0].id] }));
  assert.equal(specView.packStageTheme, "spectral");
  assert.equal(specView.castingPack, true);
  assert.equal(specView.constellationPack, false);
  assert.ok(specView.body.includes('data-cw="pick"'), "Instant spectral uses pick action");
  assert.ok(specView.body.includes('data-cw="choose-pack-spell"'), "Targeted spectral uses choose-pack-spell action");
  assert.ok(specView.body.includes("-1 Hand Size"), "Midnight Collar downside pill displayed");
  assert.ok(specView.body.includes("-$6"), "Quiet Ash downside pill displayed");
  assert.ok(specView.footer.includes("cw-pack-hand"));
  assert.ok(specView.footer.includes('data-cw="pack-target"'));
  assert.ok(specView.footer.includes("→ Destroyed"), "Live spell preview bar docked with pack hand");
  assert.ok(specView.headerEnd.includes('data-cw="close-pack"'), "Casting packs place skip button in headerEnd");

  // 3. Spell Pack (Scroll Chest with Witch's Tally risk & targeted preview bar)
  const spellRun = makeShopRun("STAGE-SPELL");
  const qCard = spellRun.deck.find(c => c.rank === 12 && c.suit === "H");
  spellRun.pack = {
    id: "scroll_chest",
    name: "Scroll Chest",
    pool: "spell",
    choices: ["ascend", "witch_tally", "glasswork"],
    remaining: 1,
    hand: [qCard, ...spellRun.deck.filter(c => c.id !== qCard.id).slice(0, 5)]
  };
  const spellView = stages.renderPackStage(spellRun, makePanelsCtx(spellRun, { detail: "0", targets: [qCard.id] }));
  assert.equal(spellView.packStageTheme, "spell");
  assert.equal(spellView.castingPack, true);
  assert.ok(spellView.body.includes('data-cw="choose-pack-spell"'));
  assert.ok(spellView.body.includes('data-cw="pick"'));
  assert.ok(spellView.body.includes("3/4 destroy · 1/4 edition"), "Witch's Tally displays risk pill");
  assert.ok(spellView.footer.includes("cw-pack-hand"));
  assert.ok(spellView.footer.includes("→ Rank +1 (Q→K)"), "Spell preview bar shows live transformation");

  // 4. Standard Playing Card Pack (Traveler's Trunk with deck context)
  const stdRun = makeShopRun("STAGE-STD");
  stdRun.pack = {
    id: "travelers_trunk",
    name: "Traveler's Trunk",
    pool: "standard",
    choices: ["card_H_13_bonus", "card_S_14_glass_foil_red", "card_C_7_stone"],
    remaining: 2,
    hand: []
  };
  const stdView = stages.renderPackStage(stdRun, makePanelsCtx(stdRun));
  assert.equal(stdView.packStageTheme, "standard");
  assert.equal(stdView.castingPack, false);
  assert.equal(stdView.kicker, "Add two Cards to Your Deck");
  assert.ok(stdView.body.includes('data-cw="pick"'));
  assert.ok(stdView.body.includes("13 ♥ in deck"));
  assert.ok(stdView.body.includes("4 Kings"));
  assert.ok(stdView.body.includes("13 ♠ in deck"));
  assert.ok(stdView.body.includes("4 Aces"));
  assert.ok(stdView.body.includes("0 Stones in deck"));
  assert.ok(stdView.footer.includes('data-cw="close-pack"'));

  // Star pool returns null so panels.js keeps constellationPackView in charge.
  const starRun = makeShopRun("STAGE-STAR");
  starRun.pack = { id: "star_chart", name: "Star Chart", pool: "star", choices: ["star_twins"], remaining: 1, hand: [] };
  assert.equal(stages.renderPackStage(starRun, makePanelsCtx(starRun)), null);
});

test("renderPackStage preserves mobile inspectPackChoice compatibility and escapes untrusted text", () => {
  const run = makeShopRun("STAGE-MOBILE");
  run.pack = {
    id: "familiar_egg",
    name: 'Egg <img src=x onerror=alert(1)>',
    pool: "familiar",
    choices: ["merlin"],
    remaining: 1,
    hand: []
  };
  const ctx = makePanelsCtx(run, {
    mobile: true,
    item: () => ({
      id: "merlin",
      name: 'Merlin <script>x</script>',
      kind: "familiar",
      rarity: "Common",
      description: 'Adds <b>+4 Mult</b>'
    })
  });
  const view = stages.renderPackStage(run, ctx);
  assert.ok(view.body.includes('class="cw-offer pack-stage-offer pack-offer-familiar"'));
  assert.ok(view.body.includes("data-card-tip="));
  assert.ok(view.body.includes(">Inspect</button>"));
  assert.equal(view.body.includes("<script>"), false);
  assert.equal(view.body.includes("<b>+4 Mult</b>"), false);
});

test("the hatch respects speed, still mode and the remaining picks without changing the run", () => {
  const run = makeShopRun("HATCH");
  run.pack = { id: "familiar_roost", name: "Familiar Roost", pool: "familiar", remaining: 2,
    choices: ["merlin", "plume_ferret", "night_owl", "paper_king", "coven"], hand: [] };
  const before = structuredClone(run);
  const render = overrides => stages.renderPackStage(run, makePanelsCtx(run, { mobile: true, elapsed: 0, ...overrides }));
  const view = render({ speed: 2 });
  assert.match(view.body, /data-cw="reveal-pack"/);
  assert.match(view.body, /stage-reveal-duration:440ms/);
  assert.match(view.body, /class="hatch-seam"/);
  assert.equal(view.body.match(/class="pack-back"/g).length, 5);
  assert.match(view.body, /aria-label="Inspect Merlin"/);
  assert.doesNotMatch(view.body, /data-cw="close-pack"/);
  assert.doesNotMatch(render({ speed: 2, elapsed: 441 }).body, /reveal-pack/);
  assert.doesNotMatch(render({ reducedMotion: true }).body, /reveal-pack/);
  assert.deepEqual(run, before);
  assert.equal(game.pick(run, 0), true);
  assert.doesNotMatch(render().body, /reveal-pack/);
  assert.equal(run.pack.remaining, 1);
  assert.equal(run.pack.choices.length, 4);
});

function phoneEgg() {
  const get = selector => document.querySelector(selector);
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const store = CWProgress.createStore();
  const profile = store.createProfile("Egg " + innerWidth);
  const run = CW.newRun("HATCH");
  Object.assign(run, { phase: "payout", payout: {total: 6}, shopsVisited: 4 });
  CW.cashOut(run);
  run.pack = { id: "familiar_egg", name: "Familiar Egg", pool: "familiar", remaining: 1,
    choices: ["merlin", "plume_ferret", "paper_king"], hand: [] };
  store.saveRun(run);
  CWP.open("profiles");
  get('[data-cw="change-profile"][data-value="' + profile.id + '"]').click();
  get('[data-cw="continue-run"]').click();
  const reveal = get('[data-cw="reveal-pack"]');
  check(reveal && get(".hatching-egg") && document.querySelectorAll(".pack-back").length === 3, "Missing egg opening");
  check(get(".hatching-egg").getBoundingClientRect().height > 60, "Hidden hatch animation");
  if (innerWidth === 390) {
    for (const animation of reveal.getAnimations({subtree: true})) animation.finish();
    check(getComputedStyle(reveal).visibility === "hidden", "Completed overlay blocks choices");
  }
  reveal.click();
  check(!get(".hatching-egg") && store.getRun().pack?.remaining === 1, "Revealing must keep the pick");
  const body = get(".cw-body");
  const bounds = body.getBoundingClientRect();
  const spread = get(".pack-spread");
  check(body.scrollWidth <= body.clientWidth + 1, "Body overflows");
  check(spread.scrollWidth <= spread.clientWidth + 1, "Spread overflows");
  const choices = [...document.querySelectorAll(".pack-slot")];
  check(choices.length === 3, "Missing a choice");
  for (const choice of choices) {
    const art = choice.querySelector(".pack-familiar-preview").getBoundingClientRect();
    const button = choice.querySelector("button").getBoundingClientRect();
    check(art.width >= 68 && art.height >= 80, "Undersized art " + art.width + "×" + art.height);
    check(button.width >= 44 && button.height >= 44, "Tiny inspect button");
    check(art.top >= bounds.top && button.bottom <= bounds.bottom, "Choices cropped vertically " + [art.top,button.bottom,bounds.top,bounds.bottom]);
    check(choice.scrollWidth <= choice.clientWidth + 1, "Overlapping choices");
  }
  get('.pack-slot [data-cw="pick"]').click();
  const gallery = get(".moon-preview .preview-art");
  check(gallery && gallery.offsetWidth, "Inspect should enlarge the Familiar");
  const portrait = gallery.querySelector(".familiar-tarot");
  check(portrait.offsetWidth > get(".pack-familiar-preview").offsetWidth, "Inspect does not enlarge the art");
  get('[data-preview-action="0"]').click();
  check(!store.getRun().pack && store.getRun().familiars.includes("merlin"), "Chosen Familiar missing");
}
test("phone egg reveal is skippable, leaves a complete spread and opens an illustrated pick", {skip}, t =>
  runPhoneTable(t, phoneEgg, {setup: () => { Object.defineProperty(navigator, "userAgent", {value: "iPhone"}); }}));

test("pack-stages.css, pack-stages.js, and constellation-pack.css additions are standalone-safe and accessible", () => {
  const rootDir = path.resolve(__dirname, "..");
  const stagesCss = fs.readFileSync(path.join(rootDir, "pack-stages.css"), "utf8");
  const stagesJs = fs.readFileSync(path.join(rootDir, "pack-stages.js"), "utf8");
  const constellationCss = fs.readFileSync(path.join(rootDir, "constellation-pack.css"), "utf8");

  // Standalone safety: zero external URLs or asset url() references in new files.
  assert.equal(/https?:\/\//i.test(stagesCss), false);
  assert.equal(/\burl\s*\(/i.test(stagesCss), false);
  assert.equal(/https?:\/\//i.test(stagesJs), false);

  // Accessibility & responsive coverage.
  assert.ok(stagesCss.includes("body.still"));
  assert.ok(stagesCss.includes("prefers-reduced-motion: reduce"));
  assert.ok(stagesCss.includes("body.high-contrast"));
  assert.ok(stagesCss.includes("max-width: 650px"));

  // All 4 pack themes styled.
  for (const theme of ["familiar", "spectral", "spell", "standard"]) {
    assert.ok(stagesCss.includes('data-pack-theme="' + theme + '"'), "Missing theme selector for " + theme);
  }

  // Constellation pack CSS additions include telemetry + top badge + high contrast.
  assert.ok(constellationCss.includes(".celestial-meta"));
  assert.ok(constellationCss.includes(".celestial-top-badge"));
  assert.ok(constellationCss.includes("body.high-contrast .celestial-meta"));
});
