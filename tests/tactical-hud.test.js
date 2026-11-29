const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const CW = require("../engine.js");
const CWDeckMatrix = require("../deck-matrix.js");
const CWTacticalHud = require("../tactical-hud.js");

function startPlayRun(seed = "TACTICAL-1", deckId = "arcane", opts = {}) {
  const run = CW.newRun(seed, deckId, opts);
  CW.startBlind(run);
  return run;
}

function setHand(run, specs) {
  const hand = specs.map((spec, idx) => ({
    id: spec.id || ("h" + (idx + 1)),
    suit: spec.suit,
    rank: spec.rank,
    ...(spec.enhancement && { enhancement: spec.enhancement }),
    ...(spec.edition && { edition: spec.edition }),
    ...(spec.seal && { seal: spec.seal }),
    ...(spec.tallyChips && { tallyChips: spec.tallyChips })
  }));
  const usedIds = new Set(hand.map(c => c.id));
  run.hand = hand;
  run.deck = [...hand, ...run.deck.filter(c => !usedIds.has(c.id))];
  run.draw = run.draw.filter(c => !usedIds.has(c.id));
  return hand;
}

function createMockDOM() {
  class MockElement {
    constructor(tagName, ownerDocument) {
      this.tagName = String(tagName || "div").toUpperCase();
      this.ownerDocument = ownerDocument;
      this.attributes = new Map();
      this.children = [];
      this.parentNode = null;
      this.className = "";
      this.textContent = "";
      this.style = {};
      this.download = "";
      this.href = "";
      this.clicked = false;
    }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
      if (name === "class") this.className = String(value);
    }
    getAttribute(name) {
      if (name === "class") return this.className;
      return this.attributes.has(name) ? this.attributes.get(name) : null;
    }
    removeAttribute(name) {
      this.attributes.delete(name);
    }
    append(...nodes) {
      for (const node of nodes) {
        if (node && typeof node === "object") {
          node.parentNode = this;
          this.children.push(node);
        }
      }
    }
    appendChild(node) {
      this.append(node);
      return node;
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
    click() {
      this.clicked = true;
    }
    get parentElement() {
      return this.parentNode;
    }
    matches(selector) {
      return this.matchesSelector(selector);
    }
    matchesSelector(sel) {
      const parts = sel.split(",").map(s => s.trim()).filter(Boolean);
      return parts.some(part => {
        if (part.startsWith(".")) {
          const cls = part.slice(1);
          return this.className.split(/\s+/).includes(cls);
        }
        let rest = part;
        const tagMatch = /^([a-z]+)/i.exec(rest);
        if (tagMatch) {
          if (this.tagName !== tagMatch[1].toUpperCase()) return false;
          rest = rest.slice(tagMatch[1].length);
        }
        const attrMatches = [...rest.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
        if (!attrMatches.length) return false;
        return attrMatches.every(([, key, val]) => {
          if (!this.attributes.has(key)) return false;
          return val === undefined ? true : this.attributes.get(key) === val;
        });
      });
    }
    querySelectorAll(sel) {
      const found = [];
      const walk = node => {
        for (const child of node.children) {
          if (child.matchesSelector(sel)) found.push(child);
          walk(child);
        }
      };
      walk(this);
      return found;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
  }

  const doc = {
    body: null,
    createElement(tag) {
      return new MockElement(tag, doc);
    }
  };
  doc.body = new MockElement("body", doc);
  return { doc, MockElement };
}

function createMockCanvas() {
  const calls = [];
  const texts = [];
  const gradients = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    save() { calls.push(["save"]); },
    restore() { calls.push(["restore"]); },
    beginPath() { calls.push(["beginPath"]); },
    closePath() { calls.push(["closePath"]); },
    moveTo(x, y) { calls.push(["moveTo", x, y]); },
    lineTo(x, y) { calls.push(["lineTo", x, y]); },
    quadraticCurveTo(cpx, cpy, x, y) { calls.push(["quadraticCurveTo", cpx, cpy, x, y]); },
    arc(x, y, r, s, e) { calls.push(["arc", x, y, r, s, e]); },
    fillRect(x, y, w, h) { calls.push(["fillRect", x, y, w, h, this.fillStyle]); },
    fill() { calls.push(["fill", this.fillStyle]); },
    stroke() { calls.push(["stroke", this.strokeStyle, this.lineWidth]); },
    fillText(text, x, y) {
      texts.push({ text: String(text), x, y, fillStyle: this.fillStyle, font: this.font });
      calls.push(["fillText", String(text), x, y]);
    },
    measureText(text) {
      return { width: String(text).length * 7.5 };
    },
    createLinearGradient(x0, y0, x1, y1) {
      const stops = [];
      const g = { kind: "linear", x0, y0, x1, y1, stops, addColorStop(o, c) { stops.push([o, c]); } };
      gradients.push(g);
      return g;
    },
    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      const stops = [];
      const g = { kind: "radial", x0, y0, r0, x1, y1, r1, stops, addColorStop(o, c) { stops.push([o, c]); } };
      gradients.push(g);
      return g;
    }
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext(kind) { return kind === "2d" ? ctx : null; },
    toDataURL(type) { return "data:" + (type || "image/png") + ";base64,MOCKPNG"; },
    _calls: calls,
    _texts: texts,
    _gradients: gradients
  };
  return canvas;
}

// ===========================================================================
// 1. LAST-HAND SCORE LEDGER TESTS
// ===========================================================================

