// Card Wizard — Familiar playtests, "Wizard's Trials" Arcane Puzzles, and Any-Familiar Sandbox.
(function (root) {
  'use strict';

  const deals = {
    // A small, optional first deal. Keep it separate from puzzle records.
    first_pair: {
      category: 'lesson',
      title: 'The Two Kings',
      featured: 'window_basilisk',
      hands: 1,
      discards: 1,
      target: 700,
      familiars: ['coven', 'window_basilisk'],
      hand: ['KC', '10S', '9D', '8H', '6C', '5D', '4H', '2D'],
      nextCard: 'KH',
      hint: 'Select the 2♦ and press Discard. Keep the King.',
      done: 'Each King added 30 extra Chips. The Coven added 3 Mult for each of your two Familiars.'
    },
    // --- Basics (original 4 familiar spotlights, kept intact for backward compatibility) ---
    royal_reader: {
      category: 'basics',
      title: 'Royal Reader',
      featured: 'royal_reader',
      hand: ['JS', 'JH', 'QS', 'QD', '3C', '5H', '8D', '9C'],
      hint: 'Play the Jacks and hold both Queens.',
      done: 'Compare the same Pair while holding one Queen.'
    },
    wayfinder: {
      category: 'basics',
      title: 'Wayfinder',
      featured: 'wayfinder',
      hand: ['3C', '5D', '7S', '8H', '10C', '2H', 'QD', 'KC'],
      hint: 'Play 3, 5, 7, 8 and 10.',
      done: 'Wayfinder scored the five cards as a Straight.'
    },
    dustfin: {
      category: 'basics',
      title: 'Dustfin',
      featured: 'dustfin',
      hand: ['4H', '4C', '3S', '8D', '6H', '9D', 'QC', 'KH'],
      hint: 'Play the pair of 4s. Watch both cards score again.',
      done: 'Dustfin repeated the low scoring cards.'
    },
    fox_in_ink: {
      category: 'basics',
      title: 'Fox in Ink',
      featured: 'fox_in_ink',
      hand: ['QS', '2C', '5H', '7D', '9S', '10D', 'JC', 'AH'],
      hint: 'Play any hand and watch the Mult roll.',
      done: 'Play another hand to roll again.'
    },

    // --- "Wizard's Trials" Arcane Puzzles (11 curated 1-hand lethal puzzles) ---
    order_matters: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Apprentice',
      title: 'Order of Operations',
      featured: 'wisp_weaver',
      hands: 1,
      discards: 0,
      target: 800,
      familiars: ['wisp_weaver', 'merlin', 'twin_lights'],
      hand: ['KS', 'KH', '9D', '7C', '5S', '4H', '3D', '2C'],
      hint: 'Familiars resolve from left to right. Drag additive +Mult left of ×Mult before playing the Pair.',
      solutionNote: 'Move Wisp Weaver (×2 Mult) to the rightmost slot after Merlin (+4) and Twin Lights (+8), then play the Pair of Kings for 30 × 28 = 840.',
      done: 'Additive +Mult before ×Mult turned 480 into 840!'
    },
    blueprint_baron: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Adept',
      title: 'The Held Court',
      featured: 'mirror_grebe',
      hands: 1,
      discards: 0,
      target: 4000,
      familiars: ['paper_king', 'night_scintilla', 'mirror_grebe'],
      hand: ['KS', 'KH', 'KD', 'KC', 'AS', '8C', '5D', '3H'],
      hint: 'Paper King rewards Kings left in hand, not played. Put Mirror Grebe to work on Paper King.',
      solutionNote: 'Drag Mirror Grebe to slot 1 (left of Paper King) and play a single non-King High Card (such as A♠) to hold all four Kings for 16 triggers of ×1.5 Mult (10,509 chips).',
      done: 'Mirror Grebe + Paper King + Night Scintilla multiplied all four held Kings!'
    },
    chad_photo: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Adept',
      title: 'First Impression',
      featured: 'porcelain_wyrm',
      hands: 1,
      discards: 0,
      target: 2200,
      familiars: ['porcelain_wyrm', 'crown_glass'],
      hand: ['4S', '6S', '8S', '10S', 'KS', '2H', '5D', '7C'],
      hint: 'Porcelain Wyrm repeats your leftmost scoring card twice. Which Spade should lead the Flush?',
      solutionNote: 'Drag K♠ to the leftmost position ahead of 4♠–10♠ so Porcelain Wyrm retriggers Crown Glass three times (×8 Mult) on the Spade Flush for 2,976 chips.',
      done: 'Leading with K♠ triggered Crown Glass three times for ×8 Mult!'
    },
    glass_steel_echo: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Adept',
      title: 'Glass & Steel Echo',
      featured: 'vesper',
      hands: 1,
      discards: 0,
      target: 4800,
      familiars: ['vesper'],
      hand: ['AS', 'AH', 'KS', 'KH', 'QD', '9C', '6D', '3C'],
      upgrades: {
        AS: { enhancement: 'glass', seal: 'red' },
        KS: { enhancement: 'steel' },
        KH: { enhancement: 'steel' },
        QD: { enhancement: 'steel' },
        '9C': { enhancement: 'steel' }
      },
      hint: 'Vesper retriggers every scoring card on your final hand — resist playing your Steel Kings.',
      solutionNote: 'Play only the Pair of Aces (A♠ Glass Red Seal + A♥) while keeping all four Steel cards held in hand for 65 × 81 = 5,265 chips.',
      done: 'Holding all four Steel cards multiplied the triple-triggered Glass Ace to lethal!'
    },
    four_finger_shortcut: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Adept',
      title: 'Gapped Constellation',
      featured: 'lattice_toad',
      hands: 1,
      discards: 0,
      target: 1120,
      familiars: ['lattice_toad', 'wayfinder'],
      hand: ['6H', '8H', '10H', 'QH', 'AS', '2C', '2D', '2S'],
      hint: 'Four Hearts make a Flush and gapped ranks make a Straight — can a fifth off-suit card still score?',
      solutionNote: 'Play 6♥, 8♥, 10♥, Q♥ together with A♠: Four Fingers forms the Heart Flush while Wayfinder stretches 6-8-10-Q-A into a 5-card Straight Flush for 145 × 8 = 1,160 chips.',
      done: 'Four Fingers and Wayfinder fused an off-suit Ace into a 5-card Straight Flush!'
    },
    hollow_crown_dodge: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Adept',
      title: 'Sacrifice to the Crown',
      featured: 'ebon_sundial',
      bossId: 'hollow_crown',
      hands: 1,
      discards: 0,
      target: 2000,
      familiars: ['ebon_sundial', 'merlin'],
      hand: ['QS', 'QH', 'QD', 'QC', '9S', '7D', '5C', '3H'],
      hint: 'The Hollow Crown silences whoever stands in slot 1. You can drag Familiars even mid-blind.',
      solutionNote: 'Drag Merlin into slot 1 to absorb The Hollow Crown\'s silence so Ebon Sundial activates (×4 Mult) on Four Queens for 100 × 28 = 2,800 chips.',
      done: 'Merlin took the silence so Ebon Sundial could unleash ×4 Mult!'
    },
    luchador_ward: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Apprentice',
      title: 'Break the Veil',
      featured: 'pale_axolotl',
      bossId: 'veil',
      ante: 2,
      hands: 1,
      discards: 0,
      target: 1600,
      familiars: ['pale_axolotl', 'linen_sprite'],
      hand: ['KS', 'KH', 'KD', 'QS', 'QH', '2C', '4D', '7S'],
      hint: 'The Veil debuffs every face card. Click Pale Axolotl to see how it can dispel a Boss Blind.',
      solutionNote: 'Sell Pale Axolotl during play to dispel The Veil, then play the Full House of Kings over Queens so Linen Sprite scores all five face cards for 90 × 29 = 2,610 chips.',
      done: 'Selling Pale Axolotl lifted The Veil and restored your royal Full House!'
    },
    blackboard_clear: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Adept',
      title: 'Ink the Ledger',
      featured: 'hush_raven',
      hands: 1,
      discards: 0,
      target: 450,
      familiars: ['merlin', 'hush_raven'],
      hand: ['AH', 'AD', 'KH', 'JS', '10C', '8S', '5C', '3S'],
      hint: 'Hush Raven grants ×3 Mult only when every card remaining in hand is a Spade or Club.',
      solutionNote: 'Play the Pair of Aces (A♥, A♦) WITH K♥ as an extra card so every red card leaves your hand, activating Hush Raven (×3 Mult) for 32 × 18 = 576 chips.',
      done: 'Purging K♥ as a kicker left pure Spades and Clubs in hand for ×3 Mult!'
    },
    spell_craft_lethal: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Archmage',
      title: 'Alchemist\'s Precision',
      featured: 'porcelain_wyrm',
      hands: 1,
      discards: 0,
      target: 1500,
      familiars: ['porcelain_wyrm', 'night_scintilla'],
      spells: ['glasswork', 'iron_skin'],
      hand: ['AS', 'AH', 'KD', 'QC', '9S', '7D', '5C', '3H'],
      hint: 'Cast both spells before playing: pair Glass with Porcelain Wyrm\'s first card, and Steel with Night Scintilla.',
      solutionNote: 'Cast Glasswork on A♠ (the leftmost scoring card, retriggered twice by Porcelain Wyrm for ×8) and Iron Skin on a held card such as K♦ (retriggered by Night Scintilla for ×2.25), then play the Pair of Aces for 54 × 36 = 1,944 chips.',
      done: 'Perfect spell placement combined ×8 Glass retriggers with ×2.25 held Steel!'
    },
    raised_fist_order: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Apprentice',
      title: 'Heavy Hand',
      featured: 'ivory_mite',
      hands: 1,
      discards: 0,
      target: 1000,
      familiars: ['ivory_mite', 'night_scintilla'],
      hand: ['AS', 'AH', '2C', '3D', '4S', '10H', 'JC', 'QD'],
      hint: 'Ivory Mite doubles your LOWEST held card into Mult — clear out the low ranks when you play.',
      solutionNote: 'Play the Pair of Aces along with 2♣, 3♦, and 4♠ as kickers so 10♥ becomes your lowest held card, triggering Ivory Mite twice with Night Scintilla (+40 Mult) for 32 × 42 = 1,344 chips.',
      done: 'Dumping 2, 3, and 4 turned 10♥ into +40 Mult from Ivory Mite + Night Scintilla!'
    },
    tri_retrigger_finale: {
      category: 'puzzle',
      puzzle: true,
      difficulty: 'Archmage',
      title: 'Eclipse Encore',
      featured: 'aurelia_of_the_eclipse',
      hands: 1,
      discards: 0,
      target: 100000000,
      familiars: ['aurelia_of_the_eclipse', 'vesper_s_twin', 'mirror_grebe'],
      hand: ['KS', 'KH', 'KD', 'QS', 'QH', 'AC', '10D', '9S'],
      hint: 'Balance multipliers against retriggers: 2 scoring ×2 effects across 2 passes beats 1 across 3.',
      solutionNote: 'Drag Mirror Grebe to slot 1 so it copies Aurelia of the Eclipse (Triboulet) while Vesper\'s Twin retriggers all five Kings and Queens — 20 triggers of ×2 Mult unleash 587,202,560 chips!',
      done: 'Mirror Grebe copying Aurelia shattered 587 million chips in a single hand!'
    }
  };

  const ranks = { A: 14, K: 13, Q: 12, J: 11 };

  function pickHandCards(s, faceCodes, upgrades) {
    const picked = [];
    for (const face of faceCodes) {
      const rankKey = face.slice(0, -1);
      const suit = face.slice(-1);
      const rank = ranks[rankKey] || Number(rankKey);
      const card = s.deck.find(c => c.suit === suit && c.rank === rank && !picked.includes(c));
      if (!card) continue;
      if (upgrades?.[face]) Object.assign(card, upgrades[face]);
      picked.push(card);
    }
    return picked;
  }

  function start(id) {
    if (typeof id === 'string' && id.startsWith('sandbox:')) {
      return startSandbox(id.slice('sandbox:'.length));
    }
    const deal = deals[id];
    if (!deal) return null;
    const s = root.CW.newRun('FAMILIAR-' + id);
    s.familiars = deal.familiars ? [...deal.familiars] : [id, ...(deal.partners || [])];
    s.consumables = [...(deal.spells || [])];
    if (deal.ante) s.ante = deal.ante;
    if (deal.levels) Object.assign(s.levels, deal.levels);
    if (deal.bossId) {
      s.blind = 2;
      s.bossId = deal.bossId;
    }
    root.CW.startBlind(s);
    if (deal.hands != null) s.hands = deal.hands;
    if (deal.discards != null) s.discards = deal.discards;
    if (deal.target != null) s.target = deal.target;
    if (deal.money != null) s.money = deal.money;
    const shuffled = [...s.draw, ...s.hand];
    s.hand = pickHandCards(s, deal.hand, deal.upgrades);
    // Keep the rest of the seeded draw, including cards from the original deal.
    s.draw = shuffled.filter(c => !s.hand.includes(c));
    if (deal.nextCard) {
      const [next] = pickHandCards(s, [deal.nextCard]);
      const index = s.draw.indexOf(next);
      if (index >= 0) s.draw.push(...s.draw.splice(index, 1));
    }
    s.cardOrderMode = 'manual';
    s.playtest = id;
    return s;
  }

  // Curated sandbox helpers so every one of the 150 familiars can proc meaningfully on turn 1.
  const SANDBOX_PARTNERS = {
    mirror_grebe: ['merlin'],
    second_shadow: ['merlin'],
    many_minds: ['copper_plover'],
    ash_ledger: ['pearl_pigeon'],
    needle_crow: ['pearl_pigeon'],
    milkglass_fawn: ['merlin']
  };

  const SANDBOX_BOSS = {
    pale_axolotl: 'veil',
    saffron_keeper_of_doors: 'veil',
    gull_in_chains: 'lock'
  };

  const SANDBOX_HAND_OVERRIDES = {
    silt_phoenix: ['6S', 'AS', 'KH', 'QD', '10C', '8H', '4D', '2S'],
    glimmer_orca: ['8S', '8H', '8D', 'KS', 'QH', '10C', '5D', '2S'],
    chalk_beetle: ['2S', '2H', '2D', 'AS', 'KH', 'QC', '9S', '5C'],
    dusk_undertaker: ['JS', 'JH', 'JD', 'AS', 'KS', 'QH', '8C', '4D'],
    aurelia_of_the_eclipse: ['KS', 'KH', 'QS', 'QH', 'AS', '10S', '8C', '4D'],
    paper_king: ['KS', 'KH', 'KD', 'AS', '10S', '8C', '5D', '2H'],
    royal_reader: ['QS', 'QH', 'QD', 'JS', 'JH', '8C', '5D', '2H'],
    wayfinder: ['3C', '5D', '7S', '8H', '10C', '2H', 'QD', 'KC'],
    dustfin: ['4H', '4C', '3S', '5D', '2H', '9D', 'QC', 'KH'],
    tin_echo: ['10S', '10H', '4C', '4D', 'AS', 'KH', '7S', '2C']
  };

  const SANDBOX_ENHANCEMENTS = {
    iron_dormouse: { enhancement: 'steel', count: 3 },
    rook_of_glass: { enhancement: 'glass', count: 2 },
    amber_magpie: { enhancement: 'gold', count: 2 },
    clover_adder: { enhancement: 'lucky', count: 2 },
    quarry_gull: { enhancement: 'stone', count: 2 },
    briar_lamprey: { enhancement: 'bonus', count: 3 }
  };

  const SANDBOX_SPELL_FAMILIARS = new Set([
    'ivy_telescope',
    'oracle_in_amber',
    'nacre_sea_of_stars'
  ]);

  function startSandbox(familiarId) {
    const cw = root.CW;
    if (!cw || typeof familiarId !== 'string' || !familiarId.trim()) return null;
    const def = cw.item(familiarId);
    if (!def || def.kind !== 'familiar') return null;

    const baseId = def.baseId || def.id;
    const s = cw.newRun('SANDBOX-' + baseId);
    const partners = SANDBOX_PARTNERS[baseId] || [];
    s.familiars = baseId === 'second_shadow'
      ? [...partners, baseId]
      : [baseId, ...partners];
    s.money = baseId === 'brass_lantern' ? 4 : 25;
    s.consumables = SANDBOX_SPELL_FAMILIARS.has(baseId)
      ? ['star_twins', 'blue_ink']
      : ['blue_ink'];

    if (baseId === 'milkglass_fawn') {
      s.jokerMemory[baseId] = { rounds: 2 };
    }
    if (baseId === 'citrine_spider') {
      for (let i = 0; i < 16 && i < s.deck.length; i++) {
        s.deck[i].enhancement = 'bonus';
      }
    }

    if (SANDBOX_BOSS[baseId]) {
      s.blind = 2;
      s.bossId = SANDBOX_BOSS[baseId];
    }

    cw.startBlind(s);

    const desiredHand = SANDBOX_HAND_OVERRIDES[baseId];
    if (desiredHand) {
      const targetSize = Math.min(desiredHand.length, Math.max(1, s.hand.length));
      const pool = [...s.draw, ...s.hand];
      const chosen = pickHandCards(s, desiredHand.slice(0, targetSize));
      if (chosen.length) {
        s.hand = chosen;
        s.draw = pool.filter(c => !s.hand.includes(c));
      }
    }

    const enhSpec = SANDBOX_ENHANCEMENTS[baseId];
    if (enhSpec) {
      for (let i = 0; i < enhSpec.count && i < s.hand.length; i++) {
        s.hand[i].enhancement = enhSpec.enhancement;
      }
    }

    if (baseId !== 'satchel_mouse') s.hands = Math.max(4, s.hands);
    s.target = 600;
    s.cardOrderMode = 'manual';
    s.playtest = 'sandbox:' + baseId;
    s.playtestFamiliar = baseId;
    return s;
  }

  function getDeal(playtestKey) {
    if (!playtestKey || typeof playtestKey !== 'string') return null;
    if (deals[playtestKey]) return { id: playtestKey, ...deals[playtestKey] };
    if (playtestKey.startsWith('sandbox:')) {
      const fid = playtestKey.slice('sandbox:'.length);
      const def = root.CW?.item?.(fid);
      const name = def?.name || fid;
      return {
        id: playtestKey,
        category: 'sandbox',
        sandbox: true,
        familiarId: fid,
        featured: fid,
        title: name + ' Sandbox',
        hint: def?.description || 'Experiment freely with ' + name + '. Your campaign stays saved.',
        done: 'Sandbox complete. Retry to test another line or return to Collection.'
      };
    }
    return null;
  }

  const basics = Object.entries(deals)
    .filter(([, d]) => d.category === 'basics')
    .map(([id, d]) => ({ id, ...d }));

  const puzzles = Object.entries(deals)
    .filter(([, d]) => d.category === 'puzzle')
    .map(([id, d]) => ({ id, ...d }));

  const api = { deals, basics, puzzles, start, startSandbox, getDeal };
  root.CWPlaytest = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
