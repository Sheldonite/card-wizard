// Optional per-profile study. Only compare the two consecutive campaign saves.
// Keep aggregates, never a stream of plays, seeds, card lists or profile names.
(function(root){
  'use strict';
  const base=ref=>String(ref?.id||ref||'').split('~')[0];
  const day=d=>Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
  const modes={classic:'Classic',grimoire:'Grimoire',challenge:'Challenges',seed:'Practice seeds',
    daily:'Daily','grimoire-daily':'Grimoire Daily',weekly:'Weekly'};
  const features={ledger:'Ledger opened',odds:'Draw odds viewed',ferryman:'Ferryman visited',
    encounter:'Guest visited',brew:'Spells brewed',lesson:'Guided deals',puzzle:'Puzzle attempts',
    rehearsal:'Lost hands revisited',rematch:'Boss rematches',practice:'Other practice deals'};
  const fresh=()=>({campaigns:0,losses:0,retries:0,offers:{},takes:{},bosses:{},features:{},
    first:{},returns:{},modes:{},synergies:0,elapsed:0});
  function add(group,id){
    if (id && !Object.hasOwn(Object.prototype,id)) group[id]=(group[id]||0)+1;
  }
  function market(notes,prev,run) {
    if(run.phase!=='shop')return;
    const isNew=prev?.phase!=='shop'||prev?.shopsVisited!==run.shopsVisited;
    const restocked=isNew || prev?.stockRevision!==run.stockRevision;
    const packOpen=run.pack && (!prev?.pack || prev.stats.packsOpened!==run.stats.packsOpened);
    const offered=[...(restocked?run.offers:[]),...(packOpen?run.pack.choices:[])];
    for(const ref of offered){
      const id=base(ref);
      if(root.CW?.item(id)?.kind==='familiar')add(notes.offers,id);
    }
    if(restocked) return false;
    let taken=false;
    const moved = prev.offers.filter((ref,i)=>ref && !run.offers[i]).map(base);
    const left = (run.pack?.choices || []).map(base);
    for(const ref of prev.pack?.choices || []) {
      const id=base(ref), index=left.indexOf(id);
      if(index<0)moved.push(id);
      else left.splice(index,1);
    }
    const previous=prev.familiars.map(base);
    for(const id of run.familiars.map(base)){
      const i=previous.indexOf(id);
      if(i>=0)previous.splice(i,1);
      else if(moved.includes(id)){
        add(notes.takes,id);
        taken=true;
      }
    }
    return taken;
  }
  function abandon(notes,reason='Replaced'){
    if(!notes?.current)return;
    if(notes.campaigns===1 && !notes.first.result)notes.first.result=reason;
    delete notes.current;
  }
  function observe(notes,previous,run,now=new Date()){
    if(!notes || run.playtest)return;
    const prev=previous?.runId===run.runId?previous:null;
    const t=+now, today=day(now);
    const began=!prev && !run.stats.handsPlayed && run.phase==='select' && run.round===1;
    const mode=run.sideSlot || (run.seeded?'seed':run.challengeId?'challenge':run.grimoireMode?'grimoire':'classic');
    if(began && Object.hasOwn(modes,mode))add(notes.modes,mode);
    if(began && !run.sideSlot && !run.dailyKey)abandon(notes);
    if(run.seeded || run.sideSlot || run.dailyKey || run.challengeId || run.grimoireMode)return;
    if(began){
      notes.campaigns++;
      notes.current={start:t};
    }
    const active=notes.current;
    if(!active || (!prev && !began))return;
    const played=run.stats.handsPlayed>(prev?.stats.handsPlayed || 0);
    if(played){
      notes.dayZero ??= today;
      const offset=today-notes.dayZero;
      if(offset===1 || offset===7)notes.returns[offset]=true;
      if(notes.lastLoss!=null){
        if(active.start>=notes.lastLoss && t>=active.start && t-notes.lastLoss<=600000)notes.retries++;
        delete notes.lastLoss;
      }
      if(!active.bond && Object.keys(run.chronicle?.pairs||{}).length) {
        active.bond=true;
        notes.synergies++;
        notes.elapsed+=Math.max(0,t-active.start);
      }
      if(run.blind===2){
        const boss=notes.bosses[run.bossId] ||= {faced:0,lost:0,cleared:0};
        if(run.playedCount===1)boss.faced++;
        if(run.phase==='payout')boss.cleared++;
      }
    }
    const took=market(notes,prev,run);
    const lost=run.phase==='lost' && prev?.phase!=='lost' && !run.victory;
    if(lost){
      notes.losses++;
      notes.lastLoss=t;
      if(run.blind===2){
        const boss=notes.bosses[run.bossId] ||= {faced:0,lost:0,cleared:0};
        if(!run.playedCount)boss.faced++;
        boss.lost++;
      }
    }
    if(notes.campaigns===1){
      const first=notes.first;
      if(played) first.played=true;
      if(run.stats.discardsUsed)first.discarded=true;
      if(run.shopsVisited)first.market=true;
      if(played && first.equipped && run.familiars.length)first.used=true;
      if(took)first.equipped=true;
      if(active.bond)first.bond=true;
      if(run.blind===2 && (played || lost))first.boss=true;
      if(lost)first.result='Lost';
      else if(run.victory)first.result='Won';
    }
    if(lost || run.victory)delete notes.current;
  }
  const api={fresh,observe,day,features,modes,abandon};
  root.CWObservations=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