test("summarizeSteps & renderScoreLedger handle empty state cleanly", () => {
  const emptySummary = CWTacticalHud.summarizeSteps(null);
  assert.equal(emptySummary.empty, true);
  assert.equal(emptySummary.steps.length, 0);
  assert.equal(emptySummary.peakIndex, -1);
  assert.equal(emptySummary.peakStep, null);

  const html = CWTacticalHud.renderScoreLedger({ lastScore: null });
  assert.ok(html.includes("is-empty"));
  assert.ok(html.includes("Play a hand to see its scoring breakdown."));
});

test("summarizeSteps & renderScoreLedger trace real CW.play() normal +Mult and ×Mult hands", () => {
  // Normal hand with Merlin (+4 Mult)
  const run = startPlayRun("LEDGER-NORMAL");
  run.familiars = ["merlin"];
  const hand = setHand(run, [
    { id: "cA1", suit: "S", rank: 14 },
    { id: "cA2", suit: "H", rank: 14 },
    { id: "c7", suit: "C", rank: 7 }
  ]);
  const res = CW.play(run, [hand[0].id, hand[1].id]);
  assert.ok(res && !res.blocked);

  const summary = CWTacticalHud.summarizeSteps(run.lastScore);
  assert.equal(summary.empty, false);
  assert.equal(summary.blocked, false);
  assert.equal(summary.name, "Pair");
  assert.equal(summary.chips, res.chips);
  assert.equal(summary.mult, res.mult);
  assert.equal(summary.total, res.total);
  assert.equal(summary.peakStep.label, "Merlin");
  assert.equal(summary.peakStep.deltaMult, 4);
  assert.equal(summary.steps[summary.peakIndex].isPeak, true);

  // Verify JSON round-trip (saved run strips non-enumerable step.fact) still summarizes identically!
  const reloadedScore = JSON.parse(JSON.stringify(run.lastScore));
  const reloadedSummary = CWTacticalHud.summarizeSteps(reloadedScore);
  assert.equal(reloadedSummary.peakStep.label, "Merlin");
  assert.equal(reloadedSummary.peakStep.deltaMult, 4);
  assert.equal(reloadedSummary.total, res.total);

  const html = CWTacticalHud.renderScoreLedger(run);
  assert.ok(html.includes("Pair"));
  assert.ok(html.includes("Merlin"));
  assert.ok(html.includes("stat-chips"));
  assert.ok(html.includes("stat-mult"));
  assert.ok(html.includes("is-peak"));

  // ×Mult hand with Merlin (+4 Mult) + Daybreak Minnow (Cavendish ×3 Mult) + Gold Seal (+$3)
  const xRun = startPlayRun("LEDGER-XMULT");
  xRun.familiars = ["merlin", "daybreak_minnow"];
  const xHand = setHand(xRun, [
    { id: "xK1", suit: "S", rank: 13, seal: "gold" },
    { id: "xK2", suit: "D", rank: 13 }
  ]);
  const xRes = CW.play(xRun, [xHand[0].id, xHand[1].id]);
  const xSum = CWTacticalHud.summarizeSteps(xRun.lastScore);

  assert.equal(xSum.total, xRes.total);
  assert.equal(xSum.money, 3);
  assert.equal(xSum.peakStep.label, "Daybreak Minnow");
  assert.equal(xSum.peakStep.xmult, 3);
  assert.equal(xSum.totals.xmultProduct, 3);
  assert.equal(xSum.totals.moneyEarned, 3);

  const xHtml = CWTacticalHud.renderScoreLedger(xRun);
  assert.ok(xHtml.includes("ledger-xmult"), "should render .ledger-xmult pill for ×Mult step");
  assert.ok(xHtml.includes("stat-money"), "should render .stat-money pill for money earned");
  assert.ok(xHtml.includes("×3 Mult"));
  assert.ok(xHtml.includes("+$3"));

  // Reloaded ×Mult run (without non-enumerable fact) also preserves ×3 Peak Step & +$3
  const xReload = CWTacticalHud.summarizeSteps(JSON.parse(JSON.stringify(xRun.lastScore)));
  assert.equal(xReload.peakStep.label, "Daybreak Minnow");
  assert.equal(xReload.peakStep.xmult, 3);
  assert.equal(xReload.steps.some(s => s.deltaMoney === 3), true);
});

test("summarizeSteps & renderScoreLedger handle blocked boss hand with Matador payout", () => {
  const run = CW.newRun("LEDGER-BLOCKED", "arcane");
  run.blind = 2;
  run.bossId = "lock"; // Must play exactly 5 cards
  run.familiars = ["gull_in_chains"]; // Matador pays $8 on boss trigger
  CW.startBlind(run);
  const hand = setHand(run, [
    { id: "b1", suit: "S", rank: 14 },
    { id: "b2", suit: "H", rank: 14 }
  ]);
  const res = CW.play(run, [hand[0].id, hand[1].id]);
  assert.equal(res.blocked, true);
  assert.equal(res.total, 0);
  assert.equal(res.money, 8);

  const summary = CWTacticalHud.summarizeSteps(run.lastScore);
  assert.equal(summary.blocked, true);
  assert.equal(summary.total, 0);
  assert.equal(summary.peakIndex, -1);
  assert.equal(summary.steps[0].kind, "boss");
  assert.equal(summary.steps.some(s => s.label === "Gull in Chains" && s.deltaMoney === 8), true);

  const html = CWTacticalHud.renderScoreLedger(run);
  assert.ok(html.includes("is-blocked"));
  assert.ok(html.includes("Blocked"));
  assert.ok(html.includes("The Lock"));
  assert.ok(html.includes("+$8"));
  assert.ok(html.includes("stat-money"));
});

