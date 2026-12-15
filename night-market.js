// Local weather for the Moonlit Market. Specialty stock has its own seed so
// merely visiting the stall never burns a future draw or reroll.
(function(root) {
  'use strict';
  const nights = {
    star:{name:'Starlight fair',stock:'A Constellation on every roll',line:'I caught a falling star. Mind the sparks!'},
    spell:{name:'Ink fair',stock:'A spell on every roll',line:'Fresh spells. I kept my paws off the ink.'},
    familiar:{name:'Travelling merchant',stock:'A Familiar on every roll',line:'The merchant takes trades. I take naps.'}
  };
  function arrive(run,api) {
    delete run.marketNight;
    if (run.shopsVisited < 2 || run.dailyKey || run.sideSlot || run.challengeId || run.playtest ||
        run.encounter || api.docked(run) || run.catSale || run.rules.noFamiliars || run.rules.noSpells) return;
    const visit = run.shopsVisited + api.hash(run.seed+':moon:interval') % 3;
    if (visit % 3) return;
    const kind = Object.keys(nights)[(api.hash(run.seed+':moon:order') + visit/3) % 3];
    run.marketNight = {kind, rolls:0};
    restock(run,api);
  }
  function restock(run,api) {
    const night = run.marketNight;
    if (!night || !Object.hasOwn(nights,night.kind)) return;
    ++night.rolls;
    const pool = night.kind;
    const match = run.offers.slice(0,run.shopOfferCount).findIndex(ref=>{
      const d = api.item(ref);
      if (d?.kind==='familiar') return pool==='familiar';
      return d?.kind==='spell' && (d.effect==='level' ? 'star' : d.pool || 'spell')===pool;
    });
    if (match >= 0) {
      [run.offers[0],run.offers[match]] = [run.offers[match],run.offers[0]];
      return;
    }
    const rng = api.hash(run.seed+':moon:stock:'+run.shopsVisited+':'+night.rolls);
    const local = {...run,rng};
    const seen = run.shopSeen || [];
    const ref = pool==='familiar' ? api.randomFamiliar(local,seen) :
      api.choose(local,api.spellPool(local,pool).filter(def=>!seen.includes(def.id)))?.id;
    if (!ref) { delete run.marketNight; return; }
    run.offers[0] = api.variant(local,ref,pool==='familiar'?'familiar':'spell',api);
  }
  function special(run) {
    return run.marketNight && nights[run.marketNight.kind];
  }
  function offerAdvice(run,def) {
    const link = def.kind==='familiar' && !run.rules.noFamiliarEffects ?
      root.CWBonds?.suggestion(run,def.baseId || def.id) || '' : '';
    const rare = def.kind==='familiar' && ['Rare','Legendary'].includes(def.rarity);
    return {rare,link};
  }
  function balanceAfter(run,cost) {
    const remaining=run.money-cost;
    return '$'+Math.abs(remaining).toLocaleString('en-US')+(remaining<0?' in debt':' left');
  }
  function forecast(view,esc,num) {
    const {next,boss,ante}=view;
    const further = next.kind !== 'Boss Blind' ? '<span>Then '+esc(boss.name)+' · '+num(boss.target)+'</span>' : '';
    return '<div class="moon-outlook" aria-label="If you leave now">'+
      '<div><strong>Next · '+esc(next.name)+' · '+num(next.target)+'</strong>'+further+'</div>'+
      '<small>Ante '+num(ante)+' · '+esc(boss.description)+'</small></div>';
  }
  const api = {arrive,restock,special,offerAdvice,balanceAfter,forecast};
  root.CWNightMarket = api;
  if (typeof module !== 'undefined') module.exports=api;
})(globalThis);
