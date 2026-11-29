const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const rootDir = path.join(__dirname, "..");
const content = require("../content.js");
const market = require("../market.js");
const game = require("../engine.js");

const ids = Object.fromEntries(Object.values(content.familiars).map(f => [f.joker, f.id]));

function setup(...jokers) {
  const s = game.newRun("FAMILIAR-FX-SEED");
  s.familiars = jokers.map(j => ids[j] || j);
  return s;
}

function deal(s, faces) {
  const rankMap = { A: 14, K: 13, Q: 12, J: 11 };
  s.hand = faces.split(" ").map((face, i) => {
    const rank = rankMap[face.slice(0, -1)] || Number(face.slice(0, -1));
    const suit = face.at(-1);
    const found = s.deck.find(card => card.rank === rank && card.suit === suit && !s.hand?.includes(card));
    if (found) return found;
    const card = { id: "tcard_" + i + "_" + s.nextId++, rank, suit };
    s.deck.push(card);
    return card;
  });
  const inHand = new Set(s.hand.map(c => c.id));
  s.draw = s.deck.filter(c => !inHand.has(c.id));
  return s.hand.map(c => c.id);
}

function round(...jokers) {
  const s = setup(...jokers);
  game.startBlind(s);
  s.target = 1e9;
  game.drainFamiliarEvents(s);
  return s;
}

function createSvgDomHarness() {
  const timers = new Map();
  let nextTimer = 1;

  class StubNode {
    constructor(tag, ns = null) {
      this.tagName = tag;
      this.namespaceURI = ns;
      this.attributes = new Map();
      this.children = [];
      this.parentNode = null;
      this.innerHTML = "";
      this.animations = [];
    }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
    }
    getAttribute(name) {
      return this.attributes.has(name) ? this.attributes.get(name) : null;
    }
    append(...nodes) {
      for (const node of nodes) {
        node.parentNode = this;
        this.children.push(node);
      }
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
    animate(frames, opts) {
      const anim = {
        frames,
        opts,
        cancelled: false,
        cancel() { this.cancelled = true; }
      };
      this.animations.push(anim);
      return anim;
    }
    getAnimations({ subtree } = {}) {
      const list = [...this.animations];
      if (subtree) {
        for (const child of this.children) list.push(...child.getAnimations({ subtree: true }));
      }
      return list;
    }
  }

  const body = new StubNode("body");
  const document = {
    body,
    querySelector() { return null; },
    createElementNS(ns, tag) { return new StubNode(tag, ns); }
  };

  const sandbox = {
    window: null,
    document,
    CW: game,
    Math,
    Number,
    String,
    Boolean,
    Object,
    Array,
    Map,
    Set,
    setTimeout(fn, ms) {
      const id = nextTimer++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    }
  };
  sandbox.window = sandbox;
  sandbox.window.matchMedia = () => ({ matches: false });
  vm.createContext(sandbox);

  const fxFiles = [
    "familiar-frames.js",
    "familiar-score-fx.js",
    "familiar-magic-fx.js",
    "familiar-retrigger-fx.js",
    "familiar-discard-fx.js",
    "familiar-kicker-fx.js",
    "familiar-grove-fx.js",
    "familiar-market-fx.js",
    "familiar-workshop-fx.js"
  ];
  for (const file of fxFiles) {
    const src = fs.readFileSync(path.join(rootDir, file), "utf8");
    vm.runInContext(src, sandbox, { filename: file });
  }

  return {
    fx: sandbox.window.CWFamiliarScoreFX,
    frames: sandbox.window.CWFamiliarFrames,
    body,
    timers
  };
}

function makeAnchors() {
  const box = (x, y, w = 64, h = 90) => ({ x, y, w, h });
  return {
    source: box(160, 90),
    neighbor: box(235, 90),
    card: box(320, 360),
    cards: [box(200, 360), box(270, 360), box(340, 360), box(410, 360), box(480, 360)],
    chips: box(90, 240, 80, 32),
    mult: box(190, 240, 80, 32),
    money: box(110, 330, 48, 32),
    consumable: box(680, 90),
    handSlot: box(520, 420),
    deck: box(760, 380)
  };
}

function assertSceneDraws(harness, familiarId, fact, label = familiarId) {
  const anchors = makeAnchors();
  for (const reducedMotion of [false, true]) {
    harness.fx.clear();
    const ok = harness.fx.play(familiarId, { ...anchors, facts: fact, reducedMotion });
    assert.equal(ok, true, `${label} should draw in reducedMotion=${reducedMotion}`);
    const layer = harness.body.children.find(n => n.getAttribute("class") === "familiar-proc-layer");
    assert.ok(layer, `${label} should attach .familiar-proc-layer`);
    const group = layer.children.find(n => n.getAttribute("data-familiar-proc") === familiarId);
    assert.ok(group, `${label} should create proc group for ${familiarId}`);
    assert.ok(group.children.length > 0, `${label} should render > 0 SVG elements in reducedMotion=${reducedMotion}`);
    const animations = group.getAnimations({ subtree: true });
    if (reducedMotion) {
      assert.equal(group.children.length, 1, `${label} should render a single static sprite in reducedMotion`);
      assert.equal(animations.length, 0, `${label} should schedule 0 animations in reducedMotion`);
    } else {
      assert.ok(animations.length > 0, `${label} should schedule WAAPI animations when animated`);
    }
    harness.fx.clear();
    assert.equal(harness.timers.size, 0, `${label} clear() should cancel active cleanup timers`);
  }
}