// ===========================================================================
// 2. SMART NON-INTRUSIVE ROOST LINTER TESTS
// ===========================================================================

test("lintRoost reports Blueprint and Brainstorm copy links (active, uncopyable, no target, loop)", () => {
  // Active Blueprint -> Merlin
  const r1 = startPlayRun("LINT-BP-OK");
  r1.familiars = ["mirror_grebe", "merlin"];
  const rep1 = CWTacticalHud.lintRoost(r1);
  assert.equal(rep1.links.length, 1);
  assert.equal(rep1.links[0].index, 0);
  assert.equal(rep1.links[0].targetIndex, 1);
  assert.equal(rep1.links[0].targetName, "Merlin");
  assert.equal(rep1.links[0].active, true);
  assert.equal(rep1.links[0].reason, "Copies Merlin");

  // Blueprint copying uncopyable familiar (Lattice Toad / Four Fingers)
  const r2 = startPlayRun("LINT-BP-UNCOPY");
  r2.familiars = ["mirror_grebe", "lattice_toad"];
  const rep2 = CWTacticalHud.lintRoost(r2);
  assert.equal(rep2.links.length, 1);
  assert.equal(rep2.links[0].active, false);
  assert.equal(rep2.links[0].targetName, "Lattice Toad");
  assert.equal(rep2.links[0].reason, "Uncopyable");

  // Blueprint at rightmost slot -> No target
  const r3 = startPlayRun("LINT-BP-EMPTY");
  r3.familiars = ["merlin", "mirror_grebe"];
  const rep3 = CWTacticalHud.lintRoost(r3);
  assert.equal(rep3.links.length, 1);
  assert.equal(rep3.links[0].active, false);
  assert.equal(rep3.links[0].targetIndex, -1);
  assert.equal(rep3.links[0].reason, "No target");

  // Brainstorm copying leftmost familiar (Daybreak Minnow)
  const r4 = startPlayRun("LINT-BS-OK");
  r4.familiars = ["daybreak_minnow", "merlin", "second_shadow"];
  const rep4 = CWTacticalHud.lintRoost(r4);
  assert.equal(rep4.links.length, 1);
  assert.equal(rep4.links[0].index, 2);
  assert.equal(rep4.links[0].targetIndex, 0);
  assert.equal(rep4.links[0].targetName, "Daybreak Minnow");
  assert.equal(rep4.links[0].active, true);
  assert.equal(rep4.links[0].reason, "Copies Daybreak Minnow");

  // Brainstorm at slot 0 -> No target (points to itself)
  const r5 = startPlayRun("LINT-BS-SELF");
  r5.familiars = ["second_shadow", "merlin"];
  const rep5 = CWTacticalHud.lintRoost(r5);
  assert.equal(rep5.links[0].active, false);
  assert.equal(rep5.links[0].reason, "No target");

  // Chained Brainstorm -> Blueprint -> Merlin
  const r6 = startPlayRun("LINT-CHAIN");
  r6.familiars = ["mirror_grebe", "merlin", "second_shadow"];
  const rep6 = CWTacticalHud.lintRoost(r6);
  assert.equal(rep6.links.length, 2);
  assert.equal(rep6.links[0].active, true);
  assert.equal(rep6.links[0].targetName, "Merlin");
  assert.equal(rep6.links[1].active, true);
  assert.equal(rep6.links[1].targetName, "Merlin");
});

test("lintRoost flags +Mult right of ×Mult without false positives on ordered, card-scored, or Brainstorm/Blueprint setups", () => {
  // Misordered: Cavendish (×3) left of Merlin (+4)
  const bad = startPlayRun("LINT-ORDER-BAD");
  bad.familiars = ["daybreak_minnow", "merlin"];
  const badRep = CWTacticalHud.lintRoost(bad);
  const orderWarns = badRep.warnings.filter(w => w.type === "order");
  assert.equal(orderWarns.length, 1);
  assert.equal(orderWarns[0].fromIndex, 1);
  assert.equal(orderWarns[0].rightOfIndex, 0);
  assert.ok(orderWarns[0].message.includes("Merlin"));
  assert.ok(orderWarns[0].message.includes("Daybreak Minnow"));

  // Properly ordered: Merlin (+4) left of Cavendish (×3) -> NO warning
  const good = startPlayRun("LINT-ORDER-GOOD");
  good.familiars = ["merlin", "daybreak_minnow"];
  assert.equal(CWTacticalHud.lintRoost(good).warnings.length, 0);

  // Card-scored familiars: Photograph (scoredCard ×2) left of Merlin (+4), and Cavendish (×3) left of Smiley Face (scoredCard +5) -> NO false positives!
  const cardScored = startPlayRun("LINT-CARDSCORED");
  cardScored.familiars = ["crown_glass", "merlin", "daybreak_minnow", "linen_sprite", "ruby_jay", "paper_king"];
  assert.equal(CWTacticalHud.lintRoost(cardScored).warnings.filter(w => w.type === "order").length, 0);

  // Reversed-for-Brainstorm setup: [Cavendish (0), Merlin (1), Brainstorm (2)] -> slot 0 is pinned for Brainstorm!
  const brainstormPinned = startPlayRun("LINT-BS-PIN");
  brainstormPinned.familiars = ["daybreak_minnow", "merlin", "second_shadow"];
  assert.equal(CWTacticalHud.lintRoost(brainstormPinned).warnings.filter(w => w.type === "order").length, 0);

  // Reversed Blueprint + Brainstorm chain: [Blueprint (0), Cavendish (1), Merlin (2), Brainstorm (3)] -> slots 0 & 1 pinned!
  const bpBsPinned = startPlayRun("LINT-BP-BS-PIN");
  bpBsPinned.familiars = ["mirror_grebe", "daybreak_minnow", "merlin", "second_shadow"];
  assert.equal(CWTacticalHud.lintRoost(bpBsPinned).warnings.filter(w => w.type === "order").length, 0);

  // Properly ordered Blueprint + ×Mult: [Merlin, Blueprint, Cavendish] -> NO warning
  const bpOrdered = startPlayRun("LINT-BP-ORD");
  bpOrdered.familiars = ["merlin", "mirror_grebe", "daybreak_minnow"];
  assert.equal(CWTacticalHud.lintRoost(bpOrdered).warnings.filter(w => w.type === "order").length, 0);
});

