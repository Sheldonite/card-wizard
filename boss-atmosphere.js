// Card Wizard — 28 Boss Blind sigils, felt atmospheric themes, entrance banners, and Endless Milestones.
(function (root) {
  'use strict';

  const ARCHETYPES = Object.freeze({
    suit: { accent: '#7bc69f', accentSoft: 'rgba(123, 198, 159, 0.22)' },
    silence: { accent: '#c397ef', accentSoft: 'rgba(195, 151, 239, 0.24)' },
    restriction: { accent: '#e7ba6d', accentSoft: 'rgba(231, 186, 109, 0.23)' },
    drain: { accent: '#79b3e8', accentSoft: 'rgba(121, 179, 232, 0.23)' },
    tax: { accent: '#eb8d79', accentSoft: 'rgba(235, 141, 121, 0.24)' },
    finale: { accent: '#f38aa8', accentSoft: 'rgba(243, 138, 168, 0.28)' }
  });

  // Bespoke theme, tactical tip, and distinct inline SVG motif paths for all 28 Boss Blinds.
  const THEMES = Object.freeze({
    // --- Suit-debuffing bosses (4) ---
    thorn: {
      archetype: 'suit',
      accent: '#63c48d',
      accentSoft: 'rgba(99, 196, 141, 0.24)',
      tip: 'Clubs still complete Straights or Flushes, or pivot to Spades, Hearts, and Diamonds.',
      motif: '<path d="M32 14a7 7 0 1 1 6 10.6c5-2.6 9.8 1.5 7.7 7-1.9 4.9-7.8 5.9-11.5 1.8.8 3.6 2.1 6.3 5.2 8.6H24.6c3.1-2.3 4.4-5 5.2-8.6-3.7 4.1-9.6 3.1-11.5-1.8-2.1-5.5 2.7-9.6 7.7-7A7 7 0 0 1 32 14Z" fill="currentColor" opacity=".88"/><path d="M16 44 48 20M22 18l4 6m16 16 4 6" stroke="#181224" stroke-width="2.6" stroke-linecap="round"/>'
    },
    cinder: {
      archetype: 'suit',
      accent: '#ee7b87',
      accentSoft: 'rgba(238, 123, 135, 0.25)',
      tip: 'Hearts still form hands — avoid Heart-heavy scoring cards or repaint suits with spells.',
      motif: '<path d="M32 49C27.5 43.4 14 33.4 14 23.4c0-7.2 6.8-11 12.6-6.7 2.2 1.6 3.9 3.9 5.4 6.6 1.5-2.7 3.2-5 5.4-6.6 5.8-4.3 12.6-.5 12.6 6.7 0 10-13.5 20-18 25.6Z" fill="currentColor" opacity=".88"/><path d="M32 23c2 4.5-3.2 7.2 0 12.5-4.5-2.2-5.4-7.4 0-12.5Z" fill="#1b1224"/>'
    },
    prism: {
      archetype: 'suit',
      accent: '#f0b367',
      accentSoft: 'rgba(240, 179, 103, 0.24)',
      tip: 'Diamonds lose chips and enchantments — score with black suits or Hearts instead.',
      motif: '<path d="M32 11 49 32 32 53 15 32Z" fill="currentColor" opacity=".85"/><path d="M32 11v42M15 32h34M23.5 21.5 40.5 42.5" stroke="#1a1224" stroke-width="2.2"/>'
    },
    spire: {
      archetype: 'suit',
      accent: '#90a6ee',
      accentSoft: 'rgba(144, 166, 238, 0.25)',
      tip: 'Spades are muted — lean on off-suit ranks, Pair/Full House scoring, or suit spells.',
      motif: '<path d="M32 12c-4.5 7.4-16 14.2-16 23.2 0 7.6 8.3 9.7 13.3 4-.7 4-2.1 6.7-5.5 9.2h16.4c-3.4-2.5-4.8-5.2-5.5-9.2 5 5.7 13.3 3.6 13.3-4C48 26.2 36.5 19.4 32 12Z" fill="currentColor" opacity=".88"/><path d="M32 18v19m-7-7 7-7 7 7" stroke="#181224" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
    },

    // --- Silencing / debuffing bosses (3) ---
    veil: {
      archetype: 'silence',
      accent: '#c797f2',
      accentSoft: 'rgba(199, 151, 242, 0.25)',
      tip: 'Score with Aces and numbered cards, or sell Pale Axolotl / cast Silence Bell to lift The Veil.',
      motif: '<path d="M16 20c5-4 11-5 16-5s11 1 16 5v12c0 10-7.2 17-16 19-8.8-2-16-9-16-19Z" fill="currentColor" opacity=".85"/><path d="M22 28c2.6-2 5.4-2 8 0m4 0c2.6-2 5.4-2 8 0M25 39c4.5 2.5 9.5 2.5 14 0" stroke="#191224" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M18 16 46 46" stroke="#fff3d6" stroke-width="2" stroke-linecap="round" opacity=".75"/>'
    },
    hollow_crown: {
      archetype: 'silence',
      accent: '#b48bf0',
      accentSoft: 'rgba(180, 139, 240, 0.25)',
      tip: 'Drag your weakest or economy Familiar into slot 1 so your main scorers stay active.',
      motif: '<path d="M13 42 17 21l9 9 6-14 6 14 9-9 4 21Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M14 46h36" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="34" r="4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="3 2"/>'
    },
    copper_fog: {
      archetype: 'silence',
      accent: '#d69771',
      accentSoft: 'rgba(214, 151, 113, 0.24)',
      tip: 'Drag unenhanced cards to the first two positions so your Glass or Mult cards score third+.',
      motif: '<path d="M14 27c3-5 10-6 14-2 4-5 13-5 17 0 4 0 7 3 7 7s-3 7-8 7H20c-5 0-8-3-8-7 0-2 1-4 2-5Z" fill="currentColor" opacity=".8"/><path d="M16 44h32M21 49h22" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>'
    },

    // --- Hand / play restriction bosses (5) ---
    mirror: {
      archetype: 'restriction',
      accent: '#9bd8eb',
      accentSoft: 'rgba(155, 216, 235, 0.24)',
      tip: 'Alternate between two reliable hand types (e.g. Flush and Pair) so no hand scores zero.',
      motif: '<rect x="18" y="13" width="28" height="38" rx="14" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="2.8"/><path d="M23 23 39 39M36 18 24 31M32 13v38" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
    },
    lock: {
      archetype: 'restriction',
      accent: '#e8bd6d',
      accentSoft: 'rgba(232, 189, 109, 0.24)',
      tip: 'Always pad Pairs or High Cards with dead kickers to hit exactly 5 played cards.',
      motif: '<path d="M22 28v-6a10 10 0 0 1 20 0v6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><rect x="16" y="28" width="32" height="22" rx="4" fill="currentColor" opacity=".88"/><circle cx="32" cy="37" r="3" fill="#181224"/><path d="M32 39v6" stroke="#181224" stroke-width="2.6" stroke-linecap="round"/>'
    },
    quiet_bell: {
      archetype: 'restriction',
      accent: '#ddb77a',
      accentSoft: 'rgba(221, 183, 122, 0.23)',
      tip: '5-card Straights and Flushes are blocked without Four Fingers — pivot to Pairs, Trips, or Two Pair.',
      motif: '<path d="M32 13c-9 0-14 7-14 16v9l-4 5h36l-4-5v-9c0-9-5-16-14-16Z" fill="currentColor" opacity=".85"/><path d="M27 46a5 5 0 0 0 10 0M16 17l32 30" stroke="#1a1224" stroke-width="2.6" stroke-linecap="round" fill="none"/>'
    },
    paper_door: {
      archetype: 'restriction',
      accent: '#e6c98e',
      accentSoft: 'rgba(230, 201, 142, 0.23)',
      tip: 'Pad High Card or Pair plays with extra kickers to meet the 3-card minimum.',
      motif: '<path d="M16 14h15v36H16Zm17 0h15v36H33Z" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="2.6"/><path d="M26 32h2m8 0h2M16 23h32M16 41h32" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
    },
    echo_chamber: {
      archetype: 'restriction',
      accent: '#8cd0e8',
      accentSoft: 'rgba(140, 208, 232, 0.24)',
      tip: 'Each hand type only pays twice — keep a backup hand ready if your opener falls short.',
      motif: '<circle cx="32" cy="32" r="6" fill="currentColor"/><circle cx="32" cy="32" r="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="10 6"/><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="2.2" opacity=".7"/>'
    },

    // --- Resource / stat draining bosses (6) ---
    famine: {
      archetype: 'drain',
      accent: '#86b5e3',
      accentSoft: 'rgba(134, 181, 227, 0.24)',
      tip: 'With zero discards, use spare hands as mini-discards to dig for your winning combo.',
      motif: '<path d="M15 31h34c-1 11-8 17-17 17s-16-6-17-17Z" fill="currentColor" opacity=".85"/><path d="M20 26c4-3 8 3 12 0s8 3 12 0M24 19l16 0" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    },
    moon: {
      archetype: 'drain',
      accent: '#a9c7f0',
      accentSoft: 'rgba(169, 199, 240, 0.24)',
      tip: 'Fewer held cards tighten Straight/Flush odds — favor resilient Pairs or High Card builds.',
      motif: '<path d="M39 14a18 18 0 1 0 11 31A14 14 0 1 1 39 14Z" fill="currentColor" opacity=".9"/><circle cx="43" cy="23" r="2.2" fill="currentColor"/>'
    },
    inkspout: {
      archetype: 'drain',
      accent: '#7ea2dc',
      accentSoft: 'rgba(126, 162, 220, 0.24)',
      tip: 'Spend your opening hand cycling weak cards, then unleash your best combo on hand 2.',
      motif: '<path d="M32 12c6 10 14 18 14 27a14 14 0 0 1-28 0c0-9 8-17 14-27Z" fill="currentColor" opacity=".88"/><path d="M26 39c1 4 4 6 8 6" stroke="#181224" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    },
    sandglass: {
      archetype: 'drain',
      accent: '#d8b77c',
      accentSoft: 'rgba(216, 183, 124, 0.23)',
      tip: 'Drag your lowest-rank scoring card to the far left so Aces and face cards keep their Chips.',
      motif: '<path d="M19 13h26M19 51h26M22 13c0 11 10 13 10 19s-10 8-10 19M42 13c0 11-10 13-10 19s10 8 10 19" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M26 46h12l-6-7Z" fill="currentColor"/>'
    },
    turnstile: {
      archetype: 'drain',
      accent: '#7db8dc',
      accentSoft: 'rgba(125, 184, 220, 0.24)',
      tip: 'Holding 2 fewer cards makes 5-card combos brittle — prioritize consistent 2–3 card hands.',
      motif: '<circle cx="32" cy="32" r="5" fill="currentColor"/><path d="M32 12v15m0 10v15M12 32h15m10 0h15M24 14l8 5 8-5M24 50l8-5 8 5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    silver_bolt: {
      archetype: 'drain',
      accent: '#9cc8f2',
      accentSoft: 'rgba(156, 200, 242, 0.25)',
      tip: 'With 1 fewer hand, use your discards aggressively to assemble a high-scoring finisher.',
      motif: '<path d="M36 11 17 34h13l-4 19 21-25H34Z" fill="currentColor" opacity=".92"/>'
    },

    // --- Tax / penalty bosses (5) ---
    tollkeeper: {
      archetype: 'tax',
      accent: '#e99d6e',
      accentSoft: 'rgba(233, 157, 110, 0.24)',
      tip: 'Protect your interest threshold by discarding fewer times or playing weak cards instead.',
      motif: '<path d="M32 13v34M17 22h30M24 47h16" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M17 22l-5 12h10Zm30 0-5 12h10Z" fill="currentColor" opacity=".82"/>'
    },
    dust_lantern: {
      archetype: 'tax',
      accent: '#df9c76',
      accentSoft: 'rgba(223, 156, 118, 0.24)',
      tip: 'Chips are shaved to 70% — stack extra +Chips or lean harder on ×Mult scaling.',
      motif: '<path d="M24 14h16l3 6H21Zm-2 6h20v22H22Zm-3 22h26l-4 6H23Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><circle cx="32" cy="31" r="4.5" fill="currentColor"/>'
    },
    twilight_prism: {
      archetype: 'tax',
      accent: '#dc859b',
      accentSoft: 'rgba(220, 133, 155, 0.25)',
      tip: 'Mult is cut to 65% — push Chips and multiplicative ×Mult to break through cleanly.',
      motif: '<path d="M32 13 50 47H14Z" fill="currentColor" opacity=".25" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><path d="M10 34 28 29m8 1 18-7m-18 9 18 4m-18-2 16 11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
    },
    open_circuit: {
      archetype: 'tax',
      accent: '#eb9369',
      accentSoft: 'rgba(235, 147, 105, 0.24)',
      tip: 'Make your first discard count with a full 5-card flush since it costs two discard charges.',
      motif: '<circle cx="17" cy="32" r="5" fill="none" stroke="currentColor" stroke-width="2.8"/><circle cx="47" cy="32" r="5" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M22 32h5l3-8 4 16 3-8h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    sunk_clock: {
      archetype: 'tax',
      accent: '#d99a74',
      accentSoft: 'rgba(217, 154, 116, 0.24)',
      tip: 'Your first two hands lose 30 Chips — play high-base hands or save your burst for hand 3.',
      motif: '<circle cx="32" cy="33" r="17" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M27 12h10M32 12v4M32 23v10l7 4M15 44c5 2 11-2 17 0s12-2 17 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'
    },

    // --- Finale bosses (5) ---
    eclipse: {
      archetype: 'finale',
      accent: '#f58ca8',
      accentSoft: 'rgba(245, 140, 168, 0.28)',
      tip: 'Pure 3× score check — bring your highest ×Mult engine, Glass cards, and Retriggers.',
      motif: '<circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="4 3"/><circle cx="32" cy="32" r="12" fill="currentColor" opacity=".92"/><circle cx="36" cy="30" r="9.5" fill="#171122"/>'
    },
    starwell: {
      archetype: 'finale',
      accent: '#c98ef5',
      accentSoft: 'rgba(201, 142, 245, 0.28)',
      tip: 'Fewer hands against a giant target — sculpt your hand with discards and spend consumables early.',
      motif: '<path d="M32 10 36.5 25.5 52 30 36.5 34.5 32 50 27.5 34.5 12 30 27.5 25.5Z" fill="currentColor" opacity=".88"/><circle cx="32" cy="30" r="4.5" fill="#181224"/><circle cx="32" cy="30" r="20" fill="none" stroke="currentColor" stroke-width="1.8" opacity=".55"/>'
    },
    braided_seal: {
      archetype: 'finale',
      accent: '#f0b873',
      accentSoft: 'rgba(240, 184, 115, 0.27)',
      tip: 'Every hand type scores only once — aim for a one-shot lethal or diversify your play.',
      motif: '<circle cx="32" cy="23" r="10" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="24" cy="38" r="10" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="40" cy="38" r="10" fill="none" stroke="currentColor" stroke-width="2.6"/>'
    },
    candle_eater: {
      archetype: 'finale',
      accent: '#f0828f',
      accentSoft: 'rgba(240, 130, 143, 0.28)',
      tip: 'Drag two passive or low-impact Familiars into slots 1 & 2 so slots 3+ carry the fight.',
      motif: '<rect x="19" y="29" width="9" height="19" rx="2" fill="currentColor" opacity=".85"/><rect x="36" y="29" width="9" height="19" rx="2" fill="currentColor" opacity=".85"/><path d="M23.5 16c3 4 3 8 0 10-3-2-3-6 0-10Zm17 0c3 4 3 8 0 10-3-2-3-6 0-10Z" fill="currentColor"/><path d="M14 23 50 45" stroke="#181224" stroke-width="3" stroke-linecap="round"/>'
    },
    frost_refinery: {
      archetype: 'finale',
      accent: '#82d7f0',
      accentSoft: 'rgba(130, 215, 240, 0.27)',
      tip: 'Card enhancements are frozen — rely on hand levels, editions, seals, and Familiar scaling.',
      motif: '<path d="M32 12v40M15 22l34 20M49 22 15 42M27 16l5 4 5-4M27 48l5-4 5 4M18 28l5-1-1-5M46 36l-5 1 1 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
    }
  });

  const ENDLESS_MILESTONES = Object.freeze([
    Object.freeze({
      ante: 10,
      id: 'astral_wanderer',
      title: 'Astral Wanderer',
      subtitle: 'Beyond the eighth seal — the constellations take notice.',
      accent: '#8cc9ee',
      icon: '✦'
    }),
    Object.freeze({
      ante: 12,
      id: 'eclipse_sovereign',
      title: 'Eclipse Sovereign',
      subtitle: 'Twelve antes conquered beneath a darkened sky.',
      accent: '#c2a1e8',
      icon: '☾'
    }),
    Object.freeze({
      ante: 15,
      id: 'starbreaker',
      title: 'Starbreaker',
      subtitle: 'Your hand shatters the celestial ledger.',
      accent: '#f3c875',
      icon: '✷'
    }),
    Object.freeze({
      ante: 20,
      id: 'archmage_eternal',
      title: 'Archmage Eternal',
      subtitle: 'Twenty antes — legend of the midnight table.',
      accent: '#ff9ab0',
      icon: '♛'
    })
  ]);

  const DEFAULT_MOTIF = '<circle cx="32" cy="32" r="14" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M32 14v36M14 32h36" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function rawTheme(bossId) {
    if (bossId && Object.hasOwn(THEMES, bossId)) return THEMES[bossId];
    return {
      archetype: 'finale',
      accent: ARCHETYPES.finale.accent,
      accentSoft: ARCHETYPES.finale.accentSoft,
      tip: 'Check the Boss Blind rule carefully before playing your hand.',
      motif: DEFAULT_MOTIF
    };
  }

  function sigilSVG(bossId, opts = {}) {
    const theme = rawTheme(bossId);
    const cls = opts.className ? 'cw-boss-sigil ' + esc(opts.className) : 'cw-boss-sigil';
    const sizeAttr = opts.size ? ' width="' + Number(opts.size) + '" height="' + Number(opts.size) + '"' : '';
    return (
      '<svg class="' + cls + '" viewBox="0 0 64 64"' + sizeAttr +
      ' data-boss-sigil="' + esc(bossId || 'unknown') + '"' +
      ' style="--boss-accent:' + esc(theme.accent) + '"' +
      ' role="img" aria-hidden="true">' +
        '<circle class="cw-boss-sigil-bg" cx="32" cy="32" r="29" fill="#1d1629" stroke="currentColor" stroke-width="2.4"/>' +
        '<circle class="cw-boss-sigil-ring" cx="32" cy="32" r="25" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity=".55"/>' +
        '<g class="cw-boss-sigil-motif" color="' + esc(theme.accent) + '">' + theme.motif + '</g>' +
      '</svg>'
    );
  }

  function themeFor(bossId) {
    const t = rawTheme(bossId);
    return {
      id: bossId || 'unknown',
      archetype: t.archetype,
      accent: t.accent,
      accentSoft: t.accentSoft,
      sigil: sigilSVG(bossId),
      tip: t.tip
    };
  }

  // The inlaid medallion stays behind the hand. Reuse the unique engraving on
  // the boss token so the forecast, table and postgame trophy always match.
  function inlay(id) {
    const sand = id === 'sandglass' ?
      '<path d="M25 19h14l-7 10Z" fill="#ffda83"/>' +
      '<path class="boss-trickle" d="M32 27v15" stroke="#ffe6a3" stroke-width="1.7" stroke-dasharray="2 2"/>' : '';
    return '<div class="boss-inlay" aria-hidden="true">' +
      '<svg viewBox="-8 -8 80 95" fill="none">' +
        '<g stroke="currentColor" stroke-width=".75">' +
          '<path d="M-6 0h11l8 8m57-8H59l-8 8M-3 -7v17l8 8m62-25v17l-8 8"/>' +
          '<path d="M4 28Q4 48 32 74Q60 48 60 28M13 51v15m38-15v15M32 58v22"/>' +
          '<circle cx="32" cy="32" r="29"/><circle cx="32" cy="32" r="26" stroke-dasharray="2 4"/>' +
          '<path d="M32 0v8m0 48v6M0 32h8m48 0h8"/>' +
        '</g><path d="M32 72l3 7-3 7-3-7zM13 61l2 5-2 5-2-5zM51 61l2 5-2 5-2-5z" fill="currentColor"/>' +
        rawTheme(id).motif + sand +
      '</svg><i></i><i></i></div>';
  }

  function setInlay(felt, theme) {
    const sky = felt.querySelector?.('.sky');
    if (!sky) return;
    const previous = sky.querySelector('.boss-inlay');
    if (theme && previous?.dataset.engraving === theme.id) return;
    previous?.remove();
    if (theme) {
      sky.insertAdjacentHTML('beforeend', inlay(theme.id));
      sky.lastElementChild.dataset.engraving = theme.id;
    }
  }

  function applyTableTheme(feltEl, blindBoxEl, run) {
    const activeBoss = Boolean(run && run.blind === 2 && run.bossId && !run.bossDisabled);
    const theme = activeBoss ? themeFor(run.bossId) : null;

    if (feltEl) {
      setInlay(feltEl, theme);
      if (feltEl.dataset) {
        const danger = activeBoss && run.phase === 'play' &&
          (run.hands === 1 ? 'last' : run.score >= run.target * .75 ? 'close' : '');
        if (danger) feltEl.dataset.duelPressure = danger;
        else delete feltEl.dataset.duelPressure;
      }
      if (theme) {
        if (feltEl.dataset) {
          feltEl.dataset.bossTheme = theme.archetype;
          feltEl.dataset.bossId = theme.id;
        } else if (typeof feltEl.setAttribute === 'function') {
          feltEl.setAttribute('data-boss-theme', theme.archetype);
          feltEl.setAttribute('data-boss-id', theme.id);
        }
        feltEl.style?.setProperty?.('--boss-accent', theme.accent);
        feltEl.style?.setProperty?.('--boss-accent-soft', theme.accentSoft);
      } else {
        if (feltEl.dataset) {
          delete feltEl.dataset.bossTheme;
          delete feltEl.dataset.bossId;
        } else if (typeof feltEl.removeAttribute === 'function') {
          feltEl.removeAttribute('data-boss-theme');
          feltEl.removeAttribute('data-boss-id');
        }
        feltEl.style?.removeProperty?.('--boss-accent');
        feltEl.style?.removeProperty?.('--boss-accent-soft');
      }
    }

    if (blindBoxEl) {
      const tokenImg = blindBoxEl.querySelector?.('#blind-token');
      let sigilSlot = blindBoxEl.querySelector?.('.cw-boss-token-svg');

      if (theme) {
        if (blindBoxEl.dataset) {
          blindBoxEl.dataset.bossTheme = theme.archetype;
          blindBoxEl.dataset.bossId = theme.id;
        } else if (typeof blindBoxEl.setAttribute === 'function') {
          blindBoxEl.setAttribute('data-boss-theme', theme.archetype);
          blindBoxEl.setAttribute('data-boss-id', theme.id);
        }
        blindBoxEl.style?.setProperty?.('--boss-accent', theme.accent);
        blindBoxEl.style?.setProperty?.('--boss-accent-soft', theme.accentSoft);

        if (tokenImg) {
          tokenImg.hidden = true;
          if (!sigilSlot && typeof document !== 'undefined' && typeof tokenImg.insertAdjacentHTML === 'function') {
            tokenImg.insertAdjacentHTML('afterend', '<span class="cw-boss-token-svg" aria-hidden="true"></span>');
            sigilSlot = blindBoxEl.querySelector?.('.cw-boss-token-svg');
          }
          if (sigilSlot) {
            sigilSlot.hidden = false;
            sigilSlot.innerHTML = theme.sigil;
            sigilSlot.style?.setProperty?.('color', theme.accent);
          }
        }
      } else {
        if (blindBoxEl.dataset) {
          delete blindBoxEl.dataset.bossTheme;
          delete blindBoxEl.dataset.bossId;
        } else if (typeof blindBoxEl.removeAttribute === 'function') {
          blindBoxEl.removeAttribute('data-boss-theme');
          blindBoxEl.removeAttribute('data-boss-id');
        }
        blindBoxEl.style?.removeProperty?.('--boss-accent');
        blindBoxEl.style?.removeProperty?.('--boss-accent-soft');

        if (tokenImg) tokenImg.hidden = false;
        if (sigilSlot) {
          sigilSlot.hidden = true;
          sigilSlot.innerHTML = '';
        }
      }
    }

    return theme;
  }

  function isReducedMotion(opts) {
    if (opts?.reducedMotion) return true;
    if (typeof document !== 'undefined' && document.body?.classList?.contains?.('still')) return true;
    if (typeof root.matchMedia === 'function') {
      try {
        if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
      } catch {
        // Ignore non-browser matchMedia stubs
      }
    }
    return false;
  }

  function showBossBanner(container, bossDef, bossId, opts = {}) {
    if (!container || isReducedMotion(opts)) return null;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;

    const theme = themeFor(bossId);
    const speed = Math.max(0.5, Number(opts.speed) || 1);
    const duration = Math.round((Number(opts.duration) || 1200) / speed);

    container.querySelector?.('.cw-boss-banner')?.remove?.();

    const banner = document.createElement('div');
    banner.className = 'cw-boss-banner';
    banner.dataset.bossTheme = theme.archetype;
    banner.dataset.bossId = theme.id;
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.style.setProperty('--boss-accent', theme.accent);
    banner.style.setProperty('--boss-accent-soft', theme.accentSoft);
    banner.style.setProperty('--banner-ms', duration + 'ms');

    const kicker = opts.kicker || (bossDef?.final ? 'Final Boss Blind' : 'Boss Blind');
    const name = bossDef?.name || String(bossId || 'Boss Blind');
    const rule = bossDef?.description || '';
    banner.innerHTML =
      '<div class="cw-boss-banner-card">' +
        '<div class="cw-boss-banner-sigil" style="color:' + esc(theme.accent) + '">' + theme.sigil + '</div>' +
        '<div class="cw-boss-banner-copy">' +
          '<span class="cw-boss-banner-kicker">' + esc(kicker) + '</span>' +
          '<strong class="cw-boss-banner-title">' + esc(name) + '</strong>' +
          (rule ? '<p class="cw-boss-banner-rule">' + esc(rule) + '</p>' : '') +
        '</div>' +
      '</div>';

    container.append(banner);
    setTimeout(() => {
      if (banner.isConnected) banner.remove();
    }, duration + 80);

    return banner;
  }

  function endlessMilestone(ante) {
    const n = Number(ante);
    if (!Number.isFinite(n)) return null;
    const match = ENDLESS_MILESTONES.find(m => m.ante === n);
    return match ? { ...match } : null;
  }

  function highestEndlessMilestone(ante) {
    const n = Number(ante);
    if (!Number.isFinite(n) || n < ENDLESS_MILESTONES[0].ante) return null;
    let best = null;
    for (const m of ENDLESS_MILESTONES) {
      if (n >= m.ante) best = m;
    }
    return best ? { ...best } : null;
  }

  function showEndlessBanner(container, ante, opts = {}) {
    const milestone = endlessMilestone(ante);
    if (!milestone || !container || isReducedMotion(opts)) return null;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;

    const speed = Math.max(0.5, Number(opts.speed) || 1);
    const duration = Math.round((Number(opts.duration) || 1800) / speed);

    container.querySelector?.('.cw-endless-banner')?.remove?.();

    const banner = document.createElement('div');
    banner.className = 'cw-boss-banner cw-endless-banner';
    banner.dataset.milestone = milestone.id;
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.style.setProperty('--boss-accent', milestone.accent);
    banner.style.setProperty('--banner-ms', duration + 'ms');

    banner.innerHTML =
      '<div class="cw-boss-banner-card cw-endless-banner-card">' +
        '<span class="cw-endless-crest" aria-hidden="true">' + esc(milestone.icon) + '</span>' +
        '<div class="cw-boss-banner-copy">' +
          '<span class="cw-boss-banner-kicker">Endless Milestone · Ante ' + milestone.ante + '</span>' +
          '<strong class="cw-boss-banner-title">' + esc(milestone.title) + '</strong>' +
          '<p class="cw-boss-banner-rule">' + esc(milestone.subtitle) + '</p>' +
        '</div>' +
      '</div>';

    container.append(banner);
    setTimeout(() => {
      if (banner.isConnected) banner.remove();
    }, duration + 80);

    return banner;
  }

  function renderBossSigilBadge(bossId, bossDef) {
    const theme = themeFor(bossId);
    const tipAttr = theme.tip ? ' title="' + esc(theme.tip) + '"' : '';
    return (
      '<span class="cw-boss-sigil-badge" data-boss-theme="' + esc(theme.archetype) + '"' +
      ' style="--boss-accent:' + esc(theme.accent) + ';color:' + esc(theme.accent) + '"' + tipAttr + '>' +
        theme.sigil +
        (bossDef?.name ? '<span class="visually-hidden">' + esc(bossDef.name) + '</span>' : '') +
      '</span>'
    );
  }

  const api = {
    THEMES,
    ENDLESS_MILESTONES,
    sigilSVG,
    themeFor,
    applyTableTheme,
    showBossBanner,
    endlessMilestone,
    highestEndlessMilestone,
    showEndlessBanner,
    renderBossSigilBadge
  };

  root.CWBossAtmosphere = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