test("CW.resolvedOwner resolves Blueprint, Brainstorm, cycles, non-copyables, and boss-silenced slots", () => {
  const s = round("Blueprint", "Joker", "Brainstorm");
  assert.equal(game.resolvedOwner(s, ids.Blueprint), ids.Joker);
  assert.equal(game.resolvedOwner(s, ids.Joker), ids.Joker);
  assert.equal(game.resolvedOwner(s, ids.Brainstorm), ids.Joker, "Brainstorm chains through Blueprint to Joker");

  // Cycle between Blueprint (slot 0) and Brainstorm (slot 1) safely terminates with null.
  s.familiars = [ids.Blueprint, ids.Brainstorm];
  assert.equal(game.resolvedOwner(s, ids.Blueprint), null);
  assert.equal(game.resolvedOwner(s, ids.Brainstorm), null);

  // Non-copyable familiar cannot be copied by Blueprint.
  s.familiars = [ids.Blueprint, ids["Four Fingers"]];
  assert.equal(game.resolvedOwner(s, ids.Blueprint), null);
  assert.equal(game.resolvedOwner(s, ids["Four Fingers"]), ids["Four Fingers"]);

  // Boss-silenced leftmost slot resolves to null.
  s.blind = 2;
  s.bossId = "hollow_crown";
  s.familiars = [ids.Joker, ids.Blueprint];
  assert.equal(game.resolvedOwner(s, ids.Joker), null);
});

test("preview() stays pure, leaks no familiarEvents onto live run, and preserves saved JSON shape", () => {
  const s = round("DNA", "Hologram", "Hiker", "Four Fingers", "Pareidolia", "Smiley Face", "Space Joker", "Oops! All 6s", "Oops! All 6s");
  const hand = deal(s, "2S 3S 4S 5S 9H");
  const before = JSON.stringify(s);
  const view = game.preview(s, [hand[0]]);
  assert.equal(JSON.stringify(s), before, "preview() must never mutate live run state");
  assert.deepEqual(game.drainFamiliarEvents(s), [], "preview() must never enqueue transient events on live run");
  assert.equal(view.baseChips, 5);
  assert.equal(view.baseMult, 1);

  const result = game.play(s, [hand[0]]);
  const events = game.drainFamiliarEvents(s);
  assert.ok(events.length > 0, "real play() emits transient familiar events");
  const serialized = JSON.parse(JSON.stringify(s));
  assert.equal(serialized.familiarEvents, undefined, "transient events are never serialized into saved run JSON");
  assert.ok(result.steps.some(step => step.fact?.cloned), "DNA emits cloned step fact during play()");
});

