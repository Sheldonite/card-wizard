// The tiny mantel in the parlor is a view of the active profile. Visits
// rotate with campaigns and never consume the run's random sequence.
(function (root) {
  'use strict';
  const group = (data,key)=>data.collection?.find(g=>g.key===key)?.entries || [];
  const rare = f=>f.rarity==='Rare' || f.rarity==='Legendary';
  const flames=['Embers','Hearthfire','Witchfire','Starfire','Crownfire'];
  const milestones=['Clear your first blind','Defeat your first boss','Win a campaign','Reach ante 9 in Endless'];
  function goal(data) {
    const style=data.cardStyles?.find(item=>!item.earned);
    const deck=group(data,'decks').filter(item=>item.locked && item.unlockHint)
      .sort((a,b)=>(root.CW.DECKS[a.id.slice(5)].unlock.bestAnte || 100)-(root.CW.DECKS[b.id.slice(5)].unlock.bestAnte || 100))[0];
    if(!data.stats.roundsWon && style)return {name:style.name,how:style.goal};
    if(deck)return {name:deck.name,how:deck.unlockHint};
    const guest=data.familiarAchievements?.filter(f=>!f.earned && f.target && !/^Lose /i.test(f.description))
      .sort((a,b)=>b.current/b.target-a.current/a.target)[0];
    if(guest)return {name:guest.name,how:guest.description+' '+guest.current+'/'+guest.target};
    if(style)return {name:style.name,how:style.goal};
    const prize=root.CWMastery?.rewards(data).find(r=>!r.earned);
    if(prize)return {name:prize.name,how:prize.goal};
    const other=data.familiarAchievements?.find(f=>!f.earned && !/^Lose /i.test(f.description));
    if(other)return {name:other.name,how:other.description};
    return null;
  }
  function room(data,options) {
    const stats=data.stats;
    const cups=Object.entries(data.chronicle?.bosses || {}).filter(([id,r])=>root.CW.BOSSES[id] && r.clears)
      .map(([id,record])=>({name:root.CW.BOSSES[id].name,clears:record.clears,
        gold:(root.CWMastery?.bossRank(data,id) || 0)===2})).sort((a,b)=>b.gold-a.gold || b.clears-a.clears);
    const spells=['spells','constellations','spectral'].flatMap(k=>group(data,k).filter(s=>s.discovered));
    const unlocked=new Set(data.familiarAchievements?.filter(f=>f.earned).map(f=>f.id));
    const guests=group(data,'familiars').filter(f=>!f.locked && (f.discovered || unlocked.has(f.id)))
      .sort((a,b)=>rare(b)-rare(a) || b.count-a.count);
    const pin=options?.getSettings?.().parlorGuests?.[data.profile.id];
    const pinned=guests.find(f=>f.id===pin);
    const visitor=pinned || guests[Math.max(0,(stats.runsStarted || 0)-1)%Math.max(1,guests.length)];
    const flame=stats.bestEndlessAnte>=9?4:stats.wins?3:cups.length || stats.bossesWon?2:stats.roundsWon?1:0;
    const seasons=new Set(Object.entries(data.weekly || {}).filter(([,r])=>r.goal)
      .map(([code])=>root.CWAlmanac?.parse(code)?.season.id));
    const ornaments=(root.CWAlmanac?.seasons || []).filter(s=>seasons.has(s.id)).map(s=>({name:s.prize,emblem:s.symbol}));
    ornaments.push(...(root.CWMastery?.rewards(data) || []).filter(r=>r.earned && r.kind!=='title'));
    return {cups,spells,flame,guests,pinned,visitor,ornaments,next:goal(data)};
  }

  // An illuminated toy fireplace built on a 96 × 60 pixel grid. Brass fittings,
  // little iron feet and enamel spines stay crisp even on the small lobby seal.
  function miniature(r,esc) {
    const books=r.spells.slice(0,10).map((s,i)=>{
      const x=6+(i%5)*4, y=(i<5?37:51);
      const h=8+(s.id.length%4);
      const ink=['#ae4469','#337d83','#834a9e','#b85d34','#4867ad'][i%5];
      return '<path fill="'+ink+'" d="M'+x+' '+y+'v-'+h+'h3v'+h+'z"/><path fill="#ffe293" d="M'+x+' '+(y-2)+'h3v1h-3z"/>';
    }).join('');
    const cups=r.cups.slice(0,4).map((cup,i)=>'<g transform="translate('+(6+i*13)+' 0)" fill="'+(cup.gold?'#ffd963':'#c97845')+'">'+
      '<path d="M1 2H9V6H8V8H6V11H9V13H1V11H4V8H2V6H1Z"/><path d="M-1 3H1V6H-1ZM9 3H11V6H9Z" fill="#f4b46c"/><path d="M1 2H9V3H1ZM3 4H4V6H3Z" fill="#fff0bc"/></g>').join('');
    const portrait=r.visitor?'<image href="'+esc(root.CWContent.portrait(r.visitor.art))+'" x="70" y="24" width="18" height="26" preserveAspectRatio="xMidYMid meet"/>':'<path d="M79 26L81 34L86 37L81 39L79 46L77 39L72 37L77 34Z" fill="#bd7761"/>';
    return '<svg viewBox="0 0 96 60" class="hearth-mini" aria-hidden="true" shape-rendering="crispEdges">'+
      '<path fill="#1e1024" d="M0 12H96V20H93V54H96V58H90V60H83V58H13V60H6V58H0V54H3V20H0Z"/>'+
      '<path fill="#8b4340" d="M4 18H92V54H4Z"/><path fill="#50283b" d="M5 21H91V53H5Z"/>'+
      '<path fill="#23162c" d="M6 24H26V37H6ZM6 39H26V51H6ZM69 23H89V51H69Z"/>'+
      '<path fill="#d4884a" d="M1 13H95V15H1ZM3 17H93V18H3ZM1 54H95V56H1ZM5 37H27V38H5ZM68 22H90V23H68ZM68 50H90V51H68Z"/>'+
      '<path fill="#f7c877" d="M2 13H64V14H2ZM6 54H57V55H6ZM28 22H30V51H28ZM65 22H67V51H65Z"/>'+
      '<path fill="#ad6250" d="M31 53V32H34V28H38V24H42V22H54V24H58V28H62V32H64V53Z"/>'+
      '<path fill="#200e24" d="M33 53V34H36V30H40V26H44V24H52V26H56V30H60V34H62V53Z"/>'+
      '<path class="hearth-flame" d="M36 50V43H38V38H40V42H43V36H46V30H48V27H50V35H53V42H55V37H58V44H60V50Z"/>'+
      '<path fill="#fff0a1" d="M41 50V46H44V43H46V39H49V44H52V46H55V50Z"/>'+
      '<path fill="#512034" d="M34 48H37V51H59V48H61V53H34Z"/><path fill="#ef914a" d="M37 50H41V51H37ZM43 51H52V52H43ZM54 50H59V51H54Z"/>'+
      books+cups+portrait+'</svg>';
  }
  const charms=(r,esc)=>r.ornaments.map(o=>'<i title="'+esc(o.name)+'">'+esc(o.emblem)+'</i>').join('');
  function lobby(data,options,esc) {
    const r=room(data,options);
    const goalName=r.next?'Next · '+r.next.name:flames[r.flame];
    const task=r.next?.how || 'Visit your parlor';
    return '<button type="button" class="hearth-seal" data-flame="'+r.flame+'" data-cw="journal" data-value="hearth" aria-label="'+
      esc('Visit the parlor hearth. '+goalName+'. '+task)+'">'+miniature(r,esc)+
      '<span><b>'+esc(goalName)+'</b><small>'+esc(task)+'</small></span><em aria-hidden="true">›</em>'+
      (r.ornaments.length?'<span class="hearth-charms" aria-hidden="true">'+charms(r,esc)+'</span>':'')+'</button>';
  }

  function chapter({data,options,esc,button,num}) {
    const r=room(data,options);
    const visiting=r.visitor;
    const shelf=r.cups.map(c=>'<div class="hearth-cup'+(c.gold?' gilded':'')+'"><strong>'+esc(c.name)+'</strong><small>'+
      (c.gold?'Gold':'Bronze')+' · '+num(c.clears)+(c.clears===1?' win':' wins')+'</small></div>').join('');
    const books=r.spells.map(s=>'<span>'+esc(s.name)+'</span>').join('');
    const guests=r.guests.map(f=>'<button type="button" class="hearth-guest'+(rare(f)?' scarce':'')+'" aria-pressed="'+(r.pinned===f)+
      '" data-cw="journal-invite" data-value="'+esc(f.id)+'"><img loading="lazy" alt="" src="'+esc(root.CWContent.portrait(f.art))+'"><span>'+
      esc(f.name)+'<small>'+esc(f.rarity)+(r.pinned===f?' · Pinned':'')+'</small></span></button>').join('');
    return '<div class="hearth-room" data-flame="'+r.flame+'">'+miniature(r,esc)+'<div><strong>'+flames[r.flame]+'</strong>'+
      (milestones[r.flame]?'<p>'+milestones[r.flame]+' to light '+flames[r.flame+1]+'.</p>':'<p>Your fire carries the light of Endless.</p>')+
      (r.next?'<small>Next · '+esc(r.next.name)+'　'+esc(r.next.how)+'</small>':'')+'</div></div>'+
      '<h3>'+(visiting?esc(visiting.name)+' is visiting':'Familiar visitors')+'</h3>'+
      (guests?'<p>Guests rotate with each campaign. Pin a portrait to keep its owner here.</p>'+
        (r.pinned?button('journal-rotate','Rotate visitors again'):'')+
        '<details id="hearth-guests"><summary>Invite a Familiar · '+r.guests.length+'</summary><div class="hearth-gallery">'+guests+'</div></details>':
        '<p>Discover or unlock a Familiar in a campaign to welcome your first visitor.</p>')+
      '<h3>Trophy shelf · '+r.cups.length+'</h3>'+(shelf?'<div class="hearth-shelf">'+shelf+'</div>':
        '<p>Beat a boss in a campaign to earn its cup. Win in one hand or defeat it three times for gold.</p>')+
      '<details id="hearth-library"><summary>Spell library · '+r.spells.length+'</summary>'+(books?'<div class="hearth-library">'+books+'</div>':
        '<p>Discover spells, constellations and spectral cards to fill the shelves.</p>')+'</details>'+
      '<h3>Decorations</h3>'+(r.ornaments.length?'<div class="hearth-ornaments">'+r.ornaments.map(o=>'<span>'+esc(o.emblem)+'　'+esc(o.name)+'</span>').join('')+'</div>':
        '<p>Discover 20 collection entries for an enchanted inkwell or complete a weekly Familiar goal for a seasonal keepsake.</p>');
  }
  function act({name,value,data,options,announce}) {
    if(name!=='journal-invite' && name!=='journal-rotate')return;
    const visitor=name==='journal-invite' && room(data,options).guests.find(f=>f.id===value);
    if(name==='journal-invite' && !visitor)return;
    const guests={...options.getSettings().parlorGuests};
    if(visitor)guests[data.profile.id]=visitor.id;
    else delete guests[data.profile.id];
    options.setSetting('parlorGuests',guests);
    announce(visitor?visitor.name+' will stay by your fire.':'Guests will rotate with each campaign.');
    const gallery=root.document?.getElementById('hearth-guests');
    if(gallery) {
      const focus=visitor ? gallery.querySelector('[aria-pressed="true"]') : gallery.querySelector('summary');
      focus?.focus({preventScroll:true});
      focus?.scrollIntoView({block:'nearest'});
    }
  }
  root.CWJournal?.register('hearth',{order:35,title:'Parlor hearth',art:'owl',render:chapter,act,
    summary:data=>{
      const r=room(data);
      return flames[r.flame]+' · '+r.cups.length+(r.cups.length===1?' trophy':' trophies')+
        ' · '+r.spells.length+(r.spells.length===1?' book':' books');
    }});
  const api={room,lobby,chapter,act};
  root.CWHearth=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
