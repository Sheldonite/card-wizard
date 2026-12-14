// Card Wizard — Tactical Table Intelligence:
// Last-hand Score Ledger, Smart Roost Linter, End-of-Run Showcase & Canvas PNG Share Card.
(function (root) {
  "use strict";

  function safeRequire(path) {
    if (typeof require !== "function") return null;
    try { return require(path); } catch { return null; }
  }

  const fallbackMarket = root.CWMarket || safeRequire("./market.js");
  const fallbackCatalog = root.CWCatalog || safeRequire("./catalog.js");
  const fallbackFamiliars = root.CWFamiliars || safeRequire("./familiars.js");
  const fallbackContent = root.CWContent || safeRequire("./content.js");

  const getCW = () => root.CW || null;
  const getMarket = () => root.CWMarket || fallbackMarket;
  const getCatalog = () => root.CWCatalog || fallbackCatalog;
  const getContent = () => root.CWContent || fallbackContent;
  const getFamiliarDefs = () => getContent()?.familiars || root.CWFamiliars?.definitions || fallbackFamiliars?.definitions || {};

  const NUMBER_FMT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

  // Pure hand-phase additive +Mult familiars (never card-scored/held-card).
  const ADD_MULT_JOKERS = new Set([
    "Joker",
    "Jolly Joker",
    "Zany Joker",
    "Mad Joker",
    "Crazy Joker",
    "Droll Joker",
    "Half Joker",
    "Mystic Summit",
    "Abstract Joker",
    "Gros Michel",
    "Supernova",
    "Ride the Bus",
    "Green Joker",
    "Red Card",
    "Erosion",
    "Fortune Teller",
    "Flash Card",
    "Popcorn",
    "Spare Trousers",
    "Swashbuckler",
    "Bootstraps",
    "Ceremonial Dagger",
    "Misprint"
  ]);

  // Pure hand-phase multiplicative ×Mult familiars (never card-scored/held-card).
  const XMULT_JOKERS = new Set([
    "Joker Stencil",
    "Loyalty Card",
    "Steel Joker",
    "Blackboard",
    "Constellation",
    "Cavendish",
    "Card Sharp",
    "Madness",
    "Vampire",
    "Hologram",
    "Obelisk",
    "Lucky Cat",
    "Ramen",
    "Campfire",
    "Acrobat",
    "Throwback",
    "Flower Pot",
    "Seeing Double",
    "Hit the Road",
    "The Duo",
    "The Trio",
    "The Family",
    "The Order",
    "The Tribe",
    "Driver's License",
    "Canio",
    "Yorick",
    "Glass Joker"
  ]);

  const RARITY_COLORS = {
    Common: "#ba86ff",
    Uncommon: "#85edbd",
    Rare: "#76c9ff",
    Legendary: "#ffc14d"
  };

  const EDITION_LABELS = {
    foil: "Foil",
    holographic: "Holo",
    polychrome: "Poly",
    negative: "Neg"
  };

  const FALLBACK_BOSSES = {
    hollow_crown: { name: "The Hollow Crown", rule: "noJokers", value: 1 },
    candle_eater: { name: "The Candle Eater", rule: "noJokers", value: 2 }
  };

  const FALLBACK_DECKS = {
    arcane: { name: "Arcane Deck" },
    alchemist: { name: "Alchemist Deck" },
    oracle: { name: "Oracle Deck" }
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

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function fmtNum(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return "0";
    if (Math.abs(n) >= 1e9) return n.toExponential(2);
    return NUMBER_FMT.format(n);
  }

  function fmtFactor(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return "1";
    return String(Number(n.toFixed(3)));
  }

  function titleCaseId(id) {
    return String(id || "")
      .replace(/[_-]+/g, " ")
      .replace(/\b[a-z]/g, ch => ch.toUpperCase())
      .trim();
  }

  function splitVariant(ref) {
    const market = getMarket();
    if (market?.splitVariant) return market.splitVariant(ref);
    const [id, edition, sticker, instance] = String(typeof ref === "object" ? ref?.id || "" : ref || "").split("~");
    return { id, edition: edition || null, sticker: sticker || null, instance: instance || null };
  }

  function baseIdOf(ref) {
    return splitVariant(ref).id;
  }

  function memoryKeyOf(ref) {
    const v = splitVariant(ref);
    return v.instance || v.id;
  }

  function familiarDef(ref) {
    if (!ref) return null;
    const id = baseIdOf(ref);
    const defs = getFamiliarDefs();
    if (defs[id]) return defs[id];
    const cwItem = getCW()?.item?.(ref);
    if (cwItem && cwItem.kind === "familiar") return cwItem;
    return null;
  }

  function itemInfo(ref) {
    if (!ref) return null;
    const cwItem = getCW()?.item?.(ref);
    if (cwItem) return cwItem;
    const id = baseIdOf(ref);
    const contentItem = getContent()?.get?.(id);
    if (contentItem) return contentItem;
    const fDef = familiarDef(ref);
    if (fDef) return fDef;
    return { id: String(ref), baseId: id, name: titleCaseId(id), description: "", rarity: "Common" };
  }

  function bossDefFor(run) {
    if (!run || !run.bossId) return null;
    return getCW()?.BOSSES?.[run.bossId] ||
      getCatalog()?.bosses?.[run.bossId] ||
      FALLBACK_BOSSES[run.bossId] ||
      null;
  }

  function activeBoss(run) {
    if (!run || run.blind !== 2 || run.bossDisabled) return null;
    return bossDefFor(run);
  }

  function bossSilenceCount(run) {
    const guard = activeBoss(run);
    return guard?.rule === "noJokers" ? Math.max(0, Number(guard.value) || 0) : 0;
  }

  function isBossSilenced(run, index) {
    return run?.phase === "play" && index >= 0 && index < bossSilenceCount(run);
  }

  function isFamiliarActive(run, index) {
    const list = run?.familiars;
    if (!Array.isArray(list) || index < 0 || index >= list.length) return false;
    const ref = list[index];
    if (!ref || isBossSilenced(run, index) || run.rules?.noFamiliarEffects) return false;
    const { sticker } = splitVariant(ref);
    if (sticker === "perishable") {
      const age = run.jokerMemory?.[memoryKeyOf(ref)]?.age || 0;
      if (age >= 5) return false;
    }
    return true;
  }

  function fallbackResolvedOwner(run, ref) {
    const list = run?.familiars;
    if (!Array.isArray(list) || !ref) return null;
    const seen = new Set();
    let cur = ref;
    const original = ref;
    while (cur && !seen.has(cur)) {
      const idx = list.indexOf(cur);
      if (!isFamiliarActive(run, idx)) return null;
      seen.add(cur);
      const def = familiarDef(cur);
      if (!def) return null;
      if (original !== cur && !def.copyable) return null;
      if (def.joker === "Blueprint") cur = list[idx + 1];
      else if (def.joker === "Brainstorm") cur = list[0];
      else return cur;
    }
    return null;
  }

  function resolveOwner(run, ref) {
    const cw = getCW();
    if (typeof cw?.resolvedOwner === "function") {
      try { return cw.resolvedOwner(run, ref); } catch { /* fall through */ }
    }
    return fallbackResolvedOwner(run, ref);
  }

  // =========================================================================
  // 1. LAST-HAND SCORE LEDGER
  // =========================================================================

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  function parseTextDeltas(text) {
    const raw = String(text || "");
    let chips = 0;
    let hasChips = false;
    let mult = 0;
    let hasMult = false;
    let xmult = 1;
    let hasXmult = false;
    let money = 0;
    let hasMoney = false;

    for (const m of raw.matchAll(/([+-]\d+(?:\.\d+)?)\s*chips?\b/gi)) {
      chips += Number(m[1]);
      hasChips = true;
    }
    for (const m of raw.matchAll(/(?<![×x])([+-]\d+(?:\.\d+)?)\s*mult\b/gi)) {
      mult += Number(m[1]);
      hasMult = true;
    }
    for (const m of raw.matchAll(/[×x]\s*(\d+(?:\.\d+)?)\s*mult\b/gi)) {
      const f = Number(m[1]);
      if (Number.isFinite(f) && f !== 1) {
        xmult *= f;
        hasXmult = true;
      }
    }
    for (const m of raw.matchAll(/\+\$(\d+(?:\.\d+)?)/g)) {
      money += Number(m[1]);
      hasMoney = true;
    }

    return {
      chips: hasChips ? round3(chips) : null,
      mult: hasMult ? round3(mult) : null,
      xmult: hasXmult ? round3(xmult) : null,
      money: hasMoney ? round3(money) : null,
      retriggers: /\bretrigger\b/i.test(raw)
    };
  }

  function summarizeSteps(lastScore) {
    if (!lastScore || typeof lastScore !== "object") {
      return {
        empty: true,
        blocked: false,
        name: "",
        level: 0,
        baseChips: 0,
        baseMult: 0,
        chips: 0,
        mult: 0,
        total: 0,
        money: 0,
        steps: [],
        peakIndex: -1,
        peakStep: null,
        totals: { chipsAdded: 0, multAdded: 0, xmultProduct: 1, moneyEarned: 0 }
      };
    }

    const blocked = Boolean(lastScore.blocked);
    const rawSteps = Array.isArray(lastScore.steps) ? lastScore.steps : [];
    const baseChips = Number(lastScore.baseChips ?? rawSteps[0]?.chips ?? 0) || 0;
    const baseMult = Number(lastScore.baseMult ?? rawSteps[0]?.mult ?? 0) || 0;
    const finalChips = Number(lastScore.chips ?? 0) || 0;
    const finalMult = Number(lastScore.mult ?? 0) || 0;
    const total = Number(lastScore.total ?? Math.floor(finalChips * finalMult)) || 0;
    const money = Number(lastScore.money ?? 0) || 0;

    let chipsAdded = 0;
    let multAdded = 0;
    let xmultProduct = 1;
    let moneyEarned = 0;

    const summarized = [];
    for (let i = 0; i < rawSteps.length; i++) {
      const step = rawSteps[i] || {};
      const prev = i > 0 ? summarized[i - 1] : null;
      const fact = step.fact && typeof step.fact === "object" ? step.fact : null;
      const parsed = parseTextDeltas(step.text);

      const prevChips = prev ? prev.chips : 0;
      const prevMult = prev ? prev.mult : 0;
      const curChips = step.chips != null ? Number(step.chips) : (i === 0 ? (blocked ? 0 : baseChips) : prevChips);
      const curMult = step.mult != null ? Number(step.mult) : (i === 0 ? (blocked ? 0 : baseMult) : prevMult);

      let deltaChips = 0;
      let deltaMult = 0;
      let xmult = 1;
      let deltaMoney = 0;
      let kind = "bonus";

      if (i === 0) {
        kind = blocked ? "boss" : "base";
      } else {
        if (fact && typeof fact.chips === "number" && fact.chips !== 0) {
          deltaChips = round3(fact.chips);
        } else if (parsed.chips != null && parsed.chips !== 0) {
          deltaChips = parsed.chips;
        } else if (curChips !== prevChips) {
          deltaChips = round3(curChips - prevChips);
        }

        if (fact && fact.xmult != null && Number(fact.xmult) !== 1) {
          xmult = round3(Number(fact.xmult));
        } else if (parsed.xmult != null && parsed.xmult !== 1) {
          xmult = parsed.xmult;
        }

        if (fact && typeof fact.mult === "number" && fact.mult !== 0) {
          deltaMult = round3(fact.mult);
        } else if (parsed.mult != null && parsed.mult !== 0) {
          deltaMult = parsed.mult;
        } else if (xmult === 1 && curMult !== prevMult) {
          if (curMult < prevMult && prevMult > 0 && !step.cardId && !step.familiarId) {
            // Boss mult multiplier penalty (e.g. Twilight Prism ×0.65).
            xmult = round3(curMult / prevMult);
          } else {
            deltaMult = round3(curMult - prevMult);
          }
        }

        if (fact && typeof fact.money === "number" && fact.money !== 0) {
          deltaMoney = round3(fact.money);
        } else if (parsed.money != null && parsed.money !== 0) {
          deltaMoney = parsed.money;
        }

        if (step.familiarId || fact?.familiarId) kind = "familiar";
        else if (step.cardId || fact?.cardId) kind = "card";
        else if (deltaChips < 0 || deltaMult < 0 || (xmult > 0 && xmult < 1)) kind = "boss";
        else kind = "bonus";

        if (deltaChips > 0) chipsAdded = round3(chipsAdded + deltaChips);
        if (deltaMult > 0) multAdded = round3(multAdded + deltaMult);
        if (xmult !== 1) xmultProduct = round3(xmultProduct * xmult);
        if (deltaMoney > 0) moneyEarned = round3(moneyEarned + deltaMoney);
      }

      const multJump = i === 0 ? 0 : round3(curMult - prevMult);
      const retriggers = Boolean(fact?.retriggers || parsed.retriggers);
      const skippedRank = fact?.skippedRank ?? step.skippedRank ?? null;
      const familiarId = step.familiarId || fact?.familiarId || null;
      const cardId = step.cardId || fact?.cardId || null;
      const copiedFrom = step.copiedFrom || fact?.copiedFrom || null;
      const pass = Number(step.pass ?? fact?.pass ?? 0) || 0;

      summarized.push({
        index: i,
        label: String(step.label || (i === 0 ? lastScore.name || "Hand" : "Step")),
        text: String(step.text || ""),
        kind,
        chips: round3(curChips),
        mult: round3(curMult),
        runningTotal: Math.floor(curChips * curMult),
        deltaChips,
        deltaMult,
        xmult,
        deltaMoney,
        multJump,
        retriggers,
        skippedRank,
        familiarId,
        cardId,
        copiedFrom,
        pass,
        isPeak: false
      });
    }

    // Identify Peak Step: biggest ×Mult (>1) wins, tie-broken by multJump;
    // otherwise biggest positive +Mult jump.
    let peakIndex = -1;
    let bestScore = 0;
    let bestJump = 0;
    if (!blocked) {
      for (let i = 1; i < summarized.length; i++) {
        const st = summarized[i];
        const hasX = st.xmult > 1;
        const jump = Math.max(0, st.multJump, st.deltaMult);
        const strength = hasX ? 1e6 + st.xmult * 1e3 + jump : jump;
        if (strength > bestScore || (strength === bestScore && strength > 0 && jump > bestJump)) {
          bestScore = strength;
          bestJump = jump;
          peakIndex = i;
        }
      }
    }
    if (peakIndex >= 0 && summarized[peakIndex]) {
      summarized[peakIndex].isPeak = true;
    }

    return {
      empty: false,
      blocked,
      name: String(lastScore.name || ""),
      level: Number(lastScore.level) || 1,
      baseChips: round3(baseChips),
      baseMult: round3(baseMult),
      chips: round3(finalChips),
      mult: round3(finalMult),
      total,
      money,
      steps: summarized,
      peakIndex,
      peakStep: peakIndex >= 0 ? summarized[peakIndex] : null,
      totals: {
        chipsAdded,
        multAdded,
        xmultProduct,
        moneyEarned: moneyEarned || money
      }
    };
  }

  function renderStepPills(step) {
    if (step.kind === "base") {
      return '<span class="cw-ledger-pill stat-chips">' + esc(fmtNum(step.chips)) + " Chips</span>" +
        '<span class="cw-ledger-pill stat-mult">× ' + esc(fmtNum(step.mult)) + " Mult</span>";
    }
    if (step.kind === "boss" && step.index === 0) {
      return '<span class="cw-ledger-pill is-boss-note">' + esc(step.text || "Blocked by boss rule") + "</span>";
    }
    const pills = [];
    if (step.deltaChips !== 0) {
      const sign = step.deltaChips > 0 ? "+" : "";
      pills.push('<span class="cw-ledger-pill stat-chips' + (step.deltaChips < 0 ? " is-penalty" : "") + '">' +
        esc(sign + fmtNum(step.deltaChips) + " Chips") + "</span>");
    }
    if (step.deltaMult !== 0) {
      const sign = step.deltaMult > 0 ? "+" : "";
      pills.push('<span class="cw-ledger-pill stat-mult' + (step.deltaMult < 0 ? " is-penalty" : "") + '">' +
        esc(sign + fmtNum(step.deltaMult) + " Mult") + "</span>");
    }
    if (step.xmult !== 1) {
      pills.push('<span class="cw-ledger-pill ledger-xmult' + (step.xmult < 1 ? " is-penalty" : "") + '">' +
        esc("×" + fmtFactor(step.xmult) + " Mult") + "</span>");
    }
    if (step.deltaMoney !== 0) {
      const sign = step.deltaMoney > 0 ? "+$" : "-$";
      pills.push('<span class="cw-ledger-pill stat-money">' + esc(sign + fmtNum(Math.abs(step.deltaMoney))) + "</span>");
    }
    if (step.retriggers) {
      pills.push('<span class="cw-ledger-pill is-rule">Retrigger</span>');
    }
    if (step.skippedRank) {
      pills.push('<span class="cw-ledger-pill is-rule">Shortcut</span>');
    }
    if (!pills.length && step.text) {
      pills.push('<span class="cw-ledger-pill is-note">' + esc(step.text) + "</span>");
    }
    return pills.join("");
  }

  function renderScoreLedger(run, opts = {}) {
    const lastScore = run && typeof run === "object" && "lastScore" in run
      ? run.lastScore
      : (run && typeof run === "object" && Array.isArray(run.steps) ? run : null);

    const summary = summarizeSteps(lastScore);
    const compact = Boolean(opts?.compact);

    if (summary.empty) {
      return '<section class="cw-score-ledger is-empty' + (compact ? " is-compact" : "") + '" aria-label="Last-hand score ledger">' +
        '<p class="cw-ledger-empty">Play a hand to see its scoring breakdown.</p></section>';
    }

    const headTitle = '<div class="cw-ledger-title">' +
      '<strong>' + esc(summary.name || "Last Hand") + "</strong>" +
      '<span class="cw-ledger-level">Lv. ' + esc(summary.level) + "</span>" +
      (summary.blocked ? '<span class="cw-ledger-blocked-pill">Blocked</span>' : "") +
      "</div>";

    const headScore = '<div class="cw-ledger-final">' +
      (lastScore.secondary ? '<span>'+esc(summary.name)+' '+esc(fmtNum(lastScore.primaryTotal))+'</span> + <span>'+
        esc(lastScore.secondary.name)+' '+esc(fmtNum(lastScore.secondary.total))+'</span>' :
      '<span class="stat-chips">' + esc(fmtNum(summary.chips)) + "</span>" +
      '<span class="cw-ledger-op" aria-hidden="true">×</span>' +
      '<span class="stat-mult">' + esc(fmtNum(summary.mult)) + "</span>") +
      '<span class="cw-ledger-op" aria-hidden="true">=</span>' +
      '<b class="cw-ledger-total">' + esc(fmtNum(summary.total)) + "</b>" +
      (summary.money > 0 ? ' <span class="cw-ledger-pill stat-money">+$' + esc(fmtNum(summary.money)) + "</span>" : "") +
      "</div>";

    const peakCallout = summary.peakStep
      ? '<div class="cw-ledger-peak-bar"><span class="cw-ledger-peak-badge">★ Peak Step</span>' +
        '<b>' + esc(summary.peakStep.label) + "</b>" +
        '<span class="cw-ledger-peak-pills">' + renderStepPills(summary.peakStep) + "</span></div>"
      : "";

    const maxSteps = Number.isInteger(opts?.maxSteps) && opts.maxSteps > 0 ? opts.maxSteps : summary.steps.length;
    const shownSteps = summary.steps.slice(0, maxSteps);
    const hiddenCount = summary.steps.length - shownSteps.length;

    const rows = shownSteps.map(step => {
      const classes = [
        "cw-ledger-step",
        "is-" + step.kind,
        step.isPeak ? "is-peak" : "",
        step.pass > 0 ? "is-retrigger" : ""
      ].filter(Boolean).join(" ");

      const tags = [];
      if (step.copiedFrom) {
        const srcName = itemInfo(step.copiedFrom)?.name;
        if (srcName) tags.push('<span class="cw-ledger-tag is-copy">⇢ ' + esc(srcName) + "</span>");
      }
      if (step.pass > 0) {
        tags.push('<span class="cw-ledger-tag is-repeat">×' + esc(step.pass + 1) + "</span>");
      }
      if (step.isPeak) {
        tags.push('<span class="cw-ledger-peak-badge">★ Peak</span>');
      }

      const running = '<span class="cw-ledger-running">' +
        '<span class="stat-chips">' + esc(fmtNum(step.chips)) + "</span>" +
        '<span class="cw-ledger-op">×</span>' +
        '<span class="stat-mult">' + esc(fmtNum(step.mult)) + "</span>" +
        '<em class="cw-ledger-eq">= ' + esc(fmtNum(step.runningTotal)) + "</em>" +
        "</span>";

      return '<li class="' + classes + '" data-step-index="' + step.index + '">' +
        '<div class="cw-ledger-step-main">' +
          '<span class="cw-ledger-step-label">' + esc(step.label) + (tags.length ? " " + tags.join("") : "") + "</span>" +
          '<span class="cw-ledger-step-deltas">' + renderStepPills(step) + "</span>" +
        "</div>" +
        running +
      "</li>";
    }).join("");

    const moreNote = hiddenCount > 0
      ? '<p class="cw-ledger-more">+' + esc(hiddenCount) + " more scoring step" + (hiddenCount === 1 ? "" : "s") + "</p>"
      : "";

    const headerHtml = opts?.showHeader === false
      ? ""
      : '<header class="cw-ledger-head">' + headTitle + headScore + "</header>";
    const reason = lastScore.ruling || (lastScore.dispelled && lastScore.dispelled+" was dispelled. Its rule did not apply.");
    const secondary = lastScore.secondary?.ruling && lastScore.secondary.name+" · "+lastScore.secondary.ruling;
    const ruling = [reason,secondary].filter(Boolean).map(text =>
      '<p class="cw-ledger-ruling'+(lastScore.dispelled?' is-dispelled':'')+'">'+esc(text)+'</p>').join('');

    return '<section class="cw-score-ledger' + (summary.blocked ? " is-blocked" : "") + (compact ? " is-compact" : "") + '" aria-label="Last-hand score ledger">' +
      headerHtml + ruling + peakCallout +
      '<ol class="cw-ledger-list">' + rows + "</ol>" +
      moreNote +
    "</section>";
  }

  // =========================================================================
  // 2. SMART NON-INTRUSIVE ROOST LINTER
  // =========================================================================

  function analyzeCopyLink(run, index) {
    const list = run.familiars;
    const ref = list[index];
    const def = familiarDef(ref);
    if (!def || (def.joker !== "Blueprint" && def.joker !== "Brainstorm")) return null;

    const base = {
      index,
      familiarId: ref,
      copierName: def.name,
      joker: def.joker
    };

    if (!isFamiliarActive(run, index)) {
      const reason = isBossSilenced(run, index) ? "Silenced" : "Disabled";
      return { ...base, targetIndex: -1, targetId: null, targetName: null, active: false, reason, label: reason };
    }

    const seen = new Set([index]);
    let curIndex = index;

    while (true) {
      const curDef = familiarDef(list[curIndex]);
      const nextIndex = curDef?.joker === "Blueprint" ? curIndex + 1 : 0;

      if (nextIndex < 0 || nextIndex >= list.length) {
        return { ...base, targetIndex: -1, targetId: null, targetName: null, active: false, reason: "No target", label: "No target" };
      }
      if (nextIndex === index && seen.size === 1) {
        // Brainstorm sitting in slot 0 points to itself.
        return { ...base, targetIndex: -1, targetId: null, targetName: null, active: false, reason: "No target", label: "No target" };
      }
      if (seen.has(nextIndex)) {
        const targetDef = familiarDef(list[nextIndex]);
        return {
          ...base,
          targetIndex: nextIndex,
          targetId: list[nextIndex],
          targetName: targetDef?.name || null,
          active: false,
          reason: "Copy loop",
          label: "Copy loop"
        };
      }

      const nextRef = list[nextIndex];
      const nextDef = familiarDef(nextRef);
      if (!nextDef) {
        return { ...base, targetIndex: -1, targetId: null, targetName: null, active: false, reason: "No target", label: "No target" };
      }
      if (!isFamiliarActive(run, nextIndex)) {
        const reason = isBossSilenced(run, nextIndex) ? "Target silenced" : "Target disabled";
        return {
          ...base,
          targetIndex: nextIndex,
          targetId: nextRef,
          targetName: nextDef.name,
          active: false,
          reason,
          label: reason
        };
      }
      if (!nextDef.copyable) {
        return {
          ...base,
          targetIndex: nextIndex,
          targetId: nextRef,
          targetName: nextDef.name,
          active: false,
          reason: "Uncopyable",
          label: "Uncopyable"
        };
      }

      seen.add(nextIndex);
      if (nextDef.joker === "Blueprint" || nextDef.joker === "Brainstorm") {
        curIndex = nextIndex;
        continue;
      }

      // Cross-check with engine's resolvedOwner if available.
      const resolved = resolveOwner(run, ref);
      if (!resolved) {
        return {
          ...base,
          targetIndex: nextIndex,
          targetId: nextRef,
          targetName: nextDef.name,
          active: false,
          reason: "Uncopyable",
          label: "Uncopyable"
        };
      }
      const resolvedIdx = list.indexOf(resolved);
      const resolvedDef = familiarDef(resolved) || nextDef;
      const msg = "Copies " + resolvedDef.name;
      return {
        ...base,
        targetIndex: resolvedIdx >= 0 ? resolvedIdx : nextIndex,
        targetId: resolved,
        targetName: resolvedDef.name,
        active: true,
        reason: msg,
        label: msg
      };
    }
  }

  function computeBrainstormPinnedSlots(run, links) {
    const pinned = new Set();
    const list = run.familiars;
    const hasActiveBrainstorm = links.some(link => link.joker === "Brainstorm" && link.active);
    if (!hasActiveBrainstorm || !list.length) return pinned;

    // Walk the copy chain anchored at slot 0: moving a +Mult ahead of any slot in this chain
    // would hijack Brainstorm (or a Blueprint feeding Brainstorm).
    let cur = 0;
    const visited = new Set();
    while (cur >= 0 && cur < list.length && !visited.has(cur)) {
      visited.add(cur);
      pinned.add(cur);
      const def = familiarDef(list[cur]);
      if (def?.joker === "Blueprint") cur = cur + 1;
      else break;
    }
    return pinned;
  }

  function lintRoost(run) {
    if (!run || !Array.isArray(run.familiars)) {
      return { links: [], warnings: [] };
    }

    const list = run.familiars;
    const links = [];
    const warnings = [];

    // 1. Copy links (Mirror Grebe / Blueprint, Second Shadow / Brainstorm)
    for (let i = 0; i < list.length; i++) {
      const link = analyzeCopyLink(run, i);
      if (link) links.push(link);
    }

    // 2. Boss silence warning (Hollow Crown = 1 slot, Candle Eater = 2 slots) in select or play
    const phase = run.phase;
    const silenceSlots = (phase === "select" || phase === "play") ? bossSilenceCount(run) : 0;
    const hasActiveChicot = list.some((ref, i) => {
      const def = familiarDef(ref);
      if (def?.joker !== "Chicot") return false;
      const { sticker } = splitVariant(ref);
      return !run.rules?.noFamiliarEffects &&
        (sticker !== "perishable" || (run.jokerMemory?.[memoryKeyOf(ref)]?.age || 0) < 5);
    });
    if (silenceSlots > 0 && list.length > 0 && !(phase === "select" && hasActiveChicot)) {
      const guard = activeBoss(run);
      const bossName = guard?.name || "Boss Blind";
      const count = Math.min(silenceSlots, list.length);
      const indices = Array.from({ length: count }, (_, idx) => idx);
      const slotText = silenceSlots === 1
        ? "leftmost slot"
        : silenceSlots + " leftmost slots";
      const targetText = silenceSlots === 1
        ? "slot 1"
        : "slots 1–" + silenceSlots;
      warnings.push({
        type: "boss-silence",
        indices,
        bossName,
        slotCount: silenceSlots,
        message: bossName + " silences your " + slotText + " — drag a disposable or passive Familiar into " + targetText + "."
      });
    }

    // 3. +Mult -> ×Mult order check (excluding card-scored, inactive, and Brainstorm/Dagger-protected setups)
    const brainstormPinned = computeBrainstormPinnedSlots(run, links);
    const xmultSlots = [];

    for (let i = 0; i < list.length; i++) {
      if (!isFamiliarActive(run, i)) continue;
      const ref = list[i];
      const def = familiarDef(ref);
      if (!def) continue;
      // Ignore Blueprint/Brainstorm slots themselves as xmult triggers here unless checking pure owners
      if (def.joker === "Blueprint" || def.joker === "Brainstorm") continue;

      if (XMULT_JOKERS.has(def.joker)) {
        if (!brainstormPinned.has(i)) {
          xmultSlots.push({ index: i, name: def.name, joker: def.joker });
        }
        continue;
      }

      if (ADD_MULT_JOKERS.has(def.joker) && xmultSlots.length > 0) {
        // Ceremonial Dagger sacrifices its right neighbor at blindStart; don't advise moving it left of an ×Mult before play.
        if (def.joker === "Ceremonial Dagger" && phase !== "play") continue;

        // Avoid false-positive if a Blueprint is immediately left of this +Mult copying it AND locked with Brainstorm.
        const rightOf = xmultSlots[0];
        warnings.push({
          type: "order",
          fromIndex: i,
          rightOfIndex: rightOf.index,
          fromName: def.name,
          rightOfName: rightOf.name,
          message: "Move " + def.name + " left of " + rightOf.name + " (+Mult before ×Mult)."
        });
      }
    }

    return { links, warnings };
  }

  function findFamiliarSlotElement(container, index) {
    if (!container || typeof container.querySelector !== "function") return null;
    return container.querySelector('[data-slot="' + index + '"][data-item]') ||
      container.querySelector('[data-companion="' + index + '"]') ||
      container.querySelector('button[data-slot="' + index + '"]') ||
      null;
  }

  function createRoostBadge(doc, kind, text, title, interactive) {
    const badge = doc.createElement(interactive ? "button" : "span");
    badge.className = "cw-roost-badge is-" + kind;
    if (interactive) {
      badge.setAttribute("type", "button");
      badge.setAttribute("data-cw-inspect", "");
      badge.setAttribute("aria-haspopup", "dialog");
      const heading = kind === "silence" ? "Familiar silenced" : kind === "order" ? "Familiar trigger order" : "Familiar copy link";
      badge.setAttribute("aria-label", heading);
      badge.setAttribute("data-card-tip", heading + "\n" + title);
    } else {
      badge.setAttribute("aria-hidden", "true");
    }
    badge.textContent = text;
    if (title) badge.setAttribute("title", title);
    return badge;
  }

  function decorateRoost(container, run, opts = {}) {
    if (!container) return { links: [], warnings: [] };
    if (typeof container.querySelectorAll === "function") {
      for (const old of container.querySelectorAll(".cw-roost-badge")) {
        old.remove();
      }
      for (const marked of container.querySelectorAll("[data-roost-lint]")) {
        marked.removeAttribute("data-roost-lint");
      }
    }

    const enabled = opts?.enabled !== false;
    if (!enabled || !run || !Array.isArray(run.familiars) || !run.familiars.length) {
      return { links: [], warnings: [] };
    }

    const doc = container.ownerDocument || (typeof document !== "undefined" ? document : null);
    if (!doc || typeof doc.createElement !== "function") return lintRoost(run);

    const report = lintRoost(run);
    const slotBadges = new Map();

    // Priority order per slot: boss-silence > copy link > order warning (keeps one clean pill per slot)
    for (const warn of report.warnings) {
      if (warn.type === "boss-silence") {
        for (const idx of warn.indices) {
          if (!slotBadges.has(idx)) {
            slotBadges.set(idx, {
              kind: "silence",
              text: "Silenced",
              title: warn.message
            });
          }
        }
      }
    }

    for (const link of report.links) {
      if (!slotBadges.has(link.index)) {
        slotBadges.set(link.index, {
          kind: link.active ? "copy-ok" : "copy-bad",
          text: link.active ? "⇢ " + link.targetName : link.reason,
          title: link.active ? "Copies " + link.targetName : link.copierName + ": " + link.reason
        });
      }
    }

    for (const warn of report.warnings) {
      if (warn.type === "order" && !slotBadges.has(warn.fromIndex)) {
        slotBadges.set(warn.fromIndex, {
          kind: "order",
          text: "← +Mult",
          title: warn.message
        });
      }
    }

    for (const [idx, spec] of slotBadges.entries()) {
      const el = findFamiliarSlotElement(container, idx);
      if (!el) continue;
      el.setAttribute("data-roost-lint", spec.kind);
      const wrapper = el.parentElement?.matches?.(".familiar-slot") ? el.parentElement : null;
      (wrapper || el).append(createRoostBadge(doc, spec.kind, spec.text, spec.title, Boolean(wrapper)));
    }

    return report;
  }

  // =========================================================================
  // 3. RICH END-OF-RUN SHOWCASE
  // =========================================================================

  function resolveOwnedFamiliar(run, index, helpers) {
    const ref = run.familiars[index];
    if (typeof helpers?.ownedItem === "function") {
      const d = helpers.ownedItem(run, "familiars", index);
      if (d) return d;
    }
    const cw = getCW();
    if (typeof cw?.ownedItem === "function") {
      const d = cw.ownedItem(run, "familiars", index);
      if (d) return d;
    }
    const base = itemInfo(ref);
    const { id, edition, sticker } = splitVariant(ref);
    return { ...base, id: ref, baseId: id, edition, sticker };
  }

  function fallbackFamiliarMarkup(d) {
    const rarity = d.rarity || "Common";
    return '<span class="cw-showcase-fallback-card" data-rarity="' + esc(rarity) + '">' +
      '<span class="cw-showcase-fallback-glyph" aria-hidden="true">' + esc(d.icon || "✦") + "</span>" +
      '<span class="cw-showcase-fallback-name">' + esc(d.name) + "</span>" +
    "</span>";
  }

  function topPlayedHands(run, limit = 3) {
    const seen = run?.seenHands;
    if (!seen || typeof seen !== "object") return [];
    const levels = run?.levels || {};
    return Object.entries(seen)
      .map(([name, count]) => ({
        name,
        count: Math.max(0, Number(count) || 0),
        level: Math.max(1, Number(levels[name]) || 1)
      }))
      .filter(entry => entry.count > 0)
      .sort((a, b) => b.count - a.count || b.level - a.level || a.name.localeCompare(b.name))
      .slice(0, limit);
  }

  function renderEndShowcase(run, helpers = {}) {
    if (!run || typeof run !== "object") return "";

    // A. Final Familiar Circle
    const familiars = Array.isArray(run.familiars) ? run.familiars : [];
    let familiarHtml;
    if (familiars.length) {
      const cards = familiars.map((ref, i) => {
        const d = resolveOwnedFamiliar(run, i, helpers);
        const cardFace = typeof helpers?.familiarCard === "function"
          ? helpers.familiarCard(d)
          : fallbackFamiliarMarkup(d);
        const tags = [];
        if (d.edition) {
          const edLabel = EDITION_LABELS[d.edition] || titleCaseId(d.edition);
          tags.push('<span class="cw-showcase-badge is-edition-' + esc(d.edition) + '">' + esc(edLabel) + "</span>");
        }
        if (d.stackAmount) {
          const statClass = d.stackStat === "chips"
            ? "stat-chips"
            : d.stackStat === "xmult"
              ? "ledger-xmult"
              : "stat-mult";
          tags.push('<span class="cw-showcase-badge ' + statClass + '">' + esc(d.stackAmount) + "</span>");
        }
        const badgeRow = tags.length ? '<div class="cw-showcase-badges">' + tags.join("") + "</div>" : "";
        const tip = d.name + (d.description ? " — " + d.description : "");
        return '<div class="cw-showcase-familiar" data-rarity="' + esc(d.rarity || "Common") + '" title="' + esc(tip) + '">' +
          '<div class="cw-showcase-card-wrap">' + cardFace + "</div>" +
          badgeRow +
        "</div>";
      }).join("");
      familiarHtml = '<div class="cw-showcase-circle">' + cards + "</div>";
    } else {
      familiarHtml = '<p class="cw-showcase-empty">No familiars equipped</p>';
    }

    // B. Top Played Hands
    const topHands = topPlayedHands(run, 3);
    const handsHtml = topHands.length
      ? '<ul class="cw-showcase-hand-list">' + topHands.map((h, idx) =>
          '<li class="cw-showcase-hand">' +
            '<span class="cw-showcase-hand-rank" aria-hidden="true">' + (idx + 1) + "</span>" +
            '<strong class="cw-showcase-hand-name">' + esc(h.name) + "</strong>" +
            '<span class="cw-showcase-hand-meta">Lv. ' + esc(h.level) + " · " + esc(fmtNum(h.count)) + "×</span>" +
          "</li>"
        ).join("") + "</ul>"
      : '<p class="cw-showcase-empty">No hands played</p>';

    // C. Vouchers Collected (only if any)
    const vouchers = Array.isArray(run.vouchers) ? run.vouchers.filter(Boolean) : [];
    let vouchersSection = "";
    if (vouchers.length) {
      const chips = vouchers.map(id => {
        const v = typeof helpers?.item === "function" ? helpers.item(id) : itemInfo(id);
        const name = v?.name || titleCaseId(id);
        const desc = v?.description || "";
        return '<span class="cw-voucher-chip" title="' + esc(desc ? name + ": " + desc : name) + '">' +
          '<i aria-hidden="true">⚿</i>' + esc(name) + "</span>";
      }).join("");
      vouchersSection = '<div class="cw-showcase-block cw-showcase-vouchers">' +
        '<h4>Vouchers Collected <small>' + esc(vouchers.length) + "</small></h4>" +
        '<div class="cw-voucher-strip">' + chips + "</div>" +
      "</div>";
    }

    return '<section class="cw-end-showcase" aria-label="Run breakdown">' +
      '<div class="cw-showcase-block cw-showcase-familiars">' +
        '<h4>Final Familiar Circle <small>' + esc(familiars.length) + "</small></h4>" +
        familiarHtml +
      "</div>" +
      '<div class="cw-showcase-block cw-showcase-hands">' +
        "<h4>Top Played Hands</h4>" +
        handsHtml +
      "</div>" +
      vouchersSection +
    "</section>";
  }

  // =========================================================================
  // 4. CLIENT-SIDE CANVAS PNG SHARE CARD (960 × 540)
  // =========================================================================

  function formatAntePips(ante, anteLimit, won) {
    const limit = Math.max(1, Math.min(20, Number(anteLimit) || 8));
    const reached = Math.max(1, Number(ante) || 1);
    if (won) {
      return "✦".repeat(limit) + (reached > limit ? " +" + (reached - limit) : "");
    }
    const cleared = Math.max(0, Math.min(limit, reached - 1));
    const failed = cleared < limit ? "✕" : "";
    const remaining = Math.max(0, limit - cleared - (failed ? 1 : 0));
    return "✦".repeat(cleared) + failed + "✧".repeat(remaining);
  }

  function extractRunMeta(run, options = {}) {
    const r = run || {};
    const cw = getCW();
    const cat = getCatalog();
    const decks = { ...FALLBACK_DECKS, ...(cat?.decks || {}), ...(cw?.DECKS || {}), ...(options.decks || {}) };
    const stakes = { ...FALLBACK_STAKES, ...(cat?.stakes || {}), ...(cw?.STAKES || {}), ...(options.stakes || {}) };
    const challenges = { ...(cat?.challenges || {}), ...(cw?.CHALLENGES || {}), ...(options.challenges || {}) };

    const won = Boolean(r.won ?? r.victory ?? r.phase === "won");
    const anteLimit = Math.max(1, Number(r.rules?.anteLimit) || 8);
    const ante = Math.max(1, Number(r.ante) || 1);
    const round = Math.max(1, Number(r.round) || 1);
    const deckName = decks[r.deckId]?.name || titleCaseId(r.deckId || "arcane");
    const stakeName = stakes[r.stakeId]?.name || titleCaseId(r.stakeId || "ember");

    const modeTags = [];
    const dailyKey = r.dailyKey || (!Object.hasOwn(r,"seeded") && /^DAILY-(\d{4})(\d{2})(\d{2})$/i.test(String(r.seed || ""))
      ? String(r.seed).replace(/^DAILY-(\d{4})(\d{2})(\d{2})$/i, "$1-$2-$3")
      : null);
    if (dailyKey) modeTags.push("Daily " + dailyKey);
    if (r.sideSlot === "weekly") modeTags.push("Weekly");
    if (r.challengeId) {
      const chName = challenges[r.challengeId]?.name;
      modeTags.push(chName ? "Challenge · " + chName : "Challenge");
    }
    if (r.grimoireMode) modeTags.push("Grimoire");
    if (!modeTags.length) modeTags.push("Classic");

    const outcome = won
      ? (ante > anteLimit ? "VICTORY · ENDLESS" : "VICTORY")
      : "DEFEAT";

    const pips = formatAntePips(ante, anteLimit, won);
    const bestScore = Math.max(0, Number(r.stats?.bestScore ?? r.bestScore ?? r.score ?? 0) || 0);
    const bestHand = String(r.stats?.bestHand ?? r.bestHand ?? r.lastScore?.name ?? "None").trim() || "None";
    const roundsWon = Math.max(0, Number(r.stats?.roundsWon) || 0);
    const handsPlayed = Math.max(0, Number(r.stats?.handsPlayed) || 0);
    const money = Number(r.money ?? 0) || 0;
    const seed = r.seed != null && String(r.seed).trim() ? String(r.seed).trim() : "—";

    const familiars = (Array.isArray(r.familiars) ? r.familiars : []).map(ref => {
      const info = typeof options.item === "function" ? options.item(ref) : itemInfo(ref);
      const { edition } = splitVariant(ref);
      return {
        id: ref,
        name: info?.name || titleCaseId(baseIdOf(ref)),
        rarity: info?.rarity || "Common",
        edition: edition || info?.edition || null
      };
    });

    return {
      won,
      outcome,
      ante,
      anteLimit,
      round,
      pips,
      deckName,
      stakeName,
      modeTags,
      bestScore,
      bestHand,
      roundsWon,
      handsPlayed,
      money,
      voucherCount: Array.isArray(r.vouchers) ? r.vouchers.length : 0,
      seed,
      familiars
    };
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function truncateCanvasText(ctx, text, maxWidth) {
    const str = String(text ?? "");
    if (!ctx.measureText || maxWidth <= 0) return str;
    if (ctx.measureText(str).width <= maxWidth) return str;
    let lo = 0;
    let hi = str.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(str.slice(0, mid) + "…").width <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return str.slice(0, Math.max(1, lo)) + "…";
  }

  function drawShareCardCanvas(canvas, run, options = {}) {
    if (!canvas || typeof canvas.getContext !== "function") return null;
    const width = Number(options.width) || 960;
    const height = Number(options.height) || 540;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const meta = extractRunMeta(run, options);
    const accent = meta.won ? "#f3c875" : "#d5a3e6";
    const accentDim = meta.won ? "#c99a54" : "#8c6998";
    const glowColor = meta.won ? "rgba(243, 200, 117, 0.16)" : "rgba(188, 165, 233, 0.14)";

    // 1. Midnight-parlor velvet backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#241634");
    bgGrad.addColorStop(0.52, "#171126");
    bgGrad.addColorStop(1, "#100b1b");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Warm parlor aura behind header & center
    const aura = ctx.createRadialGradient(width * 0.5, height * 0.2, 20, width * 0.5, height * 0.25, width * 0.58);
    aura.addColorStop(0, glowColor);
    aura.addColorStop(1, "rgba(16, 11, 27, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    // Subtle astrolabe geometry watermark
    ctx.save();
    ctx.strokeStyle = meta.won ? "rgba(243, 200, 117, 0.08)" : "rgba(188, 165, 233, 0.08)";
    ctx.lineWidth = 1.5;
    for (const radius of [120, 190, 260]) {
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.44, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Double gilt parlor border + corner flourishes
    roundedRectPath(ctx, 18, 18, width - 36, height - 36, 16);
    ctx.strokeStyle = accentDim;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    roundedRectPath(ctx, 28, 28, width - 56, height - 56, 11);
    ctx.strokeStyle = meta.won ? "rgba(243, 200, 117, 0.35)" : "rgba(188, 165, 233, 0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = "700 16px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const [cx, cy] of [[44, 44], [width - 44, 44], [44, height - 44], [width - 44, height - 44]]) {
      ctx.fillText("✦", cx, cy);
    }

    // 3. Header: Brand title + Mode tags + Victory/Defeat Ribbon
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffe6b3";
    ctx.font = "700 40px Georgia, serif";
    ctx.fillText("✦ CARD WIZARD", 56, 88);

    // Mode tags strip under title
    let tagX = 58;
    const tagY = 104;
    ctx.font = '700 13px "Trebuchet MS", Arial, sans-serif';
    for (const tag of meta.modeTags) {
      const textW = ctx.measureText ? ctx.measureText(tag).width : tag.length * 8;
      const pillW = Math.max(66, textW + 22);
      roundedRectPath(ctx, tagX, tagY, pillW, 24, 12);
      ctx.fillStyle = "rgba(63, 47, 84, 0.85)";
      ctx.fill();
      ctx.strokeStyle = "rgba(210, 178, 130, 0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#e8d6f0";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, tagX + 11, tagY + 12.5);
      tagX += pillW + 8;
    }

    // Victory / Defeat Ribbon on top-right
    const ribbonW = meta.outcome.length > 10 ? 270 : 210;
    const ribbonH = 44;
    const ribbonX = width - 56 - ribbonW;
    const ribbonY = 54;
    roundedRectPath(ctx, ribbonX, ribbonY, ribbonW, ribbonH, 8);
    const ribGrad = ctx.createLinearGradient(ribbonX, ribbonY, ribbonX + ribbonW, ribbonY + ribbonH);
    if (meta.won) {
      ribGrad.addColorStop(0, "#ffe49e");
      ribGrad.addColorStop(1, "#d9a354");
    } else {
      ribGrad.addColorStop(0, "#683750");
      ribGrad.addColorStop(1, "#442237");
    }
    ctx.fillStyle = ribGrad;
    ctx.fill();
    ctx.strokeStyle = meta.won ? "#fff2c6" : "#d88ea6";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = meta.won ? "#2a1826" : "#ffe6ee";
    ctx.font = '700 20px Georgia, serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(meta.outcome, ribbonX + ribbonW / 2, ribbonY + ribbonH / 2 + 1);

    // Divider line
    ctx.beginPath();
    ctx.moveTo(56, 146);
    ctx.lineTo(width - 56, 146);
    ctx.strokeStyle = "rgba(195, 162, 122, 0.28)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // 4. Deck & Stake + Ante Pips Row
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f7ead7";
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText(truncateCanvasText(ctx, meta.deckName + "  ·  " + meta.stakeName + " Stake", 470), 56, 186);

    ctx.textAlign = "right";
    ctx.fillStyle = accent;
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText(meta.pips, width - 56, 184);

    ctx.fillStyle = "#c8b7d1";
    ctx.font = '600 13px Consolas, monospace';
    ctx.fillText("ANTE " + meta.ante + " / " + meta.anteLimit + "  ·  ROUND " + meta.round, width - 56, 206);

    // 5. Stat Showcase Boxes (3 columns)
    const boxY = 224;
    const boxH = 114;
    const gap = 16;
    const totalBoxW = width - 112;
    const boxW = (totalBoxW - gap * 2) / 3;

    const stats = [
      {
        kicker: "TOP HAND",
        main: fmtNum(meta.bestScore),
        sub: meta.bestHand + " (chips)",
        color: "#88ceff"
      },
      {
        kicker: "BLINDS CLEARED",
        main: fmtNum(meta.roundsWon),
        sub: fmtNum(meta.handsPlayed) + " hands played",
        color: "#86dabd"
      },
      {
        kicker: "FINAL PURSE",
        main: "$" + fmtNum(meta.money),
        sub: meta.voucherCount ? meta.voucherCount + " voucher" + (meta.voucherCount === 1 ? "" : "s") : "Ante " + meta.ante + " finish",
        color: "#f3c875"
      }
    ];

    stats.forEach((st, idx) => {
      const bx = 56 + idx * (boxW + gap);
      roundedRectPath(ctx, bx, boxY, boxW, boxH, 10);
      ctx.fillStyle = "rgba(38, 28, 54, 0.88)";
      ctx.fill();
      ctx.strokeStyle = "rgba(143, 117, 160, 0.45)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#b9a7c7";
      ctx.font = '700 11px Consolas, monospace';
      ctx.fillText(st.kicker, bx + 18, boxY + 28);

      ctx.fillStyle = st.color;
      ctx.font = '700 34px Georgia, serif';
      ctx.fillText(truncateCanvasText(ctx, st.main, boxW - 36), bx + 18, boxY + 72);

      ctx.fillStyle = "#dfd2e6";
      ctx.font = '600 13px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText(truncateCanvasText(ctx, st.sub, boxW - 36), bx + 18, boxY + 98);
    });

    // 6. Familiar Roster Pills
    const famLabelY = 374;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#d5b6e8";
    ctx.font = '700 12px Consolas, monospace';
    ctx.fillText("FAMILIAR CIRCLE  (" + meta.familiars.length + ")", 56, famLabelY);

    if (!meta.familiars.length) {
      ctx.fillStyle = "#a998b5";
      ctx.font = 'italic 16px Georgia, serif';
      ctx.fillText("No familiars equipped", 56, famLabelY + 34);
    } else {
      const maxPills = 8;
      const shown = meta.familiars.slice(0, maxPills);
      const overflow = meta.familiars.length - shown.length;
      const pillList = shown.map(f => ({
        label: f.edition ? f.name + " · " + (EDITION_LABELS[f.edition] || f.edition) : f.name,
        color: RARITY_COLORS[f.rarity] || RARITY_COLORS.Common
      }));
      if (overflow > 0) {
        pillList.push({ label: "+" + overflow + " more", color: "#e7c489" });
      }

      let px = 56;
      let py = famLabelY + 14;
      const pillH = 34;
      const maxRight = width - 56;
      ctx.font = '700 14px "Trebuchet MS", Arial, sans-serif';

      for (const pill of pillList) {
        const textW = ctx.measureText ? ctx.measureText(pill.label).width : pill.label.length * 8;
        const pw = Math.min(260, Math.max(92, textW + 30));
        if (px + pw > maxRight) {
          px = 56;
          py += pillH + 10;
          if (py + pillH > height - 68) break;
        }
        roundedRectPath(ctx, px, py, pw, pillH, 7);
        ctx.fillStyle = "rgba(42, 31, 60, 0.94)";
        ctx.fill();
        ctx.strokeStyle = pill.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Left rarity dot
        ctx.beginPath();
        ctx.arc(px + 12, py + pillH / 2, 4, 0, Math.PI * 2);
        ctx.fillStyle = pill.color;
        ctx.fill();

        ctx.fillStyle = "#f8eedc";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(truncateCanvasText(ctx, pill.label, pw - 28), px + 22, py + pillH / 2 + 0.5);

        px += pw + 10;
      }
    }

    // 7. Footer strip (Seed + Watermark)
    ctx.beginPath();
    ctx.moveTo(56, height - 70);
    ctx.lineTo(width - 56, height - 70);
    ctx.strokeStyle = "rgba(195, 162, 122, 0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e7c489";
    ctx.font = '700 14px Consolas, monospace';
    ctx.fillText("SEED  " + meta.seed, 56, height - 48);

    ctx.textAlign = "right";
    ctx.fillStyle = "#a694b5";
    ctx.font = '600 13px Georgia, serif';
    ctx.fillText("Card Wizard  ✦  Midnight Parlor", width - 56, height - 48);

    return {
      ok: true,
      width,
      height,
      ...meta
    };
  }

  function sanitizeFilenameSeed(seed) {
    const cleaned = String(seed || "").trim().replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
    return cleaned || "run";
  }

  function shareCardFilename(run) {
    return "card-wizard-" + sanitizeFilenameSeed(run?.seed) + ".png";
  }

  async function prepareShareCardPNG(run, options = {}) {
    const doc = options.document || root.document;
    const canvas = options.canvas || doc?.createElement?.("canvas");
    const filename = shareCardFilename(run);
    try {
      if (!drawShareCardCanvas(canvas, run, options)) return null;
      const blob = typeof canvas.toBlob === "function"
        ? await new Promise(resolve => canvas.toBlob(resolve, "image/png")).catch(() => null)
        : null;
      const dataUrl = !blob || !root.URL?.createObjectURL ? canvas.toDataURL?.("image/png") : "";
      let file;
      if (blob && typeof root.File === "function") {
        try { file = new root.File([blob], filename, { type: "image/png" }); } catch { /* Downloads can still use the blob. */ }
      }
      return blob || dataUrl ? { filename, blob, dataUrl, file } : null;
    } catch {
      return null;
    }
  }

  function savePreparedShareCardPNG(card, doc) {
    if (!card || !doc?.createElement) return false;
    const urls = root.URL;
    let href = card.dataUrl;
    try {
      if (card.blob && urls?.createObjectURL) href = urls.createObjectURL(card.blob);
      if (!href) return false;
      const link = doc.createElement("a");
      link.download = card.filename;
      link.href = href;
      link.style.display = "none";
      doc.body?.appendChild?.(link);
      try { link.click(); } finally { link.remove?.(); }
      return true;
    } catch {
      return false;
    } finally {
      if (href && href !== card.dataUrl) setTimeout(() => urls.revokeObjectURL?.(href), 1000);
    }
  }

  function canShareCardPNG(card, navigator = root.navigator) {
    if (!card?.file || typeof navigator?.share !== "function" || typeof navigator.canShare !== "function") return false;
    try { return navigator.canShare({ files: [card.file] }); } catch { return false; }
  }

  async function sharePreparedShareCardPNG(card, { navigator = root.navigator, document = root.document, downloadOnly = false } = {}) {
    if (!downloadOnly && canShareCardPNG(card, navigator)) {
      try {
        // The File is already encoded so the share call uses the player's tap activation.
        await navigator.share({ files: [card.file] });
        return "shared";
      } catch (error) {
        return error?.name === "AbortError" ? "cancelled" : "share-failed";
      }
    }
    return savePreparedShareCardPNG(card, document) ? "downloaded" : "download-failed";
  }

  async function downloadShareCardPNG(run, options = {}) {
    const card = await prepareShareCardPNG(run, options);
    return { ok: savePreparedShareCardPNG(card, options.document || root.document), filename: shareCardFilename(run) };
  }

  const api = {
    ADD_MULT_JOKERS,
    XMULT_JOKERS,
    RARITY_COLORS,
    summarizeSteps,
    renderScoreLedger,
    lintRoost,
    decorateRoost,
    renderEndShowcase,
    drawShareCardCanvas,
    prepareShareCardPNG,
    canShareCardPNG,
    sharePreparedShareCardPNG,
    downloadShareCardPNG
  };

  root.CWTacticalHud = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
