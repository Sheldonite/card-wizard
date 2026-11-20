(function (root) {
  "use strict";

  // Poker order, high to low, so the matrix reads like a rank ladder.
  const SUITS = [["S", "Spades", "♠"], ["H", "Hearts", "♥"], ["C", "Clubs", "♣"], ["D", "Diamonds", "♦"]];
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

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  const rankLabel = rank => RANK_LABEL[rank] || String(rank);
  const rankName = rank => RANK_NAME[rank] || String(rank);
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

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

  function analyse(run) {
    const deck = Array.isArray(run.deck) ? run.deck : [];
    const inBlind = run.phase === "play";
    const draw = new Set((run.draw || []).map(c => c.id));
    const hand = new Set((run.hand || []).map(c => c.id));
    const cells = new Map();
    const totals = { deck: deck.length, draw: 0, hand: 0, used: 0, stone: 0, stoneDraw: 0 };
    const present = { enhancement: new Set(), edition: new Set(), seal: new Set() };
    for (const card of deck) {
      const status = !inBlind || draw.has(card.id) ? "draw" : hand.has(card.id) ? "hand" : "used";
      if (inBlind) totals[status === "draw" ? "draw" : status === "hand" ? "hand" : "used"]++;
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
        cell = { total: 0, draw: 0, hand: 0, used: 0, enhancement: {}, edition: {}, seal: {}, debuffed: 0 };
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
      '" data-tip="' + esc(tip) + '" title="' + esc(tip) + '" aria-label="' + esc(label) + '"';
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

  function render(run) {
    if (!run || !Array.isArray(run.deck)) return "";
    const info = analyse(run);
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
      ? '<span><b>' + totals.draw + "</b> in draw pile</span><span><b>" + totals.hand + "</b> in hand</span><span><b>" + totals.used + "</b> played or discarded</span>"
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
    const defaultRead = inBlind ? "Bright cards are still in your draw pile. Hover or focus a cell for details." : "Hover or focus a cell for its enhancements, editions and seals.";
    return '<section class="deck-matrix' + (inBlind ? " is-in-blind" : "") + '" aria-label="Deck matrix">' +
      '<div class="dm-summary">' + summary + "</div>" + bossLine +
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
    // Tapping a cell on touch screens fills the readout line below the grid.
    document.addEventListener("click", e => {
      const cell = e.target.closest?.(".deck-matrix .dm-cell");
      if (cell) show(cell);
    });
    // Roving focus: arrow keys walk the grid, so the matrix is a single tab stop.
    document.addEventListener("keydown", e => {
      const cell = e.target.closest?.(".deck-matrix .dm-cell");
      if (!cell || e.altKey || e.ctrlKey || e.metaKey) return;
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
      cell.closest("table").querySelectorAll('.dm-cell[tabindex="0"]').forEach(el => { el.tabIndex = -1; });
      next.tabIndex = 0;
      next.focus({ preventScroll: false });
    });
  }

  const api = { render };
  root.CWDeckMatrix = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
