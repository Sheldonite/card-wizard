// Companion to the Grimoire's inventory-based Covenants. A bond records two
// abilities that actually fired together. Discoveries never alter score or RNG.
(function (root) {
  'use strict';
  const chronicle = root.CWChronicle || (typeof require === 'function' && require('./chronicle'));
  const content = root.CWContent || (typeof require === 'function' && require('./content'));
  const base = chronicle.compactId;
  const familiar = id => Object.hasOwn(content.familiars,id) && content.familiars[id];
  const name = id => familiar(id).name;
  const key = (a,b) => [a,b].sort().join('+');
  const threshold = 3;
  const signatures = [
    ['window_basilisk','coven','The Gilded Court','Score faces for Chips. Each Familiar adds 3 Mult.'],
    ['merlin','plume_ferret','Feather Quill','Score a Pair for +50 Chips alongside Merlin’s +4 Mult.'],
    ['twin_lights','wisp_weaver','Double Vision','Place Twin Lights first so Wisp Weaver doubles its +8 Mult on a Pair.'],
    ['twin_lights','plume_ferret','Twin Plumes','Score a Pair for +50 Chips and +8 Mult.'],
    ['marrow_lark','cold_reader','Three Ravens','Three of a Kind brings +100 Chips and +12 Mult.'],
    ['candle_wisp','soot_aphid','Candle Smoke','Two Pair brings +80 Chips and +10 Mult.'],
    ['quiet_court','sorrel_finch','Royal Aviary','Score a Flush for +80 Chips and +10 Mult.'],
    ['empty_inkwell','umbra_kit','Night Script','Score a Straight for +100 Chips and +12 Mult.'],
    ['sorrel_finch','mercury_skink','Silver Stream','Put the Finch first to double its +10 Mult on a Flush.'],
    ['umbra_kit','beacon_urchin','Star Trail','Put Umbra Kit first to triple its +12 Mult on a Straight.'],
    ['lattice_toad','wayfinder','The Hidden Path','Make a four-card Straight with a gap. Both rule changes must help.'],
    ['vault_watcher','root_harp','Golden Roots','Keep at least $5. Savings power both Chips and Mult.'],
    ['echo_book','memorist_owlet','Echo Chamber','Put the Book first. Repeat a hand type in this blind to triple its bonus.'],
    ['vesper','thimble_griffin','Last Light','On the last hand, scoring cards repeat and the hand earns ×3 Mult.'],
    ['paper_king','night_scintilla','The Sleeping King','Hold a King to repeat its ×1.5 Mult.',true],
    ['royal_reader','night_scintilla','The Secret Queen','Hold a Queen to trigger its +13 Mult twice.',true],
    ['porcelain_wyrm','crown_glass','The Glass Throne','Lead with a scoring face card to trigger ×2 Mult three times.',true],
    ['vesper_s_twin','linen_sprite','Silk Masquerade','Score a face card to repeat its +5 Mult.',true],
    ['veil_firefly','window_basilisk','Masked Ball','Score a non-face card as a face for +30 Chips.',true],
    ['window_basilisk','linen_sprite','Velvet Court','Score faces for both +30 Chips and +5 Mult each.',true],
    ['dustfin','cricket_courier','Little Giants','Score a 2, 3 or 5 to repeat its +8 Mult.',true],
    ['dustfin','tin_echo','Four Bells','Score a 4 to repeat its +10 Chips and +4 Mult.',true],
    ['ember_moth','carmine_crab','Heartfire','Score Hearts until one gives both +3 Mult and ×1.5 Mult.',true],
    ['night_owl','coalwing_roc','Midnight Flight','Each scoring Spade gives +50 Chips and +3 Mult.',true],
    ['thornwing','bramble_newt','Briar Maze','Each scoring Club earns +10 Mult across two triggers.',true],
    ['ruby_jay','gilded_eye','Ruby Fortune','Each scoring Diamond brings +3 Mult and $1.',true]
  ].map(([a,b,name,hint,sameCard=false])=>({id:key(a,b),ids:[a,b],name,hint,sameCard}));
  const catalog = new Map(signatures.map(b=>[b.id,b]));
  const names = pair => pair.ids.map(name).join(' + ');
  function read(id) {
    if (catalog.has(id)) return catalog.get(id);
    const ids=id.split('+');
    if (ids.length!==2 || !ids.every(familiar) || ids[0]>=ids[1]) return null;
    return {id,ids,name:names({ids}),hint:'Both abilities scored on the same hand.',improvised:true};
  }
  function matches(result) {
    if (!result?.total || result.blocked) return [];
    const fired = new Map(), scored = new Set();
    let prev;
    for (const step of result.steps || []) {
      const id = base(step.familiarId);
      // A foil finish or an extra Chimera bonus alone cannot substitute for the ability.
      if (id && step.event!=='edition' && familiar(id) && step.label===name(id)) {
        if (!fired.has(id)) fired.set(id,new Set());
        if (step.cardId) fired.get(id).add(step.cardId);
        if (prev && (step.chips>prev.chips || step.mult>prev.mult)) scored.add(id);
      }
      prev=step;
    }
    const found=signatures.filter(({ids:[a,b],sameCard})=>fired.has(a) && fired.has(b) &&
      (!sameCard || [...fired.get(a)].some(card=>fired.get(b).has(card))));
    // Record unlisted combinations too, but only for actual score increases.
    const ids=[...scored];
    for (let i=0;i<ids.length;i++) for (let j=i+1;j<ids.length;j++) {
      const id=key(ids[i],ids[j]);
      if (!catalog.has(id)) found.push(read(id));
    }
    return found;
  }
  const pending = new WeakMap();
  function onPlay(run,result) {
    if (run.playtest) return;
    const found=matches(result);
    if (!found.length) return;
    const pairs=run.chronicle.pairs ||= {};
    const first=!Object.keys(pairs).length;
    for (const pair of found) pairs[pair.id]=(pairs[pair.id] || 0)+1;
    const evolved=found.find(p=>pairs[p.id]===threshold);
    const fresh=found.filter(p=>pairs[p.id]===1 && (!p.improvised || first));
    if (evolved || fresh.length) pending.set(run,{evolved,fresh});
  }
  // Consume once just before saving. The previous profile distinguishes a
  // first-ever entry from the first use of an old favorite in another run.
  function takeNotice(run,progress) {
    const event=pending.get(run);
    if (!event) return null;
    pending.delete(run);
    const career=chronicle.career(run);
    const known=career && !event.evolved ? progress().chronicle?.pairs : null;
    const pair=event.evolved || event.fresh.find(p=>!known?.[p.id]);
    if (!pair) return null;
    return {title:event.evolved?'Bond evolved':career?'New bond · Journal':'Bond formed · This run',
      name:pair.name,art:familiar(pair.ids[0]).art,
      hint:event.evolved?'Three hands together. Both portraits shine for this run.':
        pair.improvised?'Score together three times to earn matching halos.':names(pair)};
  }
  function ranked(pairs) {
    return Object.entries(pairs || {}).filter(([id,n])=>n>0 && read(id))
      .map(([id,count])=>({...read(id),count})).sort((a,b)=>b.count-a.count || Number(!b.improvised)-Number(!a.improvised));
  }
  const leading = run => ranked(run.chronicle?.pairs)[0] || null;
  function mvp(run) {
    const entries=Object.entries(run.chronicle?.impact || {}).filter(([id,n])=>n>0 && familiar(id));
    if (!entries.length) return null;
    const [id,points]=entries.sort((a,b)=>b[1]-a[1])[0];
    return {id,name:name(id),points,hands:run.chronicle.fired?.[id] || 0};
  }
  function owned(run) {
    if (run.rules?.noFamiliarEffects) return new Set();
    const available=(run.familiars || []).filter((ref,i)=>{
      if (!run.jokerMemory || root.CWMarket?.splitVariant(ref)?.sticker!=='perishable') return true;
      return !root.CW.ownedItem(run,'familiars',i)?.debuffed;
    });
    return new Set(available.map(base));
  }
  function identity(run) {
    const equipped=owned(run);
    const active=ranked(run.chronicle?.pairs).find(p=>!p.improvised && p.ids.every(id=>equipped.has(id)));
    if (active) return active.name;
    const cov=root.CWGrimoire?.activeCovenants?.(run)?.[0];
    if (cov) return cov.name;
    const ace=mvp(run);
    const hand=Object.entries(run.seenHands || {}).sort((a,b)=>b[1]-a[1])[0]?.[0];
    if (ace && hand) return ace.name+' · '+hand;
    return root.CW?.DECKS?.[run.deckId]?.name || 'Apprentice';
  }
  function suggestion(run,ref) {
    const id=base(ref), roster=owned(run);
    const bond=signatures.find(p=>p.ids.includes(id) && p.ids.some(other=>id!==other && roster.has(other)));
    if (!bond) return '';
    return 'With '+name(bond.ids.find(other=>id!==other))+' · '+bond.hint;
  }
  function evolved(run,ref) {
    const id=base(ref);
    return Object.entries(run.chronicle?.pairs || {}).some(([key,count])=>count>=threshold && read(key)?.ids.includes(id));
  }

  function record(run,{num,esc,button}) {
    if (run.playtest) return '';
    const ace=mvp(run), best=leading(run);
    const roster=owned(run);
    const next=signatures.find(p=>!run.chronicle?.pairs?.[p.id] && p.ids.every(id=>roster.has(id)));
    if (!best && !ace && !next) return '';
    const hint=next ? '<small>Try '+esc(next.name)+' · '+esc(next.hint)+'</small>' : '';
    return '<div class="cw-box bond-record"><div><strong>'+esc(identity(run))+'</strong>'+
      (ace?'<small>MVP · '+esc(ace.name)+' · +'+num(ace.points)+' points at trigger time</small>':'')+
      (best?'<small>'+esc(names(best))+' · '+num(best.count)+(best.count===1?' hand':' hands')+
        (best.count>=threshold?' · Evolved':' · '+(threshold-best.count)+' to evolve')+'</small>':'')+
      hint+'</div>'+button('journal','Bonds','','bonds')+'</div>';
  }
  const collected = data => signatures.filter(p=>data.chronicle?.pairs?.[p.id]).length;
  function render({s,data,esc,num}) {
    const pairs=data.chronicle?.pairs || {};
    const total=collected(data), roster=owned(s);
    const improvised=ranked(pairs).filter(p=>p.improvised);
    const registered=signatures.filter(p=>pairs[p.id]);
    const remaining=signatures.filter(p=>!pairs[p.id]).sort((a,b)=>
      b.ids.filter(id=>roster.has(id)).length - a.ids.filter(id=>roster.has(id)).length);
    const portrait = id => '<img src="'+esc(content.portrait(familiar(id).art))+'" alt="">';
    const cards=list=>'<div class="journal-grid">'+list.map(pair=>{
      const count=pairs[pair.id] || 0;
      const current=s.chronicle?.pairs?.[pair.id] || 0;
      const mark=current ? ' · '+(current>=threshold?'Evolved':current+'/3 this run') : '';
      return '<article class="journal-card bond-card'+(count?' collected':'')+'">'+
        '<div class="bond-art">'+pair.ids.map(portrait).join('')+'<span>'+
        (count?'✦ '+num(count)+(count===1?' hand':' hands'):'Undiscovered')+mark+'</span></div>'+
        '<strong>'+esc(pair.name)+'</strong><small>'+esc(names(pair))+'</small><p>'+esc(pair.hint)+'</p></article>';
    }).join('')+'</div>';
    return '<h3>Signature bonds · '+total+' / '+signatures.length+'</h3>'+
      '<progress aria-label="Signature bonds discovered" max="'+signatures.length+'" value="'+total+'"></progress>'+
      '<p>Trigger both abilities in one hand to record a bond. Do it three times in one run to give both portraits a halo until the run ends. Halos are cosmetic. Only unseeded campaigns add to this collection.</p>'+
      (improvised.length?'<details><summary>Other scoring duos · '+improvised.length+'</summary>'+
        '<p>Both Familiars raised Chips or Mult in the same hand.</p>'+
        improvised.map(p=>'<div class="journal-row"><span>'+esc(p.name)+'</span><b>'+num(p.count)+(p.count===1?' hand':' hands')+'</b></div>').join('')+'</details>':'')+
      (registered.length?'<h3>Discovered</h3>'+cards(registered):'')+
      (remaining.length?'<h3>Recipes to try</h3>'+cards(remaining):'');
  }
  root.CWJournal?.register('bonds',{order:10,title:'Familiar bonds',art:'familiars/window_basilisk',
    summary:data=>collected(data)+' / '+signatures.length+' signature bonds discovered',render});
  const api={signatures,onPlay,matches,leading,mvp,identity,suggestion,evolved,takeNotice,record,render};
  root.CWBonds=api;
  if (typeof module!=='undefined') module.exports=api;
})(globalThis);
