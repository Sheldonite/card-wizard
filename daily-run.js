// Daily Run schedule, streak tracker, shareable result cards, and per-profile Run History.
(function (root) {
  "use strict";

  const DAILY_STORAGE_KEY = "card-wizard.daily.1";
  const HISTORY_STORAGE_KEY = "card-wizard.history.1";
  const MAX_HISTORY_ENTRIES = 20;

  const CURATED_DECKS = Object.freeze([
    "arcane", "alchemist", "oracle", "gossip",
    "vault", "mosaic", "cinder", "prism"
  ]);

  const FALLBACK_DECKS = {
    arcane: { name: "Arcane Deck" },
    alchemist: { name: "Alchemist Deck" },
    oracle: { name: "Oracle Deck" },
    gossip: { name: "Court Gossip" },
    thornmail: { name: "Thornmail" },
    cinder: { name: "Cinderwright" },
    mosaic: { name: "Mosaic" },
    orchard: { name: "Moon Orchard" },
    inkbound: { name: "Inkbound" },
    vault: { name: "Vault Charter" },
    forge: { name: "Paper Forge" },
    hush: { name: "Hushwood" },
    emberchain: { name: "Emberchain" },
    moonlace: { name: "Moonlace" },
    prism: { name: "Prism Archive" }
  };

  const FALLBACK_STAKES = {
    ember: { name: "Ember" },
    copper: { name: "Copper" },
    verdigris: { name: "Verdigris" },
    obsidian: { name: "Obsidian" },
    cobalt: { name: "Cobalt" },
    amethyst: { name: "Amethyst" },
    amber: { name: "Amber" },
    blackstar: { name: "Blackstar" }
  };

  const TRIAL_TITLES = Object.freeze([
    "Midnight Trial",
    "Lantern Vigil",
    "Moonlit Gambit",
    "Astral Drawing",
    "Candlelight Trial",
    "Velvet Reckoning",
    "Starfall Trial",
    "Twilight Wager",
    "Arcane Solitaire",
    "Parlor Trial",
    "Silver Hour Trial",
    "Eclipse Trial"
  ]);

  const GRIMOIRE_TRIAL_TITLES = Object.freeze([
    "Grimoire Conclave",
    "Covenant Vigil",
    "Cauldron Gambit",
    "Cursed Folio",
    "Alchemical Trial",
    "Arcane Pact",
    "Moonlit Brew",
    "Elder Grimoire",
    "Hex & Covenant",
    "Sigil Reckoning",
    "Astral Cauldron",
    "Forbidden Page"
  ]);

  const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

  function formatNumber(value) {
    const n = Number(value);
    return numberFormat.format(Number.isFinite(n) ? n : 0);
  }

  function defaultEsc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function safeKey(id) {
    return typeof id === "string" && id.length > 0 &&
      !Object.hasOwn(Object.prototype, id) && id !== "__proto__" && id !== "prototype" && id !== "constructor";
  }

  function own(object, key) {
    return object && typeof object === "object" && Object.hasOwn(object, key) ? object[key] : undefined;
  }

  function browserStorage() {
    try { return root.localStorage || null; } catch { return null; }
  }

  function isStorageLike(value) {
    return Boolean(value && typeof value.getItem === "function" && typeof value.setItem === "function");
  }

  function resolveStorage(candidate) {
    if (isStorageLike(candidate)) return candidate;
    if (candidate && typeof candidate === "object" && isStorageLike(candidate.storage)) return candidate.storage;
    return browserStorage();
  }

  function readJSON(storage, key) {
    if (!storage) return null;
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeJSON(storage, key, value) {
    if (!storage) return false;
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function hash32(text) {
    let h = 2166136261;
    const str = String(text);
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    }
    // Avalanche mix so consecutive dates distribute evenly across decks and titles.
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }

  function parseDateKey(dateKey) {
    if (typeof dateKey !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const utc = Date.UTC(year, month - 1, day);
    const check = new Date(utc);
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
      return null;
    }
    return { year, month, day, utc, dayOfWeek: check.getUTCDay() };
  }

  function formatUtcDateKey(utcMs) {
    const d = new Date(utcMs);
    const y = String(d.getUTCFullYear()).padStart(4, "0");
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function todayKey(date = new Date()) {
    if (typeof date === "string" && parseDateKey(date)) return date.trim();
    const d = date instanceof Date ? date : new Date(date);
    const target = Number.isNaN(d.getTime()) ? new Date() : d;
    const year = String(target.getFullYear()).padStart(4, "0");
    const month = String(target.getMonth() + 1).padStart(2, "0");
    const day = String(target.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function normalizeDateKey(dateKey) {
    if (dateKey instanceof Date) return todayKey(dateKey);
    if (typeof dateKey === "string" && parseDateKey(dateKey)) return dateKey.trim();
    return todayKey();
  }

  function prevDateKey(dateKey) {
    const parsed = parseDateKey(dateKey);
    if (!parsed) return null;
    return formatUtcDateKey(parsed.utc - 86400000);
  }

  function diffDays(earlierKey, laterKey) {
    const a = parseDateKey(earlierKey);
    const b = parseDateKey(laterKey);
    if (!a || !b) return NaN;
    return Math.round((b.utc - a.utc) / 86400000);
  }

  function extractDailyKeyFromSeed(seed) {
    if (typeof seed !== "string") return null;
    const match = /^DAILY-(?:G-)?(\d{4})(\d{2})(\d{2})$/i.exec(seed.trim());
    if (!match) return null;
    const key = `${match[1]}-${match[2]}-${match[3]}`;
    return parseDateKey(key) ? key : null;
  }

  function isGrimoireDailySeed(seed) {
    if (typeof seed !== "string") return false;
    const match = /^DAILY-G-(\d{4})(\d{2})(\d{2})$/i.exec(seed.trim());
    if (!match) return false;
    return Boolean(parseDateKey(`${match[1]}-${match[2]}-${match[3]}`));
  }

  function mergeDecks(catalog) {
    return {
      ...FALLBACK_DECKS,
      ...(root.CWCatalog?.decks || {}),
      ...(root.CW?.DECKS || {}),
      ...(catalog?.decks || {}),
      ...(catalog?.DECKS || {})
    };
  }

  function mergeStakes(catalog) {
    return {
      ...FALLBACK_STAKES,
      ...(root.CWCatalog?.stakes || {}),
      ...(root.CW?.STAKES || {}),
      ...(catalog?.stakes || {}),
      ...(catalog?.STAKES || {})
    };
  }

  function titleCaseId(id) {
    return String(id || "")
      .replace(/[_-]+/g, " ")
      .replace(/\b[a-z]/g, ch => ch.toUpperCase())
      .trim();
  }

  function resolveItemName(ref, itemName) {
    if (typeof itemName === "function") {
      const resolved = itemName(ref);
      if (resolved) return String(resolved);
    }
    const raw = typeof ref === "object" && ref !== null ? (ref.name || ref.id || "") : String(ref || "");
    if (typeof ref === "object" && ref !== null && ref.name) return String(ref.name);
    const baseId = raw.split("~")[0];
    if (!baseId) return "";
    if (itemName && typeof itemName === "object" && own(itemName, baseId)) {
      const entry = itemName[baseId];
      return typeof entry === "string" ? entry : (entry?.name || titleCaseId(baseId));
    }
    const fromEngine = root.CW?.item?.(ref)?.name || root.CW?.item?.(baseId)?.name;
    if (fromEngine) return String(fromEngine);
    const fromContent = root.CWContent?.familiars?.[baseId]?.name || root.CWFamiliars?.definitions?.[baseId]?.name;
    if (fromContent) return String(fromContent);
    return titleCaseId(baseId);
  }

  function dailyConfig(dateKey, catalog, options = {}) {
    let catArg = catalog;
    let opts = options;
    if (
      options === undefined &&
      catalog &&
      typeof catalog === "object" &&
      Object.hasOwn(catalog, "grimoireMode") &&
      !catalog.decks &&
      !catalog.DECKS
    ) {
      opts = catalog;
      catArg = undefined;
    }
    const grimoireMode = Boolean(opts && opts.grimoireMode);
    const key = normalizeDateKey(dateKey);
    const parsed = parseDateKey(key);
    const compact = key.replace(/-/g, "");
    const seed = (grimoireMode ? "DAILY-G-" : "DAILY-") + compact;
    const deckHash = hash32(seed + ":deck");
    const titleHash = hash32(seed + ":title");
    const deckId = CURATED_DECKS[deckHash % CURATED_DECKS.length];
    const isWeekend = parsed.dayOfWeek === 0 || parsed.dayOfWeek === 6;
    const stakeId = isWeekend ? "copper" : "ember";
    const decks = mergeDecks(catArg);
    const stakes = mergeStakes(catArg);
    const deck = own(decks, deckId) || { name: titleCaseId(deckId) };
    const stake = own(stakes, stakeId) || { name: titleCaseId(stakeId) };
    const titles = grimoireMode ? GRIMOIRE_TRIAL_TITLES : TRIAL_TITLES;
    const title = titles[titleHash % titles.length];
    const subtitle = `${title} · ${key}`;

    return {
      dateKey: key,
      seed,
      deckId,
      deckName: deck.name || titleCaseId(deckId),
      stakeId,
      stakeName: stake.name || titleCaseId(stakeId),
      isWeekend,
      grimoireMode,
      title,
      subtitle,
      deck,
      stake
    };
  }

  function grimoireDailyConfig(dateKey, catalog) {
    return dailyConfig(dateKey, catalog, { grimoireMode: true });
  }

  function loadDailyData(storage) {
    const raw = readJSON(storage, DAILY_STORAGE_KEY);
    if (!raw || raw.version !== 1 || !raw.days || typeof raw.days !== "object" || Array.isArray(raw.days)) {
      return { version: 1, days: {}, bestStreak: 0, grimoireBestStreak: 0 };
    }
    const days = {};
    for (const [k, v] of Object.entries(raw.days)) {
      if (parseDateKey(k) && v && typeof v === "object") {
        days[k] = v;
      }
    }
    const bestStreak = Number.isFinite(raw.bestStreak) && raw.bestStreak > 0 ? Math.floor(raw.bestStreak) : 0;
    const grimoireBestStreak = Number.isFinite(raw.grimoireBestStreak) && raw.grimoireBestStreak > 0 ? Math.floor(raw.grimoireBestStreak) : 0;
    return { version: 1, days, bestStreak, grimoireBestStreak };
  }

  function computeStreaks(completedDates, referenceKey, storedBest) {
    const set = new Set(completedDates);
    let longest = 0;
    let runLength = 0;
    for (let i = 0; i < completedDates.length; i++) {
      if (i > 0 && diffDays(completedDates[i - 1], completedDates[i]) === 1) {
        runLength++;
      } else {
        runLength = 1;
      }
      if (runLength > longest) longest = runLength;
    }

    let currentStreak = 0;
    let cursor = set.has(referenceKey) ? referenceKey : prevDateKey(referenceKey);
    while (cursor && set.has(cursor)) {
      currentStreak++;
      cursor = prevDateKey(cursor);
    }

    const bestStreak = Math.max(storedBest || 0, longest, currentStreak);
    return { currentStreak, bestStreak };
  }

  function getDailyStatus(dateKey, storageArg) {
    let keyArg = dateKey;
    let storeArg = storageArg;
    if (isStorageLike(dateKey) || (dateKey && typeof dateKey === "object" && !(dateKey instanceof Date) && isStorageLike(dateKey.storage))) {
      storeArg = dateKey;
      keyArg = undefined;
    }
    const key = normalizeDateKey(keyArg);
    const storage = resolveStorage(storeArg);
    const data = loadDailyData(storage);
    const completedDates = Object.keys(data.days)
      .filter(k => Boolean(data.days[k]?.completed))
      .sort();
    const grimoireCompletedDates = Object.keys(data.days)
      .filter(k => Boolean(data.days[k]?.grimoireCompleted))
      .sort();
    const { currentStreak, bestStreak } = computeStreaks(completedDates, key, data.bestStreak);
    const grimoireStreaks = computeStreaks(grimoireCompletedDates, key, data.grimoireBestStreak);
    const todayEntry = own(data.days, key) || null;
    const totalWins = completedDates.filter(k => Boolean(data.days[k]?.won)).length;
    const totalGrimoireWins = grimoireCompletedDates.filter(k => Boolean(data.days[k]?.grimoireWon)).length;

    return {
      dateKey: key,
      completed: Boolean(todayEntry?.completed),
      playedToday: Boolean(todayEntry?.completed),
      won: Boolean(todayEntry?.won),
      bestScore: Number(todayEntry?.bestScore) || 0,
      bestAnte: Number(todayEntry?.bestAnte) || 0,
      bestHand: String(todayEntry?.bestHand || ""),
      attempts: Number(todayEntry?.attempts) || 0,
      currentStreak,
      streak: currentStreak,
      bestStreak,
      completedDates,
      totalCompleted: completedDates.length,
      totalWins,
      grimoireCompleted: Boolean(todayEntry?.grimoireCompleted),
      grimoireWon: Boolean(todayEntry?.grimoireWon),
      grimoireBestScore: Number(todayEntry?.grimoireBestScore) || 0,
      grimoireBestAnte: Number(todayEntry?.grimoireBestAnte) || 0,
      grimoireBestHand: String(todayEntry?.grimoireBestHand || ""),
      grimoireAttempts: Number(todayEntry?.grimoireAttempts) || 0,
      grimoireStreak: grimoireStreaks.currentStreak,
      grimoireBestStreak: grimoireStreaks.bestStreak,
      grimoireCompletedDates,
      totalGrimoireCompleted: grimoireCompletedDates.length,
      totalGrimoireWins,
      today: todayEntry ? { ...todayEntry } : null
    };
  }

  function recordDailyRun(run, dateKey, storageArg) {
    let keyArg = dateKey;
    let storeArg = storageArg;
    if (isStorageLike(dateKey) || (dateKey && typeof dateKey === "object" && !(dateKey instanceof Date) && isStorageLike(dateKey.storage))) {
      storeArg = dateKey;
      keyArg = undefined;
    }
    const key = normalizeDateKey(keyArg || run?.dailyKey || extractDailyKeyFromSeed(run?.seed));
    const storage = resolveStorage(storeArg);
    const data = loadDailyData(storage);

    const won = Boolean(run?.won ?? run?.victory ?? run?.phase === "won");
    const bestScore = Math.max(0, Number(run?.stats?.bestScore ?? run?.bestScore ?? run?.score ?? 0) || 0);
    const bestAnte = Math.max(0, Number(run?.ante ?? 0) || 0);
    const bestHand = String(run?.stats?.bestHand ?? run?.bestHand ?? run?.lastScore?.name ?? "");
    const runId = run?.runId ? String(run.runId) : "";
    const isGrimoire = Boolean(run?.grimoireMode || isGrimoireDailySeed(run?.seed));
    const prev = own(data.days, key);

    if (isGrimoire) {
      const cfg = grimoireDailyConfig(key);
      const prevGrimIds = Array.isArray(prev?.grimoireRunIds) ? prev.grimoireRunIds.slice(-19) : [];
      const duplicateRun = Boolean(runId && prevGrimIds.includes(runId));
      const nextGrimIds = runId && !duplicateRun ? [...prevGrimIds, runId] : prevGrimIds;
      const improvedScore = !prev || !prev.grimoireCompleted || bestScore >= (Number(prev.grimoireBestScore) || 0);

      data.days[key] = {
        ...(prev || { dateKey: key, completed: false, won: false, bestScore: 0, bestAnte: 0, bestHand: "", attempts: 0 }),
        dateKey: key,
        grimoireCompleted: true,
        grimoireWon: Boolean(prev?.grimoireWon || won),
        grimoireBestScore: Math.max(Number(prev?.grimoireBestScore) || 0, bestScore),
        grimoireBestAnte: Math.max(Number(prev?.grimoireBestAnte) || 0, bestAnte),
        grimoireBestHand: improvedScore ? (bestHand || prev?.grimoireBestHand || "") : (prev?.grimoireBestHand || ""),
        grimoireAttempts: (Number(prev?.grimoireAttempts) || 0) + (duplicateRun ? 0 : 1),
        grimoireSeed: String(run?.seed || cfg.seed),
        grimoireDeckId: String(run?.deckId || cfg.deckId),
        grimoireStakeId: String(run?.stakeId || cfg.stakeId),
        grimoireRunIds: nextGrimIds
      };

      const grimoireCompletedDates = Object.keys(data.days)
        .filter(k => Boolean(data.days[k]?.grimoireCompleted))
        .sort();
      const { bestStreak: grimBest } = computeStreaks(grimoireCompletedDates, key, data.grimoireBestStreak);
      data.grimoireBestStreak = grimBest;
    } else {
      const cfg = dailyConfig(key);
      const prevRunIds = Array.isArray(prev?.runIds) ? prev.runIds.slice(-19) : [];
      const duplicateRun = Boolean(runId && prevRunIds.includes(runId));
      const nextRunIds = runId && !duplicateRun ? [...prevRunIds, runId] : prevRunIds;
      const improvedScore = !prev || !prev.completed || bestScore >= (Number(prev.bestScore) || 0);

      data.days[key] = {
        ...(prev || {}),
        dateKey: key,
        completed: true,
        won: Boolean(prev?.won || won),
        bestScore: Math.max(Number(prev?.bestScore) || 0, bestScore),
        bestAnte: Math.max(Number(prev?.bestAnte) || 0, bestAnte),
        bestHand: improvedScore ? (bestHand || prev?.bestHand || "") : (prev?.bestHand || ""),
        attempts: (Number(prev?.attempts) || 0) + (duplicateRun ? 0 : 1),
        seed: String(run?.seed || cfg.seed),
        deckId: String(run?.deckId || cfg.deckId),
        stakeId: String(run?.stakeId || cfg.stakeId),
        runIds: nextRunIds
      };

      const completedDates = Object.keys(data.days)
        .filter(k => Boolean(data.days[k]?.completed))
        .sort();
      const { bestStreak } = computeStreaks(completedDates, key, data.bestStreak);
      data.bestStreak = bestStreak;
    }

    writeJSON(storage, DAILY_STORAGE_KEY, data);
    return getDailyStatus(key, storage);
  }

  function createDailyTracker(storage = browserStorage(), profileId = "apprentice") {
    // Keep the original storage key for the original profile and its streaks.
    // Extra profiles get independent attempts, personal bests and streaks.
    const scoped = storage && safeKey(profileId) && profileId !== "apprentice" ? {
      getItem: key => storage.getItem(key + "." + profileId),
      setItem: (key, value) => storage.setItem(key + "." + profileId, value)
    } : storage;
    return {
      getDailyStatus(dateKey) {
        return getDailyStatus(dateKey, scoped);
      },
      recordDailyRun(run, dateKey) {
        return recordDailyRun(run, dateKey, scoped);
      }
    };
  }

  function formatAntePips(ante, anteLimit, won) {
    const limit = Math.max(1, Math.min(20, Number(anteLimit) || 8));
    const reached = Math.max(1, Number(ante) || 1);
    if (won) {
      const pips = "✦".repeat(limit);
      const endless = reached > limit ? ` +${reached - limit}` : "";
      return pips + endless;
    }
    const cleared = Math.max(0, Math.min(limit, reached - 1));
    const failedSlot = cleared < limit ? "✕" : "";
    const remaining = Math.max(0, limit - cleared - (failedSlot ? 1 : 0));
    return "✦".repeat(cleared) + failedSlot + "✧".repeat(remaining);
  }

  // Old exported cards only carried a seed. Live runs explicitly distinguish
  // a manually entered seed from a scheduled Daily, even with identical text.
  function scheduledDay(run) {
    if (run.dailyKey) return String(run.dailyKey);
    return Object.hasOwn(run,"seeded") || Object.hasOwn(run,"dailyKey") ? null : extractDailyKeyFromSeed(run.seed);
  }
  function formatShareCard(run, options = {}) {
    const r = run || {};
    const decks = mergeDecks({ decks: options.decks });
    const stakes = mergeStakes({ stakes: options.stakes });

    const dailyKey = scheduledDay(r);
    const isGrimoire = Boolean(r.grimoireMode || (dailyKey && isGrimoireDailySeed(r.seed)));
    const won = Boolean(r.won ?? r.victory ?? r.phase === "won");
    const anteLimit = Math.max(1, Number(r.rules?.anteLimit) || 8);
    const ante = Math.max(1, Number(r.ante) || 1);
    const round = Math.max(1, Number(r.round) || 1);

    const modeTags = [];
    if (r.sideSlot === "weekly") modeTags.push("Weekly");
    if (dailyKey) {
      modeTags.push(`Daily ${dailyKey}`);
    } else if (r.challengeId) {
      const challengeName = options.challenges?.[r.challengeId]?.name ||
        root.CW?.CHALLENGES?.[r.challengeId]?.name ||
        root.CWCatalog?.challenges?.[r.challengeId]?.name;
      modeTags.push(challengeName ? `Challenge · ${challengeName}` : "Challenge");
    }
    if (isGrimoire) {
      modeTags.push("Grimoire");
    } else if (!dailyKey && !r.challengeId) {
      modeTags.push("Classic");
    }

    const outcome = won
      ? (ante > anteLimit ? "Victory (Endless)" : "Victory")
      : (r.phase === "lost" || r.won === false ? "Defeat" : "In Progress");

    const header = `✦ Card Wizard · ${modeTags.join(" · ")} · ${outcome}`;
    const pips = formatAntePips(ante, anteLimit, won);
    const anteLine = `Ante ${ante}/${anteLimit}  ${pips}  (Round ${round})`;

    const deckName = decks[r.deckId]?.name || titleCaseId(r.deckId || "arcane");
    const stakeName = stakes[r.stakeId]?.name || titleCaseId(r.stakeId || "ember");
    const setupLine = `Deck: ${deckName} · Stake: ${stakeName}`;

    const bestScore = Math.max(0, Number(r.stats?.bestScore ?? r.bestScore ?? r.score ?? 0) || 0);
    const bestHand = String(r.stats?.bestHand ?? r.bestHand ?? r.lastScore?.name ?? "").trim();
    const topHandLine = `Top Hand: ${bestHand || "None"} — ${formatNumber(bestScore)} chips`;

    const familiarNames = (Array.isArray(r.familiars) ? r.familiars : [])
      .map(ref => resolveItemName(ref, options.itemName))
      .filter(Boolean);
    const familiarsLine = `Familiars: ${familiarNames.length ? familiarNames.join(", ") : "None"}`;

    const seedLine = `Seed: ${r.seed ? String(r.seed) : "—"}`;

    return [header, anteLine, setupLine, topHandLine, familiarsLine, seedLine].join("\n");
  }

  async function copyShareCard(text) {
    const content = String(text ?? "");
    if (!content) return false;

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(content);
        return true;
      }
    } catch {
      // Fall through to legacy textarea selection copy for file:// or restricted contexts.
    }

    try {
      if (typeof document !== "undefined" && document.body && typeof document.createElement === "function") {
        const prevFocus = document.activeElement;
        const area = document.createElement("textarea");
        area.value = content;
        area.setAttribute("readonly", "");
        area.setAttribute("aria-hidden", "true");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        area.style.top = "0";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.focus();
        area.select();
        if (typeof area.setSelectionRange === "function") {
          area.setSelectionRange(0, area.value.length);
        }
        const ok = typeof document.execCommand === "function" ? Boolean(document.execCommand("copy")) : false;
        area.remove();
        if (prevFocus && typeof prevFocus.focus === "function" && prevFocus.isConnected) {
          prevFocus.focus({ preventScroll: true });
        }
        return ok;
      }
    } catch {
      return false;
    }

    return false;
  }

  // ---- Per-Profile Run History ----

  function loadHistoryData(storage) {
    const raw = readJSON(storage, HISTORY_STORAGE_KEY);
    if (!raw || raw.version !== 1 || !raw.profiles || typeof raw.profiles !== "object" || Array.isArray(raw.profiles)) {
      return { version: 1, profiles: {} };
    }
    const profiles = {};
    for (const [id, list] of Object.entries(raw.profiles)) {
      if (safeKey(id) && Array.isArray(list)) {
        profiles[id] = list.filter(entry => entry && typeof entry === "object").slice(0, MAX_HISTORY_ENTRIES);
      }
    }
    return { version: 1, profiles };
  }

  function cloneEntry(entry) {
    return {
      ...entry,
      familiars: Array.isArray(entry.familiars) ? [...entry.familiars] : []
    };
  }

  function recordRun(profileId, run, options = {}, storageArg) {
    if (!safeKey(profileId) || !run || typeof run !== "object" || run.playtest) return null;
    const opts = isStorageLike(options) ? { storage: options } : (options || {});
    const storage = resolveStorage(storageArg || opts.storage);
    const data = loadHistoryData(storage);

    const id = run.runId ? String(run.runId) : (run.id ? String(run.id) : `run-${run.seed || "x"}-${Date.now()}`);
    const dateValue = opts.date instanceof Date
      ? opts.date.toISOString()
      : (typeof opts.date === "string" && opts.date ? opts.date : new Date().toISOString());
    const won = typeof opts.won === "boolean" ? opts.won : Boolean(run.victory || run.phase === "won");
    const ante = Math.max(0, Number(run.ante) || 0);
    const round = Math.max(0, Number(run.round) || 0);
    const bestScore = Math.max(0, Number(run.stats?.bestScore ?? run.bestScore ?? run.score ?? 0) || 0);
    const bestHand = String(run.stats?.bestHand ?? run.bestHand ?? run.lastScore?.name ?? "");
    const seed = run.seed != null ? String(run.seed) : "";
    const dailyKey = scheduledDay(run);
    const grimoireMode = Boolean(run.grimoireMode || (dailyKey && isGrimoireDailySeed(seed)));
    const familiars = (Array.isArray(run.familiars) ? run.familiars : [])
      .map(ref => resolveItemName(ref, opts.itemName))
      .filter(Boolean);

    const entry = {
      id,
      date: dateValue,
      deckId: String(run.deckId || "arcane"),
      stakeId: String(run.stakeId || "ember"),
      won,
      ante,
      round,
      bestScore,
      bestHand,
      seed,
      grimoireMode,
      dailyKey: dailyKey || null,
      familiars
    };
    if (run.challengeId) entry.challengeId = String(run.challengeId);

    const list = own(data.profiles, profileId) ? data.profiles[profileId] : (data.profiles[profileId] = []);
    const existingIndex = list.findIndex(item => item && item.id === id);

    if (existingIndex >= 0) {
      const prev = list[existingIndex];
      const progressed = ante > (Number(prev.ante) || 0) || round > (Number(prev.round) || 0);
      const higherScore = bestScore >= (Number(prev.bestScore) || 0);
      const merged = {
        ...prev,
        won: Boolean(prev.won || entry.won),
        ante: Math.max(Number(prev.ante) || 0, entry.ante),
        round: Math.max(Number(prev.round) || 0, entry.round),
        bestScore: Math.max(Number(prev.bestScore) || 0, entry.bestScore),
        bestHand: higherScore ? (entry.bestHand || prev.bestHand || "") : (prev.bestHand || ""),
        familiars: progressed && entry.familiars.length ? entry.familiars : (Array.isArray(prev.familiars) ? prev.familiars : entry.familiars)
      };
      list[existingIndex] = merged;
      writeJSON(storage, HISTORY_STORAGE_KEY, data);
      return cloneEntry(merged);
    }

    list.unshift(entry);
    if (list.length > MAX_HISTORY_ENTRIES) list.length = MAX_HISTORY_ENTRIES;
    writeJSON(storage, HISTORY_STORAGE_KEY, data);
    return cloneEntry(entry);
  }

  function getHistory(profileId, storageArg) {
    if (!safeKey(profileId)) return [];
    const storage = resolveStorage(storageArg);
    const data = loadHistoryData(storage);
    const list = own(data.profiles, profileId);
    return Array.isArray(list) ? list.map(cloneEntry) : [];
  }

  function clearHistory(profileId, storageArg) {
    if (!safeKey(profileId)) return false;
    const storage = resolveStorage(storageArg);
    const data = loadHistoryData(storage);
    delete data.profiles[profileId];
    return writeJSON(storage, HISTORY_STORAGE_KEY, data);
  }

  function renderHistoryHTML(profileId, options = {}) {
    const opts = options || {};
    const esc = typeof opts.esc === "function" ? opts.esc : defaultEsc;
    const decks = mergeDecks({ decks: opts.decks });
    const stakes = mergeStakes({ stakes: opts.stakes });
    const entries = Array.isArray(opts.entries) ? opts.entries : getHistory(profileId, opts.storage);

    if (!entries.length) {
      return '<p class="cw-explain">No completed runs recorded yet.</p>';
    }

    return entries.map(entry => {
      const deckName = decks[entry.deckId]?.name || titleCaseId(entry.deckId || "arcane");
      const stakeName = stakes[entry.stakeId]?.name || titleCaseId(entry.stakeId || "ember");
      const outcomeClass = entry.won ? "cw-history-won" : "cw-history-lost";
      const outcomeLabel = entry.won ? "✓ Won" : "✕ Lost";
      const isGrimoire = Boolean(entry.grimoireMode || (entry.dailyKey && isGrimoireDailySeed(entry.seed)));

      const badges = [];
      if (entry.dailyKey) badges.push({ label: "Daily " + entry.dailyKey, cls: "cw-history-tag" });
      if (entry.challengeId && /^CW1-\d{8}$/.test(entry.seed)) badges.push({label:"Weekly · " + entry.seed, cls:"cw-history-tag"});
      if (isGrimoire) badges.push({ label: "Grimoire", cls: "cw-history-tag cw-history-tag-grimoire" });
      const badgeHTML = badges.length
        ? ' <span class="cw-history-tags">' + badges.map(b => '<span class="' + b.cls + '">' + esc(b.label) + "</span>").join("") + "</span>"
        : "";

      const metaParts = [
        `Ante ${formatNumber(entry.ante)} · Round ${formatNumber(entry.round)}`
      ];
      if (entry.bestScore > 0) {
        metaParts.push((entry.bestHand ? `${entry.bestHand} · ` : "") + `${formatNumber(entry.bestScore)} chips`);
      }
      const dateStr = String(entry.date || "").slice(0, 10);
      if (dateStr) metaParts.push(dateStr);

      const famList = Array.isArray(entry.familiars) && entry.familiars.length
        ? entry.familiars.slice(0, 4).join(", ") + (entry.familiars.length > 4 ? ` +${entry.familiars.length - 4}` : "")
        : "";
      const famHTML = famList
        ? '<small class="career-clears cw-history-familiars">' + esc(famList) + "</small>"
        : "";

      const canReplaySeed = Boolean(entry.seed && !entry.challengeId);
      const grimoireAttr = isGrimoire ? ' data-grimoire="true"' : "";
      const replayButton = canReplaySeed
        ? '<button type="button" class="cw-btn cw-replay-seed" data-cw="replay-seed" data-value="' +
          esc(entry.seed) + '" data-deck="' + esc(entry.deckId) + '" data-stake="' + esc(entry.stakeId) +
          '"' + grimoireAttr + '>Replay seed</button>'
        : "";

      return '<div class="cw-profile-row cw-history-row ' + outcomeClass + '">' +
        '<div class="cw-history-main">' +
          '<b><span class="cw-history-outcome">' + esc(outcomeLabel) + "</span> · " +
          esc(deckName) + " · " + esc(stakeName) + badgeHTML + "</b>" +
          '<small class="career-clears">' + esc(metaParts.join(" · ")) + "</small>" +
          famHTML +
        "</div>" +
        '<span class="cw-history-actions"' + (entry.dailyKey ? ' data-daily="'+esc(entry.dailyKey)+'"' : '') + '>' + replayButton + "</span>" +
      "</div>";
    }).join("");
  }

  function createHistoryStore(storage = browserStorage()) {
    return {
      recordRun(profileId, run, options = {}) {
        return recordRun(profileId, run, { ...options, storage });
      },
      getHistory(profileId) {
        return getHistory(profileId, storage);
      },
      clearHistory(profileId) {
        return clearHistory(profileId, storage);
      },
      renderHistoryHTML(profileId, options = {}) {
        return renderHistoryHTML(profileId, { ...options, storage });
      }
    };
  }

  const CWDaily = {
    STORAGE_KEY: DAILY_STORAGE_KEY,
    CURATED_DECKS,
    todayKey,
    dailyConfig,
    grimoireDailyConfig,
    extractDailyKeyFromSeed,
    getDailyStatus,
    recordDailyRun,
    formatShareCard,
    copyShareCard,
    createTracker: createDailyTracker
  };

  const CWRunHistory = {
    STORAGE_KEY: HISTORY_STORAGE_KEY,
    MAX_ENTRIES: MAX_HISTORY_ENTRIES,
    recordRun,
    getHistory,
    clearHistory,
    renderHistoryHTML,
    createStore: createHistoryStore
  };

  root.CWDaily = CWDaily;
  root.CWRunHistory = CWRunHistory;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      CWDaily,
      CWRunHistory,
      DAILY_STORAGE_KEY,
      HISTORY_STORAGE_KEY,
      MAX_HISTORY_ENTRIES,
      CURATED_DECKS,
      todayKey,
      dailyConfig,
      grimoireDailyConfig,
      getDailyStatus,
      recordDailyRun,
      formatShareCard,
      copyShareCard,
      createDailyTracker,
      recordRun,
      getHistory,
      clearHistory,
      renderHistoryHTML,
      createHistoryStore
    };
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
