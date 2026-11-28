const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const CW = require('../engine.js');
const CWGrimoire = require('../grimoire.js');
const CWPlaytest = require('../playtest.js');
const CWTacticalHud = require('../tactical-hud.js');
const CWPackStages = require('../pack-stages.js');
const CWBossAtmosphere = require('../boss-atmosphere.js');
const CWCollectionTools = require('../collection-tools.js');

test('index.html loads all new CSS and JS modules in correct dependency order', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const cssFiles = [
    'constellation-pack.css',
    'constellation-art.css',
    'pack-stages.css',
    'tactical-hud.css',
    'boss-atmosphere.css',
    'collection-tools.css'
  ];
  let prevCssIdx = -1;
  for (const file of cssFiles) {
    const idx = html.indexOf(`href="${file}"`);
    assert.ok(idx > prevCssIdx, `Expected ${file} loaded after previous stylesheet`);
    prevCssIdx = idx;
  }

  const jsFiles = [
    'grimoire.js',
    'engine.js',
    'playtest.js',
    'progression.js',
    'pack-stages.js',
    'tactical-hud.js',
    'boss-atmosphere.js',
    'collection-tools.js',
    'panels.js',
    'table.js'
  ];
  let prevJsIdx = -1;
  for (const file of jsFiles) {
    const idx = html.indexOf(`src="${file}"`);
    assert.ok(idx > prevJsIdx, `Expected ${file} loaded after previous script`);
    prevJsIdx = idx;
  }

  assert.ok(html.includes('data-action="ledger"'), 'index.html should expose Last Hand Ledger trigger button');
});

test('all client scripts parse cleanly as valid JavaScript', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.length >= 25);
  for (const file of scripts) {
    const src = fs.readFileSync(path.join(rootDir, file), 'utf8');
    assert.doesNotThrow(() => new vm.Script(src, { filename: file }), `${file} must parse cleanly`);
  }
});

test('engine.js wires Grimoire Mode 2.0 Tier 2 hooks (scoreXmult, interestCap, onSpellCast) and stays no-op in Classic', () => {
  // 1. Night Owls Tier 2 (4 distinct Night Owls -> +25 Chips AND x1.5 Mult)
  const grim = CW.newRun('GRIM-T2-ENGINE', 'arcane', { grimoireMode: true });
  grim.familiars = ['night_owl', 'horizon_owl', 'memorist_owlet', 'opal_owl'];
  CW.startBlind(grim);
  const card = grim.hand[0];
  const res = CW.play(grim, [card.id]);
  assert.ok(res.steps.some(st => /Night Owls/i.test(st.label) && /x1\.5/i.test(st.text)),
    'Expected Tier 2 Night Owls x1.5 Mult step in scoreHand');

  // Same familiars in Classic Mode -> zero Covenant steps
  const classic = CW.newRun('GRIM-T2-ENGINE', 'arcane', { grimoireMode: false });
  classic.familiars = ['night_owl', 'horizon_owl', 'memorist_owlet', 'opal_owl'];
  CW.startBlind(classic);
  const cRes = CW.play(classic, [classic.hand[0].id]);
  assert.equal(cRes.steps.some(st => /Night Owls/i.test(st.label)), false,
    'Classic mode must never apply Covenant steps');

  // 2. Gilded Guild Tier 2 (4 distinct -> interest cap +$3 => $8 max interest at $40)
  const gilded = CW.newRun('GRIM-GILDED-T2', 'arcane', { grimoireMode: true });
  gilded.familiars = ['silken_broker', 'coin_cicada', 'gilded_harrier', 'gilded_eye'];
  gilded.money = 50;
  CW.startBlind(gilded);
  gilded.target = 1;
  CW.play(gilded, [gilded.hand[0].id]);
  assert.equal(gilded.phase, 'payout');
  assert.equal(gilded.payout.interest, 8, 'Gilded Guild Tier 2 should raise interest cap from $5 to $8');

  // 3. Tome Wardens Tier 2 (4 distinct -> +$2 when casting a spell)
  const wardens = CW.newRun('GRIM-TOME-T2', 'arcane', { grimoireMode: true });
  wardens.familiars = ['merlin', 'pocket_grimoire', 'folio', 'echo_book'];
  wardens.consumables = ['star_twins'];
  CW.startBlind(wardens);
  const moneyBefore = wardens.money;
  assert.equal(CW.use(wardens, 0), true);
  assert.equal(wardens.money, moneyBefore + 2, 'Tome Wardens Tier 2 should award +$2 on spell cast');
});

test('all five enhancement modules interoperate cleanly on a live run state', () => {
  const s = CW.newRun('INTEROP-CHECK', 'arcane', { grimoireMode: true });
  s.familiars = ['mirror_grebe', 'wisp_weaver', 'merlin'];
  CW.startBlind(s);
  const res = CW.play(s, [s.hand[0].id, s.hand[1].id]);
  assert.ok(res && Array.isArray(res.steps));

  // Tactical HUD: Score ledger + Roost lint + End showcase
  const ledgerHtml = CWTacticalHud.renderScoreLedger(s);
  assert.ok(ledgerHtml.includes('cw-ledger'), 'Score ledger renders live lastScore');
  const lint = CWTacticalHud.lintRoost(s);
  assert.ok(lint.links.some(l => l.active && /Wisp Weaver/i.test(l.targetName)), 'Blueprint link resolves Wisp Weaver');
  assert.ok(lint.warnings.some(w => w.type === 'order'), 'Roost lint catches Merlin (+Mult) right of Wisp Weaver (xMult)');

  // Constellation delta + Pack stages
  const delta = CWPackStages.constellationDelta(s, res.name);
  assert.equal(delta.nextLevel, delta.level + 1);
  assert.ok(delta.played >= 1);

  // Boss atmosphere
  const bossTheme = CWBossAtmosphere.themeFor(s.bossId);
  assert.ok(bossTheme.sigil.includes('<svg'));

  // Playtest sandbox + Collection tools
  const sb = CWPlaytest.startSandbox('mirror_grebe');
  assert.ok(sb && sb.playtest === 'sandbox:mirror_grebe');
  const filtered = CWCollectionTools.filterEntries(
    [{ id: 'merlin', name: 'Merlin', description: '+4 Mult.', rarity: 'Common', kind: 'familiar', discovered: true, locked: false }],
    'merlin',
    { tabKey: 'familiars', grimoire: CWGrimoire }
  );
  assert.equal(filtered.length, 1);
});
