// Each study uses the real boss rule, an Ember target and a repeatable opening.
// The boss book is a read-only view of campaign results, even during a rematch.
(function(root){
  'use strict';
  const game=root.CW || require('./engine');
  const atmosphere=root.CWBossAtmosphere || require('./boss-atmosphere');
  const faces=['window_basilisk','coven'];
  const pairs=['plume_ferret','twin_lights'];
  const flush=['quiet_court','sorrel_finch'];
  const exercises={
    thorn:['KC KH QS QD 3H 6C 8C 2D',faces,'Which pair keeps both face bonuses?'],
    cinder:['KH KD JS JC 10H 9H 3H 8D',faces,'Try a pair that avoids Hearts.'],
    spire:['KS KC JD JH 9S 7S 5S 2D',faces,'Look for two faces outside Spades.'],
    prism:['QD QC JS JH 2D 6D 8C 3H',faces,'Let both face cards earn their bonus.'],
    veil:['KS QD JH 9D 9C 6H 7H 2S',pairs,'Numbered pairs still earn rank Chips.'],
    lock:['KC KD 3S 9H 2S AD QH 7D',faces,'Spare cards can fill a short play.'],
    quiet_bell:['KH QH 9H 3H 6D JS 2C 5D',['lattice_toad','sorrel_finch'],'Lattice Toad shortens a Flush.'],
    paper_door:['JS JD AH 9C 3D 2C 5H 8H',faces,'Add a spare card to a scoring pair.'],
    mirror:['KS KD 10H 10C 9S 7S 5S 3S',['merlin'],'Save five Spades when you play a Pair.'],
    echo_chamber:['7S 7D 6H 6C 4D 4H 8C 2D',['twin_lights'],'Two Pair and Pair use separate allowances.'],
    braided_seal:['8S 8D 7H 7C 5D 5H QC 3D',['twin_lights'],'Keep a pair in reserve after Two Pair.'],
    famine:['AH KH JH 9H 8H 4S 3C 2D',['sorrel_finch'],'Check the suits before spending a hand.'],
    moon:['QS QC 6H 6C 4S JD 9C',['soot_aphid','candle_wisp'],'Two Pair needs only four cards.'],
    turnstile:['9C 9D 5H 7S 3S AD',pairs,'A small hand can still hold a Pair.'],
    silver_bolt:['9S 9H 4H 4C 7S JD AC 2C',['soot_aphid','candle_wisp'],'Two pairs together can save hands.'],
    sandglass:['2C 3H 4S 5D 6C JS QH 8H',['umbra_kit'],'Score your lowest rank first.'],
    inkspout:['KH KC 9D 6C JD 7S 3D 2H',faces,'Play a low card before your strongest pair.'],
    sunk_clock:['QS QH 3S AC 7D 6C 8D 2S',faces,'Keep both Queens through two cheap plays.'],
    hollow_crown:['JH JD 6S 2C 7H 4H 8D 10S',['window_basilisk','coven','merlin'],'Move a weaker Familiar into the muted slot.'],
    candle_eater:['QS QC AH 9D 8H 6C 3S 2C',['window_basilisk','coven','merlin','soot_aphid'],'Move your two face and Mult bonuses past slot two.'],
    dust_lantern:['2H 4H 8H JH AH 5D 3C 9S',flush,'A Flush stacks bonus Chips and Mult.'],
    twilight_prism:['KH QS JD 10S 9D 6C 4C 2D',['empty_inkwell','umbra_kit'],'Look for a five-card run.'],
    open_circuit:['2S 3S 7S 9S AD QD 6H 5C',flush,'Keep four Spades and discard the rest.','KS'],
    tollkeeper:['AH 3H 9H 8H QC 6C 4D 2S',flush,'Keep four Hearts and pay for one discard.','5H'],
    copper_fog:['3C 4C 5C 6C 7C QD 9S 2H',['merlin'],'Let the Glass card score after two plain cards.'],
    frost_refinery:['KC QH JS 10D 9H 6C 4D 2S',['umbra_kit'],'A Straight works even with frozen Glass.'],
    starwell:['KC KD QH QD 2C 6S 7D 9S',faces,'Score several faces together.'],
    eclipse:['KH KD 3C 3D AH 6S 8D 9H',['candle_wisp','soot_aphid'],'Combine both pairs for Chips and Mult.']
  };
  const cardName=c=>({14:'A',13:'K',12:'Q',11:'J'}[c.rank] || c.rank)+c.suit;
  function rematch(id) {
    if(!Object.hasOwn(exercises,id) || !Object.hasOwn(game.BOSSES,id))return null;
    const [cards,familiars,hint,draw]=exercises[id];
    const s=game.newRun('DUEL-'+id);
    Object.assign(s,{round:3,blind:2,bossId:id,familiars:[...familiars],playtest:'boss-'+id,
      rehearsal:{title:'Boss study',hint,returnLabel:'Back to bosses',journal:'bosses'}});
    game.startBlind(s);
    const byName=new Map(s.deck.map(c=>[cardName(c),c]));
    const shuffled=[...s.draw,...s.hand.slice().reverse()];
    s.hand=cards.split(' ').map(name=>byName.get(name));
    const top=byName.get(draw);
    s.draw=shuffled.filter(c=>!s.hand.includes(c) && c!==top);
    if(draw) {
      s.draw.push(top);
    }
    if(id==='copper_fog' || id==='frost_refinery') s.hand[2].enhancement='glass';
    s.cardOrderMode='manual';
    return s;
  }

  // Six musical families, each transposed to a different pitch for each seal.
  const intervals={suit:[0,7,3],silence:[0,-5,-1],restriction:[0,1,7],
    drain:[0,-2,-7],tax:[0,6,5],finale:[0,3,7,12]};
  function motif(id) {
    const type=atmosphere.themeFor(id).archetype;
    const family=Object.keys(atmosphere.THEMES).filter(k=>atmosphere.THEMES[k].archetype===type);
    const key=[50,53,55,57,60,62,65,67][family.indexOf(id)] || 50;
    return intervals[type].map(delta=>key+delta);
  }
  const records=data=>data.chronicle?.bosses || {};
  const cleared=data=>Object.values(records(data)).filter(b=>b.clears).length;
  function render({data,esc,num,button}) {
    const book=records(data), items=Object.entries(game.BOSSES);
    const rank=id=>book[id]?.clears?1:book[id]?.faced?0:2;
    const rows=items.sort(([a],[b])=>rank(a)-rank(b)).map(([id,boss])=>{
      const entry=book[id], theme=atmosphere.themeFor(id);
      const seen=entry?.faced || data.discovered?.['boss_'+id];
      const medal=entry?.perfect?'✦ One-hand clear':entry?.clears?'✓ Defeated':seen?'Encountered':'Unseen';
      return '<article class="duel-card journal-card" style="--boss-accent:'+theme.accent+'">'+
        '<header>'+theme.sigil+'<div><small>'+medal+'</small><b>'+esc(boss.name)+'</b></div></header>'+
        '<p>'+esc(boss.description)+'</p>'+
        (entry?'<div class="duel-counts">'+num(entry.clears)+' / '+num(entry.faced)+' cleared · Best '+num(entry.best)+
          (entry.perfect?'<br>'+num(entry.perfect)+' one-hand '+(entry.perfect===1?'clear':'clears'):'')+'</div>':'')+
        button('journal-duel',seen?'Rematch':'Practice',seen && !entry?.clears?'cw-primary':'',id)+'</article>';
    }).join('');
    return '<h3>'+cleared(data)+' / '+items.length+' defeated</h3><p>Each practice deal gives you an Ember target and a new build. Only campaign fights count toward these records.</p>'+
      '<div class="journal-grid duel-roster">'+rows+'</div>';
  }
  function payout(run) {
    if(run.blind!==2)return '';
    const theme=atmosphere.themeFor(run.bossId);
    const perfect=run.playedCount===1 && run.score>=run.target;
    return '<span class="duel-trophy'+(perfect?' duel-perfect':'')+'" style="--boss-accent:'+theme.accent+'">'+theme.sigil+
      (perfect?'One-hand victory':'Boss defeated')+'</span>';
  }
  root.CWJournal?.register('bosses',{
    order:35,title:'Boss records',art:'blind',render,
    summary:data=>cleared(data)+' / '+Object.keys(game.BOSSES).length+' defeated · Practice & rematch',
    act({name,value,options}){if(name==='journal-duel')options.enterPractice(rematch(value));}
  });
  const api={rematch,motif,payout,render};
  root.CWDuels=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