test("lintRoost emits boss-silence warnings for Hollow Crown & Candle Eater and decorateRoost manages DOM pills", () => {
  // Hollow Crown (1 leftmost slot) in select phase
  const hc = CW.newRun("LINT-HC", "arcane");
  hc.blind = 2;
  hc.bossId = "hollow_crown";
  hc.familiars = ["merlin", "daybreak_minnow"];
  const hcRep = CWTacticalHud.lintRoost(hc);
  const hcWarn = hcRep.warnings.find(w => w.type === "boss-silence");
  assert.ok(hcWarn);
  assert.deepEqual(hcWarn.indices, [0]);
  assert.equal(hcWarn.bossName, "The Hollow Crown");

  // Candle Eater (2 leftmost slots) in play phase
  const ce = CW.newRun("LINT-CE", "arcane");
  ce.blind = 2;
  ce.bossId = "candle_eater";
  ce.familiars = ["merlin", "twin_lights", "daybreak_minnow"];
  CW.startBlind(ce);
  const ceRep = CWTacticalHud.lintRoost(ce);
  const ceWarn = ceRep.warnings.find(w => w.type === "boss-silence");
  assert.ok(ceWarn);
  assert.deepEqual(ceWarn.indices, [0, 1]);
  assert.equal(ceWarn.bossName, "The Candle Eater");

  // Disabled boss -> no silence warning
  ce.bossDisabled = true;
  assert.equal(CWTacticalHud.lintRoost(ce).warnings.filter(w => w.type === "boss-silence").length, 0);

  // decorateRoost adds badges cleanly and removes them when enabled: false
  const { doc } = createMockDOM();
  const container = doc.createElement("div");
  const slot0 = doc.createElement("button");
  slot0.setAttribute("data-slot", "0");
  slot0.setAttribute("data-item", "mirror_grebe");
  const slot1 = doc.createElement("button");
  slot1.setAttribute("data-slot", "1");
  slot1.setAttribute("data-item", "daybreak_minnow");
  const slot2 = doc.createElement("button");
  slot2.setAttribute("data-slot", "2");
  slot2.setAttribute("data-item", "merlin");
  container.append(slot0, slot1, slot2);

  const decRun = startPlayRun("LINT-DOM");
  decRun.familiars = ["mirror_grebe", "daybreak_minnow", "merlin"];
  CWTacticalHud.decorateRoost(container, decRun, { enabled: true });

  const badges = container.querySelectorAll(".cw-roost-badge");
  assert.equal(badges.length, 2, "Blueprint copy badge + Merlin order badge");
  assert.ok(slot0.querySelector(".cw-roost-badge").textContent.includes("Daybreak Minnow"));
  assert.ok(slot2.querySelector(".cw-roost-badge").className.includes("is-order"));

  const wrapper = doc.createElement("div");
  wrapper.className = "familiar-slot";
  slot2.remove();
  wrapper.append(slot2);
  container.append(wrapper);
  CWTacticalHud.decorateRoost(container, decRun, { enabled: true });
  const warning = wrapper.querySelector(".cw-roost-badge");
  assert.equal(warning.tagName, "BUTTON");
  assert.equal(warning.getAttribute("data-cw-inspect"), "");
  assert.match(warning.getAttribute("data-card-tip"), /^Familiar trigger order\n.*Merlin/);
  assert.equal(slot2.querySelector(".cw-roost-badge"), null);

  // Disabling cleans up all badges
  CWTacticalHud.decorateRoost(container, decRun, { enabled: false });
  assert.equal(container.querySelectorAll(".cw-roost-badge").length, 0);
});

// ===========================================================================
// 3. EXACT DRAW-PILE ODDS CALCULATOR IN DECK-MATRIX.JS
// ===========================================================================

