// Rare visitors share the boss market. All randomness is isolated from deals and stock.
(function (root) {
  "use strict";
  const visitors = {
    alchemist: {
      name: "The Alchemist", art: "potion", invitation: "Fuse two Familiars into a Chimera",
      line: "Two shadows in the flask. One will walk out.",
      hint: "Choose a Familiar to transform. It keeps its own ability and gains a new one. The second Familiar is consumed without a sale."
    },
    mirror: {
      name: "The Mirror Merchant", art: "orb", invitation: "Trade a Familiar for a living reflection",
      line: "The glass remembers every whisker.",
      hint: "Choose a Familiar to copy, then one to give up. The copy keeps its edition, stickers and current growth. The trade pays no sale bonus."
    },
    library: {
      name: "The Forgotten Library", art: "grimoire", invitation: "Raise a poker hand by two levels",
      line: "One book has been waiting for you.",
      hint: "Study one hand for free. Its new levels last for this run."
    },
    witch: {
      name: "The Witch’s Bargain", art: "merlin", invitation: "Exchange a little freedom for power",
      line: "You’ll find my price written in the stars.",
      hint: "The blessing and its curse last for the rest of this run. Only one pact can be signed."
    },
    observatory: {
      name: "The Celestial Observatory", art: "blind", invitation: "Align a new constellation",
      line: "Three constellations cross the moon tonight.",
      hint: "Choose one alignment for free. All its upgrades last for this run."
    },
    well: {
      name: "The Wishing Well", art: "key", invitation: "Offer $4 for a hidden gift",
      line: "Make a wish. Listen for the echo.",
      hint: "Choose one wish for $4 in cash. Each of its two gifts is equally likely. Your gift is revealed on payment."
    },
    sanctuary: {
      name: "The Familiar Sanctuary", art: "owl", invitation: "Adopt a Familiar that grows with you",
      line: "A warm nest. A small heartbeat.",
      hint: "Adopt one companion for free. It earns +10 Chips per hand now, then +10 more for each blind won, up to +100 Chips per hand."
    }
  };
  const rescuePool = ["twin_lights", "cold_reader", "night_owl", "ember_moth", "thornwing",
    "ruby_jay", "marrow_lark", "candle_wisp", "sorrel_finch", "umbra_kit", "plume_ferret"];
  const visitChance = 0.28;
  const roll = (run, api, purpose) => ({rng:api.hash(run.seed + ":visit:" + run.ante + ":" + purpose)});
  const eligible = run => run.phase === "shop" && run.blind === 2 && run.ante < run.rules.anteLimit &&
    !run.dailyKey && !run.sideSlot && !run.playtest && !run.rehearsal && !run.challengeId && !run.pack &&
    run.ferryman?.dockedShop !== run.shopsVisited;
  const active = run => eligible(run) && run.encounter?.ante === run.ante &&
    Object.hasOwn(visitors, run.encounter.id);
  const label = d => [d.editionName, d.name, d.stickerName,
    d.perishRounds && d.perishRounds + (d.perishRounds === 1 ? " blind left" : " blinds left")].filter(Boolean).join(" · ");

  function partners(run, api, id) {
    if (id === "mirror" && run.familiars.length > api.capacity(run).familiars) return [];
    const available = run.familiars.map((ref, i) => {
      const d = api.ownedItem(run, "familiars", i);
      return {ref, d, name:d && "Slot " + (i + 1) + " · " + label(d)};
    }).filter(({d}) => d && !d.debuffed && d.sticker !== "eternal" && d.edition !== "negative");
    const offers = [];
    for (const first of available) for (const second of available) {
      if (first === second) continue;
      const fuse = id === "alchemist";
      const chips = ({Common:20, Uncommon:35, Rare:50, Legendary:80})[second.d.rarity] || 20;
      const result = fuse
        ? first.d.name + " Chimera gains +" + chips + " Chips and ×1.25 Mult on each scoring hand."
        : "Add a copy of " + label(first.d) + " to the end of your circle.";
      offers.push({
        key:id + ":" + first.ref + ":" + second.ref, art:second.d.art,
        source:{key:"keep:" + first.ref, title:first.name, text:first.d.description, art:first.d.art},
        title:"Give up " + second.name, text:result, cost:second.d.description,
        confirm:fuse ? "Fuse Familiars" : "Make a copy",
        accept() {
          if (!api.removeFamiliar(run, second.ref)) return;
          if (fuse) api.memoryOf(run, first.ref).chimera = {chips, partner:second.d.name};
          else api.duplicateFamiliar(run, first.ref);
          return "Gave up " + second.d.name + ". " + result;
        }
      });
    }
    return offers;
  }

  function upgrades(run, api, id) {
    const hands = Object.values(api.hands).filter(h => !h.secret || run.seenHands[h.name]);
    const groups = id === "library"
      ? hands.map(hand => [hand.name, {[hand.name]:2}])
      : [
          ["The Weaver", {"High Card":1, "Pair":2, "Two Pair":1}],
          ["The Scales", {"Three of a Kind":2, "Full House":1, "Four of a Kind":1}],
          ["The River", {Straight:1, Flush:1, "Straight Flush":2}]
        ];
    return groups.map(([title, changes]) => {
      const levels = Object.entries(changes).map(([name, amount]) =>
        (id === "library" ? "" : name + " ") + "Lv. " + run.levels[name] + " → " + (run.levels[name] + amount));
      if (id === "library") {
        const hand = api.hands[title];
        levels.push("+" + 2 * hand.chipStep + " Chips", "+" + 2 * hand.multStep + " Mult");
      }
      const text = levels.join(" · ");
      return {key:id + ":" + title, title, text, confirm:id === "library" ? "Study hand" : "Align stars",
        accept() {
          for (const [name, amount] of Object.entries(changes)) run.levels[name] += amount;
          return title + " · " + text;
        }
      };
    });
  }

  function bargains(run) {
    const deals = [
      ["discards", "Ashen vow", "Lose 1 discard per blind. Each scoring hand gains ×1.4 Mult.", {xmult:1.4}],
      ["handSize", "Thorn pact", "Hold 1 fewer card. Each scoring hand gains +55 Chips and +6 Mult.", {chips:55,mult:6}]
    ];
    return deals.filter(([key]) => run.rules[key] > (key === "handSize" ? 5 : 0)).map(([key,title,text,effect]) =>
      ({key:"witch:" + key, title, text, confirm:"Sign pact", accept() {
        run.rules[key]--;
        run.witchPact = {title, effect};
        return title + " · " + text;
      }}));
  }

  function wishes(run, api) {
    const gifts = [
      ["Time", "+1 or +2 hands in your next played blind", "hands", 1, 2],
      ["Wisdom", "Raise your most played hand by 1 or 3 levels", "levels", 1, 3],
      ["Luck", "1 or 3 free rerolls in this shop", "freeReroll", 1, 3]
    ];
    const hand = api.mostPlayed(run);
    return gifts.map(([title,description,key,low,high]) => ({
      key:"well:" + key, title, text:description.replace("your most played hand", hand) + ".",
      confirm:"Offer $4", disabled:run.money < 4,
      accept() {
        const value = api.choose(roll(run, api, key), [low,high]);
        run.money -= 4;
        let prize;
        if (key === "levels") {
          run.levels[hand] += value;
          prize = hand + " reached Lv. " + run.levels[hand];
        } else if (key === "hands") {
          run.nextBlind.hands = (run.nextBlind.hands || 0) + value;
          prize = "+" + value + (value === 1 ? " hand" : " hands") + " next played blind";
        } else {
          run.freeReroll = Number(run.freeReroll || 0) + value;
          prize = value + " free reroll" + (value === 1 ? "" : "s") + " this shop";
        }
        return "Offered $4 · " + prize;
      }
    }));
  }

  function rescues(run, api) {
    if (run.rules.noFamiliars) return [];
    const saved = run.encounter?.nest;
    const owned = new Set([...run.familiars, ...(saved ? [] : run.offers)].filter(Boolean).map(api.baseId));
    const nest = saved || api.shuffle(roll(run, api, "nest"), [...rescuePool]);
    return nest
      .filter(id => !owned.has(id) && (!run.unlocks?.familiars || run.unlocks.familiars.includes(id)))
      .slice(0,3).map(id => {
        const d = api.item(run.nextEdition ? id + "~" + run.nextEdition : id);
        return {key:"sanctuary:" + id, title:label(d), art:d.art, text:d.description, confirm:"Adopt Familiar",
          disabled:run.familiars.length >= api.capacity(run).familiars, accept() {
            if (!api.acquire(run, id)) return;
            api.memoryOf(run, run.familiars.at(-1)).rescuedAt = run.stats.roundsWon;
            return "Adopted " + label(d) + " · +10 Chips per hand, growing with each blind won.";
          }};
      });
  }

  function plans(run, api, id) {
    if (id === "alchemist" || id === "mirror") return partners(run, api, id);
    if (id === "library" || id === "observatory") return upgrades(run, api, id);
    if (id === "witch") return bargains(run);
    if (id === "well") return wishes(run, api);
    if (id === "sanctuary") return rescues(run, api);
    return [];
  }

  function onArrival(run, api) {
    if (!eligible(run) || run.encounter) return;
    const prior = run.encounterLog || [];
    // No consecutive arrivals, repeated guests or more than two stops in one campaign.
    if (prior.length >= 2 || prior.some(v => v.ante >= run.ante - 1)) return;
    const rng = roll(run, api, "arrival");
    if (api.random(rng) >= visitChance) return;
    const order = api.shuffle(rng, Object.keys(visitors));
    const id = order.find(id => !prior.some(v => v.id === id) && plans(run,api,id).some(p => !p.disabled));
    if (id) run.encounter = {id, ante:run.ante};
    // Market rerolls must not reroll the adoption shortlist.
    if (id === "sanctuary") run.encounter.nest = rescues(run,api).map(o => o.key.split(":")[1]);
  }

  function choices(run, api) {
    if (!active(run)) return [];
    return plans(run, api, run.encounter.id).map(({accept, ...display}) => display);
  }

  function resolve(run, key, api) {
    if (!active(run)) return false;
    const {id, ante} = run.encounter;
    let summary = "Passed";
    if (key !== "pass") {
      // Validate again at the point of sale. The player may have bought or sold items.
      const offer = plans(run, api, id).find(p => p.key === key && !p.disabled);
      if (!offer || !(summary = offer.accept())) return false;
    }
    (run.encounterLog ??= []).push({id, ante, choice:key, summary});
    run.encounter = null;
    return true;
  }

  function familiarGift(run, memory) {
    if (!memory) return;
    const rescued = memory.rescuedAt != null;
    const fusion = memory.chimera;
    if (!rescued && !fusion) return;
    const growth = rescued ? Math.min(100, 10 * (1 + run.stats.roundsWon - memory.rescuedAt)) : 0;
    const chips = (fusion?.chips || 0) + growth;
    const label = fusion ? "Chimera" : "Sanctuary";
    const text = [
      fusion && "Fused with " + fusion.partner + " for +" + fusion.chips + " Chips and ×1.25 Mult.",
      rescued && "Rescued · +" + growth + " Chips per hand. Gains 10 per blind won, up to 100."
    ].filter(Boolean).join(" ");
    return {label, text, effect:fusion ? {chips, xmult:1.25} : {chips}};
  }

  const esc = value => String(value ?? "").replace(/[&<>"']/g,
    c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));
  function art(id) {
    return '<img alt="" src="' + esc(root.CWContent.portrait(id)) + '">';
  }
  function banner(run) {
    if (active(run)) {
      const v = visitors[run.encounter.id];
      return '<button type="button" class="visitor-note" data-cw="open" data-value="encounter" aria-haspopup="dialog">' +
        art(v.art) + '<span><strong>' + v.name + '</strong><small>' + v.invitation + ' · This shop only</small></span><b>Visit ›</b></button>';
    }
    const last = run.encounterLog?.at(-1);
    if (!last || last.choice === "pass" || last.ante !== run.ante || run.blind !== 2) return "";
    return '<div class="visitor-note is-claimed" role="status">' + art(visitors[last.id].art) +
      '<span><strong>' + visitors[last.id].name + '</strong><small>' + esc(last.summary) + '</small></span></div>';
  }
  function record(run) {
    return (run.encounterLog || []).filter(v => v.choice !== "pass").map(v =>
      '<p class="cw-explain"><strong>' + esc(visitors[v.id]?.name) + ' · Ante ' + esc(v.ante) + '</strong><br>' +
      esc(v.summary) + '</p>').join("");
  }
  function panel(run, step, game) {
    if (!active(run)) return;
    const id = run.encounter.id, v = visitors[id];
    const opts = game.encounterChoices(run);
    const selected = opts.find(o => o.key === step && !o.disabled);
    const source = opts.find(o => o.source?.key === step)?.source;
    const paired = id === "mirror" || id === "alchemist";
    const sources = new Map(opts.filter(o => o.source).map(o => [o.source.key, o.source]));
    const list = !paired ? opts : source ? opts.filter(o => o.source.key === step) : [...sources.values()];
    const action = (name, caption, key = "", main = false) => '<button type="button" class="cw-btn' +
      (main ? ' cw-primary' : '') + '" data-cw="' + name + '" data-value="' + esc(key) + '">' + esc(caption) + '</button>';
    const card = (offer, review = false) => {
      const tag = review ? "div" : "button";
      const control = review ? '' : ' type="button" data-cw="visitor-step" data-value="' + esc(offer.key) +
        '"' + (offer.disabled ? ' disabled' : '');
      return '<' + tag + ' class="visitor-option"' + control + '>' + (offer.art ? art(offer.art) : '') +
        '<span><strong>' + esc(offer.title) + '</strong>' + (offer.cost ? '<small>Lose · ' + esc(offer.cost) + '</small>' : '') +
        '<small>' + esc(offer.text) + '</small></span>' +
        (review || offer.disabled ? '' : '<b aria-hidden="true">›</b>') + '</' + tag + '>';
    };
    let notice = "";
    if (paired) notice = "Eternal, Negative and expired Familiars stay out of the trade.";
    if (id === "sanctuary" && run.nextEdition) notice = "Adoption uses your promised edition.";
    if (!opts.length) notice = paired ? "You need two active Familiars without Eternal or Negative." : "No eligible choices in this shop.";
    else if (opts.every(o => o.disabled)) notice = id === "well" ? "You need $4 in cash. Your purse holds $" + run.money + "." :
      "Free a Familiar slot in the shop, then come back.";
    const head = '<div class="visitor-intro">' + art(v.art) + '<div><p>' + v.line + '</p>' +
      '<span>' + v.hint + '</span></div></div>';
    const footer = selected
      ? action("visitor-step", "Go back", selected.source?.key) + action("visitor-accept", selected.confirm, selected.key, true)
      : (source ? action("visitor-step", "Change Familiar") : "") + action("close", "Back to shop");
    const heading = selected ? "Confirm your choice" : source ? "Choose one to give up" :
      paired ? "Choose one to keep" : id === "well" ? "Choose a wish · $" + run.money + " held" : "Choose one";
    const top = (selected?.source || source)?.title;
    const body = head + (top ? '<p class="visitor-keep">Keep · ' + esc(top) + '</p>' : '') +
      '<h3 class="cw-subheading">' + esc(heading) + '</h3>' +
      (notice ? '<p class="visitor-hint">' + esc(notice) + '</p>' : '') +
      '<div class="visitor-options">' + (selected ? card(selected, true) : list.map(o => card(o)).join("")) + '</div>';
    return {title:v.name, kicker:"Moonlit Market · Ante " + run.ante + " · Optional", body, footer};
  }

  const api = {visitors, active, onArrival, choices, resolve, familiarGift, banner, record, panel};
  root.CWEncounters = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
