// Result notes are derived at the end of the run. Nothing here advances a run
// or the player's collection, even when looking for a possible second chance.
(function (root) {
  'use strict';
  const game = root.CW || (typeof require === 'function' && require('./engine'));
  const trials = root.CWPlaytest || (typeof require === 'function' && require('./playtest'));
  const rankNames = {14:'Aces',13:'Kings',12:'Queens',11:'Jacks'};
  const suitNames = {S:'Spades',H:'Hearts',D:'Diamonds',C:'Clubs'};
  const labels = {decks:'Deck',challenges:'Challenge',familiars:'Familiar',stakes:'Stake',vouchers:'Voucher',
    achievements:'Achievement',cardStyles:'Card back',cardSets:'Card set'};

  function rewards(run,data) {
    const start = run.startingRecords;
    if (!start || run.seeded || run.sideSlot || run.playtest) return [];
    const items=[];
    for (const group of ['decks','challenges','familiars','stakes','vouchers']) {
      const owned = start.unlocked?.[group];
      if (!owned) continue;
      for (const id of data.unlocked?.[group] || []) {
        if (owned.includes(id)) continue;
        const catalog={decks:game.DECKS,challenges:game.CHALLENGES,stakes:game.STAKES}[group];
        const name=(catalog?.[id] || game.item(id))?.name;
        if(name)items.push({group,id,name});
      }
    }
    for (const group of ['achievements','cardStyles','cardSets']) {
      if (!start[group]) continue;
      for (const {id,name,earned} of data[group] || []) {
        if(earned && !start[group].includes(id))items.push({group,id,name});
      }
    }
    return items;
  }

  function advice(run) {
    const before=run.defeatSnapshot;
    if (run.phase==='won') return '';
    if (run.defeatAction==='discard') return 'That discard left no playable cards. Try scoring before the draw pile runs out.';
    if (before?.phase==='play') {
      // Check only visible combinations. Never search the draw pile for a hint
      // or reveal a guaranteed outcome for a chance-based trigger.
      const ranked=before.hand.filter(c=>c.enhancement!=='stone');
      const groups=[...new Set(ranked.map(c=>c.rank))].sort((a,b)=>b-a)
        .map(rank=>ranked.filter(c=>c.rank===rank)).filter(cards=>cards.length>=2);
      const tries=[];
      for(const cards of groups) {
        const rank=cards[0].rank;
        tries.push([cards.slice(0,2),'Try the pair of '+(rankNames[rank] || rank+'s')+' on their own.']);
        if(cards.length>=3)tries.push([cards.slice(0,5),'Try scoring the matching '+(rankNames[rank] || rank+'s')+' together.']);
      }
      if(groups.length>=2)tries.push([[...groups[0].slice(0,3),...groups[1].slice(0,2)],'Combine two matching ranks in a single hand.']);
      for(const [suit,name] of Object.entries(suitNames)) {
        const cards=ranked.filter(c=>c.suit===suit || c.enhancement==='wild').sort((a,b)=>b.rank-a.rank);
        if(cards.length>=5)tries.push([cards.slice(0,5),'Try a Flush in '+name+'.']);
      }
      for(const [cards,hint] of tries) {
        const score=game.preview(before,cards.map(c=>c.id));
        if(score?.total>run.lastScore?.total && score.total+before.score>=before.target)return hint;
      }
      if (run.lastScore?.blocked && before.blind===2)return game.BOSSES[before.bossId]?.description || 'Try another hand type.';
      if (before.discards>0)return 'You still had a discard. Keep matching cards and redraw the rest.';
      if (before.consumables?.length)return 'Check your spells before choosing the final hand.';
    }
    if (run.blind===2 && !run.bossDisabled) return game.BOSSES[run.bossId]?.description || '';
    if (!run.familiars?.length) return 'Look for a Familiar or an Egg in the first market.';
    return root.CWBonds?.leading(run)?.hint || 'Check the Ledger for which cards and Familiars actually scored.';
  }

  function rehearse(run) {
    if(run.phase!=='lost' || run.defeatSnapshot?.phase!=='play' || !run.defeatSnapshot.hand?.length)return null;
    const practice=structuredClone(run.defeatSnapshot);
    practice.playtest='last-chance';
    practice.rehearsal={title:'Second chance',hint:advice(run),returnLabel:'Back to result'};
    return practice;
  }

  function recommend(run,data,earned=rewards(run,data)) {
    if (!run.sideSlot && !run.seeded) {
      const next=earned.find(e=>e.group==='decks' && e.id!==run.deckId) ||
        earned.find(e=>e.group==='challenges' && e.id!==run.challengeId);
      if(next)return next;
      if(run.phase==='won'){
        const challenge=data.unlocked?.challenges?.find(id=>game.CHALLENGES[id] && !data.stats?.challengeWins?.[id] && id!==run.challengeId);
        if(challenge)return {group:'challenges',id:challenge,name:game.CHALLENGES[challenge].name};
        const deck=data.unlocked?.decks?.find(id=>game.DECKS[id] && !data.stats?.deckWins?.[id] && id!==run.deckId);
        if(deck)return {group:'decks',id:deck,name:game.DECKS[deck].name};
      }
    }
    const picks=trials.puzzles;
    const open=picks.filter(p=>!data.puzzleWins?.[p.id]);
    const pool=open.length?open:picks;
    const build=run.familiars?.map(root.CWChronicle.compactId) || [];
    const chosen=pool.find(p=>run.blind===2 && p.bossId===run.bossId) ||
      pool.find(p=>p.familiars?.some(id=>build.includes(id))) ||
      pool.find(p=>p.id===({Flush:'chad_photo',Straight:'four_finger_shortcut',Pair:'order_matters'})[run.stats?.bestHand]) ||
      pool.find(p=>p.difficulty==='Apprentice') || pool[0];
    return {group:'puzzle',id:chosen.id,name:chosen.title};
  }

  function render(run,data,{button,num,esc}) {
    const earned=rewards(run,data), next=recommend(run,data,earned), before=run.startingRecords;
    const ace=root.CWBonds?.mvp(run), combo=root.CWBonds?.leading(run);
    const records=[];
    if(before && !run.seeded && !run.sideSlot) {
      if(run.stats.bestScore>before.bestScore)records.push('Personal best · '+num(run.stats.bestScore)+' chips');
      if(run.ante>Math.max(1,before.bestAnte))records.push('Furthest ante · '+num(run.ante));
    }
    const goal=before && !run.seeded && !run.sideSlot && data.familiarAchievements?.filter(f=>
      !f.earned && f.target>0 && f.current>0 && !/^Lose /i.test(f.description)
    ).sort((a,b)=>b.current/b.target-a.current/a.target)[0];
    const keepsake=earned.length?'<details class="verdict-unlocks"><summary>✦ Unlocked '+esc(earned[0].name)+
      (earned.length>1?' · +'+num(earned.length-1)+' more':'')+'</summary><ul>'+earned.map(e=>
        '<li>'+esc(labels[e.group])+' · <b>'+esc(e.name)+'</b></li>').join('')+'</ul></details>':'';
    const highlights=ace || combo ? '<div class="verdict-stars-earned">'+
      (ace?'<div><small>Run MVP</small><strong>'+esc(ace.name)+'</strong><span>+'+num(ace.points)+' points at trigger time</span></div>':'')+
      (combo?'<div><small>Top combo</small><strong>'+esc(combo.name)+'</strong><span>'+
        num(combo.count)+(combo.count===1?' hand':' hands')+' together</span></div>':'')+'</div>':'';
    const hint=advice(run);
    const practice=run.phase==='lost' && run.defeatSnapshot?.phase==='play' && run.defeatSnapshot.hand?.length;
    const cta=button(next.group==='puzzle'?'start-practice':'verdict-recommend',
      (next.group==='puzzle'?'Puzzle':labels[next.group])+' · '+next.name,'',next.id);
    return '<section class="verdict-notes" aria-label="Run highlights">'+
      (records.length?'<p class="verdict-medal">✦ '+esc(records.join('　✦ '))+'</p>':'')+
      (hint?'<p class="verdict-hint">'+esc(hint)+'</p>':'')+
      '<div class="verdict-study">'+
      (practice?button('practice-loss','Practice this hand','verdict-rehearse'):'')+
      (run.lastScore?button('open','Last hand Ledger','','ledger'):'')+'</div>'+
      (practice?'<small>Same deal. Your original result stays saved.</small>':'')+
      highlights+keepsake+
      (goal?'<div class="verdict-progress"><span>Next Familiar · '+esc(goal.name)+'</span><small>'+esc(goal.description)+
        ' · '+num(goal.current)+' / '+num(goal.target)+'</small><progress aria-label="'+esc(goal.name)+'" max="'+goal.target+'" value="'+goal.current+'"></progress></div>':'')+
      '<div class="verdict-next"><strong>Try something new</strong>'+cta+'</div></section>';
  }
  const api={rewards,advice,rehearse,recommend,render};
  root.CWVerdict=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