test("CWDeckMatrix.computeOdds computes exact single-draw odds, Wild cards, and empty draw edge case", () => {
  // Fresh 52-card deck outside blind
  const fresh = CW.newRun("ODDS-FRESH", "arcane");
  const freshOdds = CWDeckMatrix.computeOdds(fresh);
  assert.equal(freshOdds.inBlind, false);
  assert.equal(freshOdds.poolSize, 52);
  assert.equal(freshOdds.suits.S.count, 13);
  assert.equal(freshOdds.suits.S.pct, 25);
  assert.equal(freshOdds.suits.H.pct, 25);
  assert.equal(freshOdds.face.count, 12);
  assert.equal(freshOdds.face.pct, 23.1);
  assert.equal(freshOdds.enhanced.count, 0);
  assert.equal(freshOdds.seals.count, 0);

  // Wild card matches ALL 4 suits; Stone card matches NO suit and NO face
  const custom = startPlayRun("ODDS-WILD");
  custom.draw = [
    { id: "w1", suit: "S", rank: 12, enhancement: "wild", seal: "red" },
    { id: "st1", suit: "H", rank: 13, enhancement: "stone" },
    { id: "h1", suit: "H", rank: 7, enhancement: "bonus" },
    { id: "c1", suit: "C", rank: 11 }
  ];
  const wOdds = CWDeckMatrix.computeOdds(custom);
  assert.equal(wOdds.inBlind, true);
  assert.equal(wOdds.poolSize, 4);
  assert.equal(wOdds.wildCount, 1);
  assert.equal(wOdds.suits.S.count, 1); // Wild
  assert.equal(wOdds.suits.H.count, 2); // Wild + h1 (stone ignored)
  assert.equal(wOdds.suits.C.count, 2); // Wild + c1
  assert.equal(wOdds.suits.D.count, 1); // Wild
  assert.equal(wOdds.suits.H.pct, 50);
  assert.equal(wOdds.face.count, 2); // Q wild + J club (stone K ignored)
  assert.equal(wOdds.enhanced.count, 3); // wild + stone + bonus
  assert.equal(wOdds.enhanced.pct, 75);
  assert.equal(wOdds.seals.count, 1);
  assert.equal(wOdds.seals.pct, 25);

  // Empty draw pile edge case — zero percentages, zero NaNs
  const empty = startPlayRun("ODDS-EMPTY");
  empty.draw = [];
  empty.hand = [
    { id: "e1", suit: "H", rank: 2 },
    { id: "e2", suit: "H", rank: 5 },
    { id: "e3", suit: "H", rank: 9 },
    { id: "e4", suit: "H", rank: 13 }
  ];
  const emptyOdds = CWDeckMatrix.computeOdds(empty, ["e1", "e2", "e3", "e4"]);
  assert.equal(emptyOdds.poolSize, 0);
  assert.equal(emptyOdds.suits.H.pct, 0);
  assert.equal(emptyOdds.face.pct, 0);
  assert.equal(emptyOdds.outs[0].outs, 0);
  assert.equal(emptyOdds.outs[0].pct1, 0);
  assert.equal(emptyOdds.outs[0].pct5, 0);
});

test("CWDeckMatrix.computeOdds hypergeometric accuracy for Flush, Straight (open-ended & gutshot), and Pair/Trips outs", () => {
  // Exact hypergeometric check: 44 cards left in draw pile, 9 Hearts remaining
  // P(>=1 in 1) = 9/44 = 0.204545... (20.5%)
  // P(>=1 in 5) = 1 - (35/44)*(34/43)*(33/42)*(32/41)*(31/40) = 0.701260... (70.1%)
  const run = startPlayRun("ODDS-HYPER");
  const hand = [
    { id: "fh1", suit: "H", rank: 2 },
    { id: "fh2", suit: "H", rank: 6 },
    { id: "fh3", suit: "H", rank: 10 },
    { id: "fh4", suit: "H", rank: 14 },
    { id: "fs1", suit: "S", rank: 5 },
    { id: "fd1", suit: "D", rank: 7 },
    { id: "fc1", suit: "C", rank: 8 },
    { id: "fs2", suit: "S", rank: 9 }
  ];
  const handKeys = new Set(hand.map(c => c.suit + c.rank));
  const fullDeck = [];
  let seq = 1;
  for (const suit of ["S", "H", "C", "D"]) {
    for (let rank = 2; rank <= 14; rank++) {
      if (!handKeys.has(suit + rank)) {
        fullDeck.push({ id: "d" + seq++, suit, rank });
      }
    }
  }
  run.hand = hand;
  run.draw = fullDeck;
  run.deck = [...hand, ...fullDeck];
  assert.equal(run.draw.length, 44);

  // 1. 4-card Flush draw (9 Hearts in 44 cards)
  const flushOdds = CWDeckMatrix.computeOdds(run, ["fh1", "fh2", "fh3", "fh4"]);
  const flushOut = flushOdds.outs.find(o => o.kind === "flush");
  assert.ok(flushOut);
  assert.equal(flushOut.suit, "H");
  assert.equal(flushOut.outs, 9);
  const expectedP1 = 9 / 44;
  const expectedP5 = 1 - (35 * 34 * 33 * 32 * 31) / (44 * 43 * 42 * 41 * 40);
  assert.ok(Math.abs(flushOut.prob1 - expectedP1) < 1e-12);
  assert.ok(Math.abs(flushOut.prob5 - expectedP5) < 1e-12);
  assert.equal(flushOut.pct1, 20.5);
  assert.equal(flushOut.pct5, 70.1);

  // 2. Open-ended Straight draw: 6♥, 7♦, 8♣, 9♠ -> needs 5 or 10 (5♠ and 10♥ are in hand -> 6 outs left in draw!)
  const oeOdds = CWDeckMatrix.computeOdds(run, ["fh2", "fd1", "fc1", "fs2"]);
  const oeOut = oeOdds.outs.find(o => o.kind === "straight");
  assert.ok(oeOut);
  assert.equal(oeOut.drawType, "open-ended");
  assert.deepEqual(oeOut.neededRanks, [5, 10]);
  assert.equal(oeOut.outs, 6);
  const oeP5 = 1 - (38 * 37 * 36 * 35 * 34) / (44 * 43 * 42 * 41 * 40);
  assert.ok(Math.abs(oeOut.prob5 - oeP5) < 1e-12);

  // 3. Gutshot Straight draw: 5♠, 7♦, 8♣, 9♠ -> needs 6 (6♥ is in hand -> 3 outs left in draw!)
  const gutOdds = CWDeckMatrix.computeOdds(run, ["fs1", "fd1", "fc1", "fs2"]);
  const gutOut = gutOdds.outs.find(o => o.kind === "straight");
  assert.ok(gutOut);
  assert.equal(gutOut.drawType, "gutshot");
  assert.deepEqual(gutOut.neededRanks, [6]);
  assert.equal(gutOut.outs, 3);

  // 4. Pair -> Trips & Trips -> Quads improvement outs
  run.hand = [
    { id: "pK1", suit: "S", rank: 13 },
    { id: "pK2", suit: "H", rank: 13 },
    { id: "pK3", suit: "D", rank: 13 }
  ];
  run.draw = [
    { id: "pK4", suit: "C", rank: 13 },
    { id: "p2", suit: "C", rank: 2 },
    { id: "p3", suit: "C", rank: 3 },
    { id: "p4", suit: "C", rank: 4 }
  ];
  const pairOdds = CWDeckMatrix.computeOdds(run, ["pK1", "pK2"]);
  const tripOut = pairOdds.outs.find(o => o.kind === "trips");
  assert.ok(tripOut);
  assert.equal(tripOut.outs, 1); // Only K♣ is in draw (K♦ is in hand!)
  assert.equal(tripOut.pct1, 25);
  assert.equal(tripOut.pct5, 100); // Drawing 5 from 4 cards guarantees hitting the 1 out!

  const quadOdds = CWDeckMatrix.computeOdds(run, ["pK1", "pK2", "pK3"]);
  const quadOut = quadOdds.outs.find(o => o.kind === "quads");
  assert.ok(quadOut);
  assert.equal(quadOut.outs, 1);

  // 5. Backward compatibility: CWDeckMatrix.render(run) with 1 arg AND with selectedIds
  const html1 = CWDeckMatrix.render(run);
  assert.ok(html1.includes('class="deck-matrix'));
  assert.ok(html1.includes('class="dm-odds-bar"'));
  assert.ok(!html1.includes("dm-outs-row"));

  const html2 = CWDeckMatrix.render(run, ["pK1", "pK2"]);
  assert.ok(html2.includes("dm-outs-row"));
  assert.ok(html2.includes("Trips (Ks)"));
});

