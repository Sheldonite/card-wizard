(function (root) {
  "use strict";

  // Poker order, high to low, so the matrix reads like a rank ladder.
  const SUITS = [["S", "Spades", "♠"], ["H", "Hearts", "♥"], ["C", "Clubs", "♣"], ["D", "Diamonds", "♦"]];
  const SUIT_GLYPH = { S: "♠", H: "♥", C: "♣", D: "♦" };
  const RANKS = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
  const RANK_LABEL = { 14: "A", 13: "K", 12: "Q", 11: "J" };
  const RANK_NAME = { 14: "Ace", 13: "King", 12: "Queen", 11: "Jack" };
  const ENHANCEMENTS = [["bonus", "Bonus"], ["mult", "Mult"], ["wild", "Wild"], ["glass", "Glass"],
    ["steel", "Steel"], ["stone", "Stone"], ["gold", "Gold"], ["lucky", "Lucky"]];
  const EDITIONS = [["foil", "Foil", "Foil"], ["holographic", "Holo", "Holographic"], ["polychrome", "Poly", "Polychrome"]];
  const SEALS = [["red", "Red"], ["blue", "Blue"], ["gold", "Gold"], ["purple", "Purple"]];
  const enhancementName = Object.fromEntries(ENHANCEMENTS);
  const editionName = Object.fromEntries(EDITIONS.map(([id, , full]) => [id, full]));
  const sealName = Object.fromEntries(SEALS);
  const MAX_PIPS = 6;

  // All 10 standard 5-card poker straight windows (including Ace-low wheel and Ace-high broadway).
  const STRAIGHT_WINDOWS = [
    [14, 2, 3, 4, 5],
    [2, 3, 4, 5, 6],
    [3, 4, 5, 6, 7],
    [4, 5, 6, 7, 8],
    [5, 6, 7, 8, 9],
    [6, 7, 8, 9, 10],
    [7, 8, 9, 10, 11],
    [8, 9, 10, 11, 12],
    [9, 10, 11, 12, 13],
    [10, 11, 12, 13, 14]
  ];

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  const rankLabel = rank => RANK_LABEL[rank] || String(rank);
  const rankName = rank => RANK_NAME[rank] || String(rank);
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
  const roundPct = prob => Math.round(prob * 1000) / 10;
  const fmtPct = pct => {
    const val = Math.round(Number(pct || 0) * 10) / 10;
    return (Number.isInteger(val) ? String(val) : val.toFixed(1)) + "%";
  };

  const FALLBACK_BOSSES = {
    thorn: { name: "The Thorn", suit: "C" },
    cinder: { name: "The Cinder", suit: "H" },
    prism: { name: "The Prism", suit: "D" },
    spire: { name: "The Spire", suit: "S" },
    veil: { name: "The Veil" }
  };

  function activeBoss(run) {
    if (run.phase !== "play" || run.blind !== 2 || run.bossDisabled) return null;
    return root.CW?.BOSSES?.[run.bossId] || FALLBACK_BOSSES[run.bossId] || null;
  }
  function safeDebuffed(run, card) {
    if (typeof root.CW?.debuffed === "function") {
      try { return Boolean(root.CW.debuffed(run, card)); } catch { return false; }
    }
    const boss = activeBoss(run);
    if (!boss || !card || card.enhancement === "stone") return false;
    if (boss.suit) return card.suit === boss.suit || card.enhancement === "wild";
    if (run.bossId === "veil") return card.rank >= 11 && card.rank <= 13;
    return false;
  }
  function tally(map, key) { map[key] = (map[key] || 0) + 1; }
  function countList(map, names) {
    return Object.keys(map).map(id => (names[id] || id) + (map[id] > 1 ? " ×" + map[id] : "")).join(", ");
  }

  // Probability of completing a draw without replacement. The last bucket
  // retains all successful paths, including draws beyond the number required.
  function hypergeoAtLeast(poolSize, outs, draws, needed = 1) {
    const N = Math.max(0, Math.floor(Number(poolSize) || 0));
    const K = Math.min(N, Math.max(0, Math.floor(Number(outs) || 0)));
    const n = Math.max(0, Math.floor(Number(draws) || 0));
    const d = Math.min(n, N);
    if (needed <= 0) return 1;
    if (K < needed || d < needed) return 0;
    if (d - (N - K) >= needed) return 1;
    const paths = Array(needed+1).fill(0);
    paths[0] = 1;
    for (let i = 0; i < d; i++) {
      for (let hits = Math.min(i,needed-1); hits >= 0; hits--) {
        const hit = paths[hits] * (K - hits) / (N - i);
        paths[hits+1] += hit;
        paths[hits] -= hit;
      }
    }
    return Math.max(0, Math.min(1, paths[needed]));
  }
  const hypergeoAtLeastOne = (size,outs,draws)=>hypergeoAtLeast(size,outs,draws,1);

  function straightDrawRanks(run, cards, rules) {
    const selected = new Set(cards.map(c => c.rank));
    if (rules) {
      if (selected.size < rules.required-1 || rules.straight(cards)) return [];
      // The game evaluator handles the Crown's missing ranks, low Aces, and
      // combinations with Four Fingers and Shortcut. Probe each real rank once.
      const candidates = new Map([...(run.deck || []),...(run.draw || [])]
        .filter(c => c && c.enhancement !== "stone" && !selected.has(c.rank)).map(c => [c.rank,c]));
      return [...candidates].filter(([,card]) => rules.straight([...cards,card])).map(([rank])=>rank);
    }
    if (selected.size < 4 || STRAIGHT_WINDOWS.some(win => win.every(rank => selected.has(rank)))) return [];
    const missing = STRAIGHT_WINDOWS.map(win => win.filter(rank => !selected.has(rank))).filter(ranks => ranks.length === 1);
    return [...new Set(missing.flat())];
  }

  function computeOdds(run, selectedIds = []) {
    const inBlind = run?.phase === "play";
    const rawPool = inBlind
      ? (Array.isArray(run?.draw) ? run.draw : [])
      : (Array.isArray(run?.deck) ? run.deck : []);
    const selectedIdList = Array.isArray(selectedIds) ? [...new Set(selectedIds)] : [];
    const selectedSet = new Set(selectedIdList);

    // Resolve selected cards from hand (or deck outside blind).
    const lookupSource = inBlind && Array.isArray(run?.hand) ? run.hand : (Array.isArray(run?.deck) ? run.deck : []);
    const selectedCards = selectedIdList
      .map(id => lookupSource.find(c => c && c.id === id) || (Array.isArray(run?.deck) ? run.deck.find(c => c && c.id === id) : null))
      .filter(Boolean);
    if (inBlind && run.ferryman?.upgrade === "painted_river" && run.ferryman.riverId && !selectedSet.has(run.ferryman.riverId)) {
      const river = run.deck.find(c => c.id === run.ferryman.riverId);
      if (river) selectedCards.push(river);
    }

    // Exclude already-selected cards from pool if inspecting full deck outside blind.
    const pool = inBlind ? rawPool : rawPool.filter(c => c && !selectedSet.has(c.id));
    const poolSize = pool.length;
    const debt = inBlind && run.ferryman?.upgrade === "borrowed_tomorrows" ? run.ferryman.iouIndex : null;
    const iouDraw = Number.isInteger(debt) && debt >= 0 && debt <= poolSize ? poolSize - debt + 1 : null;
    // The IOU's position is fixed. Only the remaining slots in the draw
    // window sample real playing cards without replacement.
    const chance = (count, draws, needed = 1) => hypergeoAtLeast(poolSize,count,draws - Number(iouDraw !== null && iouDraw <= draws),needed);
    const nextStat = count => {
      const prob = iouDraw === 1 || poolSize === 0 ? 0 : count / poolSize;
      return {count, prob, pct:roundPct(prob)};
    };

    const suitCounts = { S: 0, H: 0, C: 0, D: 0 };
    const rules = Array.isArray(run?.familiars) && run.rules ? root.CW?.drawRules?.(run) : null;
    const required = rules?.required || 5;
    const wild = rules?.wild || (c => c.enhancement === "wild" && !safeDebuffed(run,c));
    const suited = rules?.suited || ((c,id) => c.suit === id || wild(c));
    let wildCount = 0;
    let faceCount = 0;
    let enhancedCount = 0;
    let sealCount = 0;
    let editionCount = 0;

    for (const card of pool) {
      if (!card) continue;
      if (card.enhancement) enhancedCount++;
      if (card.seal) sealCount++;
      if (card.edition) editionCount++;
      if (card.enhancement === "stone") continue;
      if (wild(card)) wildCount++;
      for (const [id] of SUITS) if (suited(card,id)) suitCounts[id]++;
      if (card.rank >= 11 && card.rank <= 13) faceCount++;
    }

    const suits = {
      S: nextStat(suitCounts.S),
      H: nextStat(suitCounts.H),
      C: nextStat(suitCounts.C),
      D: nextStat(suitCounts.D)
    };

    const outs = [];
    const rankedSelected = selectedCards.filter(c => c.enhancement !== "stone");

    if (rankedSelected.length >= 2) {
      // 1. Track the strongest single suit (or colour with Iridescent Loom).
      const suitMatches = SUITS.map(([id]) => ({
        suit: id,
        matched: rankedSelected.filter(c => suited(c,id)).length,
        outs: suitCounts[id]
      }));
      const alreadyFlush = suitMatches.some(m => m.matched >= required);
      if (!alreadyFlush) {
        const bestFlush = suitMatches
          .filter(m => m.matched >= required - 2)
          .sort((a, b) => b.matched - a.matched || b.outs - a.outs)[0];
        if (bestFlush) {
          const needed = required - bestFlush.matched;
          const glyph = rules?.smeared ? ("HD".includes(bestFlush.suit) ? "♥♦" : "♠♣") : SUIT_GLYPH[bestFlush.suit];
          const prob1 = chance(bestFlush.outs, 1, needed);
          const prob5 = chance(bestFlush.outs, 5, needed);
          outs.push({
            kind: "flush",
            suit: bestFlush.suit,
            matched: bestFlush.matched,
            needed,
            label: "Flush (" + glyph + ")" + (needed > 1 ? " · need " + needed : ""),
            outs: bestFlush.outs,
            poolSize,
            prob1,
            prob5,
            pct1: roundPct(prob1),
            pct5: roundPct(prob5)
          });
        }
      }

      // 2. Ranks that complete a Straight in one draw.
      const neededRankSet = new Set(straightDrawRanks(run,rankedSelected,rules));
      if (neededRankSet.size > 0) {
        const neededRanks = [...neededRankSet].sort((a, b) => a - b);
        const straightOuts = pool.filter(c => c && c.enhancement !== "stone" && neededRankSet.has(c.rank)).length;
        const drawType = neededRanks.length >= 2 ? "open-ended" : "gutshot";
        const prob1 = chance(straightOuts, 1);
        const prob5 = chance(straightOuts, 5);
        outs.push({
          kind: "straight",
          drawType,
          neededRanks,
          needed: 1,
          label: (drawType === "open-ended" ? "Straight" : "Gutshot") + " (" + neededRanks.map(rankLabel).join("/") + ")",
          outs: straightOuts,
          poolSize,
          prob1,
          prob5,
          pct1: roundPct(prob1),
          pct5: roundPct(prob5)
        });
      }

      // 3. Contextual Pair / Two Pair / Trips Improvement Outs
      const rankGroups = new Map();
      for (const card of rankedSelected) {
        rankGroups.set(card.rank, (rankGroups.get(card.rank) || 0) + 1);
      }
      const sortedGroups = [...rankGroups.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
      const topGroup = sortedGroups[0];
      const secondGroup = sortedGroups[1];

      if (topGroup && topGroup[1] === 3 && (!secondGroup || secondGroup[1] < 2)) {
        const targetRank = topGroup[0];
        const quadOuts = pool.filter(c => c && c.enhancement !== "stone" && c.rank === targetRank).length;
        const prob1 = chance(quadOuts, 1);
        const prob5 = chance(quadOuts, 5);
        outs.push({
          kind: "quads",
          targetRank,
          needed: 1,
          label: "Quads (" + rankLabel(targetRank) + "s)",
          outs: quadOuts,
          poolSize,
          prob1,
          prob5,
          pct1: roundPct(prob1),
          pct5: roundPct(prob5)
        });
      } else if (topGroup && topGroup[1] === 2) {
        if (secondGroup && secondGroup[1] === 2) {
          const targetRanks = [topGroup[0], secondGroup[0]];
          const fhOuts = pool.filter(c => c && c.enhancement !== "stone" && targetRanks.includes(c.rank)).length;
          const prob1 = chance(fhOuts, 1);
          const prob5 = chance(fhOuts, 5);
          outs.push({
            kind: "full_house",
            targetRanks,
            needed: 1,
            label: "Full House (" + targetRanks.map(rankLabel).join("/") + ")",
            outs: fhOuts,
            poolSize,
            prob1,
            prob5,
            pct1: roundPct(prob1),
            pct5: roundPct(prob5)
          });
        } else {
          const targetRank = topGroup[0];
          const tripOuts = pool.filter(c => c && c.enhancement !== "stone" && c.rank === targetRank).length;
          const prob1 = chance(tripOuts, 1);
          const prob5 = chance(tripOuts, 5);
          outs.push({
            kind: "trips",
            targetRank,
            needed: 1,
            label: "Trips (" + rankLabel(targetRank) + "s)",
            outs: tripOuts,
            poolSize,
            prob1,
            prob5,
            pct1: roundPct(prob1),
            pct5: roundPct(prob5)
          });
        }
      }
    }

    return {
      inBlind,
      poolSize,
      suits,
      smeared: Boolean(rules?.smeared),
      wildCount,
      face: nextStat(faceCount),
      enhanced: nextStat(enhancedCount),
      seals: nextStat(sealCount),
      editions: nextStat(editionCount),
      iouDraw,
      outs
    };
  }

  function renderOddsBar(odds) {
    if (!odds) return "";
    const scope = odds.iouDraw === 1 ? "Next draw · IOU" : odds.inBlind ? "Next draw" : "Deck odds";
    const suitPills = SUITS.map(([id, name, glyph]) => {
      const st = odds.suits[id];
      const red = id === "H" || id === "D" ? " is-red" : "";
      const tip = name + ": " + st.count + " of " + odds.poolSize + " (" + fmtPct(st.pct) + ")" +
        (odds.smeared ? " · matching colours count together" : "") +
        (odds.wildCount ? " · includes " + odds.wildCount + " Wild" : "");
      return '<span class="dm-odd dm-odd-suit' + red + '" data-suit="' + id + '" title="' + esc(tip) + '">' +
        '<i aria-hidden="true">' + glyph + "</i><b>" + esc(fmtPct(st.pct)) + "</b></span>";
    }).join("");

    const statPills =
      '<span class="dm-odd dm-odd-face" title="' + esc("Face cards (J/Q/K): " + odds.face.count + " of " + odds.poolSize) + '">Face <b>' + esc(fmtPct(odds.face.pct)) + "</b></span>" +
      '<span class="dm-odd dm-odd-enh' + (odds.enhanced.count ? " is-active" : "") + '" title="' + esc("Enhanced cards: " + odds.enhanced.count + " of " + odds.poolSize) + '">Enhanced <b>' + esc(fmtPct(odds.enhanced.pct)) + "</b></span>" +
      (odds.seals.count > 0
        ? '<span class="dm-odd dm-odd-seal is-active" title="' + esc("Sealed cards: " + odds.seals.count + " of " + odds.poolSize) + '">Seals <b>' + esc(fmtPct(odds.seals.pct)) + "</b></span>"
        : "");

    const outsHtml = odds.outs.length
      ? '<div class="dm-outs-row" aria-label="Contextual hand outs"><span class="dm-odds-label">Outs</span>' +
        odds.outs.map(out => {
          const tip = out.label + ": " + plural(out.outs, "out") + " in " + out.poolSize +
            " · " + fmtPct(out.pct1) + " in 1 draw · " + fmtPct(out.pct5) + " in 5 draws";
          return '<span class="dm-out-chip" data-out-kind="' + esc(out.kind) + '" title="' + esc(tip) + '">' +
            '<strong>' + esc(out.label) + "</strong> " +
            '<em class="dm-out-count">' + esc(out.outs) + " out" + (out.outs === 1 ? "" : "s") + "</em>" +
            '<b class="dm-out-pct">' + esc(fmtPct(out.pct1)) + "<small>/1</small> · " + esc(fmtPct(out.pct5)) + "<small>/5</small></b>" +
          "</span>";
        }).join("") +
        "</div>"
      : "";

    return '<div class="dm-odds-bar" aria-label="Draw pile odds">' +
      '<div class="dm-odds-row"><span class="dm-odds-label">' + esc(scope) + "</span>" +
        '<div class="dm-odds-pills">' + suitPills + '<span class="dm-odds-sep" aria-hidden="true"></span>' + statPills + "</div>" +
      "</div>" +
      outsHtml +
    "</div>";
  }

  function analyse(run) {
    const deck = Array.isArray(run.deck) ? run.deck : [];
    const inBlind = run.phase === "play";
    const draw = new Set((run.draw || []).map(c => c.id));
    const hand = new Set((run.hand || []).map(c => c.id));
    const cells = new Map();
    const riverId = inBlind && run.ferryman?.upgrade === "painted_river" ? run.ferryman.riverId : null;
    const totals = { deck: deck.length, draw: 0, hand: 0, used: 0, river: 0, stone: 0, stoneDraw: 0 };
    const present = { enhancement: new Set(), edition: new Set(), seal: new Set() };
    for (const card of deck) {
      const status = !inBlind || draw.has(card.id) ? "draw" : hand.has(card.id) ? "hand" : card.id === riverId ? "river" : "used";
      if (inBlind) totals[status]++;
      if (card.enhancement) present.enhancement.add(card.enhancement);
      if (card.edition) present.edition.add(card.edition);
      if (card.seal) present.seal.add(card.seal);
      if (card.enhancement === "stone") {
        totals.stone++;
        if (status === "draw") totals.stoneDraw++;
        continue;
      }
      const key = card.suit + card.rank;
      let cell = cells.get(key);
      if (!cell) {
        cell = { total: 0, draw: 0, hand: 0, used: 0, river: 0, enhancement: {}, edition: {}, seal: {}, debuffed: 0 };
        cells.set(key, cell);
      }
      cell.total++;
      cell[status]++;
      if (card.enhancement) tally(cell.enhancement, card.enhancement);
      if (card.edition) tally(cell.edition, card.edition);
      if (card.seal) tally(cell.seal, card.seal);
      if (inBlind && safeDebuffed(run, card)) cell.debuffed++;
    }
    return { inBlind, cells, totals, present, boss: activeBoss(run) };
  }

  function tooltip(suitName, rank, cell, inBlind, bossName) {
    const title = rankName(rank) + " of " + suitName;
    if (!cell) return title + "\nNone in your deck.";
    const lines = [title + " · " + plural(cell.total, "copy").replace("copys", "copies")];
    if (inBlind) {
      const parts = [];
      if (cell.draw) parts.push(cell.draw + " in draw pile");
      if (cell.hand) parts.push(cell.hand + " in hand");
      if (cell.river) parts.push(cell.river + " on the Painted River");
      if (cell.used) parts.push(cell.used + " played or discarded");
      lines.push(parts.join(" · "));
    }
    if (Object.keys(cell.enhancement).length) lines.push("Enhancements: " + countList(cell.enhancement, enhancementName));
    if (Object.keys(cell.edition).length) lines.push("Editions: " + countList(cell.edition, editionName));
    if (Object.keys(cell.seal).length) lines.push("Seals: " + countList(cell.seal, sealName));
    if (cell.debuffed) lines.push("Debuffed" + (bossName ? " by " + bossName : "") + (cell.debuffed < cell.total ? " (" + cell.debuffed + " of " + cell.total + ")" : ""));
    return lines.join("\n");
  }

  function pips(cell) {
    const list = [];
    for (const [id] of ENHANCEMENTS) if (cell.enhancement[id]) list.push(["enh", id]);
    for (const [id] of EDITIONS) if (cell.edition[id]) list.push(["ed", id]);
    for (const [id] of SEALS) if (cell.seal[id]) list.push(["seal", id]);
    if (!list.length) return "";
    const shown = list.slice(0, MAX_PIPS).map(([kind, id]) => '<i class="dm-pip dm-' + kind + " dm-" + kind + "-" + id + '"></i>');
    if (list.length > MAX_PIPS) shown[MAX_PIPS - 1] = '<i class="dm-pip dm-more"></i>';
    return '<span class="dm-pips" aria-hidden="true">' + shown.join("") + "</span>";
  }

  function cellMarkup(suit, rank, cell, info, first) {
    const [id, name, glyph] = suit;
    const bossName = info.boss?.name || "";
    const tip = tooltip(name, rank, cell, info.inBlind, bossName);
    const label = tip.split("\n").join(". ");
    const base = 'tabindex="' + (first ? 0 : -1) + '" role="gridcell" data-suit="' + id + '" data-rank="' + rank +
      '" data-tip="' + esc(tip) + '" title="' + esc(tip) + '" aria-label="' + esc(label) + '" aria-haspopup="dialog"';
    if (!cell) {
      return '<td class="dm-cell dm-none" ' + base + '><span class="dm-zero">0</span></td>';
    }
    const gone = info.inBlind && cell.draw === 0;
    const partial = info.inBlind && cell.draw > 0 && cell.draw < cell.total;
    const state = gone ? "dm-gone" : partial ? "dm-part" : "dm-live";
    let badge = "";
    if (cell.total > 1) {
      badge = '<b class="dm-badge" aria-hidden="true">' + (partial ? cell.draw + "/" + cell.total : "×" + cell.total) + "</b>";
    }
    const debuff = cell.debuffed ? " dm-debuff" : "";
    return '<td class="dm-cell ' + state + debuff + '" ' + base + '><span class="dm-glyph" aria-hidden="true">' + glyph + "</span>" +
      badge + pips(cell) + "</td>";
  }

  function legendItem(kind, id, label, present) {
    return '<span class="dm-key' + (present ? "" : " is-absent") + '"><i class="dm-pip dm-' + kind + " dm-" + kind + "-" + id + '" aria-hidden="true"></i>' + esc(label) + "</span>";
  }

  function render(run, selectedIds = []) {
    if (!run || !Array.isArray(run.deck)) return "";
    const info = analyse(run);
    const odds = computeOdds(run, selectedIds);
    const { inBlind, cells, totals, present, boss } = info;
    const head = '<tr><td class="dm-corner"></td>' + RANKS.map(rank =>
      '<th scope="col" class="dm-rank' + (rank >= 11 ? " is-face" : "") + '" aria-label="' + esc(rankName(rank)) + '">' + rankLabel(rank) + "</th>").join("") + "</tr>";
    const colTotals = RANKS.map(() => 0);
    let debuffedSuits = [];
    const rows = SUITS.map((suit, rowIndex) => {
      const [id, name, glyph] = suit;
      let total = 0, remaining = 0, debuffedCells = 0, filledCells = 0;
      const tds = RANKS.map((rank, colIndex) => {
        const cell = cells.get(id + rank);
        if (cell) {
          total += cell.total;
          remaining += inBlind ? cell.draw : cell.total;
          colTotals[colIndex] += inBlind ? cell.draw : cell.total;
          filledCells++;
          if (cell.debuffed === cell.total) debuffedCells++;
        }
        return cellMarkup(suit, rank, cell, info, rowIndex === 0 && colIndex === 0);
      }).join("");
      const rowDebuffed = inBlind && Boolean(boss?.suit) && safeDebuffed(run, { suit: id, rank: 2 });
      if (rowDebuffed) debuffedSuits.push(name);
      const red = id === "H" || id === "D" ? " is-red" : "";
      const count = inBlind ? remaining + '<small>/' + total + "</small>" : String(total);
      return '<tr class="dm-row' + red + (rowDebuffed ? " is-debuffed" : "") + '"><th scope="row" class="dm-suit" aria-label="' + esc(name + ": " + (inBlind ? remaining + " of " + total + " remaining" : total + " cards")) + '">' +
        '<span class="dm-suit-glyph" aria-hidden="true">' + glyph + '</span><b class="dm-suit-count">' + count + "</b></th>" + tds + "</tr>";
    }).join("");
    const foot = '<tr class="dm-foot"><th scope="row" class="dm-suit" aria-label="Rank totals"><span class="dm-suit-glyph" aria-hidden="true">Σ</span></th>' +
      colTotals.map((n, i) => '<td class="dm-total' + (n ? "" : " is-empty") + '" aria-label="' + esc(rankName(RANKS[i]) + ": " + n) + '">' + n + "</td>").join("") + "</tr>";

    const summary = inBlind
      ? '<span><b>' + totals.draw + "</b> in draw pile</span><span><b>" + totals.hand + "</b> in hand</span><span><b>" + totals.used + "</b> played or discarded</span>" +
        (totals.river ? "<span><b>1</b> on the Painted River</span>" : "")
      : "<span><b>" + totals.deck + "</b> cards in your deck</span>";
    const bossLine = boss && debuffedSuits.length
      ? '<p class="dm-boss" role="note"><b>' + esc(boss.name) + "</b> debuffs " + esc(debuffedSuits.join(", ")) + ".</p>"
      : boss && [...cells.values()].some(c => c.debuffed)
        ? '<p class="dm-boss" role="note"><b>' + esc(boss.name) + "</b> debuffs the highlighted cards.</p>" : "";
    const stoneLine = totals.stone
      ? '<span class="dm-stone">' + legendItem("enh", "stone", "Stone ×" + totals.stone + (inBlind ? " (" + totals.stoneDraw + " left)" : ""), true) + "</span>" : "";
    const legend = '<div class="dm-legend" aria-label="Legend">' +
      '<span class="dm-legend-group"><em>Enchant</em>' + ENHANCEMENTS.filter(([id]) => id !== "stone").map(([id, label]) => legendItem("enh", id, label, present.enhancement.has(id))).join("") + "</span>" +
      '<span class="dm-legend-group"><em>Edition</em>' + EDITIONS.map(([id, label]) => legendItem("ed", id, label, present.edition.has(id))).join("") + "</span>" +
      '<span class="dm-legend-group"><em>Seal</em>' + SEALS.map(([id, label]) => legendItem("seal", id, label, present.seal.has(id))).join("") + "</span>" +
      '<span class="dm-legend-group dm-legend-notes">' + stoneLine +
        '<span class="dm-key"><b class="dm-badge is-legend">×2</b>copies</span>' +
        '<span class="dm-key"><span class="dm-zero is-legend">0</span>none</span>' +
        (inBlind ? '<span class="dm-key"><span class="dm-dim-swatch" aria-hidden="true"></span>drawn</span>' : "") +
      "</span></div>";
    const inspect = root.CWCardTip?.mobile ? "Tap" : "Hover or focus";
    const defaultRead = inBlind ? "Bright cards are still in your draw pile. " + inspect + " a cell for details." : inspect + " a cell for its enhancements, editions and seals.";
    return '<section class="deck-matrix' + (inBlind ? " is-in-blind" : "") + '" aria-label="Deck matrix">' +
      '<div class="dm-summary">' + summary + "</div>" + bossLine + renderOddsBar(odds) +
      '<div class="dm-scroll"><table class="dm-grid" role="grid" aria-label="Cards by suit and rank"><thead>' + head + "</thead><tbody>" + rows + foot + "</tbody></table></div>" +
      '<p class="dm-readout" role="status" aria-live="polite" data-default="' + esc(defaultRead) + '">' + esc(defaultRead) + "</p>" + legend + "</section>";
  }

  // One delegated set of listeners survives every panel repaint.
  function readout(cell) { return cell?.closest(".deck-matrix")?.querySelector(".dm-readout"); }
  function show(cell) {
    const out = readout(cell);
    if (out) out.textContent = (cell.dataset.tip || "").split("\n").join(" · ");
  }
  function reset(matrix) {
    const out = matrix?.querySelector(".dm-readout");
    if (!out) return;
    const focused = matrix.querySelector(".dm-cell:focus-visible");
    if (focused) show(focused);
    else out.textContent = out.dataset.default || "";
  }
  if (typeof document !== "undefined" && !root.__cwDeckMatrixBound) {
    root.__cwDeckMatrixBound = true;
    document.addEventListener("pointerover", e => {
      if (e.pointerType === "touch") return;
      const cell = e.target.closest?.(".deck-matrix .dm-cell");
      if (cell) show(cell);
    });
    document.addEventListener("pointerout", e => {
      const matrix = e.target.closest?.(".deck-matrix");
      if (matrix && !e.relatedTarget?.closest?.(".deck-matrix .dm-cell")) reset(matrix);
    });
    document.addEventListener("focusin", e => {
      const cell = e.target.closest?.(".deck-matrix .dm-cell");
      if (cell) show(cell);
    });
    document.addEventListener("focusout", e => {
      const matrix = e.target.closest?.(".deck-matrix");
      if (matrix && !e.relatedTarget?.closest?.(".deck-matrix .dm-cell")) reset(matrix);
    });
    function setActiveCell(cell) {
      cell.closest("table").querySelector('td.dm-cell[tabindex="0"]')?.setAttribute("tabindex", "-1");
      cell.tabIndex = 0;
    }
    function inspectCell(cell) {
      setActiveCell(cell);
      root.CWP?.inspect(cell, [], { text: cell.dataset.tip });
    }
    document.addEventListener("click", e => {
      const cell = e.target.closest?.(".deck-matrix .dm-cell");
      if (!cell) return;
      show(cell);
      if (e.pointerType === "touch" || root.CWCardTip?.mobile) inspectCell(cell);
    });
    // Roving focus: arrow keys walk the grid, so the matrix is a single tab stop.
    document.addEventListener("keydown", e => {
      const cell = e.target.closest?.(".deck-matrix .dm-cell");
      if (!cell || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        inspectCell(cell);
        return;
      }
      const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const rows = [...cell.closest("tbody").querySelectorAll(".dm-row")];
      const row = cell.closest(".dm-row");
      const cols = [...row.querySelectorAll(".dm-cell")];
      let x = cols.indexOf(cell), y = rows.indexOf(row);
      if (e.key === "Home") x = 0;
      else if (e.key === "End") x = cols.length - 1;
      else if (keys[e.key]) {
        x = Math.max(0, Math.min(cols.length - 1, x + keys[e.key][0]));
        y = Math.max(0, Math.min(rows.length - 1, y + keys[e.key][1]));
      } else return;
      const next = rows[y].querySelectorAll(".dm-cell")[x];
      if (!next) return;
      e.preventDefault();
      setActiveCell(next);
      next.focus({ preventScroll: false });
    });
  }

  const api = { render, computeOdds, hypergeoAtLeastOne, hypergeoAtLeast };
  root.CWDeckMatrix = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
