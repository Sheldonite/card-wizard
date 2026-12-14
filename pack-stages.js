// Card Wizard — Ceremonial Booster Pack Stages & Live Constellation Deltas.
(function (root) {
  "use strict";

  const nodeRequire = typeof require === "function" ? require : null;
  const getEngine = () => root.CW || (nodeRequire && nodeRequire("./engine.js")) || null;
  const getContent = () => root.CWContent || (nodeRequire && nodeRequire("./content.js")) || null;
  const getMarket = () => root.CWMarket || (nodeRequire && nodeRequire("./market.js")) || null;
  const getFrames = () => root.CWFamiliarFrames || null;

  const FALLBACK_HANDS = {
    "High Card": { name: "High Card", chips: 5, mult: 1, chipStep: 10, multStep: 1 },
    "Pair": { name: "Pair", chips: 10, mult: 2, chipStep: 15, multStep: 1 },
    "Two Pair": { name: "Two Pair", chips: 20, mult: 2, chipStep: 20, multStep: 1 },
    "Three of a Kind": { name: "Three of a Kind", chips: 30, mult: 3, chipStep: 20, multStep: 2 },
    "Straight": { name: "Straight", chips: 30, mult: 4, chipStep: 30, multStep: 3 },
    "Flush": { name: "Flush", chips: 35, mult: 4, chipStep: 15, multStep: 2 },
    "Full House": { name: "Full House", chips: 40, mult: 4, chipStep: 25, multStep: 2 },
    "Four of a Kind": { name: "Four of a Kind", chips: 60, mult: 7, chipStep: 30, multStep: 3 },
    "Straight Flush": { name: "Straight Flush", chips: 100, mult: 8, chipStep: 40, multStep: 4 },
    "Five of a Kind": { name: "Five of a Kind", chips: 120, mult: 12, chipStep: 35, multStep: 3, secret: true },
    "Flush House": { name: "Flush House", chips: 140, mult: 14, chipStep: 40, multStep: 4, secret: true },
    "Flush Five": { name: "Flush Five", chips: 160, mult: 16, chipStep: 50, multStep: 3, secret: true }
  };

  const SUIT_GLYPH = { S: "♠", H: "♥", C: "♣", D: "♦" };
  const SUIT_NAME = { S: "Spades", H: "Hearts", C: "Clubs", D: "Diamonds" };
  const RANK_SHORT = { 11: "J", 12: "Q", 13: "K", 14: "A" };
  const RANK_NAME = { 11: "Jack", 12: "Queen", 13: "King", 14: "Ace" };
  const RANK_PLURAL = { 11: "Jacks", 12: "Queens", 13: "Kings", 14: "Aces" };

  const ENHANCEMENT_PREVIEW = {
    bonus: "Bonus (+30 Chips)",
    mult: "Mult (+4 Mult)",
    glass: "Glass (×2 Mult)",
    steel: "Steel (×1.5 Held)",
    wild: "Wild (Any Suit)",
    stone: "Stone (+50 Chips)",
    gold: "Gold (+$3 Held)",
    lucky: "Lucky (+20 Mult / $20)"
  };

  const ENHANCEMENT_SHORT = {
    bonus: "Bonus",
    mult: "Mult",
    glass: "Glass",
    steel: "Steel",
    wild: "Wild",
    stone: "Stone",
    gold: "Gold",
    lucky: "Lucky"
  };

  const SEAL_PREVIEW = {
    red: "Red Seal (Retrigger)",
    gold: "Gold Seal (+$3)",
    blue: "Blue Seal (Constellation)",
    purple: "Purple Seal (Spell)"
  };

  const SEAL_SHORT = {
    red: "Red Seal",
    gold: "Gold Seal",
    blue: "Blue Seal",
    purple: "Purple Seal"
  };

  const EDITION_PREVIEW = {
    foil: "Foil (+50 Chips)",
    holographic: "Holographic (+10 Mult)",
    polychrome: "Polychrome (×1.5 Mult)",
    negative: "Negative (+1 Slot)"
  };

  const STAGE_THEMES = new Set(["familiar", "spectral", "spell", "standard"]);
  const REVEAL_DURATION_MS = 660;
  const HATCH_DURATION_MS = 880;
  const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

  function defaultEsc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function defaultNum(value) {
    return numberFormat.format(Number(value) || 0);
  }

  function rankShort(rank) {
    const n = Number(rank);
    return RANK_SHORT[n] || String(n || "");
  }

  function rankWord(rank, count) {
    const n = Number(rank);
    if (count === 1) return RANK_NAME[n] || String(n);
    return RANK_PLURAL[n] || (String(n) + "s");
  }

  function previewCardChip(card, esc) {
    if (card.enhancement === "stone") return '<b class="pack-preview-card">Stone</b>';
    const wild = card.enhancement === "wild";
    const red = !wild && isRedSuit(card.suit) ? " is-red" : "";
    const suitLabel = wild ? " Wild" : SUIT_GLYPH[card.suit] || "";
    return '<b class="pack-preview-card' + red + '">' + esc(rankShort(card.rank) + suitLabel) + "</b>";
  }

  function isRedSuit(suit) {
    return suit === "H" || suit === "D";
  }

  function isSpellDef(def) {
    return Boolean(def && (def.kind === "spell" || def.kind === "spectral"));
  }

  function baseIdOf(refOrDef) {
    if (!refOrDef) return "";
    if (typeof refOrDef === "object") {
      if (refOrDef.baseId) return String(refOrDef.baseId);
      refOrDef = refOrDef.id || "";
    }
    const market = getMarket();
    if (market?.splitVariant) return market.splitVariant(refOrDef).id;
    return String(refOrDef).split("~")[0];
  }

  function rarityAttr(def) {
    const frames = getFrames();
    if (frames?.rarityAttribute) return frames.rarityAttribute(def);
    if (def?.kind !== "familiar") return "";
    const rarity = /^[a-z]+$/i.test(def.rarity || "") ? def.rarity : "Common";
    return ' data-rarity="' + rarity + '"';
  }

  // 1. Live Constellation Deltas
  function constellationDelta(run, handName, api) {
    if (!handName) return null;
    const hands = api?.HANDS || getEngine()?.HANDS || FALLBACK_HANDS;
    const hand = hands?.[handName];
    if (!hand) return null;

    const level = Math.max(1, Number(run?.levels?.[handName]) || 1);
    const nextLevel = level + 1;
    const chipStep = Number(hand.chipStep) || 0;
    const multStep = Number(hand.multStep) || 0;
    const chips = (Number(hand.chips) || 0) + (level - 1) * chipStep;
    const mult = (Number(hand.mult) || 0) + (level - 1) * multStep;
    const nextChips = chips + chipStep;
    const nextMult = mult + multStep;

    const seen = run?.seenHands && typeof run.seenHands === "object" ? run.seenHands : {};
    const played = Math.max(0, Number(seen[handName]) || 0);
    let maxPlayed = 0;
    for (const count of Object.values(seen)) {
      const n = Number(count) || 0;
      if (n > maxPlayed) maxPlayed = n;
    }
    const isMostPlayed = played > 0 && played === maxPlayed;

    return {
      handName,
      level,
      nextLevel,
      chips,
      mult,
      nextChips,
      nextMult,
      chipStep,
      multStep,
      played,
      isMostPlayed
    };
  }

  function renderConstellationMeta(run, handName, opts) {
    const esc = opts?.esc || defaultEsc;
    const num = opts?.num || defaultNum;
    const delta = constellationDelta(run, handName, opts?.api);
    if (!delta) {
      return handName ? '<span class="celestial-card-effect">' + esc(handName) + " · +1 Level</span>" : "";
    }

    const topBadge = delta.isMostPlayed && delta.played > 0
      ? '<span class="celestial-top-badge" aria-label="Most played hand"><span aria-hidden="true">★</span> Top Hand</span>'
      : "";
    const playedLine = delta.played > 0
      ? '<span class="celestial-meta-played">Played ' + esc(num(delta.played)) + "×</span>"
      : "";

    return (
      topBadge +
      '<span class="celestial-meta">' +
        '<span class="celestial-meta-hand">' +
          '<strong class="celestial-meta-hand-name">' + esc(delta.handName) + "</strong> " +
          '<span class="celestial-meta-lv">Lv. ' + esc(num(delta.level)) + " → Lv. " + esc(num(delta.nextLevel)) + "</span>" +
        "</span>" +
        '<span class="celestial-meta-delta">' +
          '<span class="celestial-meta-score">' +
            esc(num(delta.chips)) + "×" + esc(num(delta.mult)) + " → " +
            esc(num(delta.nextChips)) + "×" + esc(num(delta.nextMult)) +
          "</span> " +
          '<span class="celestial-meta-step">(+' + esc(num(delta.chipStep)) + " Chips · +" + esc(num(delta.multStep)) + " Mult)</span>" +
        "</span>" +
        playedLine +
      "</span>"
    );
  }

  // 2. Spectral / Risky Spell Downside Badges
  function spectralRiskInfo(def) {
    if (!def) return null;
    const parts = [];
    let severity = "medium";

    if (def.effect === "witchTally") {
      parts.push("3/4 destroy · 1/4 edition");
      severity = "high";
    }

    if (def.downside && typeof def.downside === "object") {
      for (const [key, raw] of Object.entries(def.downside)) {
        const value = Number(raw);
        if (!Number.isFinite(value) || value === 0) continue;
        if (key === "handSize") {
          parts.push((value > 0 ? "+" : "") + value + " Hand Size");
          if (value < 0) severity = "high";
        } else if (key === "money") {
          parts.push((value < 0 ? "-$" : "+$") + Math.abs(value));
        } else if (key === "hands") {
          parts.push((value > 0 ? "+" : "") + value + (Math.abs(value) === 1 ? " Hand" : " Hands"));
          if (value < 0) severity = "high";
        } else if (key === "discards") {
          parts.push((value > 0 ? "+" : "") + value + (Math.abs(value) === 1 ? " Discard" : " Discards"));
          if (value < 0) severity = "high";
        } else {
          parts.push((value > 0 ? "+" : "") + value + " " + key);
        }
      }
    }

    if (!parts.length) return null;
    return {
      label: parts.join(" · "),
      parts,
      severity
    };
  }

  function renderSpectralRiskBadge(def, esc = defaultEsc) {
    const risk = spectralRiskInfo(def);
    if (!risk) return "";
    return (
      '<span class="pack-risk-pill pack-risk-' + esc(risk.severity) + '" role="note" aria-label="' + esc("Risk: " + risk.label) + '">' +
        '<span class="pack-risk-icon" aria-hidden="true">⚠</span> ' +
        '<span class="pack-risk-text">' + esc(risk.label) + "</span>" +
      "</span>"
    );
  }

  // 3. Spell Target Previews
  function canCardBeTargeted(def, card) {
    if (!def || !card) return true;
    return card.enhancement !== "stone" || !["rankCopy", "suitCopy", "rank", "suit"].includes(def.effect);
  }

  function replacesEnhancement(def, cards) {
    if (def?.effect === "swapModifiers") {
      return cards.length === 2 && (cards[0].enhancement || null) !== (cards[1].enhancement || null);
    }
    const next = def?.effect === "enhance" ? def.value : def?.effect === "modify" && def.value?.enhancement;
    return Boolean(next && cards.some(card => card.enhancement && card.enhancement !== next));
  }

  function spellTargetPreview(def, card, selectedCards) {
    if (!def) return "";
    const effect = def.effect;
    const value = def.value;

    if (card && !canCardBeTargeted(def, card)) {
      if (effect === "rank" || effect === "rankCopy") return "✕ Stone has no rank";
      return "✕ Stone has no suit";
    }

    switch (effect) {
      case "enhance": {
        const label = ENHANCEMENT_PREVIEW[value] || (value ? String(value) : "Enhanced");
        const current = ENHANCEMENT_SHORT[card?.enhancement];
        if (current && card.enhancement === value) return "Already " + current;
        return (current ? current + " " : "") + "→ " + label;
      }
      case "suit": {
        const name = SUIT_NAME[value] || String(value || "");
        const glyph = SUIT_GLYPH[value] || "";
        return "→ " + (glyph ? name + " " + glyph : name);
      }
      case "rank": {
        const delta = Number(value) || 0;
        const sign = delta >= 0 ? "+" + delta : String(delta);
        if (card && Number.isFinite(Number(card.rank))) {
          const fromRank = Number(card.rank);
          const toRank = ((fromRank - 2 + delta) % 13 + 13) % 13 + 2;
          return "→ Rank " + sign + " (" + rankShort(fromRank) + "→" + rankShort(toRank) + ")";
        }
        return "→ Rank " + sign;
      }
      case "remove":
        return "→ Destroyed";
      case "copy": {
        const copies = Math.max(1, Number(value) || 1);
        return "→ +" + copies + (copies === 1 ? " Copy" : " Copies");
      }
      case "swapModifiers": {
        if (selectedCards && replacesEnhancement(def, selectedCards)) {
          const names = selectedCards.map(c => ENHANCEMENT_SHORT[c.enhancement] || "Plain");
          return "Swap modifiers (" + names.join(" ↔ ") + ")";
        }
        return "→ Swap Modifiers";
      }
      case "seal": {
        const label = SEAL_PREVIEW[value] || (value ? String(value) + " Seal" : "Sealed");
        return "→ " + label;
      }
      case "edition": {
        const label = EDITION_PREVIEW[value] || (value ? String(value) : "Edition");
        return "→ " + label;
      }
      case "modify": {
        if (!value || typeof value !== "object") return "→ Transformed";
        const bits = [];
        const enh = value.enhancement ? (ENHANCEMENT_SHORT[value.enhancement] || value.enhancement) : "";
        const rName = value.rank ? (RANK_NAME[value.rank] || String(value.rank)) : "";
        if (enh && rName) bits.push(enh + " " + rName);
        else {
          if (enh) bits.push(enh);
          if (rName) bits.push(rName);
        }
        if (value.suit && SUIT_NAME[value.suit]) bits.push(SUIT_NAME[value.suit] + " " + SUIT_GLYPH[value.suit]);
        if (value.edition) bits.push(EDITION_PREVIEW[value.edition] || value.edition);
        if (value.seal) bits.push(SEAL_SHORT[value.seal] || (value.seal + " Seal"));
        const current = card && replacesEnhancement(def, [card]) ? ENHANCEMENT_SHORT[card.enhancement] : "";
        return (current ? current + " " : "") + "→ " + (bits.length ? bits.join(" + ") : "Transformed");
      }
      case "rankCopy": {
        const source = Array.isArray(selectedCards) ? selectedCards[0] : null;
        if (source && card) {
          if (source.id != null && card.id != null && source.id === card.id) {
            return "Source Rank (" + rankShort(source.rank) + ")";
          }
          return "→ Rank " + rankShort(source.rank) + " (" + rankShort(card.rank) + "→" + rankShort(source.rank) + ")";
        }
        if (card) return "→ Copy Rank (" + rankShort(card.rank) + ")";
        return "→ Copy Rank";
      }
      case "suitCopy": {
        const source = Array.isArray(selectedCards) ? selectedCards[0] : null;
        if (source && card) {
          const sName = SUIT_NAME[source.suit] || source.suit;
          const sGlyph = SUIT_GLYPH[source.suit] || "";
          if (source.id != null && card.id != null && source.id === card.id) {
            return "Source Suit (" + sName + (sGlyph ? " " + sGlyph : "") + ")";
          }
          return "→ " + sName + (sGlyph ? " " + sGlyph : "");
        }
        if (card) {
          const sName = SUIT_NAME[card.suit] || card.suit;
          const sGlyph = SUIT_GLYPH[card.suit] || "";
          return "→ Copy Suit (" + sName + (sGlyph ? " " + sGlyph : "") + ")";
        }
        return "→ Copy Suit";
      }
      default:
        return "";
    }
  }

  function spellPreviewParts(def, selectedCards, opts) {
    const esc = opts?.esc || defaultEsc;
    const list = Array.isArray(selectedCards) ? selectedCards.filter(Boolean) : [];

    if (!def) {
      return {
        classes: "pack-spell-preview is-idle",
        inner: '<span class="pack-preview-hint">Select a spell above, then pick cards below to preview the transformation.</span>'
      };
    }

    const risk = spectralRiskInfo(def);
    const riskHtml = risk ? '<span class="pack-preview-risk">⚠ ' + esc(risk.label) + "</span>" : "";

    if (!def.maxTargets) {
      return {
        classes: "pack-spell-preview is-instant",
        inner:
          '<span class="pack-preview-spell">' + esc(def.name) + "</span>" +
          '<span class="pack-preview-hint">Instant cast — no card targets needed.</span>' +
          riskHtml
      };
    }

    if (!list.length) {
      const range = def.minTargets === def.maxTargets
        ? String(def.minTargets)
        : def.minTargets + "–" + def.maxTargets;
      const summary = spellTargetPreview(def, null);
      const hint = def.effect === "rankCopy"
        ? "Pick a source card first, then 1–" + (def.maxTargets - 1) + " target cards to copy its rank."
        : def.effect === "suitCopy"
          ? "Pick a source card first, then 1–" + (def.maxTargets - 1) + " target cards to copy its suit."
          : "Pick " + range + (def.maxTargets === 1 ? " card " : " cards ") + (summary ? summary : "to preview.");
      return {
        classes: "pack-spell-preview is-waiting",
        inner:
          '<span class="pack-preview-spell">' + esc(def.name) + "</span>" +
          '<span class="pack-preview-hint">' + esc(hint) + "</span>" +
          riskHtml
      };
    }

    let chipsHtml = "";
    const overLimit = list.length > def.maxTargets;
    const underLimit = list.length < (def.minTargets || 1);

    if (def.effect === "swapModifiers" && list.length === 2) {
      const [a, b] = list;
      chipsHtml =
        '<span class="pack-preview-chip">' +
          previewCardChip(a, esc) +
          '<span class="pack-preview-swap" aria-hidden="true">↔</span>' +
          previewCardChip(b, esc) +
          '<span class="pack-preview-outcome">' + esc(spellTargetPreview(def, a, list)) + "</span>" +
        "</span>";
    } else {
      chipsHtml = list.map((card, idx) => {
        const invalid = !canCardBeTargeted(def, card);
        const isSource = (def.effect === "rankCopy" || def.effect === "suitCopy") && idx === 0;
        const outcome = spellTargetPreview(def, card, list);
        return (
          '<span class="pack-preview-chip' + (invalid ? " is-invalid" : "") + (isSource ? " is-source" : "") + '">' +
            previewCardChip(card, esc) +
            '<span class="pack-preview-outcome">' + esc(outcome) + "</span>" +
          "</span>"
        );
      }).join("");
    }

    const note = overLimit
      ? '<span class="pack-preview-note is-warn">Max ' + esc(def.maxTargets) + " cards</span>"
      : underLimit
        ? '<span class="pack-preview-note">Pick ' + esc((def.minTargets || 1) - list.length) + " more</span>"
        : "";

    const hasInvalid = list.some(c => !canCardBeTargeted(def, c));
    const stateCls = hasInvalid || overLimit ? " is-invalid" : underLimit ? " is-waiting" : " is-ready";

    return {
      classes: "pack-spell-preview" + stateCls,
      inner:
        '<span class="pack-preview-spell">' + esc(def.name) + "</span>" +
        '<div class="pack-preview-chips">' + chipsHtml + "</div>" +
        note +
        riskHtml
    };
  }

  function renderSpellPreviewBar(def, selectedCards, opts) {
    const { classes, inner } = spellPreviewParts(def, selectedCards, opts);
    return '<div class="' + classes + '" data-pack-spell-preview aria-live="polite">' + inner + "</div>";
  }

  function updateSpellPreview(container, def, selectedCards, opts) {
    if (!container || typeof container.querySelector !== "function") return false;
    const slot = container.querySelector("[data-pack-spell-preview]");
    if (!slot) return false;
    const { classes, inner } = spellPreviewParts(def, selectedCards, opts);
    slot.className = classes;
    slot.innerHTML = inner;
    getContent()?.colorStats?.(slot);
    return true;
  }

  // 4. Standard Playing Card Deck Context
  function standardCardContext(run, cardDef) {
    const deck = Array.isArray(run?.deck) ? run.deck : [];
    const deckSize = deck.length;
    if (!cardDef) {
      return {
        suit: null,
        suitGlyph: "",
        suitName: "",
        rank: null,
        rankName: "",
        suitCount: 0,
        rankCount: 0,
        wildCount: 0,
        stoneCount: 0,
        isStone: false,
        deckSize,
        summary: deckSize + " cards in deck"
      };
    }

    const stoneCount = deck.filter(c => c && c.enhancement === "stone").length;
    if (cardDef.enhancement === "stone") {
      const label = stoneCount === 1 ? "1 Stone in deck" : stoneCount + " Stones in deck";
      return {
        suit: null,
        suitGlyph: "",
        suitName: "Stone",
        rank: null,
        rankName: "Stone",
        suitCount: 0,
        rankCount: 0,
        wildCount: 0,
        stoneCount,
        isStone: true,
        deckSize,
        summary: label + " · " + deckSize + " cards"
      };
    }

    const suit = cardDef.suit;
    const rank = Number(cardDef.rank);
    const suitGlyph = SUIT_GLYPH[suit] || "";
    const suitName = SUIT_NAME[suit] || String(suit || "");
    const rankName = RANK_NAME[rank] || String(rank || "");

    let suitCount = 0;
    let rankCount = 0;
    let wildCount = 0;
    for (const c of deck) {
      if (!c || c.enhancement === "stone") continue;
      if (c.enhancement === "wild") wildCount++;
      if (c.suit === suit) suitCount++;
      if (Number(c.rank) === rank) rankCount++;
    }

    const rankText = rankCount + " " + rankWord(rank, rankCount);
    const suitText = suitCount + " " + (suitGlyph || suitName) + " in deck";
    const summary = suitText + " · " + rankText;

    return {
      suit,
      suitGlyph,
      suitName,
      rank,
      rankName,
      suitCount,
      rankCount,
      wildCount,
      stoneCount,
      isStone: false,
      deckSize,
      summary
    };
  }

  function renderStandardContext(run, cardDef, esc = defaultEsc) {
    const ctx = standardCardContext(run, cardDef);
    if (!ctx) return "";
    if (ctx.isStone) {
      return (
        '<div class="pack-deck-context is-stone" aria-label="' + esc(ctx.summary) + '">' +
          '<span class="pack-ctx-stone">' + esc(ctx.stoneCount === 1 ? "1 Stone in deck" : ctx.stoneCount + " Stones in deck") + "</span>" +
          '<span class="pack-ctx-sep" aria-hidden="true">·</span>' +
          '<span class="pack-ctx-rank">' + esc(ctx.deckSize + " cards") + "</span>" +
        "</div>"
      );
    }
    const redCls = isRedSuit(ctx.suit) ? " is-red" : "";
    const aria = ctx.suitCount + " " + ctx.suitName + " in deck, " + ctx.rankCount + " " + rankWord(ctx.rank, ctx.rankCount);
    const rankText = ctx.rankCount + " " + rankWord(ctx.rank, ctx.rankCount);
    return (
      '<div class="pack-deck-context" aria-label="' + esc(aria) + '">' +
        '<span class="pack-ctx-suit' + redCls + '">' + esc(ctx.suitCount) + " " + esc(ctx.suitGlyph || ctx.suitName) + " in deck</span>" +
        '<span class="pack-ctx-sep" aria-hidden="true">·</span>' +
        '<span class="pack-ctx-rank">' + esc(rankText) + "</span>" +
      "</div>"
    );
  }

  // 5. Grimoire Covenant Badge inside Familiar Packs
  function renderFamiliarCovenant(run, ref, def, grimoire, esc = defaultEsc) {
    if (!grimoire?.isActive?.(run)) return "";

    if (typeof grimoire.renderShopCovenantBadge === "function") {
      const rendered = grimoire.renderShopCovenantBadge(run, ref);
      return rendered ? '<div class="pack-covenant-wrap">' + rendered + "</div>" : "";
    }

    const cov = grimoire.covenantOf?.(ref) || grimoire.covenantOf?.(def);
    if (!cov) return "";

    const progress = grimoire.covenantProgress?.(run) || [];
    const entry = progress.find(item => item.id === cov.id);
    const id = baseIdOf(ref || def);
    const alreadyOwned = Boolean(entry?.members?.includes(id));
    const current = entry?.count || 0;
    const next = alreadyOwned ? current : current + 1;
    const targetTier = next >= 4 || current >= 2 ? 4 : 2;
    const willActivate = !alreadyOwned && (next === 2 || next === 4);
    const countLabel = willActivate ? "→ " + next + "/" + targetTier + "!" : current + "/" + targetTier;
    const tip = cov.name + " — " + cov.perk + (willActivate ? " (Activates on pick!)" : "");

    return (
      '<div class="pack-covenant-wrap">' +
        '<span class="pack-covenant-pill' + (willActivate ? " will-activate" : "") + '"' +
        ' data-covenant="' + esc(cov.id) + '"' +
        ' style="--covenant-color:' + esc(cov.color || "#c2a1e8") + '"' +
        ' title="' + esc(tip) + '">' +
          '<i class="pack-covenant-icon" aria-hidden="true">' + esc(cov.icon || "✧") + "</i>" +
          '<span class="pack-covenant-name">' + esc(cov.name) + "</span>" +
          '<b class="pack-covenant-count">' + esc(countLabel) + "</b>" +
        "</span>" +
      "</div>"
    );
  }

  // 6. Stage Ornaments & Opening Reveals (Pure Inline SVG / CSS — Standalone Safe)
  const STAGE_ORNAMENTS = {
    familiar:
      '<svg class="pack-stage-ornament pack-ornament-familiar" viewBox="0 0 800 180" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="cw-nest-gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f5c97a" stop-opacity="0"/><stop offset="50%" stop-color="#f5c97a" stop-opacity=".42"/><stop offset="100%" stop-color="#f5c97a" stop-opacity="0"/></linearGradient></defs>' +
        '<path d="M80 156 Q400 10 720 156" fill="none" stroke="url(#cw-nest-gold)" stroke-width="1.5"/>' +
        '<path d="M150 166 Q400 38 650 166" fill="none" stroke="url(#cw-nest-gold)" stroke-width="1" stroke-dasharray="4 6"/>' +
        '<circle cx="400" cy="48" r="14" fill="none" stroke="#f6d598" stroke-opacity=".35" stroke-width="1.2"/>' +
        '<path d="M400 28 L403 45 L420 48 L403 51 L400 68 L397 51 L380 48 L397 45 Z" fill="#ffe6ae" fill-opacity=".35"/>' +
      "</svg>",
    spectral:
      '<svg class="pack-stage-ornament pack-ornament-spectral" viewBox="0 0 800 180" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="cw-veil-cyan" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#8de9ff" stop-opacity="0"/><stop offset="50%" stop-color="#a8efff" stop-opacity=".42"/><stop offset="100%" stop-color="#8de9ff" stop-opacity="0"/></linearGradient></defs>' +
        '<path d="M60 44 Q240 96 400 36 Q560 96 740 44" fill="none" stroke="url(#cw-veil-cyan)" stroke-width="1.5"/>' +
        '<path d="M120 92 Q400 14 680 92" fill="none" stroke="#b388ff" stroke-opacity=".28" stroke-width="1.2" stroke-dasharray="6 8"/>' +
        '<path d="M368 42 Q400 16 432 42 Q400 68 368 42 Z" fill="none" stroke="#b6f1ff" stroke-opacity=".38" stroke-width="1.4"/>' +
        '<circle cx="400" cy="42" r="6" fill="#c7f6ff" fill-opacity=".32"/>' +
      "</svg>",
    spell:
      '<svg class="pack-stage-ornament pack-ornament-spell" viewBox="0 0 800 180" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="cw-scroll-mint" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#8cf0d0" stop-opacity="0"/><stop offset="50%" stop-color="#d8c08a" stop-opacity=".4"/><stop offset="100%" stop-color="#8cf0d0" stop-opacity="0"/></linearGradient></defs>' +
        '<circle cx="400" cy="84" r="64" fill="none" stroke="#85e9c7" stroke-opacity=".18" stroke-width="1.2"/>' +
        '<circle cx="400" cy="84" r="48" fill="none" stroke="#f0d394" stroke-opacity=".2" stroke-width="1" stroke-dasharray="3 5"/>' +
        '<path d="M110 84 H322 M478 84 H690" stroke="url(#cw-scroll-mint)" stroke-width="1.2"/>' +
        '<polygon points="400,28 446,110 354,110" fill="none" stroke="#8de8ca" stroke-opacity=".16" stroke-width="1"/>' +
      "</svg>",
    standard:
      '<svg class="pack-stage-ornament pack-ornament-standard" viewBox="0 0 800 180" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="cw-satchel-brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#e7be7c" stop-opacity="0"/><stop offset="50%" stop-color="#f2cd8c" stop-opacity=".42"/><stop offset="100%" stop-color="#e7be7c" stop-opacity="0"/></linearGradient></defs>' +
        '<path d="M90 36 H710" stroke="url(#cw-satchel-brass)" stroke-width="1.2" stroke-dasharray="6 5"/>' +
        '<path d="M140 52 Q400 22 660 52" fill="none" stroke="url(#cw-satchel-brass)" stroke-width="1"/>' +
        '<polygon points="400,20 412,36 400,52 388,36" fill="#f3d090" fill-opacity=".26" stroke="#f7dca3" stroke-opacity=".42" stroke-width="1.2"/>' +
      "</svg>"
  };

  // Both halves use the same path so the crack tracks the seam exactly.
  const HATCHING_EGG = `<svg class="hatching-egg" viewBox="0 0 120 156" focusable="false">
    <defs>
      <radialGradient id="hatch-shell" cx=".35" cy=".28" r=".77">
        <stop stop-color="#fff6c6"/><stop offset=".17" stop-color="#f6b372"/>
        <stop offset=".52" stop-color="#b25f6a"/><stop offset=".88" stop-color="#391d57"/>
        <stop offset="1" stop-color="#ce7994"/>
      </radialGradient>
      <linearGradient id="hatch-brass" x1="0" y1="0" x2=".82" y2="1">
        <stop stop-color="#ffeba8"/><stop offset=".3" stop-color="#ba6533"/>
        <stop offset=".55" stop-color="#fff2ae"/><stop offset=".9" stop-color="#ce894e"/>
        <stop offset="1" stop-color="#ffebb5"/>
      </linearGradient>
      <g id="hatch-whole" stroke="url(#hatch-brass)" fill="none" stroke-width="2">
        <path fill="url(#hatch-shell)" d="M60 3C31 3 4 56 4 95a56 57 0 0 0 112 0C116 56 89 3 60 3Z"/>
        <path d="M25 29Q60 53 95 29M20 38Q60 63 100 38M5 98Q60 132 115 98M6 105Q60 142 114 105"/>
        <path d="M11 61Q60 126 109 61M5 82Q60 24 115 82M16 130Q60 107 104 130" stroke-width="1.2"/>
        <circle cx="60" cy="79" r="26" fill="#39204a" stroke-width="3"/>
        <path fill="#fff0ab" d="M65 61a18 18 0 1 0 12 26Q48 92 65 61Z"/>
        <path fill="#fffdec" d="M71 65l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z" stroke="none"/>
        <path fill="#552557" d="M60 26l6 10-6 10-6-10ZM60 108l6 10-6 10-6-10Z"/>
        <g fill="#fff3ad" stroke="none"><circle cx="23" cy="79" r="3"/><circle cx="97" cy="79" r="3"/>
          <circle cx="42" cy="24" r="2"/><circle cx="78" cy="24" r="2"/><circle cx="60" cy="136" r="2"/></g>
      </g>
      <clipPath id="hatch-left"><path d="M0 0H63L51 37 62 55 47 75 69 97 56 119 64 156H0Z"/></clipPath>
      <clipPath id="hatch-right"><path d="M120 0H63L51 37 62 55 47 75 69 97 56 119 64 156H120Z"/></clipPath>
    </defs>
    <g class="shell-left"><use href="#hatch-whole" clip-path="url(#hatch-left)"/></g>
    <g class="shell-right"><use href="#hatch-whole" clip-path="url(#hatch-right)"/></g>
    <path class="hatch-seam" pathLength="1" d="M63 3L51 37 62 55 47 75 69 97 56 119 64 151"
      stroke="#fffbe1" stroke-width="3" fill="none"/>
  </svg>`;

  function renderStageReveal(theme, duration, elapsed, spread) {
    if (elapsed >= duration || !spread) return "";
    const style = "--stage-reveal-duration:" + duration + "ms;--stage-reveal-age:" + (-elapsed) + "ms";
    const hatch = theme === "familiar";
    const motes = Array.from({length: 16}, (_, i) =>
      '<i style="--ray:' + (22.5 * i) + 'deg;--reach:' + (72 + (i * 37) % 70) + 'px"></i>'
    ).join("");
    const backs = Array.from({length: spread}, (_, i) => {
      const offset = (i - (spread - 1) / 2) / Math.max(1, (spread - 1) / 2);
      return '<i class="pack-back" style="--fan:' + offset + '">✦</i>';
    }).join("");
    return '<button type="button" data-cw="reveal-pack" class="pack-reveal-toggle" style="' + style + '">' +
      '<span aria-hidden="true" class="pack-stage-reveal pack-reveal-' + (hatch ? "shell" : theme) + '">' +
        (hatch ? '<span class="shell-flash"></span><svg class="table-kitten egg-kitten" aria-hidden="true"><use href="#parlor-kitten"/></svg>' + HATCHING_EGG : "") +
      '</span><span class="pack-motes" aria-hidden="true">' + motes + '</span>' +
      '<span class="pack-backs" aria-hidden="true">' + backs + '</span>' +
      '<span class="pack-open-now">Reveal now</span></button>';
  }

  function packKicker(theme, remaining, num) {
    const n = Number(remaining) || 0;
    const countWord = n === 1 ? "one" : n === 2 ? "two" : num(n);
    if (theme === "familiar") return n === 1 ? "Choose one Familiar" : "Choose " + countWord + " Familiars";
    if (theme === "spectral") return n === 1 ? "Cast one Spectral Spell" : "Cast " + countWord + " Spectral Spells";
    if (theme === "spell") return n === 1 ? "Cast one Arcane Spell" : "Cast " + countWord + " Arcane Spells";
    return n === 1 ? "Add one Card to Your Deck" : "Add " + countWord + " Cards to Your Deck";
  }

  function spellTargetingTag(def) {
    if (!isSpellDef(def)) return "";
    if (!def.maxTargets) return '<span class="pack-target-tag is-instant">Instant</span>';
    const range = def.minTargets === def.maxTargets
      ? String(def.minTargets)
      : def.minTargets + "–" + def.maxTargets;
    const unit = def.maxTargets === 1 ? "Card" : "Cards";
    return '<span class="pack-target-tag">' + range + " " + unit + "</span>";
  }

  // 7. Ceremonial Full-Stage View Renderer for familiar / spectral / spell / standard
  function renderPackStage(run, ctx = {}) {
    const pack = run?.pack;
    if (!pack || !STAGE_THEMES.has(pack.pool)) return null;

    const theme = pack.pool;
    const api = ctx.api || getEngine();
    const esc = ctx.esc || defaultEsc;
    const num = ctx.num || defaultNum;
    const item = ctx.item || (ref => api?.item?.(ref) || { id: ref, name: String(ref || ""), kind: "item", description: "" });
    const button = ctx.button || ((action, label, variant = "", value = "", disabled = false) =>
      '<button class="cw-btn ' + variant + '" type="button" data-cw="' + action + '" data-value="' + esc(value) + '"' + (disabled ? " disabled" : "") + ">" + esc(label) + "</button>");
    const badges = ctx.badges || (() => "");
    const itemDescription = ctx.itemDescription || (d => esc(d?.description || ""));
    const cardTip = ctx.cardTip || (() => "");
    const familiarCard = ctx.familiarCard || (d => '<span class="grimoire-card familiar-tarot" data-family="familiar">' + esc(d?.name || "") + "</span>");
    const picture = ctx.picture || (d => '<div class="cw-item-image">' + esc(d?.name || "") + "</div>");
    const targetCards = ctx.targetCards || (() => "");
    const packInventoryFan = ctx.packInventoryFan || (() => "");
    const marketPurse = ctx.marketPurse || (money => '<div class="cw-purse"><strong class="stat-money">$' + esc(num(money)) + "</strong></div>");

    const speed = Math.max(0.25, Number(ctx.speed) || 1);
    const duration = (theme === "familiar" ? HATCH_DURATION_MS : REVEAL_DURATION_MS) / speed;
    const elapsed = !ctx.reducedMotion && Number.isFinite(ctx.elapsed) ? Math.max(0, ctx.elapsed) : duration;
    const mobile = Boolean(ctx.mobile);
    const grimoire = ctx.grimoire !== undefined ? ctx.grimoire : (root.CWGrimoire || null);
    const targets = Array.isArray(ctx.targets) ? ctx.targets : [];
    const detail = ctx.detail ?? "";
    const active = detail === "" ? -1 : Number(detail);

    const choices = Array.isArray(pack.choices) ? pack.choices : [];
    const spread = choices.filter(Boolean).length;
    const hand = Array.isArray(pack.hand) ? pack.hand : [];
    const cap = api?.capacity ? api.capacity(run) : { familiars: 5, consumables: 2 };
    const content = getContent();
    const castingPack = theme === "spell" || theme === "spectral" || hand.length > 0;

    let position = 0;
    const cardsHtml = choices.map((ref, i) => {
      if (!ref) return "";
      const d = item(ref);
      if (!d) return "";
      const isSpell = isSpellDef(d);
      const targeted = isSpell && Number(d.maxTargets) > 0;
      const fallback = d.kind === "familiar" && d.edition !== "negative" && (run.familiars?.length || 0) >= cap.familiars;
      const blocked = api?.canPick ? !api.canPick(run, i) : fallback || (targeted && hand.length < (d.minTargets || 0));
      const action = targeted ? "choose-pack-spell" : "pick";
      const readyToCast = targeted && !blocked && targets.length > 0 && Boolean(api?.canPick?.(run, i, targets));
      const label = blocked
        ? "Unavailable"
        : targeted
          ? (readyToCast ? "Cast" : active === i ? "Choose cards" : "Select spell")
          : isSpell
            ? "Cast"
            : "Take";

      const offset = position++ - (spread - 1) / 2;
      const delay = (duration * (.63 + .12 * (position - 1) / Math.max(1, spread - 1))) - elapsed;
      const variant = active === i ? "cw-active" : "cw-primary";
      const control = mobile
        ? '<button type="button" class="cw-btn ' + variant + '" data-cw="' + action + '" data-value="' + i +
          '" aria-label="Inspect ' + esc(d.name) + '">Inspect</button>'
        : button(action, label, variant, i, blocked);

      const family = content?.cardType ? content.cardType(d) : d.kind;
      const isFamiliar = d.kind === "familiar";
      const isCard = d.kind === "card";
      const rarityPill = d.rarity && ![family, "booster"].includes(String(d.rarity).toLowerCase())
        ? '<div class="cw-item-type">' + esc(d.rarity) + "</div>"
        : "";
      const finish = isFamiliar || isCard ? "" : (content?.cardFinish?.(d, d.upgradeAge) || "");
      const art = isFamiliar
        ? '<div class="pack-familiar-preview" aria-hidden="true">' + familiarCard(d) + "</div>"
        : picture(d, false, { includeFinish: false });
      const title = "<h3>" + esc(d.name) + "</h3>";

      let metaExtras = "";
      if (isFamiliar) {
        metaExtras = renderFamiliarCovenant(run, ref, d, grimoire, esc);
      } else if (theme === "standard" || isCard) {
        metaExtras = renderStandardContext(run, d, esc);
      } else if (isSpell) {
        const targetTag = spellTargetingTag(d);
        const riskBadge = renderSpectralRiskBadge(d, esc);
        if (targetTag || riskBadge) {
          metaExtras = '<div class="pack-spell-tags">' + targetTag + riskBadge + "</div>";
        }
      }

      const offerHtml =
        '<article class="cw-offer pack-stage-offer pack-offer-' + theme + '"' +
        rarityAttr(d) +
        cardTip(d, true) + ">" +
          art +
          finish +
          rarityPill +
          title +
          badges(d) +
          metaExtras +
          "<p>" + itemDescription(d) + "</p>" +
          control +
        "</article>";

      return (
        '<div class="pack-slot' + (active === i ? " chosen" : "") + '"' +
        ' style="--tilt:' + (offset * 2) + "deg;--drop:" + (Math.abs(offset) * 5) + "px;--from:" + (-offset * 70) + "px;--delay:" + delay + 'ms">' +
          offerHtml +
        "</div>"
      );
    }).join("");

    const activeDef = active >= 0 && choices[active] ? item(choices[active]) : null;
    const selectedCards = targets.map(id => hand.find(c => c.id === id)).filter(Boolean);
    const previewBar = castingPack && hand.length > 0
      ? renderSpellPreviewBar(activeDef, selectedCards, { esc })
      : "";
    const dealt = hand.length
      ? '<section class="cw-pack-hand pack-stage-hand pack-hand-' + theme + '">' + previewBar + targetCards(hand, activeDef, "pack-target") + "</section>"
      : "";

    // A multi-pick pack must never replay its ceremony after a choice.
    const reveal = active < 0 && pack.remaining >= (api?.item?.(pack.id)?.picks || 1)
      ? renderStageReveal(theme, duration, elapsed, spread) : "";
    const ornament = STAGE_ORNAMENTS[theme] || "";
    const body =
      reveal +
      '<div class="pack-stage pack-stage-' + theme + '" data-pack-stage="' + theme + '" style="--pack-flip-time:' + (duration * .25) + 'ms">' +
        ornament +
        '<div class="pack-spread" style="--pack-choice-count:' + Math.max(1, spread) + '">' +
          cardsHtml +
        "</div>" +
      "</div>";

    const skip = button("close-pack", "Skip remaining");
    const footer =
      packInventoryFan(run, "familiars", cap.familiars) +
      dealt +
      packInventoryFan(run, "consumables", cap.consumables) +
      (castingPack ? "" : skip);

    const remaining = Number(pack.remaining) || 0;
    const headerEnd =
      '<div class="pack-status">' +
        marketPurse(run.money, true) +
        '<strong class="pack-remaining">' + esc(num(remaining)) + (remaining === 1 ? " pick left" : " picks left") + "</strong>" +
        (castingPack ? skip : "") +
      "</div>";

    return {
      kicker: packKicker(theme, remaining, num),
      title: pack.name || "Booster Pack",
      body,
      footer,
      headerEnd,
      castingPack,
      constellationPack: false,
      packStageTheme: theme
    };
  }

  // Animate a noninteractive copy, never the live button or the actual purchase.
  // A shop may return with its roster collapsed, so finish at its inventory control.
  function joinCircle(art, start, layer, slot, settings) {
    if (!start?.width || !art?.animate || settings?.reducedMotion ||
        root.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
        root.document.body.classList.contains("still")) return;
    const target = layer.querySelector('[data-owned-category="familiars"][data-slot="' + slot + '"],[data-companion="' + slot + '"]');
    const rect = target?.getBoundingClientRect();
    const visible = rect?.width && rect.bottom > 0 && rect.top < root.innerHeight &&
      rect.left < root.innerWidth && rect.right > 0;
    const end = visible ? rect : layer.querySelector('.pack-inventory-group, [data-cw="market-jump"][data-value="moon-roost"]')?.getBoundingClientRect();
    if (!end?.width) return;
    const card = art.cloneNode(true);
    const x = start.left + start.width / 2, y = start.top + start.height / 2;
    const dx = end.left + end.width / 2 - x, dy = end.top + end.height / 2 - y;
    card.inert = true;
    card.classList.add("pack-new-familiar");
    Object.assign(card.style, {left: start.left + "px", top: start.top + "px", width: start.width + "px", height: start.height + "px"});
    layer.append(card);
    const arrival = card.animate([
      {transform: "none"},
      {transform: "translateY(-8px) scale(1.14)", offset: .23, opacity: 1},
      {transform: "translate(" + dx + "px," + dy + "px) scale(" + (visible ? end.width / start.width : .18) + ")", opacity: 0}
    ], {duration: 430 / (settings?.speed || 1), easing: "cubic-bezier(.25,.6,.32,1)"});
    arrival.oncancel = arrival.onfinish = () => card.remove();
  }

  const api = {
    constellationDelta,
    renderConstellationMeta,
    spectralRiskInfo,
    renderSpectralRiskBadge,
    spellTargetPreview,
    replacesEnhancement,
    renderSpellPreviewBar,
    updateSpellPreview,
    standardCardContext,
    renderStandardContext,
    renderFamiliarCovenant,
    renderPackStage,
    joinCircle
  };

  root.CWPackStages = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