// ===========================================================================
// 4. END-OF-RUN SHOWCASE & CANVAS PNG SHARE CARD TESTS
// ===========================================================================

test("renderEndShowcase renders Final Familiar Circle, Top Played Hands, Vouchers, and empty fallback", () => {
  const run = CW.newRun("SHOWCASE-1", "arcane");
  run.phase = "won";
  run.victory = true;
  run.ante = 8;
  run.round = 24;
  run.familiars = ["merlin~foil", "ivy_telescope~polychrome"];
  run.jokerMemory.ivy_telescope = { bonus: 1.4 };
  run.seenHands = { Flush: 14, Pair: 9, "Full House": 5, "High Card": 2 };
  run.levels.Flush = 6;
  run.levels.Pair = 3;
  run.levels["Full House"] = 4;
  run.vouchers = ["deep_pockets", "menagerie"];

  const html = CWTacticalHud.renderEndShowcase(run, {
    familiarCard: d => '<span class="mock-tarot">' + d.name + "</span>"
  });
  assert.ok(html.includes("cw-end-showcase"));
  assert.ok(html.includes('<span class="mock-tarot">Merlin</span>'));
  assert.ok(html.includes('<span class="mock-tarot">Ivy Telescope</span>'));
  assert.ok(html.includes("Foil"));
  assert.ok(html.includes("Poly"));
  assert.ok(html.includes("x2.4"));
  assert.ok(html.includes("Flush"));
  assert.ok(html.includes("Lv. 6 · 14×"));
  assert.ok(html.includes("Pair"));
  assert.ok(html.includes("Full House"));
  assert.ok(!html.includes("High Card"), "only top 3 hands should appear");
  assert.ok(html.includes("Treasury Seal"));
  assert.ok(html.includes("Menagerie"));

  // Empty familiars & no vouchers
  const bare = CW.newRun("SHOWCASE-EMPTY", "arcane");
  bare.familiars = [];
  bare.vouchers = [];
  bare.seenHands = {};
  const bareHtml = CWTacticalHud.renderEndShowcase(bare);
  assert.ok(bareHtml.includes("No familiars equipped"));
  assert.ok(!bareHtml.includes("cw-showcase-vouchers"));
});

