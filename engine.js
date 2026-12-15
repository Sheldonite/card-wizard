// Card Wizard — deterministic, serializable run rules. UI selections live outside the run.
(function (root) {
  "use strict";
  const content = root.CWContent || (typeof require === "function" && require("./content.js"));
  const catalog = root.CWCatalog || (typeof require === "function" && require("./catalog.js"));
  const market = root.CWMarket || (typeof require === "function" && require("./market.js"));
  const nightMarket = root.CWNightMarket || (typeof require === "function" && require("./night-market.js"));
  const jokerRules = root.CWJokerRules || (typeof require === "function" && require("./joker-rules.js"));
  const familiarUnlocks = root.CWFamiliarUnlocks || (typeof require === "function" && require("./familiar-unlocks.js"));
  const grimoire = root.CWGrimoire || (typeof require === "function" && require("./grimoire.js"));
  const ferryman = root.CWFerryman || (typeof require === "function" && require("./ferryman.js"));
  const encounters = root.CWEncounters || (typeof require === "function" && require("./encounters.js"));
  const IOU = "ferryman-iou";
  const chronicle = root.CWChronicle || (typeof require === "function" && require("./chronicle.js"));
  const almanac = root.CWAlmanac || (typeof require === "function" && require("./almanac.js"));
  const initialFamiliars = Object.values(content.familiars).filter(f => !f.unlock).map(f => f.id);
  const HANDS = {};
  const hand = (name, chips, mult, chipStep, multStep, secret = false) => {
    HANDS[name] = { name, chips, mult, chipStep, multStep, secret };
  };
  hand("High Card", 5, 1, 10, 1);
  hand("Pair", 10, 2, 15, 1);
  hand("Two Pair", 20, 2, 20, 1);
  hand("Three of a Kind", 30, 3, 20, 2);
  hand("Straight", 30, 4, 30, 3);
  hand("Flush", 35, 4, 15, 2);
  hand("Full House", 40, 4, 25, 2);
  hand("Four of a Kind", 60, 7, 30, 3);
  hand("Straight Flush", 100, 8, 40, 4);
  hand("Five of a Kind", 120, 12, 35, 3, true);
  hand("Flush House", 140, 14, 40, 4, true);
  hand("Flush Five", 160, 16, 50, 3, true);
  const handOrder = Object.keys(HANDS);
  const ownsPrismatic = (s,id) => s.ferryman?.upgrade === id;

  const DECKS = {
    arcane: { name: "Arcane Deck", description: "Begin with $4, four hands, and three discards." },
    alchemist: { name: "Alchemist Deck", description: "Start with $10 and three hands per blind.", money:10, hands:3 },
    oracle: { name: "Oracle Deck", description: "Hold nine cards, with two discards per blind.", handSize:9, discards:2 },
    ...catalog.decks
  };
  const STAKES = catalog.stakes;
  const CHALLENGES = catalog.challenges;
  const SUITS = { S:"Spades", H:"Hearts", C:"Clubs", D:"Diamonds" };
  const SYMBOLS = { S:"♠", H:"♥", C:"♣", D:"♦" };
  const RANKS = {11:"J",12:"Q",13:"K",14:"A"};
  const BASE_TARGETS = [300, 800, 2000, 5000, 11000, 20000, 35000, 50000];
  const BOSSES = {
    thorn: { name:"The Thorn", description:"Clubs count toward poker hands but score no chips or enchantments.", suit:"C" },
    cinder: { name:"The Cinder", description:"Hearts count toward poker hands but score no chips or enchantments.", suit:"H" },
    mirror: { name:"The Mirror", description:"Playing the same hand type twice in a row scores zero." },
    veil: { name:"The Veil", description:"Face cards count toward poker hands but score no chips or enchantments." },
    lock: { name:"The Lock", description:"Only hands of exactly five played cards can score." },
    famine: { name:"The Famine", description:"Begin this blind with zero discards.", minAnte:2 },
    moon: { name:"The Pale Moon", description:"Draw and hold one fewer card during this blind." },
    eclipse: { name:"The Eclipse", description:"The final blind demands three times the Small Blind score.", scale:3, final:true },
    prism: { name:"The Prism", description:"Diamonds count toward poker hands but score no chips or enchantments.", suit:"D" },
    spire: { name:"The Spire", description:"Spades count toward poker hands but score no chips or enchantments.", suit:"S" },
    ...catalog.bosses
  };
  const TAGS = {
    coins:"Gain $7 immediately", stars:"Raise your most-played hand by one level",
    fortune:"Gain $1 per unused discard from your last blind, plus $4",
    reroll:"Your next shop's first reroll is free", doubled:"Earn an extra $8 after the next blind",
    ...catalog.tags
  };
  const BASE_STAKE = Object.keys(STAKES)[0];
  const legacyTagFamilies = {coins:"money",fortune:"money",doubled:"money",stars:"handLevel",reroll:"freeReroll"};
  const tagFamily = id => {
    const effect = TAGS[id]?.effect;
    return legacyTagFamilies[id] || (effect === "cash" || effect === "bonus" ? "money" : effect);
  };
  const differentReward = (first,pool) => pool.find(id=>tagFamily(id) !== tagFamily(first));
  const DEFAULT_RULES = {money:4,hands:4,discards:3,handSize:8,anteLimit:8};
  const hash = text => {
    let value = 2166136261;
    for (const char of String(text)) value = Math.imul(value ^ char.codePointAt(0), 16777619);
    return value >>> 0;
  };
  function random(s) {
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    let n = Math.imul(s.rng ^ s.rng >>> 15, s.rng | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  }
  const choose = (s, array) => array[Math.floor(random(s) * array.length)];
  function shuffle(s, array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(random(s) * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
  const has = (s, voucher) => s.vouchers.includes(voucher);
  const baseVoucherPowers = {
    deep_pockets:{interestCap:5},long_sleeve:{handSize:1},second_wind:{discards:1},extra_turn:{hands:1},
    trade_route:{rerollDiscount:2},silver_tongue:{discount:0.2},menagerie:{familiarSlots:1}
  };
  const power = (s,key) => s.vouchers.reduce((total,id) =>
    total + (content.vouchers[id]?.power?.[key] ?? baseVoucherPowers[id]?.[key] ?? 0),0);
  const stake = s => STAKES[s.stakeId] || STAKES[BASE_STAKE];
  const boss = s => s.blind === 2 && !s.bossDisabled ? BOSSES[s.bossId] : null;
  const bossValue = (s,rule) => boss(s)?.rule === rule ? boss(s).value : 0;
  const cardLabel = c => (RANKS[c.rank] || c.rank) + SYMBOLS[c.suit];
  function discover(s,id) {
    if (id && !s.discovered.includes(id)) s.discovered.push(id);
  }
  function drawBoss(s, exclude) {
    const finale = s.ante % s.rules.anteLimit === 0;
    const pool = Object.keys(BOSSES).filter(id =>
      Boolean(BOSSES[id].final) === finale && (BOSSES[id].minAnte || 1) <= s.ante && id !== exclude);
    const used = finale ? s.finalBosses : s.regularBosses;
    const available = pool.filter(id=>!used.includes(id));
    if (!available.length) used.length = 0;
    const id = choose(s,available.length ? available : pool);
    if (id) used.push(id);
    return id || exclude || "eclipse";
  }
  function setupAnte(s) {
    s.bossId = drawBoss(s);
    s.bossDisabled = false;
    s.bossRerollsUsed = 0;
    s.bossDisablesUsed = 0;
    const pool = shuffle(s,Object.keys(TAGS));
    s.tags = [pool[0],differentReward(pool[0],pool)];
    s.skipReceipts = [];
    s.anteVoucher = null;
    s.voucherSold = false;
  }
  function blindInfo(s, index = s.blind) {
    const guard = BOSSES[s.bossId];
    const base = s.ante <= 8 ? BASE_TARGETS[s.ante - 1] : Math.round(50000 * Math.pow(2.4, Math.pow(s.ante - 8, 1.18)));
    const stakeScale = s.ante === 1 ? (stake(s).ante1Scale || 1) : (stake(s).targetScale || 1);
    const kind = ["Small Blind","Big Blind","Boss Blind"][index];
    const reward = index < 2 ? TAGS[s.tags[index]] : null;
    let tag = reward?.description || reward;
    if (reward?.effect === "edition") {
      const edition = market.editions[reward.value].name;
      const candidates = editionCandidates(s,{kind:"familiar",edition:reward.value});
      if (candidates.length === 1) tag = item(candidates[0].id).name + " becomes " + edition + ".";
      else if (candidates.length) tag = "A random Familiar without an edition becomes " + edition + ".";
      else tag = "The next Familiar you gain without an edition becomes " + edition + ".";
    }
    return {
      name: index === 2 ? guard.name : kind, kind,
      description: index === 2 ? (s.bossDisabled ? "Boss rule dispelled." : guard.description) : "Beat the target before you run out of hands.",
      target: Math.floor(base * stakeScale * (s.rules.targetScale || 1) *
        [1, 1.5, !s.bossDisabled && guard.scale || 2][index]),
      reward: Math.max(0,[3,4,5][index] - (index === 0 ? stake(s).rewardReduction || 0 : 0)),
      tag
    };
  }
  function handSize(s) {
    const extra = jokerCount(s,"Juggler") + 2 * jokerCount(s,"Troubadour") - jokerCount(s,"Merry Andy") - 2 * jokerCount(s,"Stuntman") +
      s.familiars.reduce((n,ref,i)=>n+(jokerOf(ref) === "Turtle Bean" && activeFamiliar(s,i) ? 5-(memoryOf(s,ref).spent || 0) : 0),0);
    return Math.max(0,extra + s.rules.handSize + power(s,"handSize") + s.blindMods.handSize -
      Number(boss(s) && s.bossId === "moon") - bossValue(s,"reduceHand"));
  }
  function refill(s) {
    const ferry = s.ferryman;
    while (s.hand.length + Number(!!ferry?.iouHeld) < handSize(s)) {
      // The IOU sits between real cards. It never becomes a poker card or spell target.
      if (ferry?.iouIndex === s.draw.length) {
        delete ferry.iouIndex;
        ferry.iouHeld = true;
      } else if (s.draw.length) s.hand.push(s.draw.pop());
      else break;
    }
  }
  function borrowChoices(s) {
    if (s.phase !== "play" || s.ferryman?.upgrade !== "borrowed_tomorrows" || s.ferryman.borrowed) return [];
    return s.draw.slice(-3).reverse();
  }
  function borrowTomorrow(s,id) {
    if (!borrowChoices(s).some(card=>card.id === id)) return false;
    const index = s.draw.findIndex(card=>card.id === id);
    s.hand.push(s.draw.splice(index,1)[0]);
    Object.assign(s.ferryman,{borrowed:true,iouIndex:index});
    return true;
  }
  function noPlayableCards(s) {
    return !s.hand.length && !(s.ferryman?.iouHeld && s.discards && s.draw.length);
  }
  function buyFerryman(s,upgrade,ids) {
    const held = s.hand.length;
    const bought = ferryman.buy(s,upgrade,ids,{evaluate,destroyCards});
    if (bought && s.phase === "play" && s.hand.length < held) refill(s);
    return bought;
  }
  function startingFamiliars(deck, allowed, challenge) {
    // Only a challenge can prescribe a starting lineup.
    return [...(challenge?.rules?.starter ?? [])];
  }
  // Dailies loan the same content to every profile. Omitting deck/stake gates
  // lets the scheduled picks through without unlocking them in the campaign.
  const dailyPool = () => ({familiars:Object.keys(content.familiars), vouchers:Object.keys(content.vouchers)});
  function newRun(seed, deckId = "arcane", options = {}) {
    if (typeof options === "string") options = {stakeId:options};
    const explicitSeed = String(seed ?? "").trim();
    const unique = Date.now().toString(36) + Math.random().toString(36).slice(2);
    const token = explicitSeed || unique.slice(0,12).toUpperCase();
    const unlocked = options.dailyKey || options.sideSlot === "weekly" ? dailyPool() : options.unlocked;
    const allowed = (key,id) => !unlocked?.[key] || unlocked[key].includes(id);
    const challengeId = CHALLENGES[options.challengeId] && allowed("challenges",options.challengeId) ? options.challengeId : null;
    const challenge = CHALLENGES[challengeId];
    deckId = challenge?.deck || (DECKS[deckId] && allowed("decks",deckId) ? deckId : "arcane");
    const requestedStake = challenge?.stake || options.stakeId;
    const stakeId = STAKES[requestedStake] && (challenge || allowed("stakes",requestedStake)) ? requestedStake : BASE_STAKE;
    const {eternal,perishable,rental} = STAKES[stakeId];
    const rules = {...DEFAULT_RULES,...DECKS[deckId],eternal,perishable,rental,...challenge?.rules};
    rules.starter = startingFamiliars(DECKS[deckId],unlocked?.familiars,challenge);
    const s = {
      version:1, seed:token, deckId, stakeId, challengeId, rng:hash(token), rules, unlocks:{...unlocked,familiars:[...(unlocked?.familiars || initialFamiliars)]},
      phase:"select", ante:1, blind:0, round:1, bossId:null, tags:[], regularBosses:[], finalBosses:[],
      runId:unique, seeded:Boolean(explicitSeed), victory:false,
      ...(options.grimoireMode && {grimoireMode:true}),
      ...(options.dailyKey ? {dailyKey:options.dailyKey, sideSlot:options.grimoireMode ? "grimoire-daily" : "daily"}
        : options.sideSlot ? {sideSlot:options.sideSlot} : {}),
      money:rules.money, earnedBonus:0, freeReroll:false, rerolls:0, shopsVisited:0, shopOfferCount:2,
      deck:[], hand:[], draw:[], discardPile:[], nextId:1, familiars:[...rules.starter],
      consumables:[...(rules.startingConsumables || [])], vouchers:[...(rules.startingVouchers || [])],
      levels:{...Object.fromEntries(Object.keys(HANDS).map(name=>[name,1])),...rules.handLevels},
      seenHands:{}, offers:[], pack:null, lastScore:null, payout:null, tallyPerPlay:0,
      familiarProgress:familiarUnlocks.fresh(rules.starter.length),
      jokerMemory:{}, startingDeckSize:0, nextBlind:{}, blindMods:{hands:0,discards:0,handSize:0},
      discovered:["deck_" + deckId,"stake_" + stakeId,...rules.starter,...(rules.startingConsumables || []),...(rules.startingVouchers || [])],
      stats:{handsPlayed:0,discardsUsed:0,bestHand:"",bestScore:0,roundsWon:0,skipped:0,
        moneyEarned:0,purchases:0,packsOpened:0,bossesWon:0,spellsCast:0}
    };
    const composition = rules.composition || Object.keys(SUITS).flatMap(suit =>
      Array.from({length:13},(_,i)=>({suit,rank:i + 2})));
    for (const {copies = 1,...card} of composition) {
      for (let i = 0; i < copies; i++) s.deck.push({id:"c" + s.nextId++,...card});
    }
    familiarUnlocks.inventory(s);
    familiarUnlocks.deck(s);
    s.startingDeckSize = s.deck.length;
    rollTargets(s);
    if (challengeId) discover(s,"challenge_" + challengeId);
    setupAnte(s);
    s.target = blindInfo(s).target;
    s.score = s.hands = s.discards = 0;
    s.draw = [...s.deck];
    s.discardPile = [];
    return s;
  }
  function restore(s) {
    if (!s || !DECKS[s.deckId] || !Array.isArray(s.deck) || !BOSSES[s.bossId]) return null;
    if (s.dailyKey || s.sideSlot === "weekly") s.unlocks = dailyPool();
    if (s.tags?.length === 2 && s.blind < 2 && tagFamily(s.tags[0]) === tagFamily(s.tags[1])) {
      const pool = shuffle({rng:hash(s.seed + ":" + s.ante)},Object.keys(TAGS));
      s.tags[1] = differentReward(s.tags[0],pool);
    }
    s.rules = {...DEFAULT_RULES,...DECKS[s.deckId],...CHALLENGES[s.challengeId]?.rules,...s.rules};
    familiarUnlocks.state(s);
    s.stakeId = STAKES[s.stakeId] ? s.stakeId : BASE_STAKE;
    s.regularBosses ??= [];
    s.finalBosses ??= [];
    s.blindMods ??= {hands:0,discards:0,handSize:0};
    delete s.bossSilenced; // Older saves recorded familiar identities at blind start.
    s.nextBlind ??= {};
    s.jokerMemory ??= {};
    if (s.familiarMemory) {
      for (const [key, value] of Object.entries(s.familiarMemory)) {
        if (value && typeof value === "object") s.jokerMemory[key] = {...value, ...s.jokerMemory[key]};
      }
      delete s.familiarMemory;
    }
    // Older runs could hold identical consumable references. Give every copy its own sell-value counter.
    for (const category of ["consumables","familiars"]) {
      const seen = new Set();
      s[category] = s[category].map(ref=>{
        const key=memoryKey(ref);
        if (seen.has(key)) return uniqueRef(s,ref);
        seen.add(key);
        return ref;
      });
    }
    s.startingDeckSize ??= s.rules.composition?.reduce((n,c)=>n+(c.copies || 1),0) || 52;
    if (!s.jokerTargets) rollTargets(s);
    const itemUses = s.stats?.itemUses || {};
    s.planetUses ??= Object.fromEntries(Object.entries(itemUses).filter(([id])=>content.spells[id]?.rarity === "Constellation"));
    if (s.phase === "shop" && s.shopRerolled == null) {
      // Older saves tracked paid rerolls only. A claimed free reroll from the
      // consecutive skips leading here also counts once its token is spent.
      s.shopRerolled = Boolean(s.rerolls);
      for (let i = s.blind - 1; !s.shopRerolled && !s.freeReroll && s.skipReceipts?.[i]; i--) {
        s.shopRerolled = tagFamily(s.tags[i]) === "freeReroll";
      }
    }
    s.tallyPerPlay ??= 0;
    s.discovered ??= [s.deckId,...s.familiars,...s.consumables,...s.vouchers];
    s.runId ??= "legacy-" + s.seed;
    s.seeded ??= false;
    s.victory ??= s.phase === "won" || s.ante > 8;
    s.bossRerollsUsed ??= 0;
    s.shopsVisited ??= s.phase === "shop" ? 1 : Math.max(0,s.round - 1);
    s.shopOfferCount ??= s.phase === "shop" ? 3 : 2;
    s.stats = {moneyEarned:0,purchases:0,packsOpened:0,bossesWon:0,...s.stats};
    s.stats.spellsCast ??= Math.max(s.tarotsUsed || 0,
      Object.entries(itemUses).reduce((n,[id,times])=>n+(content.get(id)?.kind === "spell" ? times : 0),0));
    if (s.pack && !s.pack.hand && ["spell","spectral"].includes(s.pack.pool)) s.pack.hand = drawPackHand(s);
    if (s.phase === "shop") refreshLockedOffers(s);
    ferryman.onArrival(s,marketApi);
    return s;
  }
  function startBlind(s) {
    if (s.phase !== "select") return false;
    delete s.shopSeen;
    s.phase = "play";
    if (s.blind === 2 && !s.rules.noFamiliarEffects && s.familiars.some(ref=>
      jokerOf(ref) === "Chicot" && (market.splitVariant(ref).sticker !== "perishable" || (s.jokerMemory[memoryKey(ref)]?.age || 0)<5))) s.bossDisabled = true;
    s.target = blindInfo(s).target;
    s.score = 0;
    if (s.ferryman) {
      delete s.ferryman.iouIndex;
      delete s.ferryman.iouHeld;
      delete s.ferryman.borrowed;
      delete s.ferryman.obolSpent;
      if (s.ferryman.upgrade === "gleaming_undertow") {
        s.score = Math.min(s.ferryman.undertow || 0, Math.floor(s.target / 4));
        s.ferryman.undertow = 0;
      }
    }
    s.blindMods = {hands:0,discards:0,handSize:0,...s.nextBlind};
    s.nextBlind = {};
    s.hands = Math.max(1,s.rules.hands - jokerCount(s,"Troubadour") + power(s,"hands") + s.blindMods.hands - bossValue(s,"reduceHands"));
    s.discards = boss(s) && s.bossId === "famine" ? 0 :
      Math.max(0,s.rules.discards + jokerCount(s,"Drunkard") + 3*jokerCount(s,"Merry Andy") + (stake(s).discards || 0) + power(s,"discards") + s.blindMods.discards);
    if (grimoire?.isActive(s)) {
      if (s.blind < 2 && s.armedCurse) grimoire.applyBlindStart(s, s.armedCurse);
      else grimoire.clearActiveCurse(s);
      s.armedCurse = null;
    }
    s.handCounts = {};
    s.lastType = "";
    s.playedCount = 0;
    if (s.ferryman) {
      for (const field of ["gemCall","riverId","wickRef","wickStage","reflectionId"]) delete s.ferryman[field];
    }
    s.flushesThisBlind = 0;
    familiarUnlocks.state(s).playedCards = {};
    s.discardCount = 0;
    s.lastScore = null;
    s.payout = null;
    s.hand = [];
    s.discardPile = [];
    s.draw = shuffle(s, [...s.deck]);
    // A new player's opening deal always demonstrates multiple suits, a court card, and an ace.
    if (!s.rules.composition && s.round === 1 && s.stats.handsPlayed === 0) {
      const top = () => s.draw.slice(-handSize(s));
      for (let n = 0; n < 100; n++) {
        const opening = top();
        if (new Set(opening.map(c=>c.suit)).size >= 3 && opening.some(c=>c.rank === 14) &&
          opening.some(c=>c.rank >= 11 && c.rank <= 13)) break;
        shuffle(s,s.draw);
      }
    }
    dispatch(s,"blindStart");
    if (s.discards > 0 && !(boss(s) && s.bossId === "famine")) {
      for (let i = 0; i < s.familiars.length; i++) {
        const ref = s.familiars[i];
        if (jokerOf(ref) === "Drunkard" && activeFamiliar(s,i)) {
          enqueueFamiliarEvent(s,{event:"blindStart",familiarId:ref,extraDiscards:1,discards:s.discards});
        }
      }
    }
    refill(s);
    dispatch(s,"firstDraw");
    if (s.blind === 2) discover(s,"boss_" + s.bossId);
    if (!s.hand.length) s.phase = "lost";
    return true;
  }
  const advance = s => {
    if (s.blind === 2) { s.ante++; s.blind = 0; setupAnte(s); } else s.blind++;
    s.target = blindInfo(s).target;
    ferryman.onArrival(s,marketApi);
  };
  function skipBlind(s) {
    if (s.phase !== "select" || s.blind === 2 || s.rules.noSkip) return false;
    const tag = s.tags[s.blind];
    const copies = 1 + (s.doubleTags || 0);
    s.doubleTags = 0;
    for (let copy=0;copy<copies;copy++) applySkipTag(s,tag);
    s.stats.skipped++;
    advance(s);
    return true;
  }
  function applySkipTag(s,tag) {
    const balance = s.money;
    discover(s,"tag_" + tag);
    if (tag === "coins") earn(s,7);
    if (tag === "fortune") earn(s,4 + s.discards);
    if (tag === "doubled") s.earnedBonus += 8;
    if (tag === "reroll") s.freeReroll = Number(s.freeReroll || 0) + 1;
    if (tag === "stars") {
      s.levels[mostPlayed(s)]++;
    }
    const {effect,value} = TAGS[tag] || {};
    if (effect === "cash") earn(s,value);
    if (effect === "bonus") s.earnedBonus += value;
    if (effect === "freeReroll") s.freeReroll = Number(s.freeReroll || 0) + 1;
    if (effect === "handLevel") s.levels[value.hand === "mostPlayed" ? mostPlayed(s) : value.hand] += value.levels;
    if (effect === "nextHands") s.nextBlind.hands = (s.nextBlind.hands || 0) + value;
    if (effect === "nextDiscards") s.nextBlind.discards = (s.nextBlind.discards || 0) + value;
    if (effect === "nextHandSize") s.nextBlind.handSize = (s.nextBlind.handSize || 0) + value;
    if (effect === "bossReroll") s.freeBossRerolls = (s.freeBossRerolls || 0) + 1;
    if (effect === "pack") (s.rewardPacks ??= []).push(value);
    let upgraded;
    if (effect === "edition") {
      upgraded = inventoryEdition(s,{kind:"familiar",edition:value});
      if (!upgraded) {
        if (s.nextEdition) (s.queuedEditions ??= []).push(value);
        else s.nextEdition = value;
      }
    }
    if (effect === "shopDiscount") s.nextShopDiscount = (s.nextShopDiscount || 1) * value;
    const receipt = (s.skipReceipts ??= []);
    if (upgraded) receipt[s.blind] = item(upgraded).name + " gained " + market.editions[value].name + ".";
    else if (effect === "edition") receipt[s.blind] = market.editions[value].name + " promised to the next Familiar without an edition.";
    else if (effect === "pack") receipt[s.blind] = "Earned a free " + item(value).name + ".";
    else if (tag === "reroll" || effect === "freeReroll") receipt[s.blind] = "Earned a free shop reroll.";
    else if (s.money > balance) receipt[s.blind] = "Collected $" + (s.money - balance) + ".";
    else if (tag === "stars") receipt[s.blind] = mostPlayed(s) + " reached level " + s.levels[mostPlayed(s)] + ".";
    else if (tag === "doubled") receipt[s.blind] = "Earned an extra $8 at the next payout.";
    else receipt[s.blind] = TAGS[tag]?.name || "Bonus claimed.";
  }
  const mostPlayed = s => Object.keys(HANDS).reduce((a,b) => (s.seenHands[b] || 0) > (s.seenHands[a] || 0) ? b : a);
  const bossRerollPrice = s => s.freeBossRerolls ? 0 : 10;
  const canRerollBoss = s => s.phase === "select" && s.blind === 2 && !s.bossDisabled &&
    (s.freeBossRerolls || s.bossRerollsUsed < power(s,"bossRerolls")) && affordable(s,bossRerollPrice(s));
  function rerollBoss(s) {
    if (!canRerollBoss(s)) return false;
    const cost = bossRerollPrice(s);
    const before = s.money;
    s.money -= cost;
    if (cost > 0 && s.money < 0 && s.money < before) emitCreditDebt(s,"rerollBoss",before,s.money);
    if (s.freeBossRerolls) s.freeBossRerolls--;
    else s.bossRerollsUsed++;
    s.bossId = drawBoss(s,s.bossId);
    s.target = blindInfo(s).target;
    return true;
  }
  const bossDisablePrice = s => s.bossWard ? 0 : 10;
  const canDisableBoss = s => s.phase === "select" && s.blind === 2 && !s.bossDisabled &&
    (s.bossWard || (s.bossDisablesUsed || 0) < power(s,"bossDisables")) && affordable(s,bossDisablePrice(s));
  function disableBoss(s) {
    if (!canDisableBoss(s)) return false;
    const cost = bossDisablePrice(s);
    const before = s.money;
    s.money -= cost;
    if (cost > 0 && s.money < 0 && s.money < before) emitCreditDebt(s,"disableBoss",before,s.money);
    if (s.bossWard) s.bossWard--;
    else s.bossDisablesUsed = (s.bossDisablesUsed || 0) + 1;
    dispelBoss(s);
    return true;
  }
  function dispelBoss(s) {
    if (s.bossDisabled) return;
    const guard = boss(s);
    s.bossDisabled = true;
    s.target = blindInfo(s).target;
    if (guard && s.phase === "play") {
      if (guard.rule === "reduceHands") s.hands += guard.value;
      if (s.bossId === "famine" && !hasJoker(s,"Burglar")) s.discards = Math.max(0,
        s.rules.discards + (stake(s).discards || 0) + power(s,"discards") + s.blindMods.discards +
        jokerCount(s,"Drunkard") + 3*jokerCount(s,"Merry Andy") - s.discardCount);
      refill(s);
      if (s.score >= s.target) clearBlind(s, s.lastScore || {name: s.lastType || "High Card"}, s.hand);
    }
  }
  function matching(ids, min, max, source) {
    if (!Array.isArray(ids) || ids.length < min || ids.length > max || new Set(ids).size !== ids.length) return null;
    const cards = ids.map(id => source.find(c=>c.id === id));
    return cards.every(Boolean) ? cards : null;
  }
  function suitMatch(card,suit,smeared = false,wild = true) {
    return card.enhancement !== "stone" && (card.suit === suit || (wild && card.enhancement === "wild") ||
      (smeared && "HD".includes(card.suit) === "HD".includes(suit)));
  }
  function evaluate(cards, allowGap = false, four = false, smeared = false, wildAllowed = () => true, deckRanks = null, below = null) {
    const ranked = cards.filter(card=>card.enhancement !== "stone");
    const groups = new Map();
    for (const card of ranked) {
      if (!groups.has(card.rank)) groups.set(card.rank,[]);
      groups.get(card.rank).push(card);
    }
    const sets = [...groups.values()].sort((a,b)=>b.length-a.length || b[0].rank-a[0].rank);
    const many = sets[0]?.length || 0;
    const second = sets[1]?.length || 0;
    const need = four ? 4 : 5;
    const flushSuit = Object.keys(SUITS).find(suit=>ranked.filter(c=>suitMatch(c,suit,smeared,wildAllowed(c))).length >= need);
    const flush = flushSuit ? ranked.filter(c=>suitMatch(c,flushSuit,smeared,wildAllowed(c))) : [];
    let straightRanks = [], crownSkip;
    // An ace can anchor either end, never wrap through the middle of a straight.
    for (let start=1;start<=14;start++) {
      if (!groups.has(start === 1 ? 14 : start)) continue;
      const path = [start];
      let gap = 0, freeSkip;
      for (let next=start+1;next<=14;next++) {
        if (next === 14 && start === 1) break;
        if (groups.has(next)) {
          path.push(next);
          gap = 0;
        } else if (!deckRanks || deckRanks.has(next)) {
          // Wayfinder gets one gap per interval. The Crown gets one extra
          // skip across the whole straight, and absent ranks cost nothing.
          if (++gap > Number(allowGap)) {
            if (!deckRanks || freeSkip) break;
            freeSkip = next;
          }
        }
      }
      if (path.length >= need && path.length >= straightRanks.length) {
        straightRanks = path;
        crownSkip = freeSkip;
      }
    }
    const straight = ranked.filter(c=>straightRanks.includes(c.rank) || (c.rank === 14 && straightRanks[0] === 1));
    const contains = {"Pair":many>=2,"Two Pair":second>=2,"Three of a Kind":many>=3,"Four of a Kind":many>=4,
      Straight:!!straight.length,Flush:!!flush.length};
    const ceiling = below ? handOrder.indexOf(below) : handOrder.length;
    const allowed = name => handOrder.indexOf(name) < ceiling;
    const sizes = {"Five of a Kind":5,"Four of a Kind":4,"Three of a Kind":3,Pair:2};
    let name;
    if (many === 5 && flush.length && allowed("Flush Five")) name = "Flush Five";
    else if (many === 3 && second === 2 && flush.length && allowed("Flush House")) name = "Flush House";
    else if (many >= 5 && allowed("Five of a Kind")) name = "Five of a Kind";
    else if (flush.length && straight.length && allowed("Straight Flush")) name = "Straight Flush";
    else if (many >= 4 && allowed("Four of a Kind")) name = "Four of a Kind";
    else if (many === 3 && second === 2 && allowed("Full House")) name = "Full House";
    else if (flush.length && allowed("Flush")) name = "Flush";
    else if (straight.length && allowed("Straight")) name = "Straight";
    else if (many >= 3 && allowed("Three of a Kind")) name = "Three of a Kind";
    else if (second >= 2 && allowed("Two Pair")) name = "Two Pair";
    else if (many >= 2 && allowed("Pair")) name = "Pair";
    else if (allowed("High Card")) name = "High Card";
    else return null;
    let scoring;
    if (sizes[name]) scoring = sets[0].slice(0,sizes[name]);
    else if (name === "Two Pair") scoring = [...sets[0].slice(0,2),...sets[1].slice(0,2)];
    else if (name === "Flush") scoring = flush;
    else if (name === "Straight") scoring = straight;
    else if (name === "Straight Flush") scoring = [...straight,...flush];
    else if (name === "High Card") scoring = ranked.length ? [ranked.reduce((a,b)=>a.rank >= b.rank ? a : b)] : [];
    else scoring = ranked;
    // Credit only gaps between cards in the chosen straight.
    let skippedRank;
    const crownSkips = [];
    for (let i=1;i<straightRanks.length;i++) {
      for (let rank=straightRanks[i-1]+1;rank<straightRanks[i];rank++) {
        if (deckRanks && (!deckRanks.has(rank) || rank === crownSkip)) crownSkips.push(rank);
        else skippedRank ??= rank;
      }
    }
    return {name,contains,flushSuit,scoring:cards.filter(c=>scoring.includes(c) || c.enhancement === "stone"),
      ...(skippedRank && {skippedRank}),...(crownSkips.length && {crownSkips})};
  }
  const crownRanks = s => ownsPrismatic(s,"hollow_crown") ? new Set(s.deck.map(jokerRules.rankOf)) : null;
  const classify = (s,cards,below,four = hasJoker(s,"Four Fingers"),smeared = hasJoker(s,"Smeared Joker")) =>
    evaluate(cards,hasJoker(s,"Shortcut"),four,smeared,c=>!debuffed(s,c),crownRanks(s),below);
  // Probe hand shapes without starting a score pass or advancing the RNG.
  // A sleeping Wick leaves its slot occupied, even when that slot is silenced.
  function scoringView(s) {
    return ownsPrismatic(s,"witchlight_wick") && s.ferryman.wickStage === "asleep"
      ? {...s,familiars:s.familiars.map(ref=>ref===s.ferryman.wickRef ? null : ref)} : s;
  }
  function drawRules(s) {
    s = scoringView(s);
    const four = hasJoker(s,"Four Fingers"), smeared = hasJoker(s,"Smeared Joker");
    const gap = hasJoker(s,"Shortcut"), ranks = crownRanks(s);
    const wild = c=>c.enhancement === "wild" && !debuffed(s,c);
    return {
      required:four ? 4 : 5, smeared, wild,
      suited:(card,suit)=>suitMatch(card,suit,smeared,wild(card)),
      straight:cards=>evaluate(cards,gap,four,smeared,wild,ranks).contains.Straight
    };
  }
  function riverStrength(hand) {
    const ranks = hand.scoring.filter(c=>c.enhancement !== "stone").map(c=>c.rank);
    const groups = new Map();
    for (const rank of ranks) groups.set(rank,1+(groups.get(rank) || 0));
    if (hand.name.includes("Straight") && groups.has(14) && Math.min(...groups.keys()) <= 3) {
      groups.set(1,groups.get(14));
      groups.delete(14);
    }
    const ranked = [...groups].sort(([a,aCount],[b,bCount])=>bCount-aCount || b-a);
    return [handOrder.indexOf(hand.name),...ranked.map(([rank])=>rank),hand.scoring.length];
  }
  function strongerRiverHand(candidate,current) {
    const a = riverStrength(candidate), b = riverStrength(current);
    for (let i=0;i<Math.max(a.length,b.length);i++) {
      if (a[i] !== b[i]) return (a[i] || 0) > (b[i] || 0);
    }
    return false;
  }
  const riverCard = s => ownsPrismatic(s,"painted_river") && s.deck.find(card=>card.id === s.ferryman.riverId);
  function classifyPlay(s,played,below,four,smeared) {
    const river = riverCard(s);
    const read = cards => classify(s,cards,below,four,smeared);
    if (!river) return read(played);
    const six = [...played,river];
    if (six.length <= 5) return read(six);
    // Keep all five played cards on ties. Otherwise use the strongest poker hand available.
    let best = read(played);
    for (const dropped of played) {
      const candidate = read(six.filter(card=>card !== dropped));
      if (!candidate) continue;
      if (!best || strongerRiverHand(candidate,best)) best = candidate;
    }
    return best;
  }
  function callGem(s,name) {
    if (s.phase !== "play" || s.playedCount || s.discardCount || !ownsPrismatic(s,"uncut_gem") ||
        !Object.hasOwn(HANDS,name) || (HANDS[name].secret && !s.seenHands[name])) return false;
    s.ferryman.gemCall = name;
    return true;
  }
  function reflectionChoices(s,ids) {
    if (s.phase !== "play" || !ownsPrismatic(s,"fifth_reflection")) return [];
    const cards = matching(ids,1,5,s.hand);
    if (!cards || cards.length < 4) return [];
    const smeared = hasJoker(s,"Smeared Joker");
    const suited = (c,suit)=>suitMatch(c,suit,smeared,!debuffed(s,c));
    if (!jokerRules.suitsCovered({suited},Object.keys(SUITS),cards)) return [];
    const scoring = hasJoker(s,"Splash") ? cards : classify(s,cards).scoring;
    return scoring.filter(card=>!debuffed(s,card)).map(card=>card.id);
  }
  function reflectCard(s,ids,id) {
    if (!reflectionChoices(s,ids).includes(id)) return false;
    s.ferryman.reflectionId = id;
    return true;
  }
  const scoringRuns = new WeakSet();
  function wickChoices(s) {
    if (s.phase !== "play" || !ownsPrismatic(s,"witchlight_wick") || s.ferryman.wickStage) return [];
    return s.familiars.filter((ref,index)=>{
      if (!activeFamiliar(s,index)) return false;
      const owner = resolvedOwner(s,ref);
      const name = owner && jokerOf(owner);
      const rule = jokerRules.rules[name];
      const edition = market.splitVariant(ref).edition;
      return rule?.hand || rule?.scoredCard || rule?.heldCard || rule?.before || name === "Baseball Card" ||
        (edition && edition !== "negative");
    });
  }
  function snuffWick(s,ref) {
    if (!wickChoices(s).includes(ref)) return false;
    s.ferryman.wickRef = ref;
    s.ferryman.wickStage = "asleep";
    return true;
  }
  function wickTriggers(s,ref) {
    return scoringRuns.has(s) && ownsPrismatic(s,"witchlight_wick") &&
      s.ferryman.wickStage === "lit" && s.ferryman.wickRef === ref ? 3 : 1;
  }
  function debuffed(s, card) {
    const guard = boss(s);
    if (!guard || !card) return false;
    return (guard.suit && suitMatch(card,guard.suit,hasJoker(s,"Smeared Joker"))) ||
      (s.bossId === "veil" && isFace(s,card));
  }
  const baseId = id => market.splitVariant(id).id;
  function earn(s,amount) {
    s.money += amount;
    if (s.money >= 400) familiarUnlocks.award(s,"Satellite");
    s.stats.moneyEarned += Math.max(0,amount);
  }
  function countUse(s,id) {
    const uses = s.stats.itemUses ??= {};
    const key = baseId(id);
    uses[key] = (uses[key] || 0) + 1;
  }
  const jokerOf = ref => content.familiars[baseId(ref)]?.joker;
  const memoryKey = ref => market.splitVariant(ref).instance || baseId(ref);
  const memoryOf = (s,ref) => s.jokerMemory[memoryKey(ref)] ??= {};
  function bossSilences(s,index) {
    return s.phase === "play" && index >= 0 && index < bossValue(s,"noJokers");
  }
  function activeFamiliar(s,index) {
    const ref = s.familiars[index];
    if (!ref || bossSilences(s,index) || s.rules.noFamiliarEffects) return false;
    if (scoringRuns.has(s) && ownsPrismatic(s,"witchlight_wick") && s.ferryman.wickStage === "asleep" && s.ferryman.wickRef === ref) return false;
    return market.splitVariant(ref).sticker !== "perishable" || (s.jokerMemory[memoryKey(ref)]?.age || 0) < 5;
  }
  const jokerCount = (s,name) => s.familiars.filter((ref,i)=>jokerOf(ref) === name && activeFamiliar(s,i)).length;
  const hasJoker = (s,name) => jokerCount(s,name) > 0;
  const funds = s => s.money + 20 * jokerCount(s,"Credit Card");
  const affordable = (s,cost) => cost === 0 || funds(s) >= cost;
  const isFace = (s,c) => hasJoker(s,"Pareidolia") || (c.enhancement !== "stone" && c.rank >= 11 && c.rank <= 13);
  const eternal = ref => market.splitVariant(ref).sticker === "eternal";
  function resolvedOwner(s,ref) {
    const seen = new Set();
    const original = ref;
    while (ref && !seen.has(ref)) {
      const i = s.familiars.indexOf(ref);
      if (!activeFamiliar(s,i)) return null;
      seen.add(ref);
      const def = content.familiars[baseId(ref)];
      if (original !== ref && !def.copyable) return null;
      if (def.joker === "Blueprint") ref = s.familiars[i+1];
      else if (def.joker === "Brainstorm") ref = s.familiars[0];
      else return ref;
    }
    return null;
  }
  function rollTargets(s) {
    const roll = {rng:hash(s.seed + ":joker-targets:" + s.round)};
    const ranked = s.deck.filter(card=>card.enhancement !== "stone");
    const target = () => ranked.length ? choose(roll,ranked) : {rank:14,suit:"S"};
    const {rank,suit} = target();
    const different = (values,last) => values.filter(x=>x !== last);
    s.jokerTargets = {idol:{rank,suit},rank:target().rank,castle:target().suit,
      ancient:choose(roll,different(Object.keys(SUITS),s.jokerTargets?.ancient)),
      hand:choose(roll,different(Object.keys(HANDS).filter(h=>!HANDS[h].secret || s.seenHands[h]),s.jokerTargets?.hand))};
  }
  function removeFamiliar(s,ref) {
    const index = s.familiars.indexOf(ref);
    if (index < 0 || eternal(ref)) return false;
    s.familiars.splice(index,1);
    delete s.jokerMemory[memoryKey(ref)];
    return true;
  }
  function destroyCards(s,cards) {
    const ids = new Set(cards.map(c=>c.id));
    const destroyed = s.deck.filter(c=>ids.has(c.id));
    if (!destroyed.length) return;
    if (s.ferryman?.iouIndex != null) {
      s.ferryman.iouIndex -= s.draw.slice(0,s.ferryman.iouIndex).filter(c=>ids.has(c.id)).length;
    }
    for (const zone of ["deck","draw","hand","discardPile"]) s[zone] = s[zone].filter(c=>!ids.has(c.id));
    if (s.pack?.hand) s.pack.hand = s.pack.hand.filter(c=>!ids.has(c.id));
    dispatch(s,"destroyed",{cards:destroyed});
  }
  function duplicateFamiliar(s,source) {
    if (!s.familiars.length || s.familiars.length >= capacity(s).familiars) return;
    source ??= choose(s,s.familiars);
    const {id,edition,sticker} = market.splitVariant(source);
    const copy = uniqueRef(s,market.withVariant(id,edition === "negative" ? null : edition,sticker));
    s.familiars.push(copy);
    familiarUnlocks.inventory(s);
    s.jokerMemory[memoryKey(copy)] = {...memoryOf(s,source)};
  }
  function uniqueRef(s,ref) {
    const plain = market.splitVariant(ref);
    const canonical = market.withVariant(plain.id,plain.edition,plain.sticker);
    if (![...s.familiars,...s.consumables].some(r=>memoryKey(r) === plain.id)) return canonical;
    s.nextInstance = (s.nextInstance || 0) + 1;
    return market.withVariant(plain.id,plain.edition,plain.sticker,"i"+s.nextInstance);
  }
  function eventContext(s,extra) {
    const smeared = hasJoker(s,"Smeared Joker");
    const probability = 2 ** jokerCount(s,"Oops! All 6s");
    return {s,...extra,capacity:capacity(s),joker:jokerOf,eternal,random:()=>random(s),
      chance:n=>random(s) < probability / n,choose:a=>a.length ? choose(s,a) : null,
      debuffed:card=>debuffed(s,card),face:card=>isFace(s,card),suited:(c,suit)=>suitMatch(c,suit,smeared,!debuffed(s,c)),
      randomCard:()=>({rank:2+Math.floor(random(s)*13),suit:choose(s,Object.keys(SUITS))}),
      remove:ref=>removeFamiliar(s,ref),sellPrice:ref=>sellPrice(s,ref),
      addCard:(card,zone)=>addCard(s,card,zone),updateCard:(card,patch)=>updateCard(s,card,patch),
      destroyCards:cards=>destroyCards(s,cards),
      raisePrice:ref=>{const m=memoryOf(s,ref); m.sellBonus=(m.sellBonus || 0)+1;},
      disableBoss:()=>dispelBoss(s),duplicateFamiliar:()=>duplicateFamiliar(s),
      negativeCopy:ref=>{
        if (acquire(s,market.withVariant(baseId(ref),"negative"))) {
          s.jokerMemory[memoryKey(s.consumables.at(-1))] = {...s.jokerMemory[memoryKey(ref)]};
        }
      }};
  }
  const growthStatOf = jokerName => {
    if (["Runner","Square Joker","Wee Joker","Castle"].includes(jokerName)) return "chips";
    if (["Madness","Hologram","Vampire","Obelisk","Constellation","Glass Joker","Lucky Cat","Campfire","Canio","Hit the Road","Yorick"].includes(jokerName)) return "xmult";
    if (["Ceremonial Dagger","Flash Card","Red Card","Spare Trousers","Ride the Bus","Green Joker"].includes(jokerName)) return "mult";
    return null;
  };
  const growthLabel = growth => growth.stat === "xmult"
    ? "Banked ×" + Number(growth.after.toFixed(2))
    : "Banked +" + growth.after + (growth.stat === "chips" ? " Chips" : " Mult");
  const cardContributor = c => ({cardId:c.id,rank:c.rank,suit:c.suit});
  let scoreFactSink = null;
  function emitCreditDebt(s,event,before,after,itemId) {
    const creditRef = s.familiars.find((ref,i)=>jokerOf(ref) === "Credit Card" && activeFamiliar(s,i));
    if (!creditRef) return;
    const borrowed = Math.max(0,Math.min(0,before) - after);
    if (borrowed <= 0) return;
    countUse(s,creditRef);
    enqueueFamiliarEvent(s,{
      event,familiarId:creditRef,
      debt:{before,after,borrowed},
      ...(itemId && {itemId})
    });
  }
  function emitFamiliarFact(s,fact,stepText,at) {
    if (!familiarEvents.has(s)) familiarEvents.set(s,[]);
    const list = familiarEvents.get(s);
    if (at && Number.isInteger(at.ev) && at.ev <= list.length) list.splice(at.ev,0,fact);
    else list.push(fact);
    if (scoreFactSink && stepText) scoreFactSink(fact,item(fact.familiarId)?.name || "",stepText,at?.step);
  }
  function callJoker(s,ref,event,context,receive,owner = resolvedOwner(s,ref)) {
    if (!owner) return;
    const jName = jokerOf(owner);
    const handler = jokerRules.rules[jName]?.[event];
    if (!handler) return;
    const rule = jokerRules.rules[jName];
    const scoringEvent = ["scoredCard","heldCard","hand"].includes(event) ||
      (event === "before" && !rule.hand && !rule.scoredCard && !rule.heldCard);
    const times = scoringEvent ? wickTriggers(s,ref) : 1;
    for (let i=0;i<times;i++) performJoker(s,ref,event,context,receive,owner,jName,handler);
  }
  function performJoker(s,ref,event,context,receive,owner,jName,handler) {
    const memory = context.soldMemory || memoryOf(s,owner);
    const copied = ref !== owner;
    const gStat = growthStatOf(jName);
    const prevBonus = memory.bonus || 0;
    const prevYorick = jName === "Yorick" ? 1 + Math.floor((memory.discarded || 0) / 23) : 0;
    const levelBefore = context.name ? s.levels[context.name] : null;
    const removed = [];
    const stripped = [];
    const destroyed = [];
    const tallies = [];
    const create = pool => {
      const created = [];
      if (!generate(s,pool,created)) return false;
      countUse(s,ref);
      const fact = {
        event,familiarId:ref,created,
        ...(context.card && {cardId:context.card.id}),
        ...(context.pass != null && {pass:context.pass}),
        ...(copied && {copiedFrom:owner})
      };
      emitFamiliarFact(s,fact,"Created " + (item(created[0]?.id)?.name || "Spell"));
      return true;
    };
    const addCardTracked = (card,zone) => {
      const evIdx = familiarEvents.get(s)?.length || 0;
      const stepIdx = scoreFactSink?.count?.();
      const copy = context.addCard(card,zone);
      if (copy) {
        countUse(s,ref);
        const cardAdded = {
          cardId:copy.id,zone:zone || (s.phase === "play" ? "hand" : "deck"),
          ...(copy.enhancement && {enhancement:copy.enhancement}),
          ...(copy.seal && {seal:copy.seal})
        };
        const isClone = jName === "DNA";
        const fact = {
          event,familiarId:ref,cardAdded,
          ...(isClone && {
            cardId:card.id,
            cloned:{cardId:copy.id,sourceCardId:card.id,rank:copy.rank,suit:copy.suit}
          }),
          ...(copied && {copiedFrom:owner})
        };
        const label = isClone ? "Cloned " + cardLabel(copy) : "Added " + (copy.enhancement === "stone" ? "Stone Card" : cardLabel(copy));
        emitFamiliarFact(s,fact,label,{ev:evIdx,step:stepIdx});
      }
      return copy;
    };
    const updateCardTracked = (card,patch) => {
      const prevTally = card?.tallyChips || 0;
      const hadEnh = Boolean(card?.enhancement);
      context.updateCard(card,patch);
      if (patch && patch.tallyChips != null && patch.tallyChips > prevTally) {
        tallies.push({cardId:card.id,before:prevTally,after:patch.tallyChips,delta:patch.tallyChips - prevTally});
      }
      if (hadEnh && patch && patch.enhancement === null) stripped.push(card);
    };
    const removeTracked = target => {
      const ok = context.remove(target);
      if (ok) removed.push(target);
      return ok;
    };
    const destroyTracked = cards => {
      for (const c of cards || []) destroyed.push(c);
      return context.destroyCards(cards);
    };
    const result = handler({
      ...context,create,memory,ref,owner,copied,
      addCard:addCardTracked,updateCard:updateCardTracked,remove:removeTracked,destroyCards:destroyTracked
    });
    for (const tally of tallies) {
      countUse(s,ref);
      const fact = {
        event,familiarId:ref,cardId:tally.cardId,pass:context.pass || 0,tally,
        ...(copied && {copiedFrom:owner})
      };
      emitFamiliarFact(s,fact,"+" + tally.delta + " Perm Chips");
    }
    if (levelBefore != null && s.levels[context.name] > levelBefore) {
      countUse(s,ref);
      const fact = {
        event,familiarId:ref,
        levelUp:{hand:context.name,before:levelBefore,after:s.levels[context.name]},
        ...(context.cards?.length && {contributors:context.cards.map(cardContributor)}),
        ...(copied && {copiedFrom:owner})
      };
      emitFamiliarFact(s,fact,context.name + " Lv." + s.levels[context.name]);
    }
    if (gStat) {
      let before, after;
      if (jName === "Yorick") {
        before = prevYorick;
        after = 1 + Math.floor((memory.discarded || 0) / 23);
      } else if (gStat === "xmult") {
        before = Number((1 + prevBonus).toFixed(2));
        after = Number((1 + (memory.bonus || 0)).toFixed(2));
      } else {
        before = prevBonus;
        after = memory.bonus || 0;
      }
      if (after > before) {
        countUse(s,ref);
        const growth = {stat:gStat,before,after};
        let contribCards = null;
        if (jName === "Vampire" && stripped.length) contribCards = stripped;
        else if (jName === "Hit the Road" && context.cards) contribCards = context.cards.filter(c=>jokerRules.rankOf(c) === 11);
        else if (jName === "Castle" && context.cards) contribCards = context.cards.filter(c=>context.suited(c,s.jokerTargets?.castle));
        else if (jName === "Glass Joker" && context.cards) contribCards = context.cards.filter(c=>c.enhancement === "glass");
        else if (jName === "Canio" && context.cards) contribCards = context.cards.filter(c=>context.face(c));
        else if (context.cards?.length) contribCards = context.cards;
        const fact = {
          event,familiarId:ref,growth,
          ...(jName === "Hit the Road" && {charge:{...growth}}),
          ...(removed[0] && {victimId:removed[0]}),
          ...(context.card && {cardId:context.card.id}),
          ...(context.pass != null && {pass:context.pass}),
          ...(contribCards?.length && {contributors:contribCards.map(cardContributor)}),
          ...(copied && {copiedFrom:owner})
        };
        emitFamiliarFact(s,fact,growthLabel(growth));
      }
    }
    if (result && typeof result === "object" && ("chips" in result || "mult" in result || "xmult" in result ||
        "money" in result || "retriggers" in result)) receive(result,ref,owner,destroyed);
  }
  function dispatch(s,event,extra = {}) {
    const ctx = eventContext(s,extra);
    for (const ref of [...s.familiars]) callJoker(s,ref,event,ctx,(effect,id,owner,destroyed)=>{
      if (effect.money) {
        if (event === "cashBonus") s.earnedBonus += effect.money;
        else earn(s,effect.money);
        countUse(s,id);
        const jName = jokerOf(owner);
        let contribCards = null;
        if (event === "discard" && extra.cards) {
          if (jName === "Mail-In Rebate") contribCards = extra.cards.filter(c=>jokerRules.rankOf(c) === s.jokerTargets?.rank);
          else if (jName === "Faceless Joker") contribCards = extra.cards.filter(c=>isFace(s,c));
          else contribCards = extra.cards;
        }
        const fact = {
          event,familiarId:id,money:effect.money,
          ...(contribCards?.length && {contributors:contribCards.map(cardContributor)}),
          ...(destroyed?.length && {destroyed:destroyed.map(c=>c.id)}),
          ...(owner !== id && {copiedFrom:owner})
        };
        emitFamiliarFact(s,fact,"+$" + effect.money);
      }
    });
  }
  // Action feedback belongs to the current client, never to a saved run.
  const familiarEvents = new WeakMap();
  function enqueueFamiliarEvent(s,fact) {
    if (!familiarEvents.has(s)) familiarEvents.set(s,[]);
    familiarEvents.get(s).push(fact);
  }
  function drainFamiliarEvents(s) {
    const events = familiarEvents.get(s) || [];
    familiarEvents.delete(s);
    return events;
  }
  function preview(s,ids) {
    if (s.phase !== "play" || !ids?.length) return null;
    // Pre-scoring effects can change permanent cards, RNG, money and hand levels.
    // The preview runs the very same turn on an isolated state.
    return scoreHand(structuredClone({...s,lastScore:null}),ids);
  }
  // One set of zero-score rules for the selection, the roost and the score.
  function blockReason(s,cards,name) {
    const guard = boss(s);
    if (!guard) return null;
    const zero = reason=>guard.name+" · "+reason+" (scores 0)";
    if (s.bossId === "lock" && cards.length !== 5) return zero("Play exactly 5 cards");
    if (guard.rule === "capCards" && cards.length > guard.value) return zero("Play at most "+guard.value+" cards");
    if (guard.rule === "minCards" && cards.length < guard.value) return zero("Play at least "+guard.value+" cards");
    if (s.bossId === "mirror" && s.lastType === name) return zero("Cannot repeat "+name);
    if (guard.rule === "uniqueHands" && (s.handCounts?.[name] || 0) >= guard.value)
      return zero(name+" already scored "+guard.value+"× this blind");
    return null;
  }
  function scoreRuling(s,scored) {
    const guard = boss(s);
    if (!guard) return null;
    const note = text=>guard.name+" · "+text;
    const names = cards=>cards.map(cardLabel).join(" ");
    const muted = scored.filter(c=>debuffed(s,c));
    if (muted.length) return note("No card Chips or effects from "+names(muted));
    const first = scored.slice(0,guard.value);
    switch (guard.rule) {
      case "noCardChips": {
        const ranks = first.filter(c=>c.enhancement !== "stone");
        if (ranks.length) return note("No rank Chips from "+names(ranks));
        break;
      }
      case "noEnhancements": {
        const affected = first.filter(c=>c.enhancement);
        if (affected.length) return note("Enhancements off for "+names(affected));
        break;
      }
      case "firstHand": if (!s.playedCount) return note("Opening hand earns half Chips"); break;
      case "slowStart": if (s.playedCount < 2) return note("Lose up to "+guard.value+" Chips"); break;
      case "halveChips": return note("Keep "+Math.round(guard.value*100)+"% of Chips");
      case "halveMult": return note("Keep "+Math.round(guard.value*100)+"% of Mult");
      case "noJokers": {
        const silent = s.familiars.slice(0,guard.value).map(ref=>item(ref)?.name).filter(Boolean);
        if (silent.length) return note("Silenced "+silent.join(" and "));
        break;
      }
    }
    return null;
  }
  function selectionWarning(s, selectedIds) {
    if (!s || s.phase !== "play" || !selectedIds?.length || !boss(s)) return null;
    s = scoringView(s);
    const cards = matching(selectedIds, 1, 5, s.hand);
    if (!cards) return null;
    const hand = classifyPlay(s,cards);
    return blockReason(s,cards,hand.name) || scoreRuling(s,scoringCards(s,cards,hand));
  }
  function matchingFamiliars(s, selectedIds) {
    if (!s || s.phase !== "play" || !selectedIds?.length || !Array.isArray(s.familiars)) return [];
    if (ownsPrismatic(s,"witchlight_wick") && s.ferryman.wickStage === "asleep") {
      scoringRuns.add(s);
      try { return matchingScoringFamiliars(s,selectedIds); }
      finally { scoringRuns.delete(s); }
    }
    return matchingScoringFamiliars(s,selectedIds);
  }
  function matchingScoringFamiliars(s,selectedIds) {
    const cards = matching(selectedIds, 1, 5, s.hand);
    if (!cards) return [];
    const hand = classifyPlay(s,cards);
    const {name, contains, skippedRank} = hand;
    const scored = scoringCards(s,cards,hand);
    const guard = boss(s);
    if (blockReason(s,cards,name)) {
      return s.familiars.filter((ref, i) => activeFamiliar(s, i) && jokerOf(resolvedOwner(s, ref)) === "Matador");
    }
    const smeared = hasJoker(s, "Smeared Joker");
    const suited = (c, suit) => suitMatch(c, suit, smeared, !debuffed(s, c));
    const face = c => isFace(s, c);
    const naturalFace = c => c.enhancement !== "stone" && c.rank >= 11 && c.rank <= 13;
    const rankOf = c => jokerRules.rankOf(c);
    const active = scored.filter(c => !debuffed(s, c));
    const noEnhCount = bossValue(s, "noEnhancements");
    const effEnh = new Map(scored.map((c, idx) => [c.id, idx < noEnhCount ? null : (c.enhancement || null)]));
    const beforeEnh = new Map(active.map(c => [c.id, c.enhancement || null]));
    let vampireGains = false;
    for (let i = 0; i < s.familiars.length; i++) {
      if (!activeFamiliar(s, i)) continue;
      const owner = resolvedOwner(s, s.familiars[i]);
      if (!owner) continue;
      const jName = jokerOf(owner);
      if (jName === "Midas Mask") {
        for (const c of active) if (face(c)) beforeEnh.set(c.id, "gold");
      } else if (jName === "Vampire" && owner === s.familiars[i]) {
        for (const c of active) {
          if (beforeEnh.get(c.id)) {
            beforeEnh.set(c.id, null);
            vampireGains = true;
          }
        }
      }
    }
    for (let idx = 0; idx < scored.length; idx++) {
      const c = scored[idx];
      if (idx >= noEnhCount && beforeEnh.has(c.id)) effEnh.set(c.id, beforeEnh.get(c.id));
    }
    const held = s.hand.filter(c => !selectedIds.includes(c.id));
    const dnaActive = !s.playedCount && cards.length === 1 && hasJoker(s, "DNA");
    const effectiveHeld = dnaActive ? [...held, {...cards[0], id: "__dna_preview__"}] : held;
    const activeHeld = effectiveHeld.filter(c => !debuffed(s, c));
    const lowestHeld = effectiveHeld.filter(c => rankOf(c)).reduce((low, c) =>
      !low || c.rank <= low.rank ? c : low, null);
    function suitsCovered(wanted, pool) {
      function match(i, remaining) {
        return i === wanted.length || remaining.some((card, index) => suited(card, wanted[i]) &&
          match(i + 1, remaining.filter((_, j) => index !== j)));
      }
      return match(0, pool);
    }
    const bossTriggered = Boolean(scored.some(c => debuffed(s, c)) ||
      (guard && (["halveChips","halveMult","noCardChips"].includes(guard.rule) ||
      (guard.rule === "firstHand" && !s.playedCount) || (guard.rule === "slowStart" && s.playedCount < 2) ||
      (guard.rule === "noEnhancements" && scored.slice(0, guard.value).some(c => c.enhancement)))));
    const lastHand = s.hands === 1;
    const probability = 2 ** jokerCount(s, "Oops! All 6s");
    const cap = capacity(s);
    const hasSpellSpace = !s.rules?.noSpells && s.consumables.length < cap.consumables;
    const seenValues = Object.values(s.seenHands || {});
    const maxSeen = seenValues.length ? Math.max(0, ...seenValues) : 0;
    const uncommonsActive = s.familiars.some((r, idx) => activeFamiliar(s, idx) && item(r)?.rarity === "Uncommon");
    let fourFingersHelps = null;
    let smearedHelps = null;
    let pareidoliaHelps = null;
    const willTrigger = (jName, mem, owner) => {
      switch (jName) {
        case "Joker":
        case "Gros Michel":
        case "Supernova":
        case "Cavendish":
        case "Stuntman":
        case "Abstract Joker":
        case "Green Joker":
          return true;
        case "Greedy Joker":
        case "Rough Gem":
          return active.some(c => suited(c, "D"));
        case "Lusty Joker":
          return active.some(c => suited(c, "H"));
        case "Wrathful Joker":
        case "Arrowhead":
          return active.some(c => suited(c, "S"));
        case "Gluttonous Joker":
        case "Onyx Agate":
          return active.some(c => suited(c, "C"));
        case "Jolly Joker":
        case "Sly Joker":
        case "The Duo":
          return Boolean(contains.Pair);
        case "Zany Joker":
        case "Wily Joker":
        case "The Trio":
          return Boolean(contains["Three of a Kind"]);
        case "Mad Joker":
        case "Clever Joker":
          return Boolean(contains["Two Pair"]);
        case "Crazy Joker":
        case "Devious Joker":
        case "The Order":
          return Boolean(contains.Straight);
        case "Droll Joker":
        case "Crafty Joker":
        case "The Tribe":
          return Boolean(contains.Flush);
        case "The Family":
          return Boolean(contains["Four of a Kind"]);
        case "Half Joker":
          return cards.length <= 3;
        case "Joker Stencil":
          return Math.max(1, cap.familiars - s.familiars.length +
            s.familiars.filter(r => jokerOf(r) === "Joker Stencil").length) > 1;
        case "Mime":
          return activeHeld.length > 0;
        case "Banner":
          return s.discards > 0;
        case "Mystic Summit":
          return !s.discards;
        case "Loyalty Card":
          return ((mem.turn || 0) + 1) % 6 === 0;
        case "Dusk":
          return lastHand && active.length > 0;
        case "Raised Fist":
          return Boolean(lowestHeld && !debuffed(s, lowestHeld));
        case "Fibonacci":
          return active.some(c => [14,2,3,5,8].includes(rankOf(c)));
        case "Steel Joker":
          return s.deck.some(c => c.enhancement === "steel");
        case "Scary Face":
        case "Smiley Face":
        case "Photograph":
        case "Sock and Buskin":
        case "Midas Mask":
          return active.some(face);
        case "Hack":
          return active.some(c => [2,3,4,5].includes(rankOf(c)));
        case "Even Steven":
          return active.some(c => [2,4,6,8,10].includes(rankOf(c)));
        case "Odd Todd":
          return active.some(c => [14,3,5,7,9].includes(rankOf(c)));
        case "Scholar":
          return active.some(c => rankOf(c) === 14);
        case "Ride the Bus":
          return !active.some(face);
        case "Blackboard":
          return effectiveHeld.every(c => suited(c, "S") || suited(c, "C"));
        case "Runner":
          return (mem.bonus || 0) > 0 || Boolean(contains.Straight);
        case "Ice Cream":
          return 100 - 5 * (mem.spent || 0) > 0;
        case "DNA":
          return !s.playedCount && cards.length === 1;
        case "Blue Joker":
          return s.draw.length > 0;
        case "Sixth Sense":
          return !s.playedCount && cards.length === 1 && rankOf(cards[0]) === 6;
        case "Hiker":
          return active.length > 0;
        case "Superposition":
          return Boolean(contains.Straight) && scored.some(c => rankOf(c) === 14) &&
            hasSpellSpace && spellPool(s, "spell").length > 0;
        case "To Do List":
          return name === s.jokerTargets?.hand;
        case "Card Sharp":
          return (s.handCounts?.[name] || 0) > 0;
        case "Square Joker":
          return (mem.bonus || 0) > 0 || cards.length === 4;
        case "Séance":
          return name === "Straight Flush" && hasSpellSpace && spellPool(s, "spectral").length > 0;
        case "Vampire":
          return (mem.bonus || 0) > 0 || vampireGains;
        case "Hologram":
          return (mem.bonus || 0) > 0 || dnaActive;
        case "Vagabond":
          return s.money <= 4 && hasSpellSpace && spellPool(s, "spell").length > 0;
        case "Baron":
          return activeHeld.some(c => rankOf(c) === 13);
        case "Obelisk":
          return (s.seenHands?.[name] || 0) < maxSeen;
        case "Erosion":
          return s.startingDeckSize > s.deck.length;
        case "Fortune Teller":
          return s.stats.spellsCast > 0;
        case "Stone Joker":
          return s.deck.some(c => c.enhancement === "stone");
        case "Bull":
          return s.money > 0;
        case "Popcorn":
          return 20 - 4 * (mem.spent || 0) > 0;
        case "Spare Trousers":
          return (mem.bonus || 0) > 0 || Boolean(contains["Two Pair"]);
        case "Ancient Joker":
          return Boolean(s.jokerTargets?.ancient && active.some(c => suited(c, s.jokerTargets.ancient)));
        case "Ramen":
          return 2 - (mem.discarded || 0) / 100 > 1;
        case "Walkie Talkie":
          return active.some(c => [4,10].includes(rankOf(c)));
        case "Seltzer":
          return active.length > 0 && (mem.spent || 0) < 10;
        case "Golden Ticket":
          return active.some(c => effEnh.get(c.id) === "gold");
        case "Acrobat":
          return lastHand;
        case "Swashbuckler":
          return s.familiars.filter(r => r !== owner).reduce((sum, r) => sum + sellPrice(s, r), 0) > 0;
        case "Throwback":
          return (s.stats?.skipped || 0) > 0;
        case "Hanging Chad":
          return Boolean(scored[0] && !debuffed(s, scored[0]));
        case "Flower Pot":
          return suitsCovered(["H","D","S","C"], scored.filter(c => c.enhancement !== "wild" || !debuffed(s, c)));
        case "Wee Joker":
          return (mem.bonus || 0) > 0 || active.some(c => rankOf(c) === 2);
        case "The Idol":
          return Boolean(s.jokerTargets?.idol && active.some(c =>
            rankOf(c) === s.jokerTargets.idol.rank && suited(c, s.jokerTargets.idol.suit)));
        case "Seeing Double":
          return ["S","H","D"].some(suit => suitsCovered(["C", suit], active));
        case "Matador":
          return bossTriggered;
        case "Shoot the Moon":
          return activeHeld.some(c => rankOf(c) === 12);
        case "Driver's License":
          return s.deck.filter(c => c.enhancement).length >= 16;
        case "Bootstraps":
          return Math.floor(s.money / 5) > 0;
        case "Triboulet":
          return active.some(c => [12,13].includes(rankOf(c)));
        case "Yorick":
          return Math.floor((mem.discarded || 0) / 23) > 0;
        case "Baseball Card":
          return uncommonsActive;
        case "Ceremonial Dagger":
        case "Madness":
        case "Constellation":
        case "Red Card":
        case "Lucky Cat":
        case "Flash Card":
        case "Castle":
        case "Campfire":
        case "Glass Joker":
        case "Hit the Road":
        case "Canio":
          return (mem.bonus || 0) > 0;
        case "Shortcut":
          return Boolean(skippedRank);
        case "Four Fingers":
          if (fourFingersHelps === null) {
            const plain = classifyPlay(s,cards,null,false,smeared);
            fourFingersHelps = plain.name !== name || plain.scoring.length !== hand.scoring.length;
          }
          return fourFingersHelps;
        case "Splash":
          return cards.length > hand.scoring.length;
        case "Smeared Joker":
          if (smearedHelps === null) {
            const plain = classifyPlay(s,cards,null,hasJoker(s,"Four Fingers"),false);
            smearedHelps = plain.name !== name;
          }
          return smearedHelps;
        case "Pareidolia":
          if (pareidoliaHelps === null) {
            pareidoliaHelps = active.some(c => !naturalFace(c)) &&
              s.familiars.some((r, idx) => activeFamiliar(s, idx) &&
                ["Scary Face","Smiley Face","Photograph","Sock and Buskin","Midas Mask"].includes(jokerOf(resolvedOwner(s, r))));
          }
          return pareidoliaHelps;
        case "8 Ball":
          return probability >= 4 && active.some(c => rankOf(c) === 8) && hasSpellSpace && spellPool(s, "spell").length > 0;
        case "Business Card":
          return probability >= 2 && active.some(face);
        case "Space Joker":
          return probability >= 4;
        case "Reserved Parking":
          return probability >= 2 && activeHeld.some(face);
        case "Bloodstone":
          return probability >= 2 && active.some(c => suited(c, "H"));
        default:
          return false;
      }
    };
    const matched = [];
    for (let i = 0; i < s.familiars.length; i++) {
      const ref = s.familiars[i];
      if (!activeFamiliar(s, i)) continue;
      if (encounters.familiarGift(s,s.jokerMemory?.[memoryKey(ref)])) {
        matched.push(ref);
        continue;
      }
      const owner = resolvedOwner(s, ref);
      if (!owner) continue;
      const mem = s.jokerMemory?.[memoryKey(owner)] || {};
      if (willTrigger(jokerOf(owner), mem, owner)) matched.push(ref);
    }
    return matched;
  }
  function scoringCards(s,cards,hand) {
    if (!hasJoker(s,"Splash")) return hand.scoring;
    const river = riverCard(s);
    return river ? [...cards,river] : cards;
  }
  function scoreHand(s,ids) {
    if (s.phase !== "play") return null;
    const cards = matching(ids,1,5,s.hand);
    if (!cards) return null;
    scoringRuns.add(s);
    try {
      const hand = classifyPlay(s,cards);
      const echo = ownsPrismatic(s,"double_exposure") && !s.playedCount && classifyPlay(s,cards,hand.name);
      return scorePass(s,ids,cards,hand,echo);
    } finally {
      scoringRuns.delete(s);
    }
  }
  function scorePass(s,ids,cards,hand,echo,glassCandidates = new Set(),primaryName = null) {
    const {name,skippedRank,crownSkips} = hand;
    const contains = primaryName ? classify(s,hand.scoring).contains : hand.contains;
    const gemActivated = !s.playedCount && ownsPrismatic(s,"uncut_gem") && s.ferryman.gemCall === name;
    if (gemActivated) s.levels[name]++;
    const baseLevel = s.levels[name];
    const baseChips = HANDS[name].chips + (baseLevel-1)*HANDS[name].chipStep;
    const baseMult = HANDS[name].mult + (baseLevel-1)*HANDS[name].multStep;
    const scored = scoringCards(s,cards,hand);
    const guard = boss(s);
    const blocked = !primaryName && blockReason(s,cards,name);
    // Keep the reason on the receipt. Slots, cards and even the boss can
    // change between this decision and opening the Ledger.
    const ruling = blocked || scoreRuling(s,scored);
    const active = scored.filter(c=>!debuffed(s,c));
    const choices = reflectionChoices(s,ids);
    const reflected = choices.includes(s.ferryman?.reflectionId) ? s.ferryman.reflectionId : choices[0];
    const held = s.hand.filter(c=>!ids.includes(c.id));
    const handEffects = {name,contains,cards,scoring:active,scoringSet:scored,held,lastHand:s.hands === 1,
      bossTriggered:!!(blocked || scored.some(c=>debuffed(s,c)) ||
        (guard && (["halveChips","halveMult","noCardChips"].includes(guard.rule) ||
        (guard.rule === "firstHand" && !s.playedCount) || (guard.rule === "slowStart" && s.playedCount < 2) ||
        (guard.rule === "noEnhancements" && scored.slice(0,guard.value).some(c=>c.enhancement)))))};
    if (blocked) {
      let money = 0;
      const steps = [{label:guard.name,text:guard.description}];
      if (gemActivated) steps.unshift({label:"The Uncut Gem",text:name+" Lv."+baseLevel,chips:baseChips,mult:baseMult});
      for (const ref of s.familiars) {
        const owner = resolvedOwner(s,ref);
        if (jokerOf(owner) === "Matador") {
          countUse(s,ref);
          const times = wickTriggers(s,ref);
          for (let i=0;i<times;i++) {
            earn(s,8);
            money += 8;
            enqueueFamiliarEvent(s,{event:"hand",familiarId:ref,money:8});
            const fact = {event:"hand",familiarId:ref,pass:0,...(owner!==ref && {copiedFrom:owner})};
            const step = {label:item(ref).name,...fact,text:"+$8",chips:0,mult:0};
            Object.defineProperty(step,"fact",{value:{...fact,money:8}});
            steps.push(step);
          }
        }
      }
      return {name,level:baseLevel,baseChips,baseMult,chips:0,mult:0,total:0,money,scoring:[],blocked:true,
        steps,broken:[],ruling};
    }
    const balance = s.money;
    const pendingSteps = [];
    const prevSink = scoreFactSink;
    let liveSteps = null;
    let chips = baseChips;
    let mult = baseMult;
    const fired = new Set();
    function makeFactStep(fact,label,text) {
      if (fact.familiarId) fired.add(fact.familiarId);
      const {event,familiarId,cardId,pass = 0,copiedFrom} = fact;
      const step = {label,event,...(familiarId && {familiarId}),...(cardId && {cardId}),pass,...(copiedFrom && {copiedFrom}),text,chips,mult};
      Object.defineProperty(step,"fact",{value:{...fact}});
      return step;
    }
    const sink = (fact,label,text,atIndex) => {
      if (!liveSteps) {
        const entry = {fact,label,text};
        if (Number.isInteger(atIndex) && atIndex <= pendingSteps.length) pendingSteps.splice(atIndex,0,entry);
        else pendingSteps.push(entry);
        return;
      }
      const step = makeFactStep(fact,label,text);
      if (Number.isInteger(atIndex) && atIndex <= liveSteps.length) liveSteps.splice(atIndex,0,step);
      else liveSteps.push(step);
    };
    sink.count = () => liveSteps ? liveSteps.length : pendingSteps.length;
    scoreFactSink = sink;
    try {
    if (!primaryName) dispatch(s,"before",handEffects);
    const level = s.levels[name];
    chips = HANDS[name].chips + (level-1)*HANDS[name].chipStep;
    mult = HANDS[name].mult + (level-1)*HANDS[name].multStep;
    let money = s.money - balance;
    const steps = [{label:name,text:chips+" chips x "+mult,chips,mult}];
    if (crownSkips) steps.push({label:ferryman.upgrades.hollow_crown.name,
      text:"Skipped "+crownSkips.map(rank=>RANKS[rank] || rank).join(", "),chips,mult});
    if (gemActivated) steps.push({label:"The Uncut Gem",text:name+" Lv."+level,chips,mult});
    liveSteps = steps;
    for (const entry of pendingSteps) steps.push(makeFactStep(entry.fact,entry.label,entry.text));
    const suppressed = {};
    function apply(effect,label,fact = {}) {
      const labels = [];
      if (effect.chips) { chips+=effect.chips; labels.push("+"+effect.chips+" Chips"); }
      if (effect.mult) { mult+=effect.mult; labels.push("+"+effect.mult+" Mult"); }
      if (effect.xmult != null && effect.xmult !== 1) { mult*=effect.xmult; labels.push("x"+Number(effect.xmult.toFixed(3))+" Mult"); }
      if (effect.money) { money+=effect.money; earn(s,effect.money); labels.push("+$"+effect.money); }
      if (effect.retriggers) labels.push("Retrigger");
      if (fact.skippedRank) labels.push("Skipped "+(RANKS[fact.skippedRank] || fact.skippedRank));
      if (!labels.length) return;
      if (fact.familiarId) fired.add(fact.familiarId);
      const step = {label,...fact,text:labels.join(" · "),chips,mult};
      Object.defineProperty(step,"fact",{value:{...fact,...effect}});
      steps.push(step);
    }
    if (skippedRank) {
      const ref = s.familiars.find((r,i)=>jokerOf(r) === "Shortcut" && activeFamiliar(s,i));
      if (ref) apply({},item(ref).name,{event:"straight",familiarId:ref,skippedRank,contributors:scored.map(c=>({cardId:c.id}))});
    }
    const fourFingersRef = s.familiars.find((r,i)=>jokerOf(r) === "Four Fingers" && activeFamiliar(s,i));
    if (fourFingersRef) {
      const plain = classifyPlay(s,cards,primaryName,false);
      if (plain?.name !== name || plain.scoring.length !== hand.scoring.length) {
        const ffFact = {
          event:"hand",familiarId:fourFingersRef,pass:0,passiveRule:"fourFingers",
          handName:name,contributors:hand.scoring.map(cardContributor)
        };
        emitFamiliarFact(s,ffFact,"4-Card " + name);
      }
    }
    const pareidoliaRef = s.familiars.find((r,i)=>jokerOf(r) === "Pareidolia" && activeFamiliar(s,i));
    const faceCardJokers = new Set(["Scary Face","Smiley Face","Photograph","Sock and Buskin","Midas Mask","Business Card"]);
    const activeFaceJokers = pareidoliaRef
      ? s.familiars.filter((r,i)=>activeFamiliar(s,i) && faceCardJokers.has(jokerOf(resolvedOwner(s,r)))).map(r=>jokerOf(resolvedOwner(s,r)))
      : [];
    const onlyPhotoFace = activeFaceJokers.length > 0 && activeFaceJokers.every(j=>j === "Photograph");
    const firstActiveScoringId = active[0]?.id;
    // DNA's copy is held immediately and can itself trigger held-card effects.
    handEffects.held = s.hand.filter(c=>!ids.includes(c.id));
    handEffects.lowest = handEffects.held.filter(c=>jokerRules.rankOf(c)).reduce((low,c)=>
      !low || c.rank <= low.rank ? c : low,null);
    const ctx = eventContext(s,handEffects);
    function scoreCard(card,cardIndex,isHeld) {
      if (debuffed(s,card)) return;
      const event = isHeld ? "heldCard" : "scoredCard";
      const label = cardLabel(card);
      const enhancement = !isHeld && cardIndex < bossValue(s,"noEnhancements") ? null : card.enhancement;
      if (!isHeld && card.enhancement && !enhancement) suppressed[card.id]="enhancement";
      const suppressRank = !isHeld && enhancement !== "stone" && cardIndex < bossValue(s,"noCardChips");
      if (suppressRank) suppressed[card.id]="rank";
      let repeats = card.seal === "red" ? 1 : 0;
      if (!isHeld && card.id === reflected) {
        repeats++;
        apply({retriggers:1},"The Fifth Reflection",{cardId:card.id,event:"scoredCard",pass:0});
      }
      for (let pass=0;pass<=repeats;pass++) {
        const fact = {cardId:card.id,event,pass};
        if (isHeld) {
          if (enhancement === "steel") apply({xmult:1.5},label,fact);
        } else {
          const luckyMult = enhancement === "lucky" && ctx.chance(5);
          const luckyMoney = enhancement === "lucky" && ctx.chance(15);
          const rank = suppressRank ? 0 : jokerRules.rankChips(card.rank);
          apply({chips:enhancement === "stone" ? 50 : rank + (enhancement === "bonus" ? 30 : 0),
            mult:enhancement === "mult" ? 4 : luckyMult ? 20 : 0,xmult:enhancement === "glass" ? 2 : 1,
            money:Number(card.seal === "gold")*3 + Number(luckyMoney)*20},label,fact);
          const tally = (card.tallyChips || 0) + s.tallyPerPlay;
          if (tally) apply({chips:tally},label,{...fact,event:"tally"});
          if (luckyMult || luckyMoney) dispatch(s,"lucky");
          if (market.editions[card.edition]) apply(market.editions[card.edition],label,fact);
          if (isFace(s,card) && grimoire?.isActive(s) && s.activeCurse === "gilded_edge") {
            const gilded = grimoire.onFaceScore(s, 1);
            if (gilded?.earned) {
              money += gilded.earned;
              steps.push({label:"Gilded Edge",...fact,text:"+$"+gilded.earned,chips,mult});
            }
          }
          const naturalFace = card.enhancement !== "stone" && card.rank >= 11 && card.rank <= 13;
          if (pass === 0 && activeFaceJokers.length && !naturalFace && (!onlyPhotoFace || card.id === firstActiveScoringId)) {
            const pFact = {
              event:"scoredCard",cardId:card.id,pass:0,familiarId:pareidoliaRef,
              passiveRule:"pareidolia",contributors:[cardContributor(card)]
            };
            emitFamiliarFact(s,pFact,"Counts as Face");
          }
        }
        for (const ref of s.familiars) {
          const effective = !isHeld && enhancement !== card.enhancement ? {...card,enhancement} : card;
          callJoker(s,ref,event,{...ctx,card:effective,cardIndex,pass},(effect,id,owner)=>{
            if (effect.retriggers && !pass) repeats+=effect.retriggers;
            apply(effect,item(id).name,{...fact,familiarId:id,...(owner!==id && {copiedFrom:owner})});
          });
        }
      }
    }
    scored.forEach((card,i)=>scoreCard(card,i,false));
    handEffects.held.forEach((card,i)=>scoreCard(card,i,true));
    for (const ref of s.familiars) {
      if (!activeFamiliar(s,s.familiars.indexOf(ref))) continue;
      const {edition} = market.splitVariant(ref);
      const finish = market.editions[edition];
      const editionFact = {event:"edition",familiarId:ref,pass:0};
      const times = wickTriggers(s,ref);
      if (finish && edition !== "polychrome") for (let i=0;i<times;i++) apply(finish,finish.name,editionFact);
      callJoker(s,ref,"hand",ctx,(effect,id,owner)=>apply(effect,item(id).name,
        {event:"hand",familiarId:id,pass:0,...(owner!==id && {copiedFrom:owner})}));
      if (item(ref).rarity === "Uncommon") for (const other of s.familiars) {
        const bOwner = resolvedOwner(s,other);
        if (jokerOf(bOwner) === "Baseball Card") for (let i=0;i<wickTriggers(s,other);i++)
          apply({xmult:1.5},item(other).name,{event:"hand",familiarId:other,pass:0,...(bOwner!==other && {copiedFrom:bOwner})});
      }
      const gift = encounters.familiarGift(s,s.jokerMemory[memoryKey(ref)]);
      if (gift) for (let i=0;i<times;i++) apply(gift.effect,item(ref).name+" · "+gift.label,
        {event:"hand",familiarId:ref,pass:0});
      if (finish && edition === "polychrome") for (let i=0;i<times;i++) apply(finish,finish.name,editionFact);
    }
    if (grimoire?.isActive(s)) {
      const cov = grimoire.scoreBonus(s);
      if (cov && (cov.chips || cov.mult)) {
        apply({chips:cov.chips || 0,mult:cov.mult || 0},cov.labels?.join(" · ") || "Covenant");
      }
      const covX = grimoire.scoreXmult?.(s, {
        playedCount: s.playedCount,
        lastHand: s.hands === 1,
        handsRemaining: s.hands,
        scored: scored.map(c => ({ enhancement: c.enhancement, debuffed: debuffed(s, c) }))
      });
      if (covX && covX.xmult > 1) {
        apply({xmult:covX.xmult},covX.labels?.join(" · ") || "Covenant II");
      }
    }
    if (s.witchPact) apply(s.witchPact.effect,s.witchPact.title);
    if (s.rules.chipToMult) apply({mult:Math.min(8,Math.floor(chips/s.rules.chipToMult))},DECKS[s.deckId].name);
    if (guard) {
      const before = [chips,mult];
      if (guard.rule === "firstHand" && !s.playedCount) chips *= guard.value;
      if (guard.rule === "slowStart" && s.playedCount < 2) chips = Math.max(0,chips-guard.value);
      if (guard.rule === "halveChips") chips *= guard.value;
      if (guard.rule === "halveMult") mult *= guard.value;
      if (chips !== before[0] || mult !== before[1]) steps.push({label:guard.name,text:guard.description,chips,mult});
    }
    fired.forEach(ref=>countUse(s,ref));
    scored.forEach((c,i)=>{
      if (!debuffed(s,c) && c.enhancement === "glass" && i >= bossValue(s,"noEnhancements")) glassCandidates.add(c);
    });
    const primaryTotal = Math.floor(chips*mult);
    let secondary, total = primaryTotal;
    const scoring = new Set(active.map(c=>c.id));
    if (echo) {
      const second = scorePass(s,ids,cards,echo,null,glassCandidates,name);
      secondary = {name:second.name,chips:second.chips,mult:second.mult,total:second.total,
        ...(second.ruling && second.ruling!==ruling && {ruling:second.ruling})};
      total += second.total;
      money += second.money;
      second.scoring.forEach(id=>scoring.add(id));
      steps.push({label:"Double Exposure",text:second.name+" · +"+second.total+" chips",chips:second.chips,mult:second.mult},...second.steps);
    }
    if (!primaryName) {
      const broken = [...glassCandidates].filter(()=>ctx.chance(4));
      dispatch(s,"after",handEffects);
      destroyCards(s,broken);
    }
    return {name,level,baseChips,baseMult,chips,mult,total,money,scoring:[...scoring],suppressed,steps,
      ...(ruling && {ruling}),...(s.blind === 2 && s.bossDisabled && {dispelled:BOSSES[s.bossId]?.name}),
      ...(crownSkips && {crownSkips}),...(secondary && {primaryTotal,secondary}),
      broken:cards.filter(c=>!s.deck.some(card=>card.id===c.id)).map(c=>c.id)};
    } finally {
      scoreFactSink = prevSink;
    }
  }

  function interestAt(s) {
    const cap = 5 + power(s,"interestCap") + (grimoire?.isActive(s) ? (grimoire.interestCapBonus?.(s) || 0) : 0);
    const unit = Math.max(2,5 - power(s,"interestDiscount"));
    return s.rules.noInterest ? 0 : (1+jokerCount(s,"To the Moon")) * Math.min(Math.floor(Math.max(0,s.money) / unit),cap);
  }
  function clearBlind(s,result,heldCards) {
    if (s.ferryman?.upgrade === "gleaming_undertow") {
      s.ferryman.undertow = Math.floor(Math.max(0,s.score - s.target) / 2);
    }
    s.stats.roundsWon++;
    familiarUnlocks.roundWon(s,result.name);
    if (s.blind === 2) {
      s.stats.bossesWon++;
      if (s.playedCount === 1 && s.score >= s.target) s.stats.oneShotBoss = (s.stats.oneShotBoss || 0) + 1;
    }
    dispatch(s,"roundEnd",{name:result.name,held:heldCards,succeeded:true});
    const mimes = s.familiars.filter(ref=>jokerOf(resolvedOwner(s,ref)) === "Mime").length;
    for (const card of heldCards) {
      if (debuffed(s,card)) continue;
      const triggers = 1 + Number(card.seal === "red") + mimes;
      if (card.enhancement === "gold") earn(s,3 * triggers);
      if (card.seal === "blue") {
        const star = Object.values(content.spells).find(def=>def.effect === "level" && def.value === result.name);
        if (star) for (let i=0;i<triggers;i++) acquire(s,star.id);
      }
    }
    for (const ref of s.familiars) {
      if (market.splitVariant(ref).sticker === "rental") s.money -= 3;
    }
    dispatch(s,"cashBonus");
    const blind = blindInfo(s).reward;
    const interest = interestAt(s);
    for (const ref of s.familiars) {
      if (market.splitVariant(ref).sticker === "perishable") {
        const memory = memoryOf(s,ref);
        memory.age = (memory.age || 0) + 1;
      }
    }
    if (grimoire?.isActive(s)) {
      const covPayout = grimoire.payoutBonus(s);
      if (covPayout > 0) s.earnedBonus += covPayout;
      grimoire.onBlindClear(s);
    }
    const bonus = s.earnedBonus;
    s.payout = {blind,hands:s.hands,interest,bonus,total:blind + s.hands + interest + bonus};
    s.phase = "payout";
  }
  function play(s,ids) {
    const used = s.phase === "play" && matching(ids,1,5,s.hand);
    if (!used) return null;
    // Capture before scoring can advance the RNG, destroy cards or spend a
    // modifier. Keep only the losing decision, never a chain of past hands.
    const before = s.playtest ? null : structuredClone({...s,lastScore:null,defeatSnapshot:undefined});
    familiarUnlocks.played(s,used,c=>isFace(s,c) && !debuffed(s,c),
      c=>suitMatch(c,"C",hasJoker(s,"Smeared Joker"),!debuffed(s,c)));
    const result = scoreHand(s,ids);
    if (ownsPrismatic(s,"painted_river") && !s.playedCount && s.deck.some(c=>c.id === used[0].id)) s.ferryman.riverId = used[0].id;
    if (ownsPrismatic(s,"witchlight_wick")) {
      if (s.ferryman.wickStage === "asleep") s.ferryman.wickStage = "lit";
      else if (s.ferryman.wickStage === "lit") s.ferryman.wickStage = "spent";
    }
    if (ownsPrismatic(s,"fifth_reflection")) delete s.ferryman.reflectionId;
    s.hands--;
    s.score += result.total;
    if (!result.blocked) {
      s.handCounts[result.name] = (s.handCounts[result.name] || 0) + 1;
      s.seenHands[result.name] = (s.seenHands[result.name] || 0) + 1;
      s.lastType = result.name;
      if (["Flush","Straight Flush","Flush House","Flush Five"].includes(result.name)) {
        s.flushesThisBlind = (s.flushesThisBlind || 0) + 1;
        s.stats.bestFlushesInBlind = Math.max(s.stats.bestFlushesInBlind || 0, s.flushesThisBlind);
      }
      if (used.length === 5 && used.every(c => c.enhancement || c.seal || c.edition)) {
        s.stats.enchantedFive = (s.stats.enchantedFive || 0) + 1;
      }
    }
    s.playedCount++;
    s.stats.handsPlayed++;
    if (result.total > s.stats.bestScore) { s.stats.bestScore = result.total; s.stats.bestHand = result.name; }
    if (!result.blocked && s.tallyPerPlay) {
      for (const c of used) updateCard(s,c,{tallyChips:(c.tallyChips || 0) + s.tallyPerPlay});
    }
    const held = s.hand.filter(c=>!ids.includes(c.id));
    s.discardPile.push(...used.filter(c=>!result.broken.includes(c.id) && c.id !== s.ferryman?.riverId));
    s.hand = held;
    s.lastScore = result;
    if (s.score >= s.target) clearBlind(s,result,held);
    else {
      const crossing = s.hands === 0 && s.blind === 2 && s.ferryman?.upgrade === "charons_obol" &&
        !s.ferryman.obolSpent && held.length > 0 && (held.length > 1 || s.draw.length > 0);
      if (!crossing) refill(s);
      if (s.hands === 0 || noPlayableCards(s)) {
        const bones = s.familiars.find((ref,i)=>jokerOf(ref) === "Mr. Bones" && activeFamiliar(s,i));
        if (bones && s.score >= s.target / 4) { removeFamiliar(s,bones); clearBlind(s,result,held); }
        else if (crossing) s.phase = "obol";
        else { s.phase = "lost"; grimoire?.clearActiveCurse?.(s); }
      }
    }
    if (s.phase === "lost" || s.phase === "obol" || (s.phase === "payout" && s.blind === 2 && s.ante === s.rules.anteLimit)) {
      result.finalCards = used.map(({rank,suit,enhancement,edition,seal,tallyChips}) => ({rank,suit,enhancement,edition,seal,tallyChips}));
    }
    if (before && (s.phase === "lost" || s.phase === "obol")) s.defeatSnapshot = before;
    chronicle?.onPlay(s,result,used);
    if (s.sideSlot === "weekly" && !s.playtest) almanac?.markGoal(s);
    return result;
  }
  function redeemObol(s,id) {
    if (s.phase !== "obol" || s.ferryman?.upgrade !== "charons_obol" || s.ferryman.obolSpent) return false;
    const fare = s.hand.find(card=>card.id === id);
    if (!fare) return false;
    s.ferryman.obolSpent = true;
    delete s.defeatSnapshot;
    s.phase = "play";
    s.hands = 1;
    destroyCards(s,[fare]);
    refill(s);
    return true;
  }
  function declineObol(s) {
    if (s.phase !== "obol") return false;
    s.phase = "lost";
    grimoire?.clearActiveCurse?.(s);
    return true;
  }
  function discard(s,ids) {
    if (s.phase !== "play" || s.discards === 0) return false;
    const payDebt = Array.isArray(ids) && ids.includes(IOU);
    if (payDebt && (!s.ferryman?.iouHeld || ids.length > 5 || new Set(ids).size !== ids.length)) return false;
    const cards = payDebt ? matching(ids.filter(id=>id !== IOU),0,4,s.hand) : matching(ids,1,5,s.hand);
    if (!cards) return false;
    const before = !s.playtest && cards.length === s.hand.length ? structuredClone({...s,lastScore:null}) : null;
    if (payDebt) delete s.ferryman.iouHeld;
    s.discards -= Math.min(s.discards,!s.discardCount && bossValue(s,"firstDiscard") || 1);
    s.money -= Math.min(Math.max(0,s.money),bossValue(s,"taxDiscard"));
    if (grimoire?.isActive(s)) grimoire.onDiscard(s);
    s.discardCount++;
    s.stats.discardsUsed++;
    const hand = cards.length ? classify(s,cards) : null;
    if (hand) familiarUnlocks.discarded(s,cards,hand);
    dispatch(s,"discard",{cards,name:hand?.name});
    for (let i = 0; i < s.familiars.length; i++) {
      const ref = s.familiars[i];
      if (jokerOf(ref) === "Drunkard" && activeFamiliar(s,i)) {
        enqueueFamiliarEvent(s,{
          event:"discard",familiarId:ref,extraDiscards:1,discards:s.discards,
          contributors:cards.map(cardContributor)
        });
      }
    }
    for (const card of cards) if (card.seal === "purple" && !debuffed(s,card)) generate(s,"spell");
    s.discardPile.push(...cards.filter(c=>s.deck.some(card=>card.id === c.id)));
    s.hand = s.hand.filter(c=>!ids.includes(c.id));
    refill(s);
    if (noPlayableCards(s)) {
      s.phase = "lost";
      if (before) {
        s.defeatSnapshot = before;
        s.defeatAction = "discard";
      }
    }
    return true;
  }
  const countNegative = refs => refs.reduce((n,ref)=>n + Number(market.splitVariant(ref).edition === "negative"),0);
  const capacity = s => ({familiars:(s.rules.familiarCap ?? 5) + power(s,"familiarSlots") + countNegative(s.familiars),
    consumables:(s.rules.consumableCap ?? 2) + power(s,"spellSlots") + countNegative(s.consumables)});
  function item(ref) {
    if (!ref) return null;
    const {id,edition,sticker} = market.splitVariant(ref);
    const definition = content.get(id);
    if (definition) {
      if (!edition && !sticker && ref === id) return definition;
      return {...definition,id:ref,baseId:id,edition,sticker,editionName:market.editions[edition]?.name,
        stickerName:market.stickers[sticker]?.name,cost:definition.cost + (market.editions[edition]?.premium || 0)};
    }
    const match = /^card_([SHCD])_(\d+)_(plain|bonus|mult|glass|steel|wild|stone|gold|lucky)(?:_(foil|holographic|polychrome))?(?:_(gold|red|blue|purple))?$/.exec(id);
    if (!match) return null;
    const [,suit,rankText,enhancementKey,cardEdition,seal] = match;
    const rank = Number(rankText);
    const enhancement = enhancementKey === "plain" ? null : enhancementKey;
    const effects = [market.enhancements[enhancement],market.editions[cardEdition],market.seals[seal]].filter(Boolean);
    const face = ({11:"Jack",12:"Queen",13:"King",14:"Ace"})[rank] || String(rank);
    const name = enhancement === "stone" ? "Stone Card" : face + " of " + SUITS[suit];
    return {id,name,kind:"card",cost:3 + effects.length,rank,suit,enhancement,edition:cardEdition,seal,
      rarity:effects.map(x=>x.name).join(" · ") || "Standard",art:"card",icon:SYMBOLS[suit],
      description:effects.map(x=>x.description).join(" ") || "Add this card to your permanent deck."};
  }
  function ownedItem(s,category,index) {
    let def = item(s[category]?.[index]);
    if (category === "familiars" && def) {
      const ref = s.familiars[index];
      const key = def.joker;
      const memory = s.jokerMemory[memoryKey(ref)] || {};
      const target = s.jokerTargets;
      const rank = r => RANKS[r] || r;
      const loyaltyLeft = 6 - (memory.turn || 0);
      const seltzerLeft = Math.max(0, 10 - (memory.spent || 0));
      const yorickMult = 1 + Math.floor((memory.discarded || 0) / 23);
      const topHand = mostPlayed(s);
      const topPlays = s.seenHands[topHand] || 0;
      const hints = {
        "The Idol":target && rank(target.idol.rank) + " of " + SUITS[target.idol.suit],
        "Ancient Joker":target && SUITS[target.ancient], "Castle":target && SUITS[target.castle],
        "To Do List":target?.hand, "Mail-In Rebate":target && rank(target.rank),
        "Invisible Joker":Math.min(2,memory.rounds || 0) + "/2 rounds",
        "Loyalty Card":loyaltyLeft + (loyaltyLeft === 1 ? " hand to go" : " hands to go"),
        "Ice Cream":"+" + Math.max(0, 100 - 5 * (memory.spent || 0)) + " Chips",
        "Popcorn":"+" + Math.max(0, 20 - 4 * (memory.spent || 0)) + " Mult",
        "Seltzer":seltzerLeft + (seltzerLeft === 1 ? " hand left" : " hands left"),
        "Turtle Bean":"+" + Math.max(0, 5 - (memory.spent || 0)) + " hand size",
        "Ramen":"x" + Number(Math.max(1, 2 - (memory.discarded || 0) / 100).toFixed(2)) + " Mult",
        "Rocket":"$" + (1 + (memory.bonus || 0)) + "/round",
        "Yorick":"x" + yorickMult + " Mult, " + ((memory.discarded || 0) % 23) + "/23 cards",
        "Driver's License":s.deck.filter(card=>card.enhancement).length + "/16 enhanced",
        "Supernova":topPlays ? topHand + ": +" + topPlays + " Mult" : "0 hands played",
        "Fortune Teller":"+" + s.stats.spellsCast + " Mult",
        "Throwback":"x" + Number((1 + 0.25 * (s.stats.skipped || 0)).toFixed(2)) + " Mult",
        "Erosion":"+" + (4 * Math.max(0, s.startingDeckSize - s.deck.length)) + " Mult",
        "Bull":"+" + (2 * Math.max(0, s.money)) + " Chips",
        "Bootstraps":"+" + (2 * Math.max(0, Math.floor(s.money / 5))) + " Mult",
        "Blueprint":resolvedOwner(s,ref) && item(resolvedOwner(s,ref)).name,
        "Brainstorm":resolvedOwner(s,ref) && item(resolvedOwner(s,ref)).name
      };
      const hint = hints[key];
      if (hint) def = {...def,description:def.description+" ("+hint+")"};
      if (key === "Yorick" && yorickMult > 1) def = {...def,stackAmount:"x"+yorickMult,stackStat:"xmult"};
      if (memory.bonus != null && memory.bonus > 0 && key !== "Rocket") {
        const stat = ["Runner","Square Joker","Wee Joker","Castle"].includes(key) ? "chips" :
          ["Madness","Hologram","Vampire","Obelisk","Constellation","Glass Joker","Lucky Cat","Campfire","Canio","Hit the Road"].includes(key) ? "xmult" : "mult";
        const amount = stat === "xmult" ? "x"+Number((1+memory.bonus).toFixed(2)) : "+"+memory.bonus;
        def = {...def,stackAmount:amount,stackStat:stat,description:def.description+" ("+amount+" "+(stat==="chips"?"Chips":"Mult")+")"};
      }
      const liveCharges = {
        "Hit the Road":{stat:"xmult",value:Number((1 + (memory.bonus || 0)).toFixed(2))},
        "Flash Card":{stat:"mult",value:memory.bonus || 0},
        "Ceremonial Dagger":{stat:"mult",value:memory.bonus || 0},
        "Burnt Joker":{stat:"levelUp",value:s.phase === "play" && s.discardCount === 0 ? 1 : 0},
        "Drunkard":{stat:"discards",value:s.phase === "play" ? s.discards : 0},
        "Chaos the Clown":{stat:"freeReroll",value:memory.rerollShop === s.shopsVisited ? 0 : 1},
        "DNA":{stat:"cloned",value:s.phase === "play" && s.playedCount === 0 ? 1 : 0},
        "Marble Joker":{stat:"stone",value:s.deck.filter(card=>card.enhancement === "stone").length}
      };
      if (liveCharges[key]) def = {...def,charge:liveCharges[key]};
      const gift = encounters.familiarGift(s,memory);
      if (gift) def = {...def,name:memory.chimera ? def.name + " Chimera" : def.name,
        description:def.description+" "+gift.text,
        ...(!def.stackAmount && {stackAmount:"+"+gift.effect.chips,stackStat:"chips"})};
      if (bossSilences(s,index)) {
        def = {...def,bossMuted:true,description:"Silenced by " + boss(s).name + ". " + def.description};
      }
    }
    if (def?.sticker !== "perishable") return def;
    const remaining = Math.max(0,5 - (s.jokerMemory[memoryKey(s[category][index])]?.age || 0));
    return {...def,perishRounds:remaining,debuffed:!remaining};
  }
  const catSalePrice = (s,cost) => s.catSale ? Math.max(1,Math.floor(cost / 2)) : cost;
  function price(s,id,includeCatSale = true) {
    const def = item(id);
    if ((def?.rarity === "Constellation" || def?.pool === "star") && hasJoker(s,"Astronomer")) return 0;
    if (def?.sticker === "rental") return 1;
    const discount = (1 - power(s,"discount")) * (s.shopDiscount || 1);
    const cost = Math.max(1,Math.floor((def?.cost || 0) * discount) - (def?.kind === "pack" ? power(s,"packDiscount") : 0));
    return includeCatSale ? catSalePrice(s,cost) : cost;
  }
  function sellPrice(s,ref) {
    const def = item(ref);
    if (def?.sticker === "rental") return 1;
    const free = def?.rarity === "Constellation" && hasJoker(s,"Astronomer");
    const cost = free ? 0 : Math.floor((def?.cost || 0)*(1-power(s,"discount")));
    return Math.max(1,Math.floor(cost/2)) + (s.jokerMemory[memoryKey(ref)]?.sellBonus || 0);
  }
  const rerollPrice = s => (s.freeReroll || chaosReroll(s)) ? 0 : catSalePrice(s,Math.max(1,5 - power(s,"rerollDiscount") - (grimoire?.isActive(s) ? grimoire.rerollDiscount(s) : 0)) + s.rerolls);
  const chaosReroll = s => s.familiars.find((r,i)=>jokerOf(r) === "Chaos the Clown" && activeFamiliar(s,i) &&
    s.jokerMemory[memoryKey(r)]?.rerollShop !== s.shopsVisited);
  const familiarAvailable = (s,def) => !def.unlock || (s.unlocks?.familiars || initialFamiliars).includes(def.id) ||
    (familiarUnlocks.eligible(s) && s.familiarProgress?.earned[def.joker]);
  function randomFamiliar(s,excluded = [],legendary = false,common = false) {
    if (s.rules.noFamiliars) return null;
    const owned = s.familiars.map(baseId);
    const displayed = [...(s.pack?.choices || []),...(s.offers || [])].filter(Boolean).map(baseId);
    const duplicates = hasJoker(s,"Showman");
    const needs = {"Glass Joker":"glass","Golden Ticket":"gold","Lucky Cat":"lucky","Stone Joker":"stone","Steel Joker":"steel"};
    const pool = Object.values(content.familiars).filter(def=>(def.rarity === "Legendary") === legendary &&
      (!common || def.rarity === "Common") && (!needs[def.joker] || s.deck.some(c=>c.enhancement === needs[def.joker])) &&
      (def.joker !== "Cavendish" || s.bananaExtinct) && (def.joker !== "Gros Michel" || !s.bananaExtinct) &&
      (legendary || familiarAvailable(s,def)) && !excluded.includes(def.id) &&
      (duplicates || (!owned.includes(def.id) && !displayed.includes(def.id))));
    if (!pool.length) return null;
    if (legendary || common) return choose(s,pool).id;
    const roll = random(s);
    const rarity = roll < 0.7 ? "Common" : roll < 0.95 ? "Uncommon" : "Rare";
    const tier = pool.filter(def=>def.rarity === rarity);
    return choose(s,tier.length ? tier : pool).id;
  }
  // Saved markets and packs may contain now-locked Familiars or retired spells.
  function refreshLockedOffers(s) {
    const pack = s.pack;
    for (const choices of [s.offers, pack?.choices]) {
      if (!choices) continue;
      choices.forEach((ref, index) => {
        if (!ref) return;
        const {id,edition,sticker} = market.splitVariant(ref);
        if (market.retiredSpells[id]) {
          const replacement = choose(s,spellPool(s,"spectral"));
          choices[index] = replacement ? market.withVariant(replacement.id,edition,sticker) : null;
          return;
        }
        if (choices !== s.offers && pack.pool !== "familiar") return;
        if (id === "old_name") {
          choices[index] = choose(s,spellPool(s,"spectral"))?.id || null;
          return;
        }
        const def = content.familiars[id];
        if (!def || (def.rarity !== "Legendary" && familiarAvailable(s,def))) return;
        const replacement = randomFamiliar(s);
        choices[index] = replacement ? market.withVariant(replacement,edition,sticker) : null;
      });
    }
    if (pack && ["familiar","spectral"].includes(pack.pool)) {
      pack.choices = pack.choices.filter(Boolean);
      pack.remaining = Math.min(pack.remaining,pack.choices.length);
      if (!pack.remaining) s.pack = null;
    }
  }
  function spellPool(s,pool) {
    if (s.rules.noSpells) return [];
    return Object.values(content.spells).filter(def=>{
      const family = def.effect === "level" ? "star" : def.pool || "spell";
      if (pool !== family || def.id === "old_name") return false;
      if (!hasJoker(s,"Showman") && [...s.consumables,...(s.offers || []),...(s.pack?.choices || [])]
        .some(ref=>ref && baseId(ref) === def.id)) return false;
      return family !== "star" || !HANDS[def.value].secret || Boolean(s.seenHands[def.value]);
    });
  }
  function drawPackHand(s) {
    return shuffle(s,[...s.deck]).slice(0,Math.min(s.deck.length,handSize(s)));
  }
  const marketApi = {hasJoker,random,choose,shuffle,hash,has,power,randomFamiliar,spellPool,item,drawPackHand,
    suits:SUITS,packs:content.packs,vouchers:content.vouchers};
  const nightApi = {...marketApi,docked:ferryman.docked,variant:market.variant};
  const visitApi = {hash,random,choose,shuffle,item,ownedItem,capacity,hands:HANDS,baseId,memoryOf,
    removeFamiliar,duplicateFamiliar,acquire,mostPlayed};
  const encounterChoices = s => encounters.choices(s,visitApi);
  const resolveEncounter = (s,key) => encounters.resolve(s,key,visitApi);
  function stock(s) {
    return market.stock(s,marketApi);
  }
  function enterShop(s) {
    s.phase = "shop";
    s.rerolls = 0;
    s.shopRerolled = false;
    s.pack = null;
    s.shopDiscount = s.nextShopDiscount || 1;
    s.nextShopDiscount = 1;
    // Give the shopkeeper her own roll so seeded stock and draws keep their sequence.
    const catMult = grimoire?.isActive(s) ? (grimoire.catSaleMultiplier?.(s) || 1) : 1;
    s.catSale = random({rng:hash(s.seed + ":cat-favor:" + s.shopsVisited)}) < catMult / 40;
    s.shopOfferCount = Math.max(1,2 + power(s,"shopSlots") + (s.rules.shopSlots || 0));
    if (!s.anteVoucher) s.anteVoucher = market.voucherOffer(s,{...marketApi,
      isUnlocked:(_,run,id)=>!run.unlocks?.vouchers || run.unlocks.vouchers.includes(id)});
    const packs = market.packsForShop(s,marketApi);
    s.offers = [];
    s.offers = [...stock(s),...packs,s.voucherSold ? null : s.anteVoucher];
    s.shopsVisited++;
    ferryman.onArrival(s,marketApi);
    dispatch(s,"shop");
    encounters.onArrival(s,visitApi);
    nightMarket.arrive(s,nightApi);
  }
  function cashOut(s) {
    if (s.phase !== "payout") return false;
    earn(s,s.payout.total);
    s.earnedBonus = 0;
    if (s.ante === s.rules.anteLimit && s.blind === 2) {
      if (!s.victory) familiarUnlocks.won(s);
      s.phase = "won";
      s.victory = true;
    }
    else enterShop(s);
    return true;
  }
  function endless(s) {
    if (s.phase !== "won" || s.challengeId) return false;
    enterShop(s);
    return true;
  }
  function leaveShop(s) {
    if (s.phase !== "shop" || s.pack) return false;
    if (s.encounter) resolveEncounter(s,"pass");
    delete s.marketNight;
    dispatch(s,"leaveShop");
    s.freeReroll = false;
    s.round++;
    rollTargets(s);
    s.catSale = false;
    advance(s);
    s.offers = [];
    s.phase = "select";
    return true;
  }
  // Visible stock is already saved in offers. Remember each item as it leaves
  // the counter, including purchases and trades made before the first reroll.
  function removeOffer(s,index) {
    if (index < s.shopOfferCount) (s.shopSeen ??= []).push(market.stockKey(s.offers[index]));
    s.offers[index] = null;
  }
  function previewReroll(s) {
    if (s.phase !== "shop" || s.pack || s.rules.noReroll) return null;
    const cost = rerollPrice(s);
    if (!affordable(s,cost)) return null;
    const visible = s.offers.slice(0,s.shopOfferCount).filter(Boolean);
    const shopSeen = [...(s.shopSeen || []),...visible.map(market.stockKey)];
    // Preview on a private RNG so an exhausted counter costs nothing.
    const roll = {...s,shopSeen,offers:s.offers.slice(s.shopOfferCount)};
    const offers = stock(roll);
    return offers.some(Boolean) ? {cost,offers,shopSeen,rng:roll.rng} : null;
  }
  const canReroll = s => Boolean(previewReroll(s));
  function reroll(s) {
    const next = previewReroll(s);
    if (!next) return false;
    const {cost} = next;
    const before = s.money;
    s.money -= cost;
    const free = !s.freeReroll && chaosReroll(s);
    if (s.freeReroll) s.freeReroll--;
    else if (free) {
      memoryOf(s,free).rerollShop = s.shopsVisited;
      countUse(s,free);
      enqueueFamiliarEvent(s,{event:"reroll",familiarId:free,freeReroll:true});
    }
    else s.rerolls++;
    if (cost > 0 && s.money < 0 && s.money < before) emitCreditDebt(s,"reroll",before,s.money);
    s.shopSeen = next.shopSeen;
    s.rng = next.rng;
    s.offers.splice(0,s.shopOfferCount,...next.offers);
    s.stockRevision=(s.stockRevision||0)+1;
    nightMarket.restock(s,nightApi);
    const firstShopReroll = !s.shopRerolled;
    s.shopRerolled = true;
    dispatch(s,"reroll",{firstShopReroll});
    return true;
  }
  // Simulating checkout on a private copy also handles the next ante's boss,
  // whose identity depends on the RNG and leave-shop effects such as Perkeo.
  function shopForecast(s) {
    const projection = structuredClone(s);
    if (!leaveShop(projection)) return null;
    if (hasJoker(projection,"Chicot")) projection.bossDisabled = true;
    return {next:blindInfo(projection),boss:blindInfo(projection,2),ante:projection.ante};
  }
  // Hold unknown hand income and future spending at zero. Subtract fixed rent.
  // Project the very next boss's silences before evaluating the payout formula.
  function shopQuote(s,cost,def) {
    const estimate = (familiars,vouchers,money)=>{
      const run = {...s,familiars,vouchers,phase:"select",blind:(s.blind+1)%3};
      if (hasJoker(run,"Chicot")) run.bossDisabled = true;
      run.phase = "play";
      const rent = familiars.filter(ref=>market.splitVariant(ref).sticker === "rental").length*3;
      run.money = money-rent;
      return {interest:interestAt(run),rent};
    };
    const balance = s.money-cost;
    const before = estimate(s.familiars,s.vouchers,s.money);
    const after = estimate(def?.kind === "familiar" ? [...s.familiars,def.id] : s.familiars,
      def?.kind === "voucher" ? [...s.vouchers,def.id] : s.vouchers,balance);
    return {balance,before:before.interest,after:after.interest,beforeRent:before.rent,rent:after.rent,
      disabled:Boolean(s.rules.noInterest)};
  }
  function tradeChoices(s) {
    if (s.phase !== "shop" || s.pack || s.marketNight?.kind !== "familiar" || s.marketNight.traded ||
        s.encounter || ferryman.docked(s) || s.rules.noFamiliars || item(s.offers[0])?.kind !== "familiar") return [];
    const offered = item(s.offers[0]);
    return s.familiars.filter((ref,index)=>{
      if (!canSell(s,"familiars",index) || baseId(ref) === baseId(offered.id)) return false;
      const without = {...s,familiars:s.familiars.filter((other,i)=>i!==index)};
      if (!space(without,offered)) return false;
      return funds(without) >= Math.min(0,funds(s));
    });
  }
  function tradeFamiliar(s,ref,wanted) {
    if (s.offers[0] !== wanted || !tradeChoices(s).includes(ref)) return false;
    // A swap is neither a sale nor a purchase. Keep the usual acquisition
    // rules for editions, discovery and the receiving Familiar's instance.
    removeFamiliar(s,ref);
    acquire(s,wanted);
    removeOffer(s,0);
    s.marketNight.traded = true;
    return true;
  }
  function space(s,def) {
    const {edition} = market.splitVariant(def.id);
    const extra = Number(edition === "negative");
    if (def.kind === "familiar") return !s.rules.noFamiliars && s.familiars.length < capacity(s).familiars + extra;
    if (def.kind === "spell") return !s.rules.noSpells && s.consumables.length < capacity(s).consumables + extra;
    return true;
  }
  function discoverCard(s,card) {
    if (card.enhancement) discover(s,"enhance_" + card.enhancement);
    if (card.seal) discover(s,"seal_" + card.seal);
    if (card.edition) discover(s,"edition_" + card.edition);
  }
  function addCard(s,card,zone) {
    const copy = {rank:card.rank,suit:card.suit,id:"c" + s.nextId++};
    for (const key of ["enhancement","edition","seal","tallyChips"]) if (card[key]) copy[key] = card[key];
    s.deck.push(copy);
    if (s.phase === "play") {
      if (zone === "hand" || (!zone && s.hand.length + Number(!!s.ferryman?.iouHeld) < handSize(s))) s.hand.push(copy);
      else if (zone === "deck") {
        const index = Math.floor(random(s)*(s.draw.length+1));
        if (s.ferryman?.iouIndex != null && index < s.ferryman.iouIndex) s.ferryman.iouIndex++;
        s.draw.splice(index,0,copy);
      }
      else s.draw.push(copy);
    }
    discoverCard(s,copy);
    familiarUnlocks.deck(s);
    dispatch(s,"cardAdded",{cards:[copy]});
    return copy;
  }
  function acquire(s,ref) {
    let def = item(ref);
    if (!def || !space(s,def)) return false;
    if (def.kind === "familiar" && s.nextEdition && !def.edition) {
      const {sticker} = market.splitVariant(ref);
      ref = market.withVariant(baseId(ref),s.nextEdition,sticker);
      s.nextEdition = s.queuedEditions?.shift() || null;
      def = item(ref);
    }
    if (def.kind === "familiar") {
      s.familiars.push(uniqueRef(s,ref));
      familiarUnlocks.inventory(s);
      if (s.phase === "play" && s.blind === 2 && hasJoker(s,"Chicot")) dispelBoss(s);
    }
    if (def.kind === "spell") s.consumables.push(uniqueRef(s,ref));
    if (def.kind === "card") addCard(s,def);
    if (def.kind !== "card") discover(s,baseId(ref));
    if (def.edition) discover(s,"edition_" + def.edition);
    if (def.sticker) discover(s,"sticker_" + def.sticker);
    return true;
  }
  function generate(s,value,created) {
    const {pool,count = 1} = typeof value === "string" ? {pool:value} : value;
    const ids = [];
    const category = ["legendary","common"].includes(pool) ? "familiars" : "consumables";
    for (let i=0;i<count;i++) {
      if (s[category].length >= capacity(s)[category]) break;
      let ref = pool === "common" ? randomFamiliar(s,[],false,true) : pool === "legendary" ? randomFamiliar(s,[],true) :
        choose(s,spellPool(s,pool).filter(def=>hasJoker(s,"Showman") || !ids.includes(def.id)))?.id;
      if (ref && pool === "common") ref = market.variant(s,ref,"familiar",marketApi,false);
      if (!ref || !acquire(s,ref)) break;
      if (pool === "legendary") familiarUnlocks.award(s,jokerOf(ref));
      ids.push(ref);
      if (created) {
        const index = s[category].length - 1;
        created.push({id:s[category][index],category,index});
      }
    }
    return ids.length > 0;
  }
  function shopItem(s,index) {
    if (s.phase !== "shop" || s.pack || !Number.isInteger(index)) return null;
    const def = item(s.offers[index]);
    return def && affordable(s,price(s,def.id)) ? def : null;
  }
  function canBuy(s,index) {
    const def = shopItem(s,index);
    return Boolean(def && space(s,def));
  }
  function openPack(s,def,choices) {
    s.pack = market.openPack(s,def,marketApi,choices);
    if (!s.pack.remaining) s.pack = null;
    s.stats.packsOpened++;
    discover(s,def.id);
    dispatch(s,"packOpen",{pack:def});
  }
  function claimRewardPack(s) {
    if (s.phase !== "shop" || s.pack || !s.rewardPacks?.length) return false;
    const def = item(s.rewardPacks.shift());
    if (!def) return false;
    openPack(s,def);
    return true;
  }
  function purchase(s,index,def,cost = price(s,def.id)) {
    const before = s.money;
    s.money -= cost;
    if (cost > 0 && s.money < 0 && s.money < before) emitCreditDebt(s,"buy",before,s.money,def.id);
    removeOffer(s,index);
    s.stats.purchases++;
  }
  function lanternPack(s,index) {
    if (s.ferryman?.upgrade !== "smugglers_lantern" || s.phase !== "shop" || s.pack || !Number.isInteger(index)) return null;
    const def = item(s.offers[index]);
    if (def?.kind !== "pack") return null;
    if (s.ferryman.lantern?.shop !== s.shopsVisited) {
      s.ferryman.lantern = {shop:s.shopsVisited, packs:{}, spent:false};
    }
    const lantern = s.ferryman.lantern;
    const cached = lantern.packs[index];
    const count = def.choices + power(s,"packOptions");
    if (cached?.id !== def.id || cached.count < count) {
      // Opening a face-up pack later must reveal exactly these cards. Browsing
      // the shop has its own seed so it never advances the run's random draws.
      const roll = {...s, rng:hash([s.seed,"lantern",s.shopsVisited,index,def.id,count].join(":"))};
      const previous = cached?.id === def.id ? cached.choices : [];
      lantern.packs[index] = {id:def.id, count, choices:market.packChoices(roll,def,marketApi,previous)};
    }
    return {choices:lantern.packs[index].choices, cost:Math.ceil(price(s,def.id) / 2), spent:lantern.spent};
  }
  function canBuyLanternCard(s,index,choice) {
    const pack = lanternPack(s,index);
    if (!pack || pack.spent || !Number.isInteger(choice) || !affordable(s,pack.cost)) return false;
    const def = item(pack.choices[choice]);
    return Boolean(def && space(s,def));
  }
  function buyLanternCard(s,index,choice) {
    if (!canBuyLanternCard(s,index,choice)) return false;
    const pack = lanternPack(s,index);
    const def = item(pack.choices[choice]);
    const packId = s.offers[index];
    purchase(s,index,def,pack.cost);
    s.ferryman.lantern.spent = true;
    acquire(s,def.id);
    discover(s,packId);
    dispatch(s,"buy",{item:def});
    return true;
  }
  function buy(s,index) {
    if (!canBuy(s,index)) return false;
    const def = shopItem(s,index);
    const revealed = def.kind === "pack" && lanternPack(s,index);
    purchase(s,index,def);
    if (def.kind === "voucher") {
      s.vouchers.push(def.id);
      discover(s,def.id);
      s.voucherSold = true;
    } else if (def.kind === "pack") openPack(s,def,revealed?.choices);
    else acquire(s,def.id);
    dispatch(s,"buy",{item:def});
    return true;
  }
  function canBuyAndUse(s,index,ids) {
    const def = shopItem(s,index);
    return Boolean(market.canDirectUse(def) && canCast(s,def,ids || [],[]));
  }
  function buyAndUse(s,index,ids = []) {
    if (!canBuyAndUse(s,index,ids)) return false;
    const def = shopItem(s,index);
    purchase(s,index,def);
    cast(s,def,ids,[]);
    dispatch(s,"buy",{item:def});
    return true;
  }
  function canPick(s,index,ids) {
    if (s.phase !== "shop" || !s.pack || !Number.isInteger(index)) return false;
    const def = item(s.pack.choices[index]);
    if (!def) return false;
    if (def.kind !== "spell") return space(s,def);
    const hand = s.pack.hand || [];
    if (ids === undefined && def.minTargets) return hand.filter(card=>canTarget(def,card)).length >= def.minTargets &&
      (def.effect !== "remove" || s.deck.length > def.minTargets);
    return canCast(s,def,ids || [],hand);
  }
  function pick(s,index,ids = []) {
    if (!canPick(s,index,ids)) return false;
    const def = item(s.pack.choices[index]);
    if (def.kind === "spell") cast(s,def,ids,s.pack.hand || []);
    else acquire(s,def.id);
    s.pack.choices.splice(index,1);
    if (!--s.pack.remaining) s.pack = null;
    return true;
  }
  function closePack(s) {
    if (s.phase !== "shop" || !s.pack) return false;
    dispatch(s,"packSkip");
    s.pack = null;
    return true;
  }
  const inventoryOpen = s => s.phase === "play" || s.phase === "shop";
  function canSell(s,category,index) {
    const betweenBlinds = category === "familiars" && ["select","payout"].includes(s.phase);
    if ((!inventoryOpen(s) && !betweenBlinds) || !["familiars","consumables"].includes(category) || !Number.isInteger(index)) return false;
    const ref = s[category][index];
    return Boolean(ref) && market.splitVariant(ref).sticker !== "eternal";
  }
  function sellFrom(s,index,category) {
    if (!canSell(s,category,index)) return false;
    const id = s[category][index];
    const value = sellPrice(s,id);
    const owner = category === "familiars" && resolvedOwner(s,id);
    const ctx = eventContext(s,{soldMemory:owner && memoryOf(s,owner)});
    s[category].splice(index,1);
    if (familiarUnlocks.eligible(s)) {
      const progress = familiarUnlocks.state(s);
      progress.cardsSold++;
      if (category === "familiars") progress.familiarsSold++;
    }
    earn(s,value);
    delete s.jokerMemory[memoryKey(id)];
    if (owner) callJoker(s,id,"sold",ctx,()=>{},owner);
    dispatch(s,"sell",{item:item(id)});
    return true;
  }
  const sell = (s,index) => sellFrom(s,index,"familiars");
  const sellConsumable = (s,index) => sellFrom(s,index,"consumables");
  function reorder(s,from,to) {
    if ((!inventoryOpen(s) && s.phase !== "select") || !Number.isInteger(from) || !Number.isInteger(to) ||
        from < 0 || to < 0 || from >= s.familiars.length || to >= s.familiars.length) return false;
    s.familiars.splice(to,0,s.familiars.splice(from,1)[0]);
    return true;
  }
  function editionCandidates(s,{kind,edition},excluded) {
    const refs = kind === "familiar" ? s.familiars : s.consumables;
    return refs.map((ref,index)=>({index,...market.splitVariant(ref)}))
      .filter(data=>data.index !== excluded && !data.edition && market.editions[edition]?.kinds.includes(kind));
  }
  function inventoryEdition(s,value) {
    const target = choose(s,editionCandidates(s,value));
    if (!target) return false;
    const refs = value.kind === "familiar" ? s.familiars : s.consumables;
    refs[target.index] = market.withVariant(target.id,value.edition,target.sticker,target.instance);
    familiarUnlocks.inventory(s);
    discover(s,"edition_" + value.edition);
    return refs[target.index];
  }
  function witchTallyTargets(s) {
    if (s.deck.length <= 1) return [];
    if (s.phase !== "play" || s.hand.length + s.draw.length !== 1) return s.deck;
    const lastPlayableCard = s.hand[0] || s.draw[0];
    return s.deck.filter(card=>card.id !== lastPlayableCard.id);
  }
  function canTarget(def,card) {
    return card.enhancement !== "stone" || !["rankCopy","suitCopy","rank","suit"].includes(def.effect);
  }
  function canCast(s,def,ids,source,excluded) {
    if (def.downside?.handSize && handSize(s) + def.downside.handSize < 1) return false;
    if (def.minTargets) {
      const targets = matching(ids,def.minTargets,def.maxTargets,source);
      if (!targets || !targets.every(card=>canTarget(def,card))) return false;
    }
    if (def.effect === "inventoryEdition") return Boolean(editionCandidates(s,def.value,def.value.kind === "spell" ? excluded : undefined).length);
    if (def.effect === "witchTally") return Boolean(witchTallyTargets(s).length ||
      editionCandidates(s,{kind:"familiar",edition:def.value[0]}).length);
    if (def.effect === "remove") return ids.length < (s.phase === "play" ? s.hand.length + s.draw.length : s.deck.length);
    if (def.effect === "generate" && def.value.pool === "legendary") {
      return !s.rules.noFamiliars && s.familiars.length < capacity(s).familiars &&
        Object.values(content.familiars).some(f=>f.rarity === "Legendary" && (hasJoker(s,"Showman") || !s.familiars.some(ref=>baseId(ref) === f.id)));
    }
    if (def.effect === "generate" && def.value.pool === "spell") {
      if (s.rules.noSpells) return false;
      const freed = excluded != null && market.splitVariant(s.consumables[excluded]).edition !== "negative" ? 1 : 0;
      return s.consumables.length - freed < capacity(s).consumables && spellPool(s,"spell").length > 0;
    }
    return true;
  }
  function updateCard(s,card,updates,checkDeck = true) {
    for (const zone of [s.deck,s.hand,s.draw,s.discardPile,s.pack?.hand || []]) {
      const ref = zone.find(c=>c.id === card.id);
      if (!ref) continue;
      for (const [key,value] of Object.entries(updates)) {
        if (value == null) delete ref[key];
        else ref[key] = value;
      }
    }
    discoverCard(s,card);
    if (checkDeck) familiarUnlocks.deck(s);
  }
  function cast(s,def,ids,source) {
    const value = def.value;
    const targets = def.minTargets ? matching(ids,def.minTargets,def.maxTargets,source) : [];
    discover(s,baseId(def.id));
    if (def.edition) discover(s,"edition_" + def.edition);
    countUse(s,def.id);
    s.stats.spellsCast++;
    if (grimoire?.isActive(s)) grimoire.onSpellCast?.(s);
    if (def.rarity === "Constellation") {
      const uses = s.planetUses ??= {};
      uses[baseId(def.id)] = (uses[baseId(def.id)] || 0) + 1;
    }
    switch (def.effect) {
      case "money": earn(s,Math.max(0,Math.min(s.money,value))); break;
      case "cash": earn(s,value); break;
      case "familiarCash": earn(s,s.familiars.reduce((total,ref)=>total + sellPrice(s,ref),0)); break;
      case "witchTally": {
        if (random(s) < 0.75) {
          const candidates = witchTallyTargets(s);
          if (candidates.length) {
            destroyCards(s,[choose(s,candidates)]);
            if (s.phase === "play") refill(s);
          }
        } else inventoryEdition(s,{kind:"familiar",edition:choose(s,value)});
        break;
      }
      case "level": s.levels[value]++; break;
      case "levelMost": s.levels[mostPlayed(s)] += value; break;
      case "levelMany": value.hands.forEach(hand=>{ s.levels[hand] += value.amount; }); break;
      case "generate": generate(s,value); break;
      case "inventoryEdition": inventoryEdition(s,value); break;
      case "bossDisable":
        if (boss(s) && s.phase === "play") dispelBoss(s);
        else s.bossWard = (s.bossWard || 0) + value;
        if (s.blind === 2) s.target = blindInfo(s).target;
        break;
      case "remove":
        destroyCards(s,targets);
        if (s.phase === "play") refill(s);
        break;
      case "copy": for (let i=0;i<value;i++) addCard(s,targets[0]); break;
      case "rankCopy":
      case "suitCopy": {
        const key = def.effect === "rankCopy" ? "rank" : "suit";
        for (const card of targets.slice(1)) updateCard(s,card,{[key]:targets[0][key]});
        break;
      }
      case "swapModifiers": {
        const [a,b] = targets.map(card=>({enhancement:card.enhancement,edition:card.edition,seal:card.seal}));
        updateCard(s,targets[0],b,false);
        updateCard(s,targets[1],a);
        break;
      }
      default:
        for (const c of targets) {
          if (def.effect === "enhance") updateCard(s,c,{enhancement:value});
          if (def.effect === "suit") updateCard(s,c,{suit:value});
          if (def.effect === "rank") updateCard(s,c,{rank:(c.rank - 2 + value + 13) % 13 + 2});
          if (def.effect === "seal") updateCard(s,c,{seal:value});
          if (def.effect === "edition") updateCard(s,c,{edition:value});
          if (def.effect === "modify") updateCard(s,c,value);
        }
    }
    if (def.downside?.money) s.money += def.downside.money;
    if (def.downside?.handSize) s.rules.handSize = Math.max(1, s.rules.handSize + def.downside.handSize);
    dispatch(s,"cast",{item:def});
  }
  const useHand = s => s.pack?.hand || (s.phase === "play" ? s.hand : []);
  function canUse(s,index,ids) {
    if (!inventoryOpen(s) || !Number.isInteger(index)) return false;
    const def = item(s.consumables[index]);
    if (!def) return false;
    const source = useHand(s);
    if (ids === undefined && def.minTargets) return source.filter(card=>canTarget(def,card)).length >= def.minTargets &&
      (def.effect !== "remove" || s.deck.length > def.minTargets) &&
      (!def.downside?.handSize || handSize(s) + def.downside.handSize >= 1);
    return canCast(s,def,ids || [],source,index);
  }
  function use(s,index,ids = []) {
    if (!canUse(s,index,ids)) return false;
    const def = item(s.consumables[index]);
    const [spent] = s.consumables.splice(index,1);
    delete s.jokerMemory[memoryKey(spent)];
    cast(s,def,ids,useHand(s));
    return true;
  }

  const api = {HANDS,DECKS,STAKES,CHALLENGES,SUITS,BOSSES,TAGS,startingFamiliars,newRun,restore,blindInfo,handSize,startBlind,skipBlind,debuffed,
    evaluateRunHand:classify,drawRules,
    buyFerryman,borrowChoices,borrowTomorrow,IOU,redeemObol,declineObol,
    encounterChoices,resolveEncounter,shopForecast,shopQuote,tradeChoices,tradeFamiliar,
    callGem,snuffWick,wickChoices,reflectCard,reflectionChoices,
    resolvedOwner,evaluate,preview,matchingFamiliars,selectionWarning,play,discard,cashOut,endless,leaveShop,item,ownedItem,price,sellPrice,rerollPrice,canReroll,reroll,drainFamiliarEvents,
    capacity,funds,affordable,canBuy,buy,lanternPack,canBuyLanternCard,buyLanternCard,canBuyAndUse,buyAndUse,canPick,pick,closePack,claimRewardPack,canSell,sell,sellConsumable,reorder,
    canTarget,canUse,use,canRerollBoss,rerollBoss,bossRerollPrice,canDisableBoss,disableBoss};
  root.CW = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
