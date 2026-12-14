// Mastery is a view of campaign records. Equipping a back is the only new
// persisted state. No rewards modify the deck, payouts, card powers or RNG.
(function(root) {
  'use strict';
  const game = () => root.CW || require('./engine');
  const positive = n => Number.isFinite(n) && n > 0 ? n : 0;
  const distinct = map => Object.values(map || {}).filter(n=>positive(n)).length;
  const clears = 12, familiarTarget = 12;
  // Each back has its own engraved central figure, contrasting ink and enamel.
  const plates = {
    arcane:['Starfall','#513571','#ead1ff','M32 18L38 38L55 44L38 50L32 70L26 50L9 44L26 38Z'],
    alchemist:['Alembic','#165352','#a9f7db','M24 22H40M28 22V36L14 60Q13 66 20 66H44Q51 66 50 60L36 36V22M21 48Q26 44 32 48T43 48M32 55V60M29 58H35'],
    oracle:['Second sight','#294764','#b7e2ff','M10 44Q32 15 54 44Q32 73 10 44ZM32 33L40 44L32 55L24 44Z'],
    gossip:['Court crown','#753648','#fec3d3','M13 32L25 42L32 27L39 42L51 32L45 56H19ZM20 60H44M32 45V50'],
    thornmail:['Briar shield','#245c3a','#d8f5a4','M32 24L49 31L45 52L32 66L19 52L15 31ZM32 56V33L37 38M32 47L23 40M32 52L41 45'],
    cinder:['Kindled rose','#792d31','#ffd0a9','M32 22Q43 29 41 42L48 37Q55 56 32 66Q9 57 16 38L22 42Q21 32 32 22ZM32 43Q21 57 32 63Q43 57 32 43Z'],
    mosaic:['Cut crystal','#473c86','#ffc477','M32 22L51 44L32 66L13 44ZM32 22L24 44L32 66L40 44ZM13 44H51'],
    orchard:['Orchard pear','#36592f','#ffe18d','M32 30Q43 30 42 42Q59 62 32 65Q5 62 22 42Q21 30 32 30ZM32 30Q34 21 46 22Q44 30 32 30Z'],
    inkbound:['Raven quill','#353459','#d1d0ff','M15 64L40 35M21 57Q17 24 49 24L46 39L38 42L44 44Q38 57 21 57Z'],
    vault:['Coffers','#524028','#ffdd83','M28 40A10 10 0 1 1 36 40L39 62H25ZM22 31H15M49 31H42'],
    forge:['Anvil','#743f32','#ffd1b3','M11 33H53V39H46Q35 48 40 54L46 57V60H18V57L24 54Q29 44 20 44ZM24 39H40'],
    hush:['Pine echoes','#1e4740','#a3dfc8','M32 23L18 41H24L14 54H50L40 41H46ZM32 54V65'],
    emberchain:['Twin links','#823922','#ffeca9','M30 41L40 29Q52 24 49 38L37 51L32 50M34 47L24 59Q12 64 15 50L27 37L32 38M26 50L38 38'],
    moonlace:['Silver moon','#3b4878','#c0e9ff','M39 23A21 21 0 1 0 48 56A19 19 0 0 1 39 23ZM43 31V45M36 38H50'],
    prism:['Northern light','#3d447c','#9af4de','M32 24L53 60H11ZM32 24V60M13 43L32 49L52 33M32 49L52 42']
  };
  const seals = {
    'High Card':['✧','#d3d6fe',25],Pair:['♢','#ffe39d',20],'Two Pair':['❖','#a6e9ff',12],
    'Three of a Kind':['✤','#f2a8cc',8],Straight:['✦','#abecc4',8],Flush:['✿','#ffc7a3',8],
    'Full House':['♜','#eab4ff',5],'Four of a Kind':['♛','#e9d588',3],
    'Straight Flush':['✶','#8af2f7',2],'Five of a Kind':['☀','#ffb077',2],
    'Flush House':['☾','#c5afff',2],'Flush Five':['✵','#fffac3',1]
  };
  function back(id) {
    if (!Object.hasOwn(plates,id)) return '';
    const [,ink,enamel,path]=plates[id];
    return '<svg class="master-plate" viewBox="0 0 64 88" aria-hidden="true" fill="none" stroke="#f1c280" stroke-width="1.4" stroke-linejoin="round">'+
      '<rect x="1" y="1" width="62" height="86" rx="5" fill="'+ink+'"/>'+
      '<path d="M5 12L12 5H52L59 12V76L52 83H12L5 76ZM5 25L20 5M44 5L59 25M5 63L20 83M44 83L59 63"/>'+
      '<path d="M32 9L36 14L32 19L28 14ZM32 69L36 74L32 79L28 74Z" fill="#f1c280"/>'+
      '<path d="M9 21Q32 8 55 21V67Q32 80 9 67Z" stroke-dasharray="1 3"/>'+
      '<path d="'+path+'" stroke-width="2" stroke="'+enamel+'"/></svg>';
  }
  const deckEarned=(data,id)=>Object.hasOwn(plates,id) &&
    (positive(data.stats?.deckWins?.[id])>0 || positive(data.chronicle?.decks?.[id]?.clears)>=clears);
  function bossRank(data,id) {
    const record=data.chronicle?.bosses?.[id];
    return record?.perfect || record?.clears>=3 ? 2 : record?.clears ? 1 : 0;
  }
  function rewards(data) {
    const stats=data.stats || {}, cabinet=distinct(data.discovered), challenges=distinct(stats.challengeWins);
    const award=(id,kind,emblem,name,goal,count,target)=>({id,kind,emblem,name,goal,count:positive(count),target,earned:positive(count)>=target});
    return [
      award('ink','collection','✒','Enchanted inkwell','Discover 20 entries',cabinet,20),
      award('glass','collection','⚗','Glass reliquary','Discover 75 entries',cabinet,75),
      award('banner','challenge','⚑','Trial pennant','Win a challenge',challenges,1),
      award('laurel','challenge','❦','Laurel wreath','Win 5 different challenges',challenges,5),
      award('sky','endless','☾','Celestial veil','Reach ante 9 for a shifting night sky in Endless',stats.bestEndlessAnte,9),
      award('keeper','title','✦','Circle Keeper','Win a campaign',stats.wins,1),
      award('warden','title','♜','Wardbreaker','Defeat 5 bosses in one hand each',stats.oneShotBoss,5),
      award('champion','title','♛','Laureate','Win 10 different challenges',challenges,10),
      award('eclipse','title','✵','Eclipse Sovereign','Win at Blackstar',stats.stakeWins?.blackstar,1),
      award('stars','title','☀','Walker of Stars','Reach ante 12',stats.bestEndlessAnte,12)
    ];
  }
  const title=data=>rewards(data).filter(r=>r.kind==='title' && r.earned).at(-1)?.name || 'Apprentice';
  function palette(data) {
    const book=data.chronicle || {};
    return {
      back:deckEarned(data,data.masteryBack) ? data.masteryBack : '',
      decks:Object.keys(plates).filter(id=>deckEarned(data,id)),
      familiars:Object.keys(book.familiarHands || {}).filter(id=>book.familiarHands[id]>=familiarTarget),
      hands:Object.keys(seals).filter(id=>book.hands?.[id]?.played>=seals[id][2]),
      sky:data.stats?.bestEndlessAnte>=9
    };
  }
  function milestone(before,after) {
    const deck=after.decks.find(id=>!before.decks.includes(id));
    if (deck) return {title:'Deck mastery',art:'grimoire',name:plates[deck][0],hint:'Choose your new back in Journal › Mastery.'};
    const id=after.familiars.find(f=>!before.familiars.includes(f));
    const familiar=id && game().item(id);
    if (familiar) return {title:'Gilded portrait',art:familiar.art,name:familiar.name,hint:'A gold frame now marks this Familiar.'};
    const hand=after.hands.find(name=>!before.hands.includes(name));
    if (hand) return {title:'Hand mastery',art:'orb',name:hand,hint:'Your new seal shines when you score this hand.'};
  }
  function stamp(name) {
    if (!Object.hasOwn(seals,name)) return '';
    const [glyph,color]=seals[name];
    return '<span class="master-seal" aria-label="Mastered" style="--ms-ink:'+color+'">'+glyph+'</span>';
  }
  function render({data,esc,button}) {
    const g=game(), book=data.chronicle || {}, earned=palette(data);
    const row=(symbol,label,detail,done)=>'<div class="master-row'+(done?' is-earned':'')+'"><div>'+symbol+'</div><span><b>'+esc(label)+'</b><small>'+esc(detail)+'</small></span></div>';
    const grid=html=>'<div class="journal-grid">'+html+'</div>';
    const awardRows=rewards(data).map(r=>row(r.emblem,r.name,
      (r.earned ? (r.kind==='title'?'Title earned':'Earned') : Math.min(r.target,r.count)+' / '+r.target)+' · '+r.goal,r.earned)).join('');
    const decks=Object.entries(plates).map(([id,[name]])=>{
      const on=earned.back===id, can=earned.decks.includes(id);
      return '<article class="master-deck'+(can?' is-earned':'')+'" data-plate="'+id+'">'+back(id)+'<div><b>'+esc(name)+'</b>'+
        '<small>'+esc(g.DECKS[id].name)+'</small>'+(can ? button('journal-back',on?'Unequip':'Equip',on?'cw-primary':'',on?'':id) :
        '<small>'+positive(book.decks?.[id]?.clears)+' / '+clears+' clears</small>')+'</div></article>';
    }).join('');
    const hands=Object.keys(seals).map(id=>row(stamp(id),id,
      earned.hands.includes(id) ? 'Seal earned' : positive(book.hands?.[id]?.played)+' / '+seals[id][2]+' hands',earned.hands.includes(id))).join('');
    const familiars=Object.entries(book.familiarHands || {}).filter(([id,n])=>n>0 && g.item(id)?.kind==='familiar')
      .sort((a,b)=>b[1]-a[1]).map(([id,count])=>{
        const f=g.item(id), done=earned.familiars.includes(id);
        return row('<img alt="" src="'+esc(root.CWContent.portrait(f.art))+'">',f.name,done?'Gilded portrait':count+' / '+familiarTarget+' hands',done);
      }).join('');
    const bosses=Object.entries(book.bosses || {}).filter(([id,b])=>b.faced && Object.hasOwn(g.BOSSES,id)).map(([id,b])=>{
      const rank=bossRank(data,id);
      return row(rank===2?'♛':rank?'♜':'◇',g.BOSSES[id].name,
        ['Unbeaten','Bronze','Gold'][rank]+' · '+b.clears+(b.clears===1?' clear':' clears'),!!rank);
    }).join('');
    const section=(name,hint,items)=>'<details><summary>'+esc(name)+'</summary><p>'+esc(hint)+'</p>'+grid(items)+'</details>';
    return '<h3>'+esc(data.profile.name)+' · '+esc(title(data))+'</h3>'+
      '<p>Campaign play earns cosmetic rewards. Practice, seeded runs and scheduled challenges keep their own results.</p>'+
      section('Deck backs · '+earned.decks.length+' / '+Object.keys(plates).length,'Win once or clear 12 blinds across runs with a deck. Equip its back on any deck. Unequip to reveal your usual card style.',decks)+
      section('Gilded portraits · '+earned.familiars.length,'Trigger a Familiar in 12 scoring hands to gild its portrait at the table.',familiars || '<p>Trigger a Familiar to see its progress.</p>')+
      section('Hand seals · '+earned.hands.length+' / '+Object.keys(seals).length,'Score a hand often enough to add a luminous seal to its name.',hands)+
      section('Boss trophies','Defeat a boss to earn bronze. Clear it three times or beat the target in one hand to earn gold.',bosses || '<p>Face a boss to begin your trophy shelf.</p>')+
      section('Decorations and titles','Your highest earned title appears above. Each new ornament adds to your collection.',awardRows);
  }
  function act({name,value,options,data,announce}) {
    if (name!=='journal-back') return;
    if (!options.equipMasteryBack(value)) return announce('Earn this back before equipping it.');
    const page=()=>root.document?.querySelector('.journal-page[data-chapter="mastery"]');
    const previous=page(), selected=value || data.masteryBack;
    const expanded=Array.from(previous?.querySelectorAll('details') || [],section=>section.open);
    const body=previous?.closest('.cw-body'), top=body?.scrollTop;
    // Announcing re-renders the entire dialog. Restore the same printed back
    // even on Unequip, when the button's value changes from blank to its ID.
    announce(value ? plates[value][0]+' equipped.' : 'Usual card style restored.');
    const current=page();
    if (!current) return;
    current.querySelectorAll('details').forEach((section,i)=>{ section.open=expanded[i] || i===0; });
    if (body) body.scrollTop=top;
    const card=Array.from(current.querySelectorAll('.master-deck')).find(item=>item.dataset.plate===selected);
    card?.querySelector('button')?.focus({preventScroll:true});
  }
  const api={rewards,title,deckEarned,bossRank,back,stamp,palette,milestone,render,act};
  root.CWMastery=api;
  root.CWJournal?.register('mastery',{order:20,title:'Mastery',art:'king',render,act,
    summary:data=>title(data)+' · '+palette(data).decks.length+' backs earned'});
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