test("drawShareCardCanvas draws 960x540 parlor victory/defeat cards and downloadShareCardPNG triggers download", async () => {
  const winRun = CW.newRun("DAILY-20261121", "gossip", { stakeId: "copper", grimoireMode: true, dailyKey: "2026-11-21" });
  winRun.phase = "won";
  winRun.victory = true;
  winRun.ante = 8;
  winRun.round = 24;
  winRun.money = 47;
  winRun.familiars = ["merlin~foil", "daybreak_minnow", "aurelia_of_the_eclipse"];
  winRun.vouchers = ["deep_pockets"];
  winRun.stats.roundsWon = 22;
  winRun.stats.handsPlayed = 48;
  winRun.stats.bestHand = "Flush";
  winRun.stats.bestScore = 18420;

  const canvas = createMockCanvas();
  const res = CWTacticalHud.drawShareCardCanvas(canvas, winRun);
  assert.ok(res && res.ok);
  assert.equal(canvas.width, 960);
  assert.equal(canvas.height, 540);
  assert.equal(res.outcome, "VICTORY");
  assert.equal(res.pips, "✦✦✦✦✦✦✦✦");

  const allText = canvas._texts.map(t => t.text).join(" | ");
  assert.ok(allText.includes("CARD WIZARD"));
  assert.ok(allText.includes("VICTORY"));
  assert.ok(allText.includes("Court Gossip"));
  assert.ok(allText.includes("Copper"));
  assert.ok(allText.includes("✦✦✦✦✦✦✦✦"));
  assert.ok(allText.includes("18,420"));
  assert.ok(allText.includes("Flush"));
  assert.ok(allText.includes("Merlin · Foil"));
  assert.ok(allText.includes("Aurelia of the Eclipse"));
  assert.ok(allText.includes("DAILY-20261121"));
  assert.ok(allText.includes("Daily 2026-11-21"));
  assert.ok(allText.includes("Grimoire"));

  // Defeat card verification
  const loseRun = CW.newRun("LOSS-42", "arcane");
  loseRun.phase = "lost";
  loseRun.victory = false;
  loseRun.ante = 5;
  loseRun.round = 13;
  loseRun.familiars = [];
  const loseCanvas = createMockCanvas();
  const loseRes = CWTacticalHud.drawShareCardCanvas(loseCanvas, loseRun);
  assert.equal(loseRes.outcome, "DEFEAT");
  assert.equal(loseRes.pips, "✦✦✦✦✕✧✧✧");
  assert.ok(loseCanvas._texts.some(t => t.text === "DEFEAT"));
  assert.ok(loseCanvas._texts.some(t => t.text === "No familiars equipped"));

  // downloadShareCardPNG triggers <a download="card-wizard-DAILY-20261121.png"> via toDataURL fallback
  const { doc } = createMockDOM();
  let clickedLink = null;
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const el = origCreate(tag);
    if (tag === "a") clickedLink = el;
    return el;
  };
  const dlCanvas = createMockCanvas();
  const dlResult = await CWTacticalHud.downloadShareCardPNG(winRun, { canvas: dlCanvas, document: doc });
  assert.equal(dlResult.ok, true);
  assert.equal(dlResult.filename, "card-wizard-DAILY-20261121.png");
  assert.ok(clickedLink);
  assert.equal(clickedLink.download, "card-wizard-DAILY-20261121.png");
  assert.equal(clickedLink.href, "data:image/png;base64,MOCKPNG");
  assert.equal(clickedLink.clicked, true);
});

test("prepared verdict PNG shares during the tap, keeps cancellations quiet, and supports downloading", async () => {
  const run = CW.newRun("SHARE/1");
  const canvas = createMockCanvas();
  const png = new Blob(["card image"], { type: "image/png" });
  let encodeCount = 0;
  canvas.toBlob = (done, type) => {
    assert.equal(type, "image/png");
    encodeCount++;
    queueMicrotask(() => done(png));
  };
  const card = await CWTacticalHud.prepareShareCardPNG(run, { canvas });
  // File was added to Node globals after browsers already supported it.
  card.file ??= new (require("node:buffer").File)([card.blob], card.filename, { type: "image/png" });
  assert.equal(card.file.name, "card-wizard-SHARE-1.png");
  assert.equal(card.file.type, "image/png");
  assert.equal(card.file.size, png.size);
  assert.deepEqual([canvas.width, canvas.height], [960, 540]);

  const { doc } = createMockDOM();
  const originalCreate = doc.createElement.bind(doc);
  const downloads = [];
  doc.createElement = tag => {
    const el = originalCreate(tag);
    if (tag === "a") downloads.push(el);
    return el;
  };
  let nativeCalls = 0;
  const navigator = {
    canShare: ({ files }) => files[0] === card.file,
    share: ({ files }) => {
      assert.equal(files[0], card.file);
      nativeCalls++;
      return Promise.resolve();
    }
  };
  const shared = CWTacticalHud.sharePreparedShareCardPNG(card, { navigator, document: doc });
  assert.equal(nativeCalls, 1, "the native share call precedes any asynchronous work");
  assert.equal(await shared, "shared");

  navigator.share = async () => { throw new DOMException("Dismissed", "AbortError"); };
  assert.equal(await CWTacticalHud.sharePreparedShareCardPNG(card, { navigator, document: doc }), "cancelled");
  navigator.share = async () => { throw new DOMException("Unavailable", "NotAllowedError"); };
  assert.equal(await CWTacticalHud.sharePreparedShareCardPNG(card, { navigator, document: doc }), "share-failed");
  assert.equal(downloads.length, 0);

  assert.equal(await CWTacticalHud.sharePreparedShareCardPNG(card, { navigator, document: doc, downloadOnly: true }), "downloaded");
  assert.equal(downloads[0].download, card.filename);
  assert.equal(downloads[0].clicked, true);
  navigator.canShare = () => false;
  assert.equal(await CWTacticalHud.sharePreparedShareCardPNG(card, { navigator, document: doc }), "downloaded");
  assert.equal(downloads.length, 2);
  assert.equal(encodeCount, 1);
});

test("tactical-hud.css is non-blocking on roost badges and respects reduced motion", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "tactical-hud.css"), "utf8");
  assert.ok(css.includes(".cw-roost-badge"));
  assert.ok(css.includes("pointer-events: none"));
  assert.ok(css.includes(".ledger-xmult"));
  assert.ok(css.includes("prefers-reduced-motion: reduce"));
  assert.ok(css.includes("body.still"));
});

