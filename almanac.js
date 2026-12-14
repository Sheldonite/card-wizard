// The week code is the complete scenario. Version one has a fixed rotation so
// new additions to the catalogue won't reshuffle an already shared challenge.
(function (root) {
  'use strict';
  const day = 86_400_000;
  const rotation = [
    ['white_bell','merlin'], ['hearthwatch','ember_moth'], ['little_kingdom','paper_king'],
    ['last_petal','tidal_lens'], ['guild_trial','folio'], ['final_circuit','star_eater'],
    ['small_coven','coven'], ['ninth_chair','vesper'], ['open_suit','opal_owl'],
    ['double_exposure','twin_lights'], ['untouchable','quiet_court'], ['fire_drill','cold_reader'],
    ['paper_guard','paper_king'], ['estate_sale','night_owl'], ['second_shift','tower_oracle']
  ];
  const puzzles = ['order_matters','glass_steel_echo','chad_photo','hollow_crown_dodge',
    'blueprint_baron','blackboard_clear','luchador_ward','spell_craft_lethal',
    'raised_fist_order','four_finger_shortcut','tri_retrigger_finale'];
  const seasons = [
    {id:'winter',name:'Winterlight',prize:'Frost lantern',symbol:'❄'},
    {id:'spring',name:'Spring bloom',prize:'Orchid wreath',symbol:'✿'},
    {id:'summer',name:'High summer',prize:'Sun mirror',symbol:'☀'},
    {id:'autumn',name:'Harvest moon',prize:'Copper crescent',symbol:'☾'}
  ];
  const select = (list,n)=>list[((n % list.length)+list.length)%list.length];
  function week(date = new Date(), offset = 0) {
    const d = new Date(date);
    if (!Number.isFinite(+d) || !Number.isInteger(offset)) return null;
    const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay()+6)%7 + offset*7);
    const start = new Date(monday).toISOString().slice(0,10);
    const n = Math.floor(monday/(7*day));
    const [challengeId,featured] = select(rotation,n);
    const season = seasons[Math.floor((new Date(monday).getUTCMonth()+1)%12/3)];
    return {start,code:'CW1-'+start.replaceAll('-',''),challengeId,featured,season,puzzle:select(puzzles,n)};
  }
  function parse(code, now = new Date()) {
    const normalized = String(code || '').trim().toUpperCase();
    const match = /^CW1-([1-9]\d{3})(\d{2})(\d{2})$/.exec(normalized);
    if (!match) return null;
    const config = week(match.slice(1).join('-')+'T00:00:00Z');
    return config && config.code === normalized && config.start <= week(now).start ? config : null;
  }
  function markGoal(run) {
    if (run.sideSlot !== 'weekly' || run.blind !== 2 || run.phase !== 'payout') return;
    const cfg = parse(run.seed);
    if (cfg && run.challengeId === cfg.challengeId &&
      run.familiars.some(ref=>root.CWChronicle.compactId(ref)===cfg.featured)) run.weeklyGoal = true;
  }
  function track(profile,run) {
    if (run.sideSlot !== 'weekly' || run.playtest || !run.seeded) return;
    const cfg = parse(run.seed);
    if (!cfg || run.challengeId !== cfg.challengeId) return;
    const history = profile.weekly ||= {};
    const entry = history[cfg.code] ||= {best:0, ante:0, won:false, goal:false};
    entry.best = Math.max(entry.best,run.stats.bestScore || 0);
    entry.ante = Math.max(entry.ante,run.ante);
    entry.won ||= !!run.victory || run.phase === 'won';
    entry.goal ||= !!run.weeklyGoal;
  }
  const api = {week, parse, markGoal, track, seasons};
  root.CWAlmanac = api;
  if (typeof module !== 'undefined') module.exports=api;
})(globalThis);