test("engine.js emits structured growth, cardAdded/cloned, levelUp, tally, freeReroll, discard, debt, and passiveRule facts", () => {
  // 1. blindStart: Ceremonial Dagger (growth + victimId), Marble Joker (cardAdded stone),
  //    Certificate (firstDraw cardAdded seal), Drunkard (extraDiscards), Hologram (growth on cardAdded),
  //    and Madness (growth xmult on Small Blind).
  {
    const s = setup("Ceremonial Dagger", "Egg", "Marble Joker", "Certificate", "Drunkard", "Hologram");
    s.blind = 0;
    game.startBlind(s);
    const evs = game.drainFamiliarEvents(s);
    const dagger = evs.find(e => e.familiarId === ids["Ceremonial Dagger"] && e.growth);
    assert.ok(dagger && dagger.event === "blindStart" && dagger.growth.stat === "mult" && dagger.growth.after > 0 && dagger.victimId === ids.Egg);
    const marble = evs.find(e => e.familiarId === ids["Marble Joker"] && e.cardAdded);
    assert.ok(marble && marble.event === "blindStart" && marble.cardAdded.enhancement === "stone");
    const cert = evs.find(e => e.familiarId === ids.Certificate && e.cardAdded);
    assert.ok(cert && cert.event === "firstDraw" && cert.cardAdded.seal);
    const drunk = evs.find(e => e.familiarId === ids.Drunkard && e.event === "blindStart");
    assert.ok(drunk && drunk.extraDiscards === 1);
    const holo = evs.filter(e => e.familiarId === ids.Hologram && e.growth);
    assert.ok(holo.length >= 2 && holo[0].growth.stat === "xmult" && holo[0].growth.after > holo[0].growth.before);

    const m = setup("Madness", "Joker");
    m.blind = 0;
    game.startBlind(m);
    const mEvs = game.drainFamiliarEvents(m);
    const madness = mEvs.find(e => e.familiarId === ids.Madness && e.growth);
    assert.ok(madness && madness.growth.stat === "xmult" && madness.growth.before === 1 && madness.growth.after === 1.5);
  }

  // 2. discard: Hit the Road (growth + charge xmult), Burnt Joker (levelUp), Mail-In Rebate (money),
  //    Faceless Joker (money), Castle (growth chips), Yorick (growth xmult on 23rd card), Drunkard (discard pulse).
  {
    const s = round("Hit the Road", "Burnt Joker", "Mail-In Rebate", "Faceless Joker", "Castle", "Yorick", "Drunkard");
    s.jokerTargets.rank = 11;
    s.jokerTargets.castle = "S";
    s.jokerMemory[ids.Yorick] = { discarded: 21 };
    const hand = deal(s, "JS QS KS 2S 4H");
    game.discard(s, hand.slice(0, 3));
    const evs = game.drainFamiliarEvents(s);
    const htr = evs.find(e => e.familiarId === ids["Hit the Road"] && e.growth);
    assert.ok(htr && htr.growth.stat === "xmult" && htr.growth.before === 1 && htr.growth.after === 1.5 && htr.charge?.after === 1.5);
    const burnt = evs.find(e => e.familiarId === ids["Burnt Joker"] && e.levelUp);
    assert.ok(burnt && burnt.event === "discard" && burnt.levelUp.after === burnt.levelUp.before + 1);
    const rebate = evs.find(e => e.familiarId === ids["Mail-In Rebate"] && e.money === 5);
    assert.ok(rebate);
    const faceless = evs.find(e => e.familiarId === ids["Faceless Joker"] && e.money === 5);
    assert.ok(faceless);
    const castle = evs.find(e => e.familiarId === ids.Castle && e.growth);
    assert.ok(castle && castle.growth.stat === "chips" && castle.growth.after === 9);
    const yorick = evs.find(e => e.familiarId === ids.Yorick && e.growth);
    assert.ok(yorick && yorick.growth.stat === "xmult" && yorick.growth.before === 1 && yorick.growth.after === 2);
    const drunk = evs.find(e => e.familiarId === ids.Drunkard && e.event === "discard");
    assert.ok(drunk && drunk.extraDiscards === 1);
  }

  // 3. Trading Card + Canio + Glass Joker destruction on discard.
  {
    const s = round("Trading Card", "Canio", "Glass Joker");
    const hand = deal(s, "KS 5H 6C");
    s.hand[0].enhancement = "glass";
    game.discard(s, [hand[0]]);
    const evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids["Trading Card"] && e.money === 3));
    assert.ok(evs.some(e => e.familiarId === ids.Canio && e.growth?.stat === "xmult" && e.growth.after === 2));
    assert.ok(evs.some(e => e.familiarId === ids["Glass Joker"] && e.growth?.stat === "xmult" && e.growth.after === 1.75));
  }

  // 4. Shop actions: Chaos the Clown (freeReroll), Flash Card (growth mult), Credit Card (debt on buy & reroll),
  //    Red Card (growth mult on packSkip), Campfire (growth xmult on sell), Constellation (growth xmult on cast).
  {
    const s = round("Chaos the Clown", "Flash Card", "Credit Card", "Red Card", "Campfire", "Constellation");
    s.rules.familiarCap = 8;
    s.target = 1;
    game.play(s, [s.hand[0].id]);
    game.cashOut(s);
    game.drainFamiliarEvents(s);

    s.money = 1;
    assert.equal(game.reroll(s), true);
    let evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids["Chaos the Clown"] && e.event === "reroll" && e.freeReroll === true));
    assert.ok(evs.some(e => e.familiarId === ids["Flash Card"] && e.event === "reroll" && e.growth?.stat === "mult" && e.growth.before === 0 && e.growth.after === 2));

    // Paid reroll pushes balance below $0 -> Credit Card debt event.
    assert.equal(game.reroll(s), true);
    evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids["Credit Card"] && e.event === "reroll" && e.debt?.borrowed > 0 && e.debt.after < 0));

    // Buy pushes balance further into debt.
    s.offers = [ids.Joker];
    assert.equal(game.buy(s, 0), true);
    evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids["Credit Card"] && e.event === "buy" && e.debt?.borrowed === 2));

    // Sell triggers Campfire growth.
    assert.equal(game.sell(s, s.familiars.indexOf(ids.Joker)), true);
    evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids.Campfire && e.event === "sell" && e.growth?.stat === "xmult" && e.growth.after === 1.25));

    // Pack skip triggers Red Card growth.
    s.pack = { id: "scroll_case", pool: "spell", choices: ["market_favor"], remaining: 1, hand: [] };
    assert.equal(game.closePack(s), true);
    evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids["Red Card"] && e.event === "packSkip" && e.growth?.stat === "mult" && e.growth.after === 3));

    // Constellation cast triggers Constellation growth.
    s.consumables = ["star_twins"];
    assert.equal(game.use(s, 0), true);
    evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids.Constellation && e.event === "cast" && e.growth?.stat === "xmult" && e.growth.after === 1.1));
  }

  // 5. Play-time growth, tally, levelUp, cloned, and passiveRule facts.
  {
    const s = round("Runner", "Square Joker", "Spare Trousers", "Wee Joker", "Vampire", "Hiker", "Space Joker", "Oops! All 6s", "Oops! All 6s");
    const hand = deal(s, "2S 2H 3C 3D");
    s.hand[0].enhancement = "bonus";
    const result = game.play(s, hand);
    const evs = game.drainFamiliarEvents(s);
    assert.ok(evs.some(e => e.familiarId === ids["Square Joker"] && e.growth?.stat === "chips" && e.growth.after === 4));
    assert.ok(evs.some(e => e.familiarId === ids["Spare Trousers"] && e.growth?.stat === "mult" && e.growth.after === 2));
    assert.ok(evs.some(e => e.familiarId === ids["Wee Joker"] && e.growth?.stat === "chips" && e.growth.after === 8));
    assert.ok(evs.some(e => e.familiarId === ids.Vampire && e.growth?.stat === "xmult" && e.growth.after === 1.1));
    assert.ok(evs.some(e => e.familiarId === ids.Hiker && e.tally?.delta === 5));
    assert.ok(evs.some(e => e.familiarId === ids["Space Joker"] && e.levelUp?.after === 2));
    assert.ok(result.steps.some(st => st.fact?.familiarId === ids.Hiker && st.fact?.tally?.delta === 5));

    const s2 = round("Runner", "Four Fingers", "Pareidolia", "Smiley Face", "Lucky Cat", "Oops! All 6s", "Oops! All 6s", "Oops! All 6s");
    const hand2 = deal(s2, "2S 3D 4C 5H");
    s2.hand[0].enhancement = "lucky";
    const res2 = game.play(s2, hand2);
    const evs2 = game.drainFamiliarEvents(s2);
    assert.ok(evs2.some(e => e.familiarId === ids.Runner && e.growth?.stat === "chips" && e.growth.after === 15));
    assert.ok(evs2.some(e => e.familiarId === ids["Four Fingers"] && e.passiveRule === "fourFingers" && e.contributors.length === 4));
    assert.ok(res2.steps.some(st => st.fact?.familiarId === ids["Four Fingers"] && st.fact?.passiveRule === "fourFingers"));
    assert.ok(evs2.some(e => e.familiarId === ids.Pareidolia && e.passiveRule === "pareidolia"));
    assert.ok(res2.steps.some(st => st.fact?.familiarId === ids.Pareidolia && st.fact?.passiveRule === "pareidolia"));
    assert.ok(evs2.some(e => e.familiarId === ids["Lucky Cat"] && e.growth?.stat === "xmult" && e.growth.after === 1.25));
  }
});