test("edge cases: perishable/loop lintRoost, companion-slots decorateRoost, boss mult penalty ledger, wheel straight + wild flush outs, and toBlob PNG export", async () => {
  // Blueprint <-> Brainstorm copy loop + expired perishable target
  const loopRun = startPlayRun("EDGE-LOOP");
  loopRun.familiars = ["mirror_grebe", "second_shadow"];
  const loopRep = CWTacticalHud.lintRoost(loopRun);
  assert.equal(loopRep.links.length, 2);
  assert.equal(loopRep.links[0].active, false);
  assert.equal(loopRep.links[0].reason, "Copy loop");
  assert.equal(loopRep.links[1].active, false);
  assert.equal(loopRep.links[1].reason, "Copy loop");

  const perishRun = startPlayRun("EDGE-PERISH");
  perishRun.familiars = ["mirror_grebe", "merlin~~perishable"];
  perishRun.jokerMemory.merlin = { age: 5 };
  const perishRep = CWTacticalHud.lintRoost(perishRun);
  assert.equal(perishRep.links[0].active, false);
  assert.equal(perishRep.links[0].reason, "Target disabled");

  // decorateRoost on panels.js .companion-slots markup (data-companion)
  const { doc } = createMockDOM();
  const rail = doc.createElement("div");
  const c0 = doc.createElement("button");
  c0.setAttribute("data-companion", "0");
  const c1 = doc.createElement("button");
  c1.setAttribute("data-companion", "1");
  rail.append(c0, c1);
  const hcRun = CW.newRun("EDGE-RAIL", "arcane");
  hcRun.blind = 2;
  hcRun.bossId = "hollow_crown";
  hcRun.familiars = ["daybreak_minnow", "merlin"];
  CWTacticalHud.decorateRoost(rail, hcRun);
  assert.ok(c0.querySelector(".cw-roost-badge").className.includes("is-silence"));
  assert.ok(c1.querySelector(".cw-roost-badge").className.includes("is-order"));

  // Boss scoring penalty step (The Twilight Prism: keeps 65% of total Mult)
  const bossRun = CW.newRun("EDGE-BOSS", "arcane");
  bossRun.blind = 2;
  bossRun.bossId = "twilight_prism";
  bossRun.familiars = ["merlin"];
  CW.startBlind(bossRun);
  const bHand = setHand(bossRun, [
    { id: "t1", suit: "S", rank: 14 },
    { id: "t2", suit: "H", rank: 14 }
  ]);
  CW.play(bossRun, [bHand[0].id, bHand[1].id]);
  const bSum = CWTacticalHud.summarizeSteps(JSON.parse(JSON.stringify(bossRun.lastScore)));
  const bossStep = bSum.steps.find(s => s.kind === "boss");
  assert.ok(bossStep, "should classify Twilight Prism penalty as boss step");
  assert.ok(bossStep.xmult > 0 && bossStep.xmult < 1);

  // Wheel open-ended straight (2-3-4-5 needs 6 or A) + Wild card in selection completing 4-card Flush draw
  const wRun = startPlayRun("EDGE-WHEEL");
  wRun.hand = [
    { id: "w2", suit: "H", rank: 2 },
    { id: "w3", suit: "H", rank: 3 },
    { id: "w4", suit: "H", rank: 4 },
    { id: "w5", suit: "C", rank: 5, enhancement: "wild" }
  ];
  wRun.draw = [
    { id: "da", suit: "S", rank: 14 },
    { id: "d6", suit: "D", rank: 6 },
    { id: "dh", suit: "H", rank: 9 },
    { id: "dw", suit: "C", rank: 10, enhancement: "wild" }
  ];
  const wOdds = CWDeckMatrix.computeOdds(wRun, ["w2", "w3", "w4", "w5"]);
  const flushOut = wOdds.outs.find(o => o.kind === "flush");
  const strOut = wOdds.outs.find(o => o.kind === "straight");
  assert.ok(flushOut);
  assert.equal(flushOut.suit, "H");
  assert.equal(flushOut.outs, 2); // 9H + 10C wild
  assert.ok(strOut);
  assert.equal(strOut.drawType, "open-ended");
  assert.deepEqual(strOut.neededRanks, [6, 14]);
  assert.equal(strOut.outs, 2); // AS + 6D

  // downloadShareCardPNG prefers canvas.toBlob when available
  const origURL = globalThis.URL;
  let revoked = "";
  const blobCanvas = createMockCanvas();
  blobCanvas.toBlob = cb => cb({ size: 128, type: "image/png" });
  try {
    globalThis.URL = {
      createObjectURL: () => "blob:mock-card-wizard",
      revokeObjectURL: url => { revoked = url; }
    };
    const { doc: dlDoc } = createMockDOM();
    let link = null;
    const origEl = dlDoc.createElement.bind(dlDoc);
    dlDoc.createElement = tag => {
      const el = origEl(tag);
      if (tag === "a") link = el;
      return el;
    };
    const out = await CWTacticalHud.downloadShareCardPNG(
      { seed: "SEED/99", phase: "won", victory: true, ante: 10, round: 30, familiars: ["merlin"] },
      { canvas: blobCanvas, document: dlDoc }
    );
    assert.equal(out.ok, true);
    assert.equal(out.filename, "card-wizard-SEED-99.png");
    assert.equal(link.href, "blob:mock-card-wizard");
    assert.equal(link.clicked, true);
  } finally {
    globalThis.URL = origURL;
  }
  assert.equal(typeof revoked, "string");
});
