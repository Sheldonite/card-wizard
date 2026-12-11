// The Ferryman trades one permanent deck payment for a run-wide upgrade.
(function (root) {
  "use strict";

  const upgrades = Object.fromEntries([
    ["hollow_crown", "The Hollow Crown", "Four of a Kind", "Each Straight can skip one rank still in your deck, plus every rank missing from it."],
    ["borrowed_tomorrows", "Borrowed Tomorrows", "Two Pair", "Once per blind, take one of your next three cards. An IOU fills its place until you discard it."],
    ["painted_river", "The Painted River", "Flush", "The first card you play each blind becomes a shared sixth card for every later hand that blind."],
    ["smugglers_lantern", "Smuggler’s Lantern", "Pair", "See inside shop packs before buying. Once per shop, take one revealed card for half the pack price, rounded up. The rest washes away."],
    ["double_exposure", "Double Exposure", "Full House", "Your first hand each blind also scores as the best different poker hand it contains."],
    ["witchlight_wick", "Witchlight Wick", "Three of a Kind", "Once per blind, put a Familiar to sleep for one hand. Its scoring ability fires three times on the following hand."],
    ["fifth_reflection", "The Fifth Reflection", "Straight", "When you play all four suits, choose one scoring card to retrigger."],
    ["gleaming_undertow", "Gleaming Undertow", "Two Pair", "Carry half your excess score into the next blind, up to 25% of its target."],
    ["uncut_gem", "The Uncut Gem", "Three of a Kind", "Call a hand type each blind. If your opening play matches it exactly, that hand gains a level before scoring."],
    ["charons_obol", "Charon’s Obol", "Full House", "Once per boss, when your hands run out, permanently surrender one held card to refill and play one final hand."]
  ].map(([id, name, fare, description]) => [id, {id, name, fare, description}]));

  const fareSizes = {"Pair":2, "Two Pair":4, "Three of a Kind":3, "Four of a Kind":4, "Flush":5, "Straight":5, "Full House":5};
  const suits = {S:"♠", H:"♥", C:"♣", D:"♦"};
  const suitNames = {S:"Spades", H:"Hearts", C:"Clubs", D:"Diamonds"};
  const faceNames = {11:"Jack", 12:"Queen", 13:"King", 14:"Ace"};
  const suitsInOrder = Object.keys(suits);
  const drafts = new WeakMap();
  const esc = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));

  const visitChance = 0.10;

  function inVisitWindow(run) {
    const last = run.rules.anteLimit;
    return run.ante === last - 1 || run.ante === last;
  }

  function onArrival(run, api) {
    if (!inVisitWindow(run) || run.blind !== 0 || !["select", "play", "payout", "shop"].includes(run.phase) ||
        run.playtest || run.ferryman?.visit || run.ferryman?.upgrade ||
        run.ferryman?.dockedShop != null) return;
    // One seeded roll per run decides both whether he visits and which Small Blind.
    const roll = api.random({rng:api.hash(run.seed + ":ferryman-visit")});
    if (roll >= visitChance) return;
    const visitAnte = roll < visitChance / 2 ? run.rules.anteLimit - 1 : run.rules.anteLimit;
    if (run.ante !== visitAnte) return;
    const rng = {rng:api.hash(run.seed + ":ferryman")};
    run.ferryman ??= {};
    run.ferryman.visit = `ante${visitAnte}-small`;
    run.ferryman.offers = api.shuffle(rng, Object.keys(upgrades)).slice(0, 3);
  }

  function docked(run) {
    if (run.pack || run.playtest || !inVisitWindow(run)) return false;
    if (run.ferryman?.visit === `ante${run.ante}-small`) {
      return run.blind === 0 && ["select", "play", "shop"].includes(run.phase);
    }
    // Honor a market encounter already in progress in a save from the old schedule.
    return run.phase === "shop" && run.ferryman?.dockedShop != null && run.shopsVisited === run.ferryman.dockedShop;
  }

  function available(run, id) {
    return docked(run) && !run.ferryman.upgrade && Object.hasOwn(upgrades, id) && run.ferryman.offers.includes(id);
  }

  function keepsCardInPlay(run, ids) {
    if (run.phase === "select") return ids.length < run.deck.length;
    return run.phase !== "play" || [...run.hand, ...run.draw].some(card => !ids.includes(card.id));
  }

  function fareCards(run, id, cardIds, evaluate) {
    if (!available(run, id) || !Array.isArray(cardIds)) return null;
    const fare = upgrades[id].fare;
    if (cardIds.length !== fareSizes[fare] || new Set(cardIds).size !== cardIds.length) return null;
    const cards = cardIds.map(cardId => run.deck.find(c => c.id === cardId));
    if (cards.some(c => !c || c.enhancement === "stone")) return null;
    if (!keepsCardInPlay(run, cardIds)) return null;
    const hand = evaluate(cards);
    // Five suited consecutive cards pay either a Straight or a Flush. The fare
    // uses the cards' own ranks, enhancements and suits, independently of Familiars.
    const matches = hand.name === fare || hand.contains[fare] || (fare === "Full House" && hand.name === "Flush House");
    return matches ? cards : null;
  }

  function buy(run, id, cardIds, api) {
    const cards = fareCards(run, id, cardIds, api.evaluate);
    if (!cards) return false;
    api.destroyCards(run, cards);
    run.ferryman.upgrade = id;
    run.stats.purchases++;
    drafts.delete(run);
    return true;
  }

  function cardDetails(card) {
    return [card.enhancement, card.edition, card.seal && (card.seal + " seal"), card.tallyChips && ("+" + card.tallyChips + " Chips")].filter(Boolean);
  }

  function cardName(card) {
    const name = card.enhancement === "stone" ? "Stone card" : (faceNames[card.rank] || card.rank) + " of " + suitNames[card.suit];
    return [name, ...cardDetails(card).filter(detail => detail !== "stone")].join(", ");
  }

  function cardButton(card, draft, limit) {
    const selected = draft.ids.includes(card.id);
    const stone = card.enhancement === "stone";
    const caption = stone ? "Stone" : (faceNames[card.rank]?.[0] || card.rank) + suits[card.suit];
    const details = cardDetails(card).filter(detail => detail !== "stone");
    const name = esc(cardName(card));
    return '<button type="button" class="ferry-card" data-cw="ferry-card" data-value="' + esc(card.id) +
      '" data-suit="' + esc(card.suit) + '" aria-pressed="' + selected + '" aria-label="' + name + '" title="' + name + '"' +
      (stone || (!selected && draft.ids.length >= limit) ? ' disabled' : '') + '><b>' + caption + '</b>' +
      (details.length ? '<small>' + esc(details.join(" · ")) + '</small>' : '') + '</button>';
  }

  function payment(run, draft) {
    const offer = upgrades[draft.id];
    const limit = fareSizes[offer.fare];
    const cards = [...run.deck].sort((a, b) => {
      const byRank = b.rank - a.rank;
      const bySuit = suitsInOrder.indexOf(a.suit) - suitsInOrder.indexOf(b.suit);
      return draft.sort === "suit" ? bySuit || byRank : byRank || bySuit;
    });
    const selected = draft.ids.map(id => run.deck.find(c => c.id === id)).filter(Boolean);
    const ready = Boolean(fareCards(run, draft.id, draft.ids, root.CW.evaluate));
    const status = selected.length === limit
      ? (ready ? "Fare accepted." : keepsCardInPlay(run, draft.ids) ? "These cards do not form the fare." : "Keep one card to play this blind.")
      : "Choose " + (limit - selected.length) + " more.";
    const sorts = ["rank", "suit"].map(sort => '<button type="button" data-cw="ferry-sort" data-value="' + sort +
      '" aria-pressed="' + (sort === draft.sort) + '">' + (sort === "rank" ? "Rank" : "Suit") + '</button>').join("");
    return '<div class="ferry-picker"><div class="ferry-picker-head"><div><h4>' + offer.name + '</h4><p>' + offer.description +
      '</p></div><button type="button" class="cw-btn" data-cw="ferry-back">Other offers</button></div>' +
      '<div class="ferry-terms"><b>Fare · ' + offer.fare + '</b><span>Choose ' + limit + ' cards to remove permanently.</span></div>' +
      '<div class="ferry-sort" role="group" aria-label="Sort deck"><span>Sort by</span>' + sorts + '</div>' +
      '<div class="ferry-deck" role="group" aria-label="Cards in your deck">' + cards.map(c => cardButton(c, draft, limit)).join("") + '</div>' +
      '<div class="ferry-pay"><div role="status" aria-live="polite"><b>' + selected.length + ' / ' + limit + ' selected · ' + status +
      '</b>' + (selected.length ? '<small>' + esc(selected.map(cardName).join(" · ")) + '</small>' : '') +
      '</div><button type="button" data-cw="ferry-pay" class="cw-btn cw-primary"' + (ready ? '' : ' disabled') +
      '>Surrender ' + limit + ' cards</button></div></div>';
  }

  function renderShop(run, inDialog = false) {
    if (!docked(run)) return "";
    const bought = upgrades[run.ferryman.upgrade];
    if (bought) return '<section class="ferry-receipt" aria-label="Ferryman purchase"><b>' + bought.name +
      '</b><span>Prismatic upgrade acquired</span></section>';
    const draft = drafts.get(run);
    if (draft) draft.ids = draft.ids.filter(id => run.deck.some(c => c.id === id));
    const offers = draft ? payment(run, draft) : '<div class="ferry-offers">' + run.ferryman.offers.map(id => {
      const offer = upgrades[id];
      return '<button class="ferry-offer" type="button" data-cw="ferry-choose" data-value="' + id + '">' +
        '<strong>' + offer.name + '</strong><span>' + offer.description + '</span><b>Fare · ' + offer.fare + ' <i aria-hidden="true">→</i></b></button>';
    }).join("") + '</div>';
    const timing = run.ferryman.visit
      ? `The Ferryman is here for Ante ${run.ante}’s Small Blind. `
      : "The Ferryman docks only once. ";
    return '<section class="ferry-dock" aria-labelledby="' + (inDialog ? "cw-panel-title" : "ferry-heading") +
      '"><header><img alt="" class="ferry-portrait" src="' + esc(root.CWContent.portrait("ferryman")) + '"><div>' +
      (inDialog ? '' : '<h3 id="ferry-heading">The Ferryman</h3>') +
      '<p>' + timing + 'Trade a poker hand from your deck for one Prismatic upgrade to keep this run.</p></div></header>' + offers + '</section>';
  }

  function handle(run, name, value, api) {
    if (!docked(run) || run.ferryman.upgrade) return;
    if (name === "ferry-choose" && available(run, value)) {
      drafts.set(run, {id:value, ids:[], sort:"rank"});
      return;
    }
    const draft = drafts.get(run);
    if (!draft) return;
    if (name === "ferry-back") drafts.delete(run);
    if (name === "ferry-sort" && ["rank", "suit"].includes(value)) draft.sort = value;
    if (name === "ferry-card") {
      const card = run.deck.find(c => c.id === value);
      if (!card || card.enhancement === "stone") return;
      if (draft.ids.includes(value)) draft.ids = draft.ids.filter(id => id !== value);
      else if (draft.ids.length < fareSizes[upgrades[draft.id].fare]) draft.ids.push(value);
    }
    if (name === "ferry-pay" && api.buyFerryman(run, draft.id, draft.ids)) return "bought";
  }

  const api = {upgrades, onArrival, docked, fareCards, buy, renderShop, handle};
  root.CWFerryman = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
