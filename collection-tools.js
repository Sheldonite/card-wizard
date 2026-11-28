// Card Wizard — Collection search, rarity & covenant filters, and Familiar Sandbox launch helpers.
(function (root) {
  'use strict';

  const RARITIES = Object.freeze(['all', 'Common', 'Uncommon', 'Rare', 'Legendary']);

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function normalizeText(value) {
    return String(value ?? '').trim().toLowerCase();
  }

  function resolveGrimoire(opts) {
    if (opts && 'grimoire' in opts) return opts.grimoire || null;
    return root.CWGrimoire || null;
  }

  function filterEntries(entries, query = '', opts = {}) {
    if (!Array.isArray(entries)) return [];
    const {
      tabKey = '',
      filter = 'all',
      rarity = 'all',
      covenant = 'all'
    } = opts || {};

    const familiarTab = tabKey === 'familiars';
    const grimoire = resolveGrimoire(opts);
    const needle = normalizeText(query);
    const rarityWanted = normalizeText(rarity);
    const covenantWanted = normalizeText(covenant);

    return entries.filter(entry => {
      if (!entry) return false;

      // 1. Discovery / lock tab filter (matches panels.js collectionView semantics).
      if (filter === 'locked' && !entry.locked) return false;
      if (filter === 'known' && !entry.discovered) return false;
      if (filter === 'unknown' && (entry.discovered || (familiarTab && entry.locked))) return false;

      // 2. Rarity chip filter (applies when set to a specific rarity).
      if (rarityWanted && rarityWanted !== 'all') {
        if (normalizeText(entry.rarity) !== rarityWanted) return false;
      }

      // 3. Covenant filter (applies on familiars tab or whenever a covenant filter is active & grimoire available).
      if (covenantWanted && covenantWanted !== 'all' && grimoire?.covenantOf) {
        const cov = grimoire.covenantOf(entry.id || entry);
        if (covenantWanted === 'none') {
          if (cov) return false;
        } else if (!cov || normalizeText(cov.id) !== covenantWanted) {
          return false;
        }
      }

      // 4. Case-insensitive substring search across name, description, rarity (and covenant name if present).
      if (needle) {
        const covName = (familiarTab || entry.kind === 'familiar') && grimoire?.covenantOf
          ? (grimoire.covenantOf(entry.id || entry)?.name || '')
          : '';
        const haystack = [
          entry.name,
          entry.description,
          entry.rarity,
          entry.unlockHint,
          covName
        ].filter(Boolean).join(' ').toLowerCase();
        if (!haystack.includes(needle)) return false;
      }

      return true;
    });
  }

  function renderToolbar(state = {}) {
    const {
      tabKey = '',
      query = '',
      rarity = 'all',
      covenant = 'all',
      totalCount = null,
      matchCount = null
    } = state || {};

    const grimoire = resolveGrimoire(state);
    const familiarTab = tabKey === 'familiars';
    const activeRarity = rarity || 'all';
    const activeCovenant = covenant || 'all';
    const hasQuery = String(query || '').trim().length > 0;

    const searchHtml =
      '<div class="cw-collection-search-wrap">' +
        '<label class="visually-hidden" for="cw-collection-search">Search collection</label>' +
        '<input id="cw-collection-search" class="cw-collection-search" type="search"' +
        ' placeholder="Search by name, effect, or rarity…"' +
        ' value="' + esc(query) + '"' +
        ' autocomplete="off" autocapitalize="off" spellcheck="false">' +
        (hasQuery
          ? '<button type="button" class="cw-collection-clear" data-cw="collection-clear-search" aria-label="Clear search">&times;</button>'
          : '') +
      '</div>';

    let rarityHtml = '';
    if (familiarTab) {
      const chips = RARITIES.map(value => {
        const label = value === 'all' ? 'All rarities' : value;
        const pressed = normalizeText(activeRarity) === normalizeText(value);
        const tierAttr = value === 'all' ? '' : ' data-rarity="' + esc(value) + '"';
        return (
          '<button type="button" class="cw-filter-chip" data-cw="collection-rarity"' +
          ' data-value="' + esc(value) + '"' + tierAttr +
          ' aria-pressed="' + String(pressed) + '">' +
            esc(label) +
          '</button>'
        );
      }).join('');
      rarityHtml = '<div class="cw-collection-chips" role="group" aria-label="Filter by rarity">' + chips + '</div>';
    }

    let covenantHtml = '';
    if (familiarTab && grimoire?.COVENANTS) {
      const covenants = Object.values(grimoire.COVENANTS);
      const covChips = [
        '<button type="button" class="cw-filter-chip cw-covenant-chip" data-cw="collection-covenant"' +
        ' data-value="all" aria-pressed="' + String(normalizeText(activeCovenant) === 'all') + '">All covenants</button>',
        ...covenants.map(cov => {
          const pressed = normalizeText(activeCovenant) === normalizeText(cov.id);
          return (
            '<button type="button" class="cw-filter-chip cw-covenant-chip" data-cw="collection-covenant"' +
            ' data-value="' + esc(cov.id) + '" aria-pressed="' + String(pressed) + '"' +
            ' style="--covenant-color:' + esc(cov.color) + '" title="' + esc(cov.name + ' · ' + cov.perk) + '">' +
              '<i aria-hidden="true">' + esc(cov.icon) + '</i>' +
              '<span>' + esc(cov.name) + '</span>' +
            '</button>'
          );
        }),
        '<button type="button" class="cw-filter-chip cw-covenant-chip" data-cw="collection-covenant"' +
        ' data-value="none" aria-pressed="' + String(normalizeText(activeCovenant) === 'none') + '">Unaffiliated</button>'
      ].join('');
      covenantHtml = '<div class="cw-collection-chips cw-collection-covenants" role="group" aria-label="Filter by covenant">' + covChips + '</div>';
    }

    const filtered = hasQuery || normalizeText(activeRarity) !== 'all' || normalizeText(activeCovenant) !== 'all';
    const countHtml = filtered && Number.isFinite(matchCount) && Number.isFinite(totalCount)
      ? '<span class="cw-collection-count" aria-live="polite">Showing ' + matchCount + ' of ' + totalCount + '</span>'
      : '';

    return (
      '<section class="cw-collection-toolbar" aria-label="Collection search and filters">' +
        '<div class="cw-collection-search-row">' + searchHtml + countHtml + '</div>' +
        rarityHtml +
        covenantHtml +
      '</section>'
    );
  }

  function sandboxButton(entry) {
    if (!entry || !entry.id) return '';
    if (entry.kind && entry.kind !== 'familiar') return '';
    if (!entry.discovered || entry.locked) return '';
    return (
      '<button type="button" class="cw-sandbox-btn" data-cw="sandbox-familiar"' +
      ' data-value="' + esc(entry.id) + '"' +
      ' aria-label="Test ' + esc(entry.name || entry.id) + ' in sandbox"' +
      ' title="Test ' + esc(entry.name || entry.id) + ' in a practice deal">Test</button>'
    );
  }

  function covenantPill(entry, grimoire = root.CWGrimoire) {
    if (!entry || !entry.discovered || entry.locked || !grimoire?.covenantOf) return '';
    const cov = grimoire.covenantOf(entry.id);
    if (!cov) return '';
    return (
      '<span class="cw-collection-covenant-pill" style="--covenant-color:' + esc(cov.color) + '"' +
      ' title="' + esc(cov.name + ' · ' + cov.perk) + '">' +
        '<i aria-hidden="true">' + esc(cov.icon) + '</i>' +
        esc(cov.name) +
      '</span>'
    );
  }

  const api = {
    RARITIES,
    filterEntries,
    renderToolbar,
    sandboxButton,
    covenantPill
  };

  root.CWCollectionTools = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