test("all 26 bespoke FX scenes and 14 archetype scenes register, expose marketEvents, and draw cleanly on real engine facts", () => {
  const h = createSvgDomHarness();

  const expectedIds = [
    // 23 bespoke rewired + 3 preserved
    "daybreak_minnow", "tin_echo", "copper_plover", "kettle_hag", "needle_crow", "amber_magpie",
    "marmalade_bat", "kiln_crawler", "dusk_undertaker", "alabaster_finch", "dustfin", "glimmer_orca",
    "moss_badger", "lattice_toad", "veil_firefly", "brass_lantern", "silken_broker", "shopbell_sprite",
    "mire_printer", "granite_tinker", "vault_maggot", "linen_sprite", "fox_in_ink",
    "royal_reader", "wayfinder", "second_shadow",
    // 14 new archetype signature scenes
    "mirror_grebe",
    "porcelain_wyrm", "vesper", "vesper_s_twin", "marble_wasp", "night_scintilla",
    "paper_king", "crown_glass", "aurelia_of_the_eclipse",
    "rook_of_glass", "the_orchard_below", "briar_lamprey", "glass_kestrel", "ravel_the_weaver"
  ];
  for (const id of expectedIds) {
    assert.equal(h.fx.hasScene(id), true, `CWFamiliarScoreFX.hasScene('${id}') should be true`);
  }
  assert.ok(h.fx.marketEvents && Array.isArray(h.fx.marketEvents.vault_maggot), "marketEvents map exposed");
  assert.ok(h.fx.marketEvents.shopbell_sprite.includes("reroll"));
  assert.ok(h.fx.marketEvents.silken_broker.includes("buy"));
  assert.ok(h.fx.marketEvents.granite_tinker.includes("blindStart"));
  assert.ok(h.fx.marketEvents.needle_crow.includes("blindStart"));

  // Helper to find a real step fact for a familiar from CW.play().
  function playFact(jokers, handText, selectCount, mutate) {
    const s = round(...jokers);
    const hand = deal(s, handText);
    if (mutate) mutate(s, hand);
    const res = game.play(s, hand.slice(0, selectCount ?? hand.length));
    const evs = game.drainFamiliarEvents(s);
    return { s, res, evs };
  }

  // 1. daybreak_minnow (Cavendish)
  {
    const { res } = playFact(["Cavendish"], "AS");
    const fact = res.steps.find(st => st.fact?.familiarId === "daybreak_minnow")?.fact;
    assert.ok(fact, "daybreak_minnow produces step fact");
    assertSceneDraws(h, "daybreak_minnow", fact);
  }
  // 2. tin_echo (Walkie Talkie)
  {
    const { res } = playFact(["Walkie Talkie"], "4S 10H");
    const fact = res.steps.find(st => st.fact?.familiarId === "tin_echo")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "tin_echo", fact);
  }
  // 3. copper_plover (Even Steven)
  {
    const { res } = playFact(["Even Steven"], "6S");
    const fact = res.steps.find(st => st.fact?.familiarId === "copper_plover")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "copper_plover", fact);
  }
  // 4. kettle_hag (Drunkard: blindStart + discard)
  {
    const s = setup("Drunkard");
    game.startBlind(s);
    const startFact = game.drainFamiliarEvents(s).find(e => e.familiarId === "kettle_hag");
    assert.ok(startFact);
    assertSceneDraws(h, "kettle_hag", startFact, "kettle_hag(blindStart)");
    game.discard(s, [s.hand[0].id]);
    const discFact = game.drainFamiliarEvents(s).find(e => e.familiarId === "kettle_hag");
    assert.ok(discFact);
    assertSceneDraws(h, "kettle_hag", discFact, "kettle_hag(discard)");
  }
  // 5. needle_crow (Ceremonial Dagger: blindStart sacrifice + hand mult)
  {
    const s = setup("Ceremonial Dagger", "Egg");
    game.startBlind(s);
    const growthFact = game.drainFamiliarEvents(s).find(e => e.familiarId === "needle_crow");
    assert.ok(growthFact);
    assertSceneDraws(h, "needle_crow", growthFact, "needle_crow(blindStart)");
    const hand = deal(s, "AS");
    const res = game.play(s, hand);
    const payFact = res.steps.find(st => st.fact?.familiarId === "needle_crow")?.fact;
    assert.ok(payFact);
    assertSceneDraws(h, "needle_crow", payFact, "needle_crow(hand)");
  }
  // 6. amber_magpie (Golden Ticket)
  {
    const { res } = playFact(["Golden Ticket"], "AS", 1, s => { s.hand[0].enhancement = "gold"; });
    const fact = res.steps.find(st => st.fact?.familiarId === "amber_magpie")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "amber_magpie", fact);
  }
  // 7. marmalade_bat (Gros Michel)
  {
    const { res } = playFact(["Gros Michel"], "AS");
    const fact = res.steps.find(st => st.fact?.familiarId === "marmalade_bat")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "marmalade_bat", fact);
  }
  // 8. kiln_crawler (Burnt Joker)
  {
    const s = round("Burnt Joker");
    const hand = deal(s, "AS AH");
    game.discard(s, hand);
    const fact = game.drainFamiliarEvents(s).find(e => e.familiarId === "kiln_crawler");
    assert.ok(fact);
    assertSceneDraws(h, "kiln_crawler", fact);
  }
  // 9. dusk_undertaker (Hit the Road: discard growth + hand xmult)
  {
    const s = round("Hit the Road");
    const hand = deal(s, "JS 4H");
    game.discard(s, [hand[0]]);
    const discFact = game.drainFamiliarEvents(s).find(e => e.familiarId === "dusk_undertaker");
    assert.ok(discFact);
    assertSceneDraws(h, "dusk_undertaker", discFact, "dusk_undertaker(discard)");
    const res = game.play(s, [s.hand[0].id]);
    const payFact = res.steps.find(st => st.fact?.familiarId === "dusk_undertaker")?.fact;
    assert.ok(payFact);
    assertSceneDraws(h, "dusk_undertaker", payFact, "dusk_undertaker(hand)");
  }
  // 10. alabaster_finch (Mail-In Rebate)
  {
    const s = round("Mail-In Rebate");
    s.jokerTargets.rank = 9;
    const hand = deal(s, "9S 4H");
    game.discard(s, [hand[0]]);
    const fact = game.drainFamiliarEvents(s).find(e => e.familiarId === "alabaster_finch");
    assert.ok(fact);
    assertSceneDraws(h, "alabaster_finch", fact);
  }
  // 11. dustfin (Hack)
  {
    const { res } = playFact(["Hack"], "3S");
    const fact = res.steps.find(st => st.fact?.familiarId === "dustfin")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "dustfin", fact);
  }
  // 12. glimmer_orca (8 Ball)
  {
    const { res } = playFact(["8 Ball", "Oops! All 6s", "Oops! All 6s"], "8S");
    const fact = res.steps.find(st => st.fact?.familiarId === "glimmer_orca" && st.fact?.created?.length)?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "glimmer_orca", fact);
  }
  // 13. moss_badger (Hiker)
  {
    const { res } = playFact(["Hiker"], "7S");
    const fact = res.steps.find(st => st.fact?.familiarId === "moss_badger" && st.fact?.tally)?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "moss_badger", fact);
  }
  // 14. lattice_toad (Four Fingers)
  {
    const { res } = playFact(["Four Fingers"], "2S 4S 7S 9S");
    const fact = res.steps.find(st => st.fact?.familiarId === "lattice_toad" && st.fact?.passiveRule === "fourFingers")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "lattice_toad", fact);
  }
  // 15. veil_firefly (Pareidolia)
  {
    const { res } = playFact(["Pareidolia", "Smiley Face"], "7S");
    const fact = res.steps.find(st => st.fact?.familiarId === "veil_firefly" && st.fact?.passiveRule === "pareidolia")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "veil_firefly", fact);
  }
  // 16. brass_lantern (Vagabond)
  {
    const { res } = playFact(["Vagabond"], "AS", 1, s => { s.money = 3; });
    const fact = res.steps.find(st => st.fact?.familiarId === "brass_lantern" && st.fact?.created?.length)?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "brass_lantern", fact);
  }
  // 17. silken_broker (Credit Card)
  {
    const s = round("Credit Card");
    s.target = 1;
    game.play(s, [s.hand[0].id]);
    game.cashOut(s);
    game.drainFamiliarEvents(s);
    s.money = 0;
    s.offers = [ids.Joker];
    game.buy(s, 0);
    const fact = game.drainFamiliarEvents(s).find(e => e.familiarId === "silken_broker");
    assert.ok(fact);
    assertSceneDraws(h, "silken_broker", fact);
  }
  // 18. shopbell_sprite (Chaos the Clown)
  {
    const s = round("Chaos the Clown");
    s.target = 1;
    game.play(s, [s.hand[0].id]);
    game.cashOut(s);
    game.drainFamiliarEvents(s);
    game.reroll(s);
    const fact = game.drainFamiliarEvents(s).find(e => e.familiarId === "shopbell_sprite");
    assert.ok(fact);
    assertSceneDraws(h, "shopbell_sprite", fact);
  }
  // 19. mire_printer (DNA)
  {
    const { res } = playFact(["DNA"], "AS 5H", 1);
    const fact = res.steps.find(st => st.fact?.familiarId === "mire_printer")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "mire_printer", fact);
  }
  // 20. granite_tinker (Marble Joker)
  {
    const s = setup("Marble Joker");
    game.startBlind(s);
    const fact = game.drainFamiliarEvents(s).find(e => e.familiarId === "granite_tinker");
    assert.ok(fact);
    assertSceneDraws(h, "granite_tinker", fact);
  }
  // 21. vault_maggot (Flash Card: reroll growth + hand mult)
  {
    const s = round("Flash Card");
    s.target = 1;
    game.play(s, [s.hand[0].id]);
    game.cashOut(s);
    game.drainFamiliarEvents(s);
    s.money = 20;
    game.reroll(s);
    const growthFact = game.drainFamiliarEvents(s).find(e => e.familiarId === "vault_maggot");
    assert.ok(growthFact);
    assertSceneDraws(h, "vault_maggot", growthFact, "vault_maggot(reroll)");
    game.leaveShop(s);
    game.startBlind(s);
    const hand = deal(s, "AS");
    const res = game.play(s, hand);
    const payFact = res.steps.find(st => st.fact?.familiarId === "vault_maggot")?.fact;
    assert.ok(payFact);
    assertSceneDraws(h, "vault_maggot", payFact, "vault_maggot(hand)");
  }
  // 22. linen_sprite (Smiley Face)
  {
    const { res } = playFact(["Smiley Face"], "QS");
    const fact = res.steps.find(st => st.fact?.familiarId === "linen_sprite")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "linen_sprite", fact);
  }
  // 23. fox_in_ink (Misprint)
  {
    let fact = null;
    for (let i = 0; i < 10 && !fact; i++) {
      const s = game.newRun("FOX-SEED-" + i);
      s.familiars = ["fox_in_ink"];
      game.startBlind(s);
      const hand = deal(s, "AS");
      const res = game.play(s, hand);
      fact = res.steps.find(st => st.fact?.familiarId === "fox_in_ink" && st.fact?.mult > 0)?.fact;
    }
    assert.ok(fact);
    assertSceneDraws(h, "fox_in_ink", fact);
  }
  // 24. royal_reader (Shoot the Moon)
  {
    const { res } = playFact(["Shoot the Moon"], "2S QH", 1);
    const fact = res.steps.find(st => st.fact?.familiarId === "royal_reader")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "royal_reader", fact);
  }
  // 25. wayfinder (Shortcut)
  {
    const { res } = playFact(["Shortcut"], "2S 4H 6C 7D 9S");
    const fact = res.steps.find(st => st.fact?.familiarId === "wayfinder")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "wayfinder", fact);
  }
  // 26. second_shadow (Brainstorm: both hand and scoredCard copies)
  {
    const { res } = playFact(["Joker", "Brainstorm"], "AS");
    const handFact = res.steps.find(st => st.fact?.familiarId === "second_shadow")?.fact;
    assert.ok(handFact);
    assertSceneDraws(h, "second_shadow", handFact, "second_shadow(hand)");
    const { res: res2 } = playFact(["Smiley Face", "Brainstorm"], "KS");
    const cardFact = res2.steps.find(st => st.fact?.familiarId === "second_shadow")?.fact;
    assert.ok(cardFact);
    assertSceneDraws(h, "second_shadow", cardFact, "second_shadow(scoredCard)");
  }

  // 27. Archetype: mirror_grebe (Blueprint)
  {
    const { res } = playFact(["Blueprint", "Joker"], "AS");
    const fact = res.steps.find(st => st.fact?.familiarId === "mirror_grebe")?.fact;
    assert.ok(fact);
    assertSceneDraws(h, "mirror_grebe", fact);
  }
  // 28-32. Archetype: Retrigger family
  {
    for (const [joker, id, handText, selCount, mutate] of [
      ["Hanging Chad", "porcelain_wyrm", "AS", 1, null],
      ["Dusk", "vesper", "AS", 1, s => { s.hands = 1; }],
      ["Sock and Buskin", "vesper_s_twin", "KS", 1, null],
      ["Seltzer", "marble_wasp", "AS", 1, null],
      ["Mime", "night_scintilla", "2S 5H", 1, null]
    ]) {
      const { res } = playFact([joker], handText, selCount, mutate);
      const fact = res.steps.find(st => st.fact?.familiarId === id && st.fact?.retriggers > 0)?.fact;
      assert.ok(fact, `${id} produces retrigger step fact`);
      assertSceneDraws(h, id, fact);
    }
  }
  // 33-35. Archetype: Royal held/scored family
  {
    for (const [joker, id, handText, selCount] of [
      ["Baron", "paper_king", "2S KH", 1],
      ["Photograph", "crown_glass", "JS", 1],
      ["Triboulet", "aurelia_of_the_eclipse", "KS", 1]
    ]) {
      const { res } = playFact([joker], handText, selCount);
      const fact = res.steps.find(st => st.fact?.familiarId === id && st.fact?.xmult > 1)?.fact;
      assert.ok(fact, `${id} produces royal xmult step fact`);
      assertSceneDraws(h, id, fact);
    }
  }
  // 36-40. Archetype: Shatter/Absorb growth family (both growth surge and hand payoff)
  {
    // rook_of_glass (Glass Joker) + the_orchard_below (Canio)
    const s = round("Trading Card", "Glass Joker", "Canio");
    const hand = deal(s, "KS 5H");
    s.hand[0].enhancement = "glass";
    game.discard(s, [hand[0]]);
    const evs = game.drainFamiliarEvents(s);
    assertSceneDraws(h, "rook_of_glass", evs.find(e => e.familiarId === "rook_of_glass" && e.growth), "rook_of_glass(growth)");
    assertSceneDraws(h, "the_orchard_below", evs.find(e => e.familiarId === "the_orchard_below" && e.growth), "the_orchard_below(growth)");
    const payRes = game.play(s, [s.hand[0].id]);
    assertSceneDraws(h, "rook_of_glass", payRes.steps.find(st => st.fact?.familiarId === "rook_of_glass")?.fact, "rook_of_glass(hand)");
    assertSceneDraws(h, "the_orchard_below", payRes.steps.find(st => st.fact?.familiarId === "the_orchard_below")?.fact, "the_orchard_below(hand)");

    // briar_lamprey (Vampire)
    const { res: vRes, evs: vEvs } = playFact(["Vampire"], "AS", 1, run => { run.hand[0].enhancement = "bonus"; });
    assertSceneDraws(h, "briar_lamprey", vEvs.find(e => e.familiarId === "briar_lamprey" && e.growth), "briar_lamprey(growth)");
    assertSceneDraws(h, "briar_lamprey", vRes.steps.find(st => st.fact?.familiarId === "briar_lamprey" && st.fact?.xmult > 1)?.fact, "briar_lamprey(hand)");

    // glass_kestrel (Hologram)
    const { res: hRes, evs: hEvs } = playFact(["DNA", "Hologram"], "AS 5H", 1);
    assertSceneDraws(h, "glass_kestrel", hEvs.find(e => e.familiarId === "glass_kestrel" && e.growth), "glass_kestrel(growth)");
    assertSceneDraws(h, "glass_kestrel", hRes.steps.find(st => st.fact?.familiarId === "glass_kestrel" && st.fact?.xmult > 1)?.fact, "glass_kestrel(hand)");

    // ravel_the_weaver (Yorick)
    const y = round("Yorick");
    y.jokerMemory.ravel_the_weaver = { discarded: 22 };
    game.discard(y, [y.hand[0].id]);
    const yGrowth = game.drainFamiliarEvents(y).find(e => e.familiarId === "ravel_the_weaver" && e.growth);
    assertSceneDraws(h, "ravel_the_weaver", yGrowth, "ravel_the_weaver(growth)");
    const yRes = game.play(y, [y.hand[0].id]);
    assertSceneDraws(h, "ravel_the_weaver", yRes.steps.find(st => st.fact?.familiarId === "ravel_the_weaver" && st.fact?.xmult > 1)?.fact, "ravel_the_weaver(hand)");
  }
});

