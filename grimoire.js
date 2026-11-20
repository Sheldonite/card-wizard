// Card Wizard — Grimoire Mode (Arcane Twist). Strictly a no-op unless run.grimoireMode === true.
(function (root) {
  "use strict";

  const nodeRequire = typeof require === "function" ? require : null;
  const getContent = () => root.CWContent || (nodeRequire && nodeRequire("./content.js")) || null;
  const getMarket = () => root.CWMarket || (nodeRequire && nodeRequire("./market.js")) || null;
  const getFamiliars = () =>
    getContent()?.familiars || root.CWFamiliars?.definitions || (nodeRequire && nodeRequire("./familiars.js").definitions) || {};

  const COVENANT_ORDER = [
    "night_owls",
    "hearth_cats",
    "lantern_keepers",
    "moon_botanists",
    "tome_wardens",
    "gilded_guild"
  ];

  const COVENANTS = Object.freeze({
    night_owls: Object.freeze({
      id: "night_owls",
      name: "Night Owls",
      icon: "◈",
      color: "#8cc9ee",
      perk: "+25 Chips per hand",
      required: 2,
      bonus: Object.freeze({ chips: 25 })
    }),
    hearth_cats: Object.freeze({
      id: "hearth_cats",
      name: "Hearth Cats",
      icon: "✧",
      color: "#f49aaa",
      perk: "-$1 shop reroll (min $0)",
      required: 2,
      bonus: Object.freeze({ rerollDiscount: 1 })
    }),
    lantern_keepers: Object.freeze({
      id: "lantern_keepers",
      name: "Lantern Keepers",
      icon: "◉",
      color: "#f3c875",
      perk: "+4 Mult per hand",
      required: 2,
      bonus: Object.freeze({ mult: 4 })
    }),
    moon_botanists: Object.freeze({
      id: "moon_botanists",
      name: "Moon Botanists",
      icon: "✥",
      color: "#86dabd",
      perk: "+$2 payout on blind clear",
      required: 2,
      bonus: Object.freeze({ payout: 2 })
    }),
    tome_wardens: Object.freeze({
      id: "tome_wardens",
      name: "Tome Wardens",
      icon: "☷",
      color: "#c2a1e8",
      perk: "+15 Chips & +2 Mult per hand",
      required: 2,
      bonus: Object.freeze({ chips: 15, mult: 2 })
    }),
    gilded_guild: Object.freeze({
      id: "gilded_guild",
      name: "Gilded Guild",
      icon: "◆",
      color: "#e7c489",
      perk: "+$3 payout on blind clear",
      required: 2,
      bonus: Object.freeze({ payout: 3 })
    })
  });

  // Curated deterministic covenant membership across Card Wizard's 150 familiars.
  const COVENANT_MEMBERS = {
    night_owls: [
      "night_owl", "horizon_owl", "memorist_owlet", "opal_owl",
      "needle_crow", "ribbon_crow", "hush_raven", "marmalade_bat",
      "glass_kestrel", "coalwing_roc", "marrow_lark", "crooked_tern",
      "quarry_gull", "gull_in_chains", "nimble_wren", "mirror_grebe",
      "thimble_griffin", "silt_phoenix", "vesper", "vesper_s_twin",
      "second_shadow", "dusk_undertaker", "prism_wing"
    ],
    hearth_cats: [
      "quicksilver_lynx", "umbra_kit", "fox_in_ink", "riddle_fox",
      "plume_ferret", "iron_dormouse", "mist_hare", "satchel_mouse",
      "mantle_rabbit", "furnace_mink", "milkglass_fawn", "twilit_vole",
      "quilted_elk", "kettle_hag", "cinder_coil", "kiln_crawler",
      "ember_moth", "shopbell_sprite", "linen_sprite", "sugar_locust"
    ],
    lantern_keepers: [
      "brass_lantern", "swamp_lantern", "wicker_lamp", "candle_wisp",
      "twin_lights", "night_scintilla", "veil_firefly", "wisp_weaver",
      "beacon_urchin", "tallow_idol", "ebon_sundial", "comet_imp",
      "star_eater", "daybreak_minnow", "glimmer_orca", "tidal_lens",
      "dust_telescope", "wayfinder", "aurelia_of_the_eclipse",
      "nacre_sea_of_stars", "saffron_keeper_of_doors"
    ],
    moon_botanists: [
      "last_leaf", "garden_almanac", "golden_mycelium", "moss_badger",
      "willow_cricket", "ivy_telescope", "clover_adder", "briar_lamprey",
      "briar_piper", "bramble_newt", "root_harp", "the_orchard_below",
      "thornwing", "juniper_kite", "sorrel_finch", "mooncalf",
      "lattice_toad", "pale_axolotl", "ripple_snail", "cricket_courier",
      "soot_aphid", "cradle_mantis"
    ],
    tome_wardens: [
      "merlin", "pocket_grimoire", "folio", "echo_book",
      "empty_inkwell", "orbit_scribe", "dust_scribe", "ochre_scribe",
      "cloud_quill", "cold_reader", "royal_reader", "clockwork_mage",
      "frost_warden", "coven", "mire_printer", "tower_oracle",
      "oracle_in_amber", "paper_king", "parchment_bee", "umbral_tutor",
      "many_minds", "flint_lich", "ravel_the_weaver", "quiet_court",
      "good_omen"
    ],
    gilded_guild: [
      "silken_broker", "coin_cicada", "gilded_harrier", "gilded_eye",
      "bounty_sparrow", "vault_watcher", "vault_maggot", "amber_magpie",
      "ash_ledger", "ivory_chamberlain", "ivory_mite", "crown_glass",
      "specter_crown", "pearl_pigeon", "ruby_jay", "copper_plover",
      "alabaster_finch", "velvet_scarab", "citrine_spider", "jasper_clock",
      "rook_of_glass", "porcelain_octopus", "porcelain_wyrm"
    ]
  };

  const FAMILIAR_COVENANTS = Object.freeze(
    Object.fromEntries(
      COVENANT_ORDER.flatMap(covId => COVENANT_MEMBERS[covId].map(fid => [fid, covId]))
    )
  );

  // Fallback rules only for synthetic/custom familiar definitions not present in the base 150 catalog.
  const COVENANT_RULES = [
    ["night_owls", /\b(owl|owlet|crow|raven|bat|kestrel|roc|lark|tern|gull|wren|grebe|griffin|phoenix|vesper|dusk)\b/i],
    ["hearth_cats", /\b(cat|lynx|kit|fox|ferret|mouse|dormouse|hare|rabbit|mink|fawn|vole|elk|hearth|kettle|furnace|kiln|cinder)\b/i],
    ["lantern_keepers", /\b(lantern|lamp|candle|wisp|light|lights|scintilla|firefly|beacon|tallow|sundial|comet|star|stars|daybreak|glimmer|lens|eclipse|wayfinder)\b/i],
    ["moon_botanists", /\b(leaf|garden|mycelium|moss|willow|ivy|clover|briar|bramble|root|orchard|thorn|juniper|sorrel|moon|toad|axolotl|snail|botan)\b/i],
    ["tome_wardens", /\b(merlin|grimoire|folio|book|ink|inkwell|scribe|quill|reader|mage|warden|coven|printer|oracle|paper|parchment|tutor|tome|lich)\b/i],
    ["gilded_guild", /\b(gilded|gold|golden|coin|broker|bounty|vault|amber|ledger|chamberlain|ivory|crown|pearl|ruby|copper|alabaster|citrine|jasper|porcelain)\b/i]
  ];

  const CURSE_ORDER = ["moonlit_tax", "swift_cast", "gilded_edge", "glass_nerves"];

  const CURSES = Object.freeze({
    moonlit_tax: Object.freeze({
      id: "moonlit_tax",
      name: "Moonlit Tax",
      icon: "☾",
      risk: "Lose $1 per discard",
      reward: "+$6 clear bonus",
      description: "Lose $1 each time you discard this blind. Earn +$6 when you clear it.",
      discardTax: 1,
      clearBonus: 6
    }),
    swift_cast: Object.freeze({
      id: "swift_cast",
      name: "Swift Cast",
      icon: "▲",
      risk: "-1 hand this blind",
      reward: "+$7 clear bonus",
      description: "Begin this blind with 1 fewer hand (minimum 1). Earn +$7 when you clear it.",
      handDelta: -1,
      clearBonus: 7
    }),
    gilded_edge: Object.freeze({
      id: "gilded_edge",
      name: "Gilded Edge",
      icon: "◆",
      risk: "Target +20%",
      reward: "Scoring face cards earn +$1",
      description: "Blind target increases by 20%. Each scoring face card earns +$1.",
      targetScale: 1.2,
      faceMoney: 1
    }),
    glass_nerves: Object.freeze({
      id: "glass_nerves",
      name: "Glass Nerves",
      icon: "✧",
      risk: "Target +25%",
      reward: "Free Arcane Pack on clear",
      description: "Blind target increases by 25%. Gain a free Arcane Pack (Scroll Case) on clear.",
      targetScale: 1.25,
      rewardPack: "scroll_case"
    })
  });

  // Deterministic PRNG matching Card Wizard engine.js (FNV-1a + Mulberry32).
  function hash(text) {
    let value = 2166136261;
    for (const char of String(text)) value = Math.imul(value ^ char.codePointAt(0), 16777619);
    return value >>> 0;
  }

  function nextRandom(state) {
    state.rng = (state.rng + 0x6D2B79F5) >>> 0;
    let n = Math.imul(state.rng ^ (state.rng >>> 15), state.rng | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  }

  function shuffleDet(state, items) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(nextRandom(state) * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function tipAttr(text) {
    if (!text) return "";
    return ' data-card-tip="' + esc(text) + '"';
  }

  function isActive(run) {
    return Boolean(run && run.grimoireMode === true);
  }

  function splitRef(ref) {
    const market = getMarket();
    if (market?.splitVariant) return market.splitVariant(ref);
    const [id, edition, sticker, instance] = String(typeof ref === "object" ? ref?.id || "" : ref || "").split("~");
    return { id, edition: edition || null, sticker: sticker || null, instance: instance || null };
  }

  function formatRef(id, edition, sticker, instance) {
    const market = getMarket();
    if (market?.withVariant) return market.withVariant(id, edition, sticker, instance);
    if (instance) return [id, edition || "", sticker || "", instance].join("~");
    if (sticker) return id + "~" + (edition || "") + "~" + sticker;
    return edition ? id + "~" + edition : id;
  }

  function baseIdOf(defOrId) {
    if (!defOrId) return "";
    if (typeof defOrId === "object") {
      if (defOrId.baseId) return String(defOrId.baseId);
      return splitRef(defOrId.id || "").id;
    }
    return splitRef(defOrId).id;
  }

  function memoryKey(ref) {
    const parsed = splitRef(ref);
    return parsed.instance || parsed.id;
  }

  function publicCovenant(cov) {
    return cov ? { id: cov.id, name: cov.name, icon: cov.icon, color: cov.color, perk: cov.perk } : null;
  }

  // 1. Familiar Covenants
  function covenantOf(defOrId) {
    if (!defOrId) return null;
    const id = baseIdOf(defOrId);
    if (!id) return null;
    if (Object.hasOwn(FAMILIAR_COVENANTS, id)) {
      return publicCovenant(COVENANTS[FAMILIAR_COVENANTS[id]]);
    }
    // Known base-game familiars not in FAMILIAR_COVENANTS are intentionally unaffiliated.
    const catalog = getFamiliars();
    if (Object.hasOwn(catalog, id)) return null;

    // Deterministic theme-rule fallback for custom/synthetic definitions.
    const name = typeof defOrId === "object" ? String(defOrId.name || "") : "";
    const probe = id.replace(/_/g, " ") + " " + name;
    for (const [covId, pattern] of COVENANT_RULES) {
      if (pattern.test(probe)) return publicCovenant(COVENANTS[covId]);
    }
    return null;
  }

  function covenantProgress(run) {
    if (!isActive(run) || !Array.isArray(run.familiars) || !run.familiars.length) return [];
    const buckets = new Map();
    for (const ref of run.familiars) {
      const id = baseIdOf(ref);
      if (!id) continue;
      const cov = covenantOf(id);
      if (!cov) continue;
      if (!buckets.has(cov.id)) buckets.set(cov.id, new Set());
      buckets.get(cov.id).add(id);
    }
    const list = [];
    for (const covId of COVENANT_ORDER) {
      const members = buckets.get(covId);
      if (!members || !members.size) continue;
      const def = COVENANTS[covId];
      const count = members.size;
      list.push({
        id: def.id,
        name: def.name,
        icon: def.icon,
        color: def.color,
        perk: def.perk,
        count,
        required: def.required,
        active: count >= def.required,
        members: [...members],
        bonus: { ...def.bonus }
      });
    }
    list.sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count || COVENANT_ORDER.indexOf(a.id) - COVENANT_ORDER.indexOf(b.id));
    return list;
  }

  function activeCovenants(run) {
    if (!isActive(run)) return [];
    return covenantProgress(run).filter(entry => entry.active);
  }

  function scoreBonus(run) {
    if (!isActive(run)) return { chips: 0, mult: 0, labels: [] };
    let chips = 0;
    let mult = 0;
    const labels = [];
    for (const cov of activeCovenants(run)) {
      const c = cov.bonus.chips || 0;
      const m = cov.bonus.mult || 0;
      if (!c && !m) continue;
      chips += c;
      mult += m;
      const parts = [];
      if (c) parts.push("+" + c + " Chips");
      if (m) parts.push("+" + m + " Mult");
      labels.push(cov.name + " (" + parts.join(", ") + ")");
    }
    return { chips, mult, labels };
  }

  function rerollDiscount(run) {
    if (!isActive(run)) return 0;
    return activeCovenants(run).reduce((sum, cov) => sum + (cov.bonus.rerollDiscount || 0), 0);
  }

  function payoutBonus(run) {
    if (!isActive(run)) return 0;
    return activeCovenants(run).reduce((sum, cov) => sum + (cov.bonus.payout || 0), 0);
  }

  // 2. Spell Brewing (Alchemical Combine)
  const SECRET_HANDS = new Set(["Five of a Kind", "Flush House", "Flush Five"]);

  function canBrew(run, indexA, indexB) {
    if (!isActive(run)) return false;
    if (run.rules?.noSpells) return false;
    if (run.phase === "won" || run.phase === "lost") return false;
    const ante = run.ante ?? 1;
    if (run.grimoireBrewedAnte === ante) return false;
    if (!Array.isArray(run.consumables) || run.consumables.length < 2) return false;
    if (indexA !== undefined || indexB !== undefined) {
      const a = indexA === undefined ? 0 : indexA;
      const b = indexB === undefined ? 1 : indexB;
      if (!Number.isInteger(a) || !Number.isInteger(b) || a === b) return false;
      if (a < 0 || b < 0 || a >= run.consumables.length || b >= run.consumables.length) return false;
    }
    return true;
  }

  function collectSpellCandidates(run, family, marketApi) {
    if (typeof marketApi?.spellPool === "function") {
      const fromApi = marketApi.spellPool(run, family);
      if (Array.isArray(fromApi) && fromApi.length) {
        return fromApi
          .map(entry => (typeof entry === "string" ? { id: entry, name: marketApi.item?.(entry)?.name || entry } : entry))
          .filter(Boolean)
          .sort((a, b) => String(a.id).localeCompare(String(b.id)));
      }
    }
    const content = getContent();
    const market = getMarket();
    const allSpells = { ...(content?.spells || {}), ...(marketApi?.spells || market?.spells || {}) };
    const held = new Set((run.consumables || []).map(baseIdOf));
    const matchesFamily = def => {
      if (!def || def.id === "old_name") return false;
      const defFamily = def.effect === "level" || def.rarity === "Constellation" ? "star" : def.pool || (def.rarity === "Spectral" ? "spectral" : "spell");
      if (defFamily !== family) return false;
      if (family === "star" && SECRET_HANDS.has(def.value) && !run.seenHands?.[def.value]) return false;
      return true;
    };
    const pool = Object.values(allSpells).filter(matchesFamily).sort((a, b) => a.id.localeCompare(b.id));
    const fresh = pool.filter(def => !held.has(def.id));
    return fresh.length ? fresh : pool;
  }

  function uniqueConsumableRef(run, id) {
    const all = [...(run.familiars || []), ...(run.consumables || [])];
    if (!all.some(ref => memoryKey(ref) === id)) return id;
    run.nextInstance = (run.nextInstance || 0) + 1;
    return formatRef(id, null, null, "i" + run.nextInstance);
  }

  function brewSpells(run, indexA = 0, indexB = 1, marketApi) {
    const empty = { ok: false, createdId: null, baseId: null, kind: null, removedIds: [], label: "" };
    if (!canBrew(run, indexA, indexB)) return empty;

    const ante = run.ante ?? 1;
    const brewCount = (run.grimoireBrewCount || 0) + 1;
    const removedIds = [run.consumables[indexA], run.consumables[indexB]];

    // Remove higher index first so lower index stays valid.
    const hi = Math.max(indexA, indexB);
    const lo = Math.min(indexA, indexB);
    run.consumables.splice(hi, 1);
    run.consumables.splice(lo, 1);
    if (run.jokerMemory) {
      delete run.jokerMemory[memoryKey(removedIds[0])];
      delete run.jokerMemory[memoryKey(removedIds[1])];
    }

    const rngState = { rng: hash((run.seed || "grimoire") + ":brew:" + ante + ":" + brewCount) };
    const rollFn = typeof marketApi?.random === "function" ? () => marketApi.random(run) : () => nextRandom(rngState);
    const wantSpectral = rollFn() < 0.6;
    const primaryFamily = wantSpectral ? "spectral" : "star";
    const fallbackFamily = wantSpectral ? "star" : "spectral";

    let candidates = collectSpellCandidates(run, primaryFamily, marketApi);
    let resolvedKind = wantSpectral ? "spectral" : "constellation";
    if (!candidates.length) {
      candidates = collectSpellCandidates(run, fallbackFamily, marketApi);
      resolvedKind = wantSpectral ? "constellation" : "spectral";
    }
    if (!candidates.length) {
      // Restore removed spells if no spell catalog is available at all.
      run.consumables.splice(lo, 0, removedIds[lo === indexA ? 0 : 1]);
      run.consumables.splice(hi, 0, removedIds[hi === indexA ? 0 : 1]);
      return empty;
    }

    const chosenIndex = Math.max(0, Math.min(candidates.length - 1, Math.floor((Number(rollFn()) || 0) * candidates.length)));
    const chosen = candidates[chosenIndex];
    const createdRef = uniqueConsumableRef(run, chosen.id);
    run.consumables.push(createdRef);
    run.grimoireBrewedAnte = ante;
    run.grimoireBrewCount = brewCount;
    if (Array.isArray(run.discovered) && !run.discovered.includes(chosen.id)) {
      run.discovered.push(chosen.id);
    }

    const kindLabel = resolvedKind === "spectral" ? "Spectral" : "Constellation";
    const spellName = chosen.name || getContent()?.get?.(chosen.id)?.name || chosen.id;
    return {
      ok: true,
      createdId: createdRef,
      baseId: chosen.id,
      kind: resolvedKind,
      removedIds,
      label: "Brewed " + spellName + " (" + kindLabel + ")"
    };
  }

  // 3. Enchanted / Cursed Blind Wagers (Opt-in on Small & Big Blinds)
  function blindCurse(run, blindIndex) {
    if (!isActive(run)) return null;
    const idx = blindIndex === undefined ? run.blind : blindIndex;
    if (idx !== 0 && idx !== 1) return null;
    const ante = run.ante ?? 1;
    const rngState = { rng: hash((run.seed || "grimoire") + ":curse:" + ante) };
    const order = shuffleDet(rngState, CURSE_ORDER);
    const id = order[idx];
    return CURSES[id] ? { ...CURSES[id] } : null;
  }

  function applyBlindStart(run, curseId) {
    if (!isActive(run)) return null;
    if (!curseId || !Object.hasOwn(CURSES, curseId) || run.blind === 2) {
      run.activeCurse = null;
      return null;
    }
    const curse = CURSES[curseId];
    run.activeCurse = curse.id;
    if (curse.targetScale && Number.isFinite(run.target)) {
      run.target = Math.round(run.target * curse.targetScale);
    }
    if (curse.handDelta && Number.isFinite(run.hands)) {
      run.hands = Math.max(1, run.hands + curse.handDelta);
    }
    return {
      curseId: curse.id,
      curse: { ...curse },
      target: run.target,
      hands: run.hands
    };
  }

  function onDiscard(run) {
    if (!isActive(run) || run.activeCurse !== "moonlit_tax") {
      return { moneyDelta: 0, tax: 0, curseId: null, label: "" };
    }
    const current = Number(run.money) || 0;
    const tax = Math.min(Math.max(0, current), CURSES.moonlit_tax.discardTax);
    if (tax > 0) run.money = current - tax;
    return {
      moneyDelta: tax ? -tax : 0,
      tax,
      curseId: "moonlit_tax",
      label: tax ? "Moonlit Tax (-$" + tax + ")" : ""
    };
  }

  function onFaceScore(run, count = 1) {
    if (!isActive(run) || run.activeCurse !== "gilded_edge") {
      return { moneyDelta: 0, earned: 0, curseId: null, label: "" };
    }
    const n = Math.max(0, Math.floor(Number(count) || 0));
    const earned = n * CURSES.gilded_edge.faceMoney;
    if (earned > 0) {
      run.money = (Number(run.money) || 0) + earned;
      if (run.stats && typeof run.stats === "object") {
        run.stats.moneyEarned = (Number(run.stats.moneyEarned) || 0) + earned;
      }
    }
    return {
      moneyDelta: earned,
      earned,
      curseId: "gilded_edge",
      label: earned ? "Gilded Edge (+$" + earned + ")" : ""
    };
  }

  function onBlindClear(run) {
    if (!isActive(run)) {
      return { curseId: null, moneyBonus: 0, rewardPack: null, label: "" };
    }
    const curseId = run.activeCurse && Object.hasOwn(CURSES, run.activeCurse) ? run.activeCurse : null;
    run.activeCurse = null;
    if ("armedCurse" in run) run.armedCurse = null;
    if (!curseId) {
      return { curseId: null, moneyBonus: 0, rewardPack: null, label: "" };
    }
    const curse = CURSES[curseId];
    let moneyBonus = 0;
    let rewardPack = null;
    let label = "";

    if (curse.clearBonus) {
      moneyBonus = curse.clearBonus;
      run.earnedBonus = (Number(run.earnedBonus) || 0) + moneyBonus;
      label = curse.name + " (+$" + moneyBonus + ")";
    }
    if (curse.rewardPack) {
      rewardPack = curse.rewardPack;
      if (!Array.isArray(run.rewardPacks)) run.rewardPacks = [];
      run.rewardPacks.push(rewardPack);
      label = curse.name + " (Free Arcane Pack)";
    }

    return { curseId, moneyBonus, rewardPack, label };
  }

  function clearActiveCurse(run) {
    if (!isActive(run)) return false;
    const had = Boolean(run.activeCurse);
    run.activeCurse = null;
    if ("armedCurse" in run) run.armedCurse = null;
    return had;
  }

  // 4. UI Fragment Helpers
  function familiarName(id) {
    return getFamiliars()[id]?.name || id;
  }

  function renderCovenantBar(run) {
    if (!isActive(run)) return "";
    const entries = covenantProgress(run);
    if (!entries.length) return "";
    const badges = entries.map(cov => {
      const memberNames = cov.members.map(familiarName).join(", ");
      const status = cov.active ? "Active" : "Need " + (cov.required - cov.count) + " more";
      const tip = cov.active
        ? cov.name + " · Active (" + cov.count + "/" + cov.required + ")\n" + cov.perk + "\nMembers: " + memberNames
        : cov.name + " (" + cov.count + "/" + cov.required + ")\nEquip " + (cov.required - cov.count) + " more for: " + cov.perk + "\nOwned: " + memberNames;
      const title = cov.name + " (" + cov.count + "/" + cov.required + ", " + status + ") — " + cov.perk + " · " + memberNames;
      return (
        '<span class="grimoire-covenant ' + (cov.active ? "is-active" : "is-near") + '"' +
        ' data-covenant="' + esc(cov.id) + '"' +
        ' style="--covenant-color:' + esc(cov.color) + '"' +
        ' tabindex="0"' +
        ' title="' + esc(title) + '"' +
        tipAttr(tip) + '>' +
        '<i class="grimoire-covenant-icon" aria-hidden="true">' + esc(cov.icon) + "</i>" +
        '<span class="grimoire-covenant-name">' + esc(cov.name) + "</span>" +
        '<b class="grimoire-covenant-count">' + cov.count + "/" + cov.required + "</b>" +
        "</span>"
      );
    }).join("");
    return '<div class="grimoire-covenant-bar" role="region" aria-label="Familiar Covenants">' + badges + "</div>";
  }

  function renderCurseToggle(run, blindIndex, armed) {
    if (!isActive(run)) return "";
    const idx = blindIndex === undefined ? run.blind : blindIndex;
    const curse = blindCurse(run, idx);
    if (!curse) return "";
    const isArmed = armed === undefined
      ? Boolean(run.armedCurse === curse.id && run.blind === idx)
      : Boolean(armed);
    const stateLabel = isArmed ? "Armed" : "Opt-in";
    const tip = "Cursed Wager · " + curse.name + "\n" + curse.description + "\n" + (isArmed ? "Click to disarm before starting blind." : "Click to accept this wager for extra rewards.");
    const ariaLabel = "Cursed Wager: " + curse.name + ". " + curse.risk + ", reward: " + curse.reward + ". " + (isArmed ? "Armed." : "Not armed.");
    return (
      '<div class="grimoire-curse-card' + (isArmed ? " is-armed" : "") + '" data-curse="' + esc(curse.id) + '" data-blind="' + esc(idx) + '">' +
        '<button type="button" class="grimoire-curse-toggle" data-cw="toggle-curse" data-action="toggle-curse"' +
        ' data-value="' + esc(curse.id) + '" data-blind="' + esc(idx) + '"' +
        ' aria-pressed="' + String(isArmed) + '"' +
        ' aria-label="' + esc(ariaLabel) + '"' +
        ' title="' + esc(curse.name + ": " + curse.description) + '"' +
        tipAttr(tip) + ">" +
          '<span class="grimoire-curse-head">' +
            '<i class="grimoire-curse-icon" aria-hidden="true">' + esc(curse.icon) + "</i>" +
            '<span class="grimoire-curse-title">' + esc(curse.name) + "</span>" +
            '<span class="grimoire-curse-state">' + stateLabel + "</span>" +
          "</span>" +
          '<span class="grimoire-curse-terms">' +
            '<span class="grimoire-curse-risk">' + esc(curse.risk) + "</span>" +
            '<span class="grimoire-curse-arrow" aria-hidden="true">→</span>' +
            '<span class="grimoire-curse-reward">' + esc(curse.reward) + "</span>" +
          "</span>" +
        "</button>" +
      "</div>"
    );
  }

  function renderBrewButton(run) {
    if (!isActive(run)) return "";
    const ante = run.ante ?? 1;
    const spent = run.grimoireBrewedAnte === ante;
    const ready = canBrew(run);
    const held = Array.isArray(run.consumables) ? run.consumables.length : 0;
    const statusClass = ready ? " is-ready" : spent ? " is-spent" : " is-locked";
    const label = spent ? "Brewed" : "Brew Spells";
    const tag = spent ? "Used" : "1/Ante";
    const tip = ready
      ? "Alchemical Brew\nFuse 2 held spells into 1 random Spectral (60%) or Constellation (40%).\nUsable once per Ante."
      : spent
        ? "Alchemical Brew · Used\nAlready brewed in Ante " + ante + ". Refreshes next Ante."
        : "Alchemical Brew\nHold at least 2 spells (" + held + "/2) to fuse them into a Spectral or Constellation.\nUsable once per Ante.";
    const ariaLabel = ready
      ? "Brew Spells: fuse 2 held spells into a Spectral or Constellation"
      : spent
        ? "Brew Spells already used in Ante " + ante
        : "Brew Spells unavailable: hold at least 2 spells";
    const flaskSvg =
      '<svg class="grimoire-brew-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M7 2h6m-5 0v5l-4.7 6.7c-1.1 1.8.1 3.8 2.3 3.8h8.8c2.2 0 3.4-2 2.3-3.8L12 7V2M6.8 11.2c2 .6 3.6-1 6.5-.1"/>' +
      "</svg>";
    return (
      '<button type="button" class="grimoire-brew-btn' + statusClass + '"' +
      ' data-cw="brew-spells" data-action="brew-spells"' +
      (ready ? "" : " disabled") +
      ' aria-label="' + esc(ariaLabel) + '"' +
      ' title="' + esc(tip.replace(/\n/g, " — ")) + '"' +
      tipAttr(tip) + ">" +
        flaskSvg +
        '<span class="grimoire-brew-label">' + label + "</span>" +
        '<span class="grimoire-brew-tag">' + tag + "</span>" +
      "</button>"
    );
  }

  function renderActiveCurseBadge(run) {
    if (!isActive(run) || !run.activeCurse || !Object.hasOwn(CURSES, run.activeCurse)) return "";
    const curse = CURSES[run.activeCurse];
    const tip = "Active Cursed Wager · " + curse.name + "\n" + curse.description;
    return (
      '<div class="grimoire-active-curse" data-curse="' + esc(curse.id) + '" title="' + esc(curse.name + " — " + curse.description) + '"' + tipAttr(tip) + ">" +
        '<i class="grimoire-curse-icon" aria-hidden="true">' + esc(curse.icon) + "</i>" +
        '<span class="grimoire-active-curse-body"><b>' + esc(curse.name) + "</b><small>" + esc(curse.risk) + " · " + esc(curse.reward) + "</small></span>" +
      "</div>"
    );
  }

  const api = {
    COVENANTS,
    CURSES,
    FAMILIAR_COVENANTS,
    isActive,
    covenantOf,
    covenantProgress,
    activeCovenants,
    scoreBonus,
    rerollDiscount,
    payoutBonus,
    canBrew,
    brewSpells,
    blindCurse,
    applyBlindStart,
    onDiscard,
    onFaceScore,
    onBlindClear,
    clearActiveCurse,
    renderCovenantBar,
    renderCurseToggle,
    renderBrewButton,
    renderActiveCurseBadge
  };

  root.CWGrimoire = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