test("familiar-frames.js renders updated live charge gauges and preserves tarot ornaments", () => {
  const h = createSvgDomHarness();

  // Place Ceremonial Dagger last so it doesn't sacrifice a neighbor on startBlind.
  const s = round("Flash Card", "Hit the Road", "Burnt Joker", "Drunkard", "Chaos the Clown", "DNA", "Marble Joker", "Ceremonial Dagger");
  s.jokerMemory.vault_maggot = { bonus: 6 }; // 3 lit notches (+2 each)
  s.jokerMemory.dusk_undertaker = { bonus: 1.5 }; // x2.5 -> 3 lit niches (x0.5 each)
  s.jokerMemory.needle_crow = { bonus: 12 }; // 3 lit stitch marks (+4 each)

  const flashItem = game.ownedItem(s, "familiars", 0);
  const flashTarot = h.frames.tarotOrnament(flashItem);
  assert.ok(flashTarot.includes("familiar-tarot-corners"), "tarotOrnament keeps tarot corners");
  assert.ok(flashTarot.includes("familiar-tarot-proc-details"), "tarotOrnament keeps proc details group");
  assert.equal((flashTarot.match(/frame-progress-mark lit/g) || []).length, 3, "vault_maggot lights 3 marks at +6 Mult");

  const duskItem = game.ownedItem(s, "familiars", 1);
  const duskTrim = h.frames.trim(duskItem, true);
  assert.equal((duskTrim.match(/#ffb66c/g) || []).length, 3, "dusk_undertaker lights 3 niches at x2.5 Mult");

  // Burnt Joker armed before first discard, spent after first discard
  const kilnArmed = h.frames.trim(game.ownedItem(s, "familiars", 2), true);
  assert.ok(kilnArmed.includes("#ff9b55"), "kiln_crawler shows lit embers before first discard");
  game.discard(s, [s.hand[0].id]);
  const kilnSpent = h.frames.trim(game.ownedItem(s, "familiars", 2), true);
  assert.ok(!kilnSpent.includes("#ff9b55"), "kiln_crawler dims embers after first discard");

  // Drunkard shows steam while discards remain
  const kettleTrim = h.frames.trim(game.ownedItem(s, "familiars", 3), true);
  assert.ok(kettleTrim.includes("frame-steam"), "kettle_hag shows live steam while discards remain");

  // Chaos the Clown shows free reroll gleam
  const bellTrim = h.frames.trim(game.ownedItem(s, "familiars", 4), true);
  assert.ok(bellTrim.includes("frame-progress-mark lit"), "shopbell_sprite lights chime when free reroll is ready");

  // DNA shows armed clone bar before first hand
  const dnaTrim = h.frames.trim(game.ownedItem(s, "familiars", 5), true);
  assert.ok(dnaTrim.includes("frame-progress-mark lit"), "mire_printer lights ink bar before first hand");

  // Marble Joker lights stone chisel mark for its added Stone card
  const graniteTrim = h.frames.trim(game.ownedItem(s, "familiars", 6), true);
  assert.equal((graniteTrim.match(/frame-progress-mark lit/g) || []).length, 1, "granite_tinker lights 1 notch for 1 Stone card");

  // Ceremonial Dagger lights crimson stitch notches for banked Mult
  const crowItem = game.ownedItem(s, "familiars", 7);
  const crowTrim = h.frames.trim(crowItem, true);
  assert.equal((crowTrim.match(/frame-progress-mark lit/g) || []).length, 3, "needle_crow lights 3 stitches at +12 Mult");
});

test("sound.js synthesizes new archetype cues cleanly without touching music scenes", () => {
  const soundSource = fs.readFileSync(path.join(rootDir, "sound.js"), "utf8");
  assert.equal(soundSource.includes("shop.mp3"), false, "sound.js must never reference shop.mp3");

  const oscillators = [];
  function makeParam(initial = 0) {
    return {
      value: initial,
      setValueAtTime() {},
      exponentialRampToValueAtTime() {},
      setTargetAtTime() {},
      cancelScheduledValues() {}
    };
  }
  class FakeAudioContext {
    constructor() { this.state = "running"; this.currentTime = 1; this.sampleRate = 44100; this.destination = { connect() {} }; }
    createGain() { return { gain: makeParam(1), connect() {}, disconnect() {} }; }
    createDelay() { return { delayTime: makeParam(0), connect() {}, disconnect() {} }; }
    createBiquadFilter() { return { type: "bandpass", frequency: makeParam(1000), Q: makeParam(1), connect() {}, disconnect() {} }; }
    createBuffer(_, len) { return { getChannelData: () => new Float32Array(len) }; }
    createOscillator() {
      const osc = { type: "sine", frequency: makeParam(440), connect() {}, disconnect() {}, start() {}, stop() {} };
      oscillators.push(osc);
      return osc;
    }
    createBufferSource() { return { buffer: null, connect() {}, disconnect() {}, start() {}, stop() {} }; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
  }
  const sandbox = {
    window: { AudioContext: FakeAudioContext, addEventListener() {} },
    document: { hidden: false, addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    Math, Number, String, Boolean, Object, Map, Set, Promise
  };
  vm.createContext(sandbox);
  vm.runInContext(soundSource, sandbox, { filename: "sound.js" });
  const sound = sandbox.window.CWSound;
  sound.unlock();

  for (const cue of [
    "proc-mirror_grebe", "proc-retrigger", "proc-royal", "proc-growth",
    "proc-porcelain_wyrm", "proc-paper_king", "proc-rook_of_glass"
  ]) {
    const before = oscillators.length;
    assert.doesNotThrow(() => sound.event(cue));
    assert.ok(oscillators.length > before, `${cue} should synthesize oscillator voices`);
  }
});
