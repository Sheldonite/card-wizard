(() => {
  'use strict';
  const {CW, CWP, CWProgress, CWSound: audio} = window;
  const $ = id => document.getElementById(id);
  const paths = {
    leaf:'<path d="M3 17c2-5 6-9 11-12M5 13C2 6 9 3 17 2c0 8-3 15-12 11Z"/>',
    mult:'<path d="m10 2-6 10h5l-1 6 8-12h-6z"/>',
    steel:'<path d="m10 2 7 3v5q0 5-7 8-7-3-7-8V5zM10 5v9"/>',
    lucky:'<path d="M10 9C2 10 2 3 6 3q4 0 4 5 0-6 4-5c4 1 4 6-3 7 8-1 8 6 4 6-4 0-5-5-5-5q0 5-4 7m3-8c-6 9-11-2-1-1"/>',
    repeat:'<path d="M4 8a6 6 0 1 1 0 5M4 3v5h5"/>',
    book:'<path d="M2 4.5c3-.8 6-.8 8 1 2-1.8 5-1.8 8-1v11c-3-.8-5.8-.8-8 1-2.2-1.8-5-1.8-8-1zM10 5.5v11"/>',
    sound:'<path d="M3 8h3l4-4v12l-4-4H3zM13 7c2 1.4 2 4.6 0 6m2-9c4.8 3.2 4.8 8.8 0 12"/>',
    mute:'<path d="M3 8h3l4-4v12l-4-4H3zM13 8l4 4m0-4-4 4"/>',
    settings:'<path d="m8.4 2.5-.5 1.9-1.5.9-1.8-.6-1.7 2.9 1.4 1.4v1.9l-1.4 1.4 1.7 2.9 1.8-.6 1.5.9.5 1.9h3.2l.5-1.9 1.5-.9 1.8.6 1.7-2.9-1.4-1.4V9l1.4-1.4-1.7-2.9-1.8.6-1.5-.9-.5-1.9z"/><circle cx="10" cy="10" r="2.5"/>',
    menu:'<path d="M3 5h14M3 10h14M3 15h14"/>',
    'arrow-left':'<path d="M16 10H4m5-5-5 5 5 5"/>',
    'arrow-right':'<path d="M4 10h12m-5-5 5 5-5 5"/>',
    eye:'<path d="M1.5 10s3.5-5.3 8.5-5.3 8.5 5.3 8.5 5.3-3.5 5.3-8.5 5.3S1.5 10 1.5 10Z"/><circle cx="10" cy="10" r="2.4"/>',
    spark:'<path d="M10 1.7c1.1 5.4 2.5 6.8 7.8 8.3-5.3 1.4-6.7 2.9-7.8 8.3C8.7 12.9 7.1 11.4 2 10c5.1-1.5 6.7-2.9 8-8.3z"/>',
    stars:'<path d="m7.5 3 1.4 4.8 4.6 1.5-4.6 1.6-1.4 4.8-1.6-4.8-4.4-1.6 4.4-1.5zm7.8 7.4 1 3 2.6.9-2.6 1-1 2.8-1-2.8-2.7-1 2.7-.9zM15 2v4m-2-2h4"/>',
    potion:'<path d="M7 2h6m-5 0v5l-4.7 6.7c-1.1 1.8.1 3.8 2.3 3.8h8.8c2.2 0 3.4-2 2.3-3.8L12 7V2M6.8 11.2c2 .6 3.6-1 6.5-.1"/>',
    chip:'<ellipse cx="10" cy="7" rx="7.5" ry="3.6"/><path d="M2.5 7v5.4c0 4.7 15 4.7 15 0V7m-11 4v3.5m7-3.5v3.5"/>',
    hand:'<path d="M6 9V5.7a1 1 0 0 1 2 0v2.5-4.3a1 1 0 0 1 2 0v4-4.8a1 1 0 0 1 2 0V8 4.9a1 1 0 0 1 2 0V10l1-2.4c.8-1.7 2.5-.6 2 .8l-1.4 5.3c-.5 2.2-1.9 3.8-4.4 3.8H9c-2 0-3-1.2-4-2.7L2.8 11c-.8-1.5.8-2.6 1.8-1.4l1.5 2z"/>',
    discard:'<path d="M4 6h12m-9-2h6m-8 2 1 11h8l1-11m-7 3 .4 5m3.6-5-.4 5"/>',
    coin:'<circle cx="10" cy="10" r="7.4"/><path d="m10 5 3.2 5-3.2 5-3.2-5z"/>',
    scroll:'<path d="M5 3h9a2 2 0 0 1 2 2v3h-4m-7-5c1.5 0 2 1 2 2v10c0 2-4 2-4 0v-2h4m0 4h7c1.5 0 2-1 2-2V8m-7 1h3m-3 3h3"/>',
    chevron:'<path d="m7 4 6 6-6 6"/>',play:'<path fill="currentColor" stroke="none" d="M5 2.8v14.4L17.1 10z"/>',
    cards:'<path d="m6 4 8-2 3 12-3 .8M3 6h9v11H3z"/><path d="m7.5 8.5 1.8 3-1.8 3-1.8-3z"/>',
    diamond:'<path d="m10 2 6 8-6 8-6-8z"/><path d="m10 6 3 4-3 4-3-4z"/>',check:'<path d="m3 10 4 4L17 4"/>'
  };
  function icon(key) {return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[key] || paths.spark)+'</svg>';}
  const vesselArt='<i class="vessel-art" aria-hidden="true"><i class="vessel-liquid"></i><i class="vessel-spill"></i><i class="vessel-drops"></i></i>';
  document.querySelectorAll('.score-components .score-vessel').forEach(vessel=>vessel.insertAdjacentHTML('afterbegin',vesselArt));
  document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
  const suits = {
    S:{name:'Spades',color:'#382b48',path:'M10 1C7.9 4.4 1.7 7.9 1.7 12.1c0 4.2 4.8 5.4 7.6 2.1-.4 2.3-1.2 3.7-3.1 5h7.6c-1.9-1.3-2.7-2.7-3.1-5 2.8 3.3 7.6 2.1 7.6-2.1C18.3 7.9 12.1 4.4 10 1Z',etch:'M4.8 12.2c-.6-2.1 1.4-4.2 3-5.6'},
    H:{name:'Hearts',color:'#a03253',path:'M10 18.8C8.3 16.8 1 11.6 1 6.5 1 1.1 7.2 0 10 4.8 12.8 0 19 1.1 19 6.5c0 5.1-7.3 10.3-9 12.3Z',etch:'M3.3 7c-.2-2.5 1.6-3.7 3.4-3.1'},
    C:{name:'Clubs',color:'#27483e',path:'M10 1.2a4.5 4.5 0 0 1 3.5 7.2c3.3-2 6.6.7 5.2 4.5-1.2 3.7-5.4 4.4-8 1.2.5 2.4 1.4 4 3.4 5.1H5.9c2-1.1 2.9-2.7 3.4-5.1-2.6 3.2-6.8 2.5-8-1.2-1.4-3.8 1.9-6.5 5.2-4.5A4.5 4.5 0 0 1 10 1.2Z',etch:'M7.5 5.4c0-1.3 1.3-2.3 2.6-2.2M3.3 12c0-1.2.7-2.1 1.9-2.2'},
    D:{name:'Diamonds',color:'#a13e30',path:'M10 0 18.4 10 10 20 1.6 10Z',etch:'m10 3 3.7 7-3.7 6.8L6.2 10z'}
  };
  const cardSetThemes = {
    'toadstool-coven': {
      S:{color:'#2f5e42',path:'M10 1.4C4.2 1.8 1.4 6.6 1.8 10.6c.3 2.5 3.1 2.7 6.3 2.3-.3 2.5-1 4.1-2.7 5.7h9.2c-1.7-1.6-2.4-3.2-2.7-5.7 3.2.4 6 .2 6.3-2.3.4-4-2.4-8.8-8.2-9.2Z',etch:'M6.2 6.2a1.1 1.1 0 1 0 .1 0M13.2 5.4a1 1 0 1 0 .1 0M10.2 8.8a1.2 1.2 0 1 0 .1 0'},
      H:{color:'#b44032',path:'M10 18.8C7.8 16.4 1.2 11.4 1.2 6.5c0-4.6 5.6-6.2 8.8-1.9 3.2-4.3 8.8-2.7 8.8 1.9 0 4.9-6.6 9.9-8.8 12.3Z',etch:'M5.4 6.6a1 1 0 1 0 .1 0M14.2 6.8a1 1 0 1 0 .1 0M10 11.8a1.1 1.1 0 1 0 .1 0'},
      C:{color:'#24563b',path:'M10 1.4c3 0 5 2.4 4.2 5.4 2.8-1.4 5.6 1 4.6 4.4-1 3.3-4.6 4-7.4 1.6.4 2.3 1.2 4.1 3 5.8H5.6c1.8-1.7 2.6-3.5 3-5.8-2.8 2.4-6.4 1.7-7.4-1.6-1-3.4 1.8-5.8 4.6-4.4C5 3.8 7 1.4 10 1.4Z',etch:'M10 4.8v6.2M6.2 9.6 10 11l3.8-1.4'},
      D:{color:'#b06a26',path:'M10 .8C13.6 4.4 17.8 7.8 18 11c-.2 3.2-4.4 5.8-8 8.4C6.4 16.8 2.2 14.2 2 11c.2-3.2 4.4-6.6 8-10.2Z',etch:'M4.6 9.2c3.2 1.8 7.6 1.8 10.8 0M10 3.2v4.8'}
    },
    'owl-observatory': {
      S:{color:'#2a3a74',path:'M10 .8c-2 4-8 7.4-8 11.4 0 3.8 4.3 4.8 7 1.9-.4 2.2-1.2 3.6-3 4.9h8c-1.8-1.3-2.6-2.7-3-4.9 2.7 2.9 7 1.9 7-1.9 0-4-6-7.4-8-11.4Z',etch:'M10 4.6l1 2.7 2.8 1-2.8 1-1 2.7-1-2.7-2.8-1 2.8-1Z'},
      H:{color:'#a33a5e',path:'M10 18.8C8 16.6 1.2 11.4 1.2 6.4 1.2 1.3 7.1.3 10 4.8 12.9.3 18.8 1.3 18.8 6.4c0 5-6.8 10.2-8.8 12.4Z',etch:'M10 7.2l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8Z'},
      C:{color:'#2b5d68',path:'M10 1.2a4.3 4.3 0 0 1 3.4 7c3.2-1.8 6.4.8 5 4.4-1.1 3.4-5.1 4.1-7.6 1.1.4 2.3 1.3 4 3.2 5.2H6c1.9-1.2 2.8-2.9 3.2-5.2-2.5 3-6.5 2.3-7.6-1.1-1.4-3.6 1.8-6.2 5-4.4a4.3 4.3 0 0 1 3.4-7Z',etch:'M10 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M6.2 10.6a1.4 1.4 0 1 0 0 2.8M13.8 10.6a1.4 1.4 0 1 0 0 2.8'},
      D:{color:'#b57924',path:'M10 .4 13 7l6.6 3-6.6 3-3 6.6L7 13 .4 10 7 7Z',etch:'M10 4.5 11.5 8.5 15.5 10 11.5 11.5 10 15.5 8.5 11.5 4.5 10 8.5 8.5Z'}
    },
    'teacup-dragons': {
      S:{color:'#2c5d63',path:'M10.4.8C7.6 4.4 2 7.4 2 11.8c0 4 4.4 5.2 7.1 2.2-.4 2.2-1.2 3.7-3 5h7.8c-1.8-1.3-2.6-2.8-3-5 2.7 3 7.1 1.8 7.1-2.2 0-3.2-2.4-5.6-4.2-7.8.2 2.2-.8 3.2-1.8 2.4C12.4 4.2 11.8 2.2 10.4.8Z',etch:'M8 12.2c-.4-2.2 1.2-4 2.8-5.4'},
      H:{color:'#b83a2c',path:'M10 18.8C7.8 16.4 1.4 11.6 1.4 6.6c0-4.4 5.4-5.8 8.6-1.8 3.2-4 8.6-2.6 8.6 1.8 0 5-6.4 9.8-8.6 12.2Z',etch:'M10 13.8c-2-1.6-3-3.6-1.8-5.6.8 1.2 1.8.8 2.2-.8 1.6 1.8 1.8 4.4-.4 6.4'},
      C:{color:'#3b6944',path:'M10 1.4c2.8 1.4 4.2 4.2 3.2 6.8 3-1.4 5.8.6 5.2 3.8-.6 3.2-4.6 4.4-7.6 1.8.4 2.2 1.2 3.9 3.1 5.2H6.1c1.9-1.3 2.7-3 3.1-5.2-3 2.6-7 1.4-7.6-1.8-.6-3.2 2.2-5.2 5.2-3.8-1-2.6.4-5.4 3.2-6.8Z',etch:'M10 4v7.6M5.4 10.8 10 11.6l4.6-.8'},
      D:{color:'#bd6b24',path:'M10 .6 18 10 10 19.4 2 10Z',etch:'M10 4c2.2 2 3.4 4 3.4 6S12.2 14 10 16c-2.2-2-3.4-4-3.4-6S7.8 6 10 4Z'}
    },
    'badger-alchemists': {
      S:{color:'#5a346e',path:'M7.4 1.4h5.2v2.4h-1v2.6c3.8 1.6 6.4 4.4 6.4 7.4 0 3-3.4 5-8 5s-8-2-8-5c0-3 2.6-5.8 6.4-7.4V3.8h-1V1.4Z',etch:'M5.4 13.2c2.4-1.2 6.8 1.2 9.2 0M8.6 10.2a1 1 0 1 0 .1 0'},
      H:{color:'#a8375a',path:'M10 18.8C8 16.6 1.2 11.6 1.2 6.5 1.2 1.2 7.2.2 10 4.8 12.8.2 18.8 1.2 18.8 6.5c0 5.1-6.8 10.1-8.8 12.3Z',etch:'M5.6 9.8c2.6-.8 6.2.8 8.8 0M7.4 6.4a.9.9 0 1 0 .1 0'},
      C:{color:'#276953',path:'M10 1.4a4.2 4.2 0 0 1 3.3 6.8c3.2-1.8 6.3.8 5 4.4-1.2 3.4-5.1 4.2-7.6 1.3.4 2.2 1.3 3.9 3.2 5.1H6.1c1.9-1.2 2.8-2.9 3.2-5.1-2.5 2.9-6.4 2.1-7.6-1.3-1.3-3.6 1.8-6.2 5-4.4a4.2 4.2 0 0 1 3.3-6.8Z',etch:'M7.8 5.2a1.3 1.3 0 1 0 2.4 0M5.2 11.4a1.1 1.1 0 1 0 2 0M12.8 11.4a1.1 1.1 0 1 0 2 0'},
      D:{color:'#b46b28',path:'M10 .6 17.6 7.4 15.2 16 10 19.6 4.8 16 2.4 7.4Z',etch:'M10 1.6v17M3.4 8l6.6 2.4L16.6 8'}
    },
    'goose-archmages': {
      S:{color:'#2e4484',path:'M10.8.8 4.4 12.4c-1.8.6-2.8 1.6-2.8 2.6 0 2 3.8 3.6 8.4 3.6s8.4-1.6 8.4-3.6c0-1-1-2-2.8-2.6L10.8.8Z',etch:'M6.2 13.6c2.2.8 5.4.8 7.6 0M10.4 7.2l.7 1.6 1.7.7-1.7.7-.7 1.6-.7-1.6-1.7-.7 1.7-.7Z'},
      H:{color:'#a82f4e',path:'M10 18.8C8 16.6 1.2 11.6 1.2 6.6c0-4.8 5.8-6 8.8-1.6 3-4.4 8.8-3.2 8.8 1.6 0 5-6.8 10-8.8 12.2Z',etch:'M6.4 7.8 7.6 5.2 10 7l2.4-1.8 1.2 2.6Z'},
      C:{color:'#3c5234',path:'M10 1.2a4.4 4.4 0 0 1 3.4 7c3.3-1.9 6.5.8 5.1 4.5-1.2 3.5-5.2 4.2-7.8 1.2.4 2.3 1.4 4 3.3 5.1H6c1.9-1.1 2.9-2.8 3.3-5.1-2.6 3-6.6 2.3-7.8-1.2-1.4-3.7 1.8-6.4 5.1-4.5a4.4 4.4 0 0 1 3.4-7Z',etch:'M10 3.8v11.4M7.2 7.4h5.6'},
      D:{color:'#b07822',path:'M10 .6 18.2 10 10 19.4 1.8 10Z',etch:'M10 4.6 14 10 10 15.4 6 10ZM10 7.6v4.8'}
    }
  };
  let cardStyle, cardSet;
  function suitSpec(suit,setOverride){
    const activeSet=setOverride===undefined?cardSet:setOverride;
    const custom=activeSet && cardSetThemes[activeSet.id]?.[suit];
    return custom ? {...suits[suit],...custom} : suits[suit];
  }
  function pip(suit,attr='',setOverride) {return '<svg viewBox="0 0 20 20" aria-hidden="true" '+attr+'><path fill="currentColor" d="'+suitSpec(suit,setOverride).path+'"/></svg>';}
  function stampedPip(suit,x,y,style='',setOverride) {
    const s=suitSpec(suit,setOverride);
    return '<svg viewBox="0 0 20 20" aria-hidden="true" class="pip '+style+'" style="left:'+x+'%;top:'+y+'%"><path fill="currentColor" d="'+s.path+'"/><path class="pip-etch" d="'+s.etch+'"/></svg>';
  }
  const left=25, right=75, center=50, top=15, bottom=85;
  const pairRows=ys=>ys.flatMap(y=>[[left,y],[right,y]]);
  const spots={
    2:[[center,top],[center,bottom]],3:[[center,top],[center,50],[center,bottom]],
    4:pairRows([top,bottom]),5:[...pairRows([top,bottom]),[center,50]],
    6:pairRows([top,50,bottom]),7:[...pairRows([top,50,bottom]),[center,32]],
    8:[...pairRows([top,50,bottom]),[center,32],[center,68]],9:[...pairRows([top,38,62,bottom]),[center,50]],
    10:[...pairRows([top,38,62,bottom]),[center,27],[center,73]]
  };
  const faceNames={11:'Jack',12:'Queen',13:'King',14:'Ace'};
  const rankText=rank=>({11:'J',12:'Q',13:'K',14:'A'})[rank] || String(rank);
  const cardName=c=>(faceNames[c.rank] || c.rank)+' of '+suits[c.suit].name;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=n=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:2});
  const compact=n=>Math.abs(n)>=1e7?Number(n).toExponential(2):num(n);
  const prefKey='card-wizard.settings.1';
  function read(key) {try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
  function store(key,value) {try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
  const profileStore=CWProgress.createStore();
  let mastery=profileStore.getMastery();
  function applyCardStyle(){
    cardStyle=profileStore.getEquippedCardStyle();
    cardSet=profileStore.getEquippedCardSet();
    const root=document.documentElement;
    if(cardStyle){
      root.dataset.cardStyle=cardStyle.id;
      root.style.setProperty('--card-style-ink',cardStyle.color);
      root.style.setProperty('--card-style-art','url("'+CWContent.portrait(cardStyle.art)+'")');
    }else{
      delete root.dataset.cardStyle;
      root.style.removeProperty('--card-style-ink');
      root.style.removeProperty('--card-style-art');
    }
    if(cardSet){
      root.dataset.cardSet=cardSet.id;
      root.style.setProperty('--card-set-ink',cardSet.color);
      root.style.setProperty('--card-set-art','url("'+CWContent.portrait(cardSet.art)+'")');
    }else{
      delete root.dataset.cardSet;
      root.style.removeProperty('--card-set-ink');
      root.style.removeProperty('--card-set-art');
    }
  }
  applyCardStyle();
  function loadRun(){
    const saved=profileStore.getRun();
    return saved && (CW.restore ? CW.restore(saved) : saved);
  }
  let run=loadRun();
  let hasRun=Boolean(run);
  let showLobby=true;
  let suspendedRun=null;
  if(!run) run=CW.newRun(undefined,'arcane');
  const prefs={
    muted:false,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
    highContrast:false,roostHints:true,haptics:false,speed:1,musicVolume:1,effectVolume:1,sort:'rank',...read(prefKey)
  };
  const hapticLengths={select:8,swipe:8,xmult:16,brew:20,clear:26};
  let lastHaptic=-Infinity;
  function haptic(kind){
    if(!prefs.haptics || document.hidden || typeof navigator.vibrate!=='function')return;
    const now=performance.now();
    if(kind!=='clear' && kind!=='brew' && now-lastHaptic<65)return;
    if(navigator.vibrate(hapticLengths[kind]))lastHaptic=now;
  }
  function cancelHaptics(){
    if(typeof navigator.vibrate==='function')navigator.vibrate(0);
  }
  function scoringMultiplier(step){
    return Number(step.text?.match(/[×x]\s*([\d.]+)\s*mult/i)?.[1] ?? step.fact?.xmult ?? 0);
  }
  let fastForward=false, ffKey=false, ffPointerId=null, shakeTimer=null;
  const activeWaits=new Set();
  const effectiveSpeed=()=>(Number(prefs.speed) || 1)*(fastForward?3:1);
  const fxTime=ms=>ms/effectiveSpeed();
  function wait(ms){
    return new Promise(resolve=>{
      let remaining=ms, started=performance.now(), speed=effectiveSpeed(), timer=null;
      const finish=()=>{clearTimeout(timer);activeWaits.delete(entry);resolve();};
      const entry={
        reschedule(){
          const now=performance.now();
          remaining=Math.max(0,remaining-(now-started)*speed);
          started=now;
          speed=effectiveSpeed();
          clearTimeout(timer);
          if(remaining<=0)finish();
          else timer=setTimeout(finish,remaining/speed);
        }
      };
      activeWaits.add(entry);
      timer=setTimeout(finish,remaining/speed);
    });
  }
  function syncFastForward(){
    const next=busy && (ffKey || ffPointerId!==null);
    if(next===fastForward)return;
    fastForward=next;
    const badge=$('fast-forward-badge');
    if(badge){
      badge.hidden=!fastForward;
      badge.classList.toggle('is-active',fastForward);
    }
    for(const entry of [...activeWaits])entry.reschedule();
  }
  function clearFastForward(){
    const pointer=ffPointerId;
    ffKey=false;
    ffPointerId=null;
    syncFastForward();
    if(pointer!==null && $('felt').hasPointerCapture(pointer))$('felt').releasePointerCapture(pointer);
  }
  function triggerTableShake(){
    if(prefs.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const felt=$('felt');
    if(!felt)return;
    felt.classList.remove('cw-table-shake');
    void felt.offsetWidth;
    felt.classList.add('cw-table-shake');
    clearTimeout(shakeTimer);
    shakeTimer=setTimeout(()=>felt.classList.remove('cw-table-shake'),Math.max(120,fxTime(280)));
  }
  const selected=new Set();
  let swipePreviewFrame=0;
  let busy=false, currentHand=[], toastTimer, lastViewKey='', lastRecordedRunId='';
  let lastBossBannerKey='', lastEndlessBannerKey='', lastRecordedPuzzleKey='';
  let orderCardId=null;
  let unlockTimer;
  const unlockQueue=[];
  function showUnlock(){
    // Keep the hand and its counters clear until scoring finishes.
    if(unlockTimer || !unlockQueue.length || (busy && phoneLayout.matches))return;
    const reward=unlockQueue.shift(), notice=$('familiar-unlock');
    notice.innerHTML='<img'+CWFamiliarFrames.rarityAttribute(reward)+' alt="" src="'+esc(CWContent.portrait(reward.art))+'"><div><small>'+esc(reward.title)+'</small><b>'+esc(reward.name)+'</b><span>'+esc(reward.hint)+'</span></div>';
    notice.hidden=false;
    unlockTimer=setTimeout(()=>{
      notice.hidden=true;
      unlockTimer=null;
      showUnlock();
    },phoneLayout.matches ? 2800 : 4000);
  }
  function announceUnlocks(){
    for(const id of profileStore.takeFamiliarUnlocks()){
      const f=CW.item(id);
      unlockQueue.push({...f,title:'Familiar unlocked',hint:f.unlock});
    }
    for(const style of profileStore.takeCardStyleUnlocks()){
      unlockQueue.push({title:'Deck skin unlocked',name:style.name,art:style.art,hint:style.goal});
    }
    for(const set of profileStore.takeCardSetUnlocks()){
      unlockQueue.push({title:'Card set unlocked',name:set.name,art:set.art,hint:set.goal});
    }
    showUnlock();
  }
  function save(){
    if(run.playtest){
      $('save-note').textContent='Practice session';
      return;
    }
    const saved=hasRun && profileStore.saveRun(run);
    if (hasRun && CWChronicle.career(run)) {
      const next=profileStore.getMastery();
      const award=CWMastery.milestone(mastery,next);
      if (award) unlockQueue.push(award);
      mastery=next;
    }
    announceUnlocks();
    $('save-note').innerHTML='<i data-icon="check">'+icon('check')+'</i>'+
      (saved?'Run saved':hasRun?'Playing this session':'Choose a run');
  }
  function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1700);}
  function updatePrefs(){
    audio.setVolumes(prefs.musicVolume,prefs.effectVolume);
    audio.setMuted(prefs.muted);
    document.body.classList.toggle('still',!!prefs.reducedMotion);
    window.CWShopCat?.syncMotion?.();
    window.CWParlorCat?.syncMotion?.();
    document.body.classList.toggle('high-contrast',!!prefs.highContrast);
    const mute=$('sound-btn');
    mute.innerHTML='<i data-icon="sound">'+icon(prefs.muted?'mute':'sound')+'</i><span class="phone-label">'+(prefs.muted?'Muted':'Sound')+'</span>';
    mute.title=mute.ariaLabel=prefs.muted?'Enable sound':'Mute sound';
    mute.setAttribute('aria-pressed',String(prefs.muted));
    store(prefKey,prefs);
  }
  function setSetting(key,value){
    if(key==='speed') value=Math.min(3,Math.max(.5,Number(value)||1));
    if(key==='musicVolume' || key==='effectVolume') value=Math.min(1,Math.max(0,Number(value)||0));
    if(key==='haptics' && prefs.haptics && !value)cancelHaptics();
    prefs[key]=value;
    updatePrefs();
  }
  function sortedHand(){
    const cards=[...run.hand];
    if(run.cardOrderMode==='manual') return cards;
    const sort=run.cardOrderMode || prefs.sort;
    const suitOrder='SHCD';
    return cards.sort((a,b)=>{
      const rank=b.rank-a.rank, suit=suitOrder.indexOf(a.suit)-suitOrder.indexOf(b.suit);
      return sort==='suit'?suit || rank:rank || suit;
    });
  }
  function art(card,courtPortrait,activeSet){
    const wildInk=card.enhancement==='wild'?'<span class="wild-ink" aria-hidden="true"></span>':'';
    if(courtPortrait){
      const suitsBand=wildInk?'<span class="court-suits" aria-hidden="true">'+
        Object.keys(suits).map(suit=>pip(suit,'style="color:'+suitSpec(suit,activeSet).color+'"',activeSet)).join('')+'</span>':'';
      return '<span class="court-window" aria-hidden="true"></span>'+wildInk+
        '<img alt="" class="court" src="'+window.CWContent.portrait(courtPortrait)+'">'+suitsBand;
    }
    if(wildInk) return wildInk;
    if(card.rank===14) return '<div class="pips ace-orbit">'+stampedPip(card.suit,50,50,'ace',activeSet)+'<svg class="ace-spark" viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="m5 0 1.2 3.7L10 5 6.2 6.3 5 10 3.8 6.3 0 5l3.8-1.3z"/></svg></div>';
    return '<div class="pips">'+spots[card.rank].map(([x,y])=>stampedPip(card.suit,x,y,y>50?'invert':'',activeSet)).join('')+'</div>';
  }
  const enhancementIcons={bonus:'chip',mult:'mult',wild:'stars',glass:'diamond',steel:'steel',stone:'diamond',gold:'coin',lucky:'lucky'};
  const sealIcons={red:'repeat',gold:'coin',blue:'stars',purple:'scroll'};
  function cardMarkup(c,i,n,preview=false,packTarget=null,themeOverride=null){
    if(c.id===CW.IOU) {
      const note='Borrowed Tomorrows · IOU\nDiscard this IOU alone or with other cards to free its hand slot.';
      return '<button type="button" class="playing-card prismatic-iou" data-card="'+CW.IOU+'" aria-label="IOU, discard to repay" aria-pressed="'+selected.has(c.id)+'" '+CWCardTip.attribute(note)+'><b>IOU</b><small>Discard to repay</small></button>';
    }
    const activeStyle=themeOverride && 'cardStyle' in themeOverride ? themeOverride.cardStyle : cardStyle;
    const activeSet=themeOverride && 'cardSet' in themeOverride ? themeOverride.cardSet : cardSet;
    const courtFace=c.rank>=11 && c.rank<=13 ? faceNames[c.rank].toLowerCase() : '';
    const skinFrame=activeStyle && (courtFace || !activeSet);
    const frame=skinFrame ? activeStyle : activeSet;
    const frameType=skinFrame ? 'card-style' : 'card-set';
    const themeAttribute=frame ? ' data-'+frameType+'="'+esc(frame.id)+'"' : '';
    const courtPortrait=courtFace && frame ? frameType+'-courts/'+frame.id+'-'+courtFace : courtFace;
    const offset=i-(n-1)/2, rot=offset*Math.min(1.7,11/(n-1 || 1));
    const bonus=Object.hasOwn(enhancementIcons,c.enhancement)?c.enhancement:'';
    const suitMark=bonus==='wild'?'':pip(c.suit,'',activeSet);
    const rank=rankText(c.rank)+suitMark;
    const debuffed=!themeOverride && run.phase==='play' && CW.debuffed(run,c);
    const tally=c.tallyChips>0?'<span class="card-tally" aria-hidden="true">'+icon('chip')+'+'+esc(num(c.tallyChips))+'</span>':'';
    const label=[bonus==='stone'?'Stone card':cardName(c),bonus==='stone'?'':bonus,c.edition,c.seal && (c.seal+' seal'),tally && ('+'+num(c.tallyChips)+' permanent Chips'),debuffed && 'debuffed'].filter(Boolean).join(', ');
    const seal=c.seal?'<span class="wax-seal '+esc(c.seal)+'" aria-hidden="true">'+icon(sealIcons[c.seal])+'</span>':'';
    let face;
    if(bonus==='stone'){
      face='<span class="stone-face" aria-hidden="true">'+icon('diamond')+'</span>';
    }else{
      const watermark=!courtPortrait && suitMark?'<span class="compact-suit-art" aria-hidden="true">'+suitMark+'</span>':'';
      face='<span class="corner-rank">'+rank+'</span>'+art(c,courtPortrait,activeSet)+watermark+'<span class="corner-rank flipped">'+rank+'</span>';
    }
    const badge=bonus?'<span class="card-enhance" aria-hidden="true">'+icon(enhancementIcons[bonus])+'<b>'+esc(bonus)+'</b></span>':'';
    const finish=window.CWContent.cardFinish(c);
    const foilStamp=c.edition==='foil'?'<span class="foil-stamp" aria-hidden="true">'+icon('spark')+'</span>':'';
    const element=preview && !packTarget && !CWCardTip.mobile?'div':'button';
    const controls=packTarget
      ? 'type="button" data-cw="'+(packTarget.action==='target'?'target':'pack-target')+'" data-value="'+esc(c.id)+'" aria-pressed="'+packTarget.selected+'"'+(packTarget.disabled?' disabled':'')
      : preview?(CWCardTip.mobile?'type="button" aria-haspopup="dialog"':'role="img" tabindex="0"'):'type="button" data-card="'+esc(c.id)+'" draggable="false" aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight" aria-pressed="'+selected.has(c.id)+'"';
    return '<'+element+' '+controls+' class="playing-card'+(preview?' card-preview':'')+'"'+themeAttribute+' data-suit="'+esc(c.suit)+'" aria-label="'+esc(label)+'" data-edition="'+esc(c.edition || '')+'" data-enhanced="'+Boolean(bonus)+'" data-enhancement="'+esc(bonus)+'" data-debuffed="'+!!debuffed+'" '+CWCardTip.attribute(CWCardTip.details(c,debuffed))+' style="--suit:'+suitSpec(c.suit,activeSet).color+';--rot:'+rot+'deg;--arc:'+Math.min(10,offset*offset*.6)+'px">'+face+finish+foilStamp+seal+badge+tally+(debuffed?CWCardTip.cross:'')+'</'+element+'>';
  }
  function describeFamiliar(id){
    const i=run.familiars.indexOf(id);
    const it=i>=0&&(CW.ownedItem?.(run,'familiars',i) || CW.item(id));
    const box=$('relic-readout');
    box.hidden=!it;
    if(it)box.innerHTML='<strong>'+icon('spark')+esc(it.name)+'</strong><span>'+esc(it.description)+'</span>';
    if(it)window.CWContent.colorStats(box);
  }
  let observedRun;
  let familiarStates = new Map();
  function trackFamiliarUpgrades(){
    const next = new Map();
    run.familiars.forEach((ref,i)=>{
      const d = CW.ownedItem(run,'familiars',i);
      const key = d.baseId || d.id;
      const previous = familiarStates.get(key);
      const value = Number(d.stackAmount?.replace(/^x/,'') || 0);
      const gained = observedRun === run && ((d.edition && d.edition !== previous?.edition) ||
        (previous && value > previous.value));
      next.set(key,{edition:d.edition,value,at:gained ? performance.now() : observedRun === run && previous ? previous.at : -Infinity});
    });
    observedRun = run;
    familiarStates = next;
  }
  function upgradeAge(d){
    return performance.now() - (familiarStates.get(d.baseId || d.id)?.at ?? -Infinity);
  }
  function itemSlots(category,cap){
    const ids=run[category], spell=category==='consumables';
    return Array.from({length:Math.max(cap,ids.length)},(_,i)=>{
      const it=ids[i] && (CW.ownedItem?.(run,category,i) || CW.item(ids[i]));
      if(!it) return '<span class="item-slot slot-empty'+(spell?' spell-slot':'')+'" aria-hidden="true">'+icon(spell?'potion':'spark')+'</span>';
      const marks=[it.edition,it.sticker,it.status].filter(value=>typeof value==='string');
      const subtitle=marks.length?' ('+marks.join(', ')+')':'';
      const type=window.CWContent.cardType(it);
      const familiar=type==='familiar';
      const familyLabel=familiar ? it.rarity+' Familiar' : type==='pack' ? 'Booster' : type;
      const halo=familiar && window.CWBonds?.evolved(run,ids[i]);
      const gilded=familiar && mastery.familiars.includes(it.baseId || it.id);
      const label=familyLabel+' '+it.name+subtitle+': '+it.description+(halo?' Evolved bond.':'')+(gilded?' Gilded portrait.':'');
      const badge=marks.length?'<small class="item-mark" aria-hidden="true">'+esc(marks[0].charAt(0))+'</small>':'';
      const stack=it.stackAmount?'<small class="familiar-stack stat-'+(it.stackStat==='chips'?'chips':'mult')+'" aria-hidden="true">'+esc(it.stackAmount)+'</small>':'';
      const frame=window.CWFamiliarFrames;
      const tarotClass=familiar?' familiar-tarot'+(gilded?' master-portrait':''):'';
      const portrait='<img'+(familiar?' class="familiar-tarot-portrait"':'')+' src="'+esc(CWContent.portrait(it.art))+'" alt="">';
      const trim=familiar ? frame.tarotOrnament(it)+(halo?'<i class="bond-halo" aria-hidden="true">✦</i>':'') : '';
      const name='<b'+(familiar?' class="familiar-tarot-name"':'')+'>'+esc(it.name)+'</b>';
      const card='<button type="button" class="item-slot item-card'+tarotClass+'"'+(frame?.attribute(it) || '')+' data-family="'+type+'" data-item="'+esc(ids[i])+'" aria-expanded="false" data-slot="'+i+'" data-base-item="'+esc(it.baseId || it.id)+'" data-edition="'+esc(it.edition || '')+'" aria-label="'+esc(label)+'"'+(!spell && ids.length>1?' aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"':'')+' '+CWCardTip.attribute(CWCardTip.details(it))+'>'+portrait+trim+
        CWContent.typeBadge(type,true)+CWContent.cardFinish(it,upgradeAge(it))+badge+stack+(it.bossMuted?CWCardTip.cross:'')+name+'</button>';
      if(spell)return card;
      const grip=ids.length>1?'<span class="familiar-drag-handle" aria-hidden="true"></span>':'';
      return '<div class="item-slot familiar-slot" data-familiar-slot="'+i+'">'+card+grip+'</div>';
    }).join('');
  }
  function selectedInPlayOrder(){return currentHand.filter(c=>selected.has(c.id)).map(c=>c.id);}
  function handTitleMarkup(hand){
    const seal=mastery.hands.includes(hand.name) ? CWMastery.stamp(hand.name) : '';
    return seal+esc(hand.name)+' <span class="cast-hand-level"><span class="level-dot">· </span>Level '+esc(hand.level)+'</span>';
  }
  let lastPrompt, promptNode;
  function renderSelection(refreshRail=false){
    if(swipePreviewFrame){
      cancelAnimationFrame(swipePreviewFrame);
      swipePreviewFrame=0;
    }
    const selectedIds=selectedInPlayOrder();
    $('table-kitten').dataset.mood=run.hands===1 ? 'worried' : selectedIds.length ? 'watch' : 'idle';
    const hasDebt=selected.has(CW.IOU);
    document.querySelector('[data-action="play"]').disabled=busy || run.phase!=='play' || hasDebt;
    const view=selected.size && !hasDebt?CW.preview(run,selectedIds):null;
    if(refreshRail || ['fifth_reflection','hollow_crown'].includes(run.ferryman?.upgrade))renderPrismaticRail(selectedIds,view);
    const baseHand=view && CW.HANDS?.[view.name];
    const baseLv=view ? Math.max(1,view.level ?? run.levels?.[view.name] ?? 1) : 1;
    const baseChips=view ? (view.baseChips ?? (baseHand ? baseHand.chips + (baseLv - 1) * baseHand.chipStep : null)) : null;
    const baseMult=view ? (view.baseMult ?? (baseHand ? baseHand.mult + (baseLv - 1) * baseHand.multStep : null)) : null;
    if(baseChips!=null && baseMult!=null){
      const chipsText=compact(baseChips), multText=compact(baseMult);
      setCounter($('chips'),chipsText);
      setCounter($('mult'),multText);
    }else{
      $('chips').textContent=$('mult').textContent='\u2014';
      for(const id of ['chips','mult']) $(id).style.removeProperty('--score-digits');
    }
    const count=$('selected-count');
    if(!count.firstElementChild)count.innerHTML='<i class="pick-slot" aria-hidden="true"></i>'.repeat(5)+'<span class="visually-hidden"></span>';
    for(let i=0;i<5;i++)count.children[i].classList.toggle('filled',i<selected.size);
    count.lastElementChild.textContent=selected.size+' of 5 selected';
    const clearBtn=document.querySelector('[data-action="clear-selection"]');
    if(clearBtn)clearBtn.hidden=busy || selected.size===0 || run.phase!=='play';
    const area=$('cast-prompt');
    area.classList.remove('scoring');
    let prompt=view ? '<h3>'+handTitleMarkup(view)+'</h3>' : '';
    if(view && !view.blocked && !run.playtest && baseChips!=null && baseMult!=null){
      prompt+='<div class="hand-base" aria-hidden="true"><b>'+compact(baseChips)+'</b> <span>×</span> <b>'+compact(baseMult)+'</b></div>';
    }
    if(hasDebt)prompt='<h3>Repay the IOU</h3><p>Discard your selection to free the slot.</p>';
    if(view?.secondary)prompt+='<p>'+esc(view.name)+' + '+esc(view.secondary.name)+'</p>';
    const warning=view?.ruling;
    if(warning){
      prompt+='<p class="boss-warning'+(view?.blocked?' is-blocked':'')+'" role="status">'+esc(warning)+'</p>';
    }
    if(run.playtest){
      const deal=run.rehearsal || CWPlaytest.getDeal?.(run.playtest) || CWPlaytest.deals[run.playtest];
      if(deal){
        const used=!deal.puzzle && !deal.sandbox && run.stats.itemUses?.[run.playtest];
        const hint=deal.category==='lesson' ? window.CWWalkthrough?.lessonTip?.(run,selectedIds) || deal.hint : used ? deal.done : deal.hint;
        if(!view) prompt='<h3>'+esc(deal.title || CW.item(run.playtest)?.name || 'Playtest')+'</h3>';
        prompt+='<p class="practice-hint" aria-live="polite">'+esc(hint)+'</p>';
      }
    }else if(!warning && !hasDebt){
      const tip=window.CWWalkthrough?.selectionTip?.(run,selectedIds,view);
      if(tip)prompt+='<p class="cw-hand-tip" aria-live="polite">'+esc(tip)+'</p>';
    }
    if(prompt!==lastPrompt || area.firstChild!==promptNode){
      area.innerHTML=prompt || '<div class="cast-ornament">'+icon('cards')+'</div><h3>Pick up to 5</h3>';
      lastPrompt=prompt;
      promptNode=area.firstChild;
    }
    hand.closest('.table-column').classList.toggle('has-selection',selected.size>0);
    for(const card of $('hand').children){
      const id=card.dataset.card;
      const pressed=String(selected.has(id));
      if(card.getAttribute('aria-pressed')!==pressed)card.setAttribute('aria-pressed',pressed);
      card.classList.toggle('will-score',!!view?.scoring?.includes(id));
      card.classList.toggle('cw-lesson-card',run.playtest==='first_pair' && !selected.has(id) &&
        run.hand.find(c=>c.id===id)?.rank===(run.discards ? 2 : 13));
      card.querySelector('.boss-partial')?.remove();
      const part=view?.suppressed?.[id];
      if(part){
        const note=part==='rank'?'Rank chips disabled':'Enhancement disabled';
        card.querySelector(part==='rank'?'.corner-rank':'.card-enhance')?.insertAdjacentHTML('beforeend',
          '<span class="boss-partial" aria-label="'+note+'" title="'+note+'">&times;</span>');
      }
    }
    const willProc=new Set(view && run.familiars.length ? (CW.matchingFamiliars?.(run,selectedIds) || []) : []);
    const familiarCards=$('familiars').querySelectorAll('[data-item]');
    for(const slot of familiarCards){
      slot.classList.toggle('will-proc',Boolean(slot.dataset.item && willProc.has(slot.dataset.item)));
    }
    window.CWFamiliarLife?.preview($('familiars'),familiarCards,prefs.roostHints!==false ? view : null);
    updateOrderTools();
  }
  function setCounter(node,text){
    if(node.textContent!==text)node.textContent=text;
    if(node.style.getPropertyValue('--score-digits')!==String(text.length))node.style.setProperty('--score-digits',text.length);
  }
  function updateOrderTools(){
    const i=currentHand.findIndex(c=>c.id===orderCardId);
    const canMove=!busy && run.phase==='play' && i>=0 && orderCardId!==CW.IOU;
    for(const control of document.querySelectorAll('[data-move]')){
      const next=i+Number(control.dataset.move);
      control.disabled=!canMove || next<0 || next>=run.hand.length;
    }
    for(const card of $('hand').children) card.classList.toggle('order-target',canMove && card.dataset.card===orderCardId);
  }
  function renderHand(){
    if(drag?.isHandCard)finishDrag(false);
    currentHand=sortedHand();
    run.hand=currentHand;
    if(run.ferryman?.iouHeld && run.phase==='play')currentHand=[...currentHand,{id:CW.IOU}];
    if(!currentHand.some(c=>c.id===orderCardId))orderCardId=null;
    const hand=$('hand');
    hand.style.setProperty('--cards',Math.max(8,currentHand.length));
    hand.innerHTML=currentHand.map((c,i)=>cardMarkup(c,i,currentHand.length)).join('');
    $('hand-count').textContent=currentHand.length+' / '+CW.handSize(run);
    document.querySelectorAll('[data-sort]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.sort===(run.cardOrderMode || prefs.sort))));
  }
  function renderPrismaticRail(ids,view){
    const rail=$('prismatic-rail'), ferry=run.ferryman;
    const upgrade=window.CWFerryman.upgrades[ferry?.upgrade];
    const atMerchant=window.CWFerryman.docked(run) && !upgrade;
    rail.hidden=run.phase!=='play' || (!upgrade && !atMerchant);
    if(rail.hidden)return;
    const button=rail.querySelector('button');
    button.disabled=busy;
    button.dataset.action=atMerchant?'ferryman':'prismatic';
    button.querySelector('.prism-kind').textContent=atMerchant?'Prismatic upgrades':'Prismatic upgrade';
    button.querySelector('.prism-title').textContent=atMerchant?'The Ferryman':upgrade.name;
    button.querySelector('.prism-link').textContent=atMerchant?'Visit shop':'Details';
    const river=ferry.riverId && run.deck.find(card=>card.id===ferry.riverId);
    let action='';
    switch(ferry.upgrade){
      case 'hollow_crown': {
        const skips=view?.crownSkips;
        action=!skips?'1 free skip':skips.length>3?'Skipping '+skips.length+' ranks':'Skipping '+skips.map(rankText).join(', ');
        break;
      }
      case 'borrowed_tomorrows':
        action=ferry.iouHeld?'Discard the IOU':ferry.iouIndex!=null?'IOU in draw pile':CW.borrowChoices(run).length?'Peek at the draw':ferry.borrowed?'Repaid':'Draw pile empty';
        break;
      case 'uncut_gem': action=ferry.gemCall?'Called '+ferry.gemCall:!run.playedCount && !run.discardCount?'Call a hand':'Call complete'; break;
      case 'painted_river': action=river?'River · '+shortCard(river):!run.playedCount?'Set with first play':'River empty'; break;
      case 'witchlight_wick': action=ferry.wickStage==='asleep'?'Wick snuffed':ferry.wickStage==='lit'?'Next hand ×3':ferry.wickStage==='spent'?'Wick spent':'Snuff a Familiar'; break;
      case 'fifth_reflection': action=CW.reflectionChoices(run,ids).length?'Choose a retrigger':'Play four suits'; break;
    }
    const face=button.querySelector('.prismatic-river-face');
    face.hidden=!river;
    if(river){
      face.textContent=shortCard(river);
      face.style.color=river.enhancement==='stone'?'#555':suitSpec(river.suit,cardSet).color;
    }
    button.querySelector('.prism-status').textContent=action;
  }
  function shortCard(c){
    return c.enhancement==='stone'?'Stone':rankText(c.rank)+({S:'♠',C:'♣',H:'♥',D:'♦'})[c.suit];
  }
  function renderRoundScore(){
    const score=compact(run.score);
    $('round-score').textContent=score;
    // Portrait shares a line. Short landscape reserves a narrower score column.
    const side=document.querySelector('.side'), target=compact(run.target);
    side.style.setProperty('--tally-length',score.length+target.length+2);
    side.style.setProperty('--round-digits',score.length);
    side.toggleAttribute('data-long-target',target.length>5);
  }
  function renderTable(){
    const deckArt=document.querySelector('.deck-art');
    if(deckArt.dataset.plate!==mastery.back){
      deckArt.dataset.plate=mastery.back;
      deckArt.innerHTML=CWMastery.back(mastery.back);
    }
    $('felt').classList.toggle('master-sky', Boolean(mastery.sky && run.ante>8 && run.victory));
    // Read scroll positions before any writes can force a fresh layout.
    const familiarRail=$('familiars'), spellRail=$('spells'), grimCov=$('grimoire-covenants');
    const sameRun=observedRun===run;
    const familiarScroll=sameRun ? familiarRail.scrollLeft : 0;
    const spellScroll=sameRun ? spellRail.scrollLeft : 0;
    const covenantScroll=sameRun && grimCov ? grimCov.scrollLeft : 0;
    const info=CW.blindInfo(run), capacity=CW.capacity(run);
    selected.forEach(id=>{if(!(id===CW.IOU && run.ferryman?.iouHeld) && !run.hand.some(c=>c.id===id))selected.delete(id);});
    $('blind-name').textContent=info.name;$('blind-type').textContent=['Opening blind','Second blind','Boss blind'][run.blind];$('blind-token').className=['','big','boss'][run.blind];
    $('practice-tools').hidden=!run.playtest;
    const firstPair=run.playtest==='first_pair';
    $('felt').classList.toggle('cw-first-pair',firstPair);
    $('felt').classList.toggle('cw-pair-redraw',firstPair && run.discards>0);
    $('practice-tools').querySelector('[data-action="playtest"]').hidden=firstPair || Boolean(run.rehearsal);
    $('practice-tools').querySelector('[data-action="menu"]').textContent=run.rehearsal?'Return':firstPair?'Exit lesson':'Exit playtest';
    document.querySelector('.side').classList.toggle('campaign',!run.playtest);
    if(run.playtest){
      const deal=CWPlaytest.getDeal?.(run.playtest);
      $('blind-type').textContent=firstPair?'Guided deal':deal?.puzzle ? (deal.difficulty ? deal.difficulty+' Puzzle' : 'Arcane Puzzle') : deal?.sandbox ? 'Familiar Sandbox' : 'Practice deal';
    }
    if(run.blind===2 && !run.bossDisabled && run.phase==='play'){
      if(run.hands===1)$('blind-type').textContent='Last hand';
      else if(run.rehearsal?.journal==='bosses')$('blind-type').textContent='Boss practice';
    }
    const ledgerBtn=document.querySelector('[data-action="ledger"]');
    if(ledgerBtn) ledgerBtn.toggleAttribute('data-empty',!run.lastScore);
    window.CWBossAtmosphere?.applyTableTheme?.($('felt'), document.querySelector('.blind-box'), run);
    $('target').textContent=compact(run.target);$('reward').textContent='$'+info.reward;
    $('boss-rule').hidden=run.blind!==2;$('boss-rule').textContent=run.blind===2?info.description:'';
    if(run.blind===2) window.CWContent.colorStats($('boss-rule'));
    renderRoundScore();$('score-progress').style.width=Math.min(100,100*run.score/run.target)+'%';
    const progress=$('score-progress').parentElement;progress.setAttribute('aria-valuemax',run.target);progress.setAttribute('aria-valuenow',Math.min(run.score,run.target));
    $('hands').textContent=run.hands;$('discards').textContent=run.discards;$('money').textContent='$'+num(run.money);
    $('money').parentElement.toggleAttribute('data-long-purse',$('money').textContent.length>4);
    $('ante').textContent=run.ante;$('round').textContent=run.round;
    $('ante-limit').textContent=' / '+(run.rules?.anteLimit || run.anteLimit || 8);
    const stake=CW.STAKES?.[run.stakeId]?.name;
    const deck=CW.DECKS?.[run.deckId]?.name || 'Arcane Deck';
    $('deck-name').textContent=[deck,stake].filter(Boolean).join(' · ');
    const modePrefix=run.dailyKey?(run.grimoireMode?'Grimoire Daily · ':'Daily · '):run.sideSlot==='weekly'?'Weekly · ':run.grimoireMode?'Grimoire · ':'';
    $('run-status').textContent=showLobby?'Main menu':run.playtest?(run.rehearsal?.title || (firstPair?'The Two Kings':'Practice deal')):modePrefix+(['lost','won'].includes(run.phase)?'Run complete':run.phase==='shop'?'At market':'Run active');
    trackFamiliarUpgrades();
    familiarRail.innerHTML=itemSlots('familiars',capacity.familiars);
    delete familiarRail.dataset.previewBond;
    spellRail.innerHTML=itemSlots('consumables',capacity.consumables);
    window.CWTacticalHud?.decorateRoost?.(familiarRail, run, { enabled: prefs.roostHints !== false });
    $('familiar-count').textContent=run.familiars.length+' / '+capacity.familiars;$('spell-count').textContent=run.consumables.length+' / '+capacity.consumables;describeFamiliar(run.familiars[0]);
    const grimCurse=$('grimoire-curse'), grimBrew=$('grimoire-brew');
    if(grimCov){
      const html=window.CWGrimoire?.renderCovenantBar?.(run) || '';
      grimCov.innerHTML=html;
      grimCov.hidden=!html;
    }
    if(grimCurse){
      const html=run.phase==='play' ? (window.CWGrimoire?.renderActiveCurseBadge?.(run) || '') : '';
      grimCurse.innerHTML=html;
      grimCurse.hidden=!html;
    }
    if(grimBrew){
      const html=window.CWGrimoire?.canBrew?.(run) ? (window.CWGrimoire.renderBrewButton(run) || '') : '';
      grimBrew.innerHTML=html;
      grimBrew.hidden=!html;
    }
    const blindDetails=document.querySelector('.blind-details');
    const bossRule=run.blind===2 && !run.bossDisabled ? info.description : '';
    const bossTip=bossRule && window.CWBossAtmosphere?.themeFor?.(run.bossId)?.tip;
    const curseRule=grimCurse?.firstElementChild?.dataset.cardTip;
    const curseName=curseRule && window.CWGrimoire?.CURSES?.[run.activeCurse]?.name;
    blindDetails.hidden=!bossRule && !curseRule;
    $('blind-details-summary').textContent=bossRule || (curseName ? 'Curse · '+curseName : 'Cursed wager');
    blindDetails.setAttribute('aria-label',bossRule ? 'Boss rule for '+info.name : 'Active cursed wager');
    blindDetails.dataset.cardTip=(bossRule ? [info.name,bossRule,bossTip,curseRule] : [curseRule]).filter(Boolean).join('\n');
    const counts={S:0,H:0,C:0,D:0};
    for(const card of run.draw) if(card.enhancement!=='stone') counts[card.suit]++;
    $('deck-suits').innerHTML=Object.entries(counts).map(([suit,n])=>
      '<span data-suit="'+suit+'" aria-label="'+suits[suit].name+': '+n+'">'+pip(suit)+'<b>'+n+'</b>'+(run.phase==='play' && CW.debuffed(run,{suit})?CWCardTip.cross:'')+'</span>').join('');
    $('deck-count').textContent=(run.draw.length+Number(run.phase==='play' && run.ferryman?.iouIndex!=null))+' / '+run.deck.length;
    renderHand();
    document.querySelector('[data-action="play"]').disabled=busy || run.phase!=='play';
    document.querySelector('[data-action="discard"]').disabled=busy || run.phase!=='play' || run.discards<=0;
    renderSelection(true);
    familiarRail.scrollLeft=familiarScroll;
    spellRail.scrollLeft=spellScroll;
    if(grimCov)grimCov.scrollLeft=covenantScroll;
  }
  const phoneLayout=matchMedia('(max-width:760px), (orientation:landscape) and (max-width:1050px) and (max-height:500px)');
  const menuCoversTable=()=>run.phase==='shop' || run.phase==='select';
  phoneLayout.addEventListener('change',()=>{
    if(!phoneLayout.matches && !showLobby && menuCoversTable())renderTable();
  });
  function render(shouldSave=true){
    CWP.dismissPreview();
    CWP.dismissSell();
    // Full-screen menus own their inventory and never expose the table underneath.
    if(showLobby || (phoneLayout.matches && menuCoversTable()))trackFamiliarUpgrades();
    else renderTable();
    if(shouldSave)save();
    const atTable = !showLobby && (run.phase === 'select' || run.phase === 'play');
    const bossFight = !showLobby && run.phase === 'play' && run.blind === 2;
    const ended = !showLobby && ['lost','won'].includes(run.phase);
    const scene = ended ? 'curtain' : atTable ? (bossFight ? 'boss' : 'play') : 'menu';
    const bossKey = bossFight ? run.ante + ':' + (run.bossId || '') : '';
    const viewKey = bossFight ? 'boss:' + bossKey : scene;
    if(viewKey!==lastViewKey){
      audio.setCurtain(ended);
      if(!ended){
        if(bossFight) audio.setScene('boss',bossKey);
        else audio.setScene(scene);
      }
      lastViewKey=viewKey;
    }
    if(!busy){
      if(run.playtest && CWPlaytest.deals[run.playtest]?.puzzle && run.phase==='payout'){
        const pKey=(run.runId || '')+':'+run.playtest;
        if(pKey!==lastRecordedPuzzleKey){
          lastRecordedPuzzleKey=pKey;
          profileStore.recordPuzzleWin?.(run.playtest);
        }
      }
      if(!showLobby && run.phase==='play'){
        if(run.blind===2 && !run.bossDisabled && run.bossId){
          const bBannerKey=(run.runId || '')+':'+run.ante+':'+run.round+':'+run.bossId;
          if(bBannerKey!==lastBossBannerKey){
            lastBossBannerKey=bBannerKey;
            audio.event('boss-entry',CWDuels.motif(run.bossId));
            window.CWBossAtmosphere?.showBossBanner?.($('felt'), CW.BOSSES[run.bossId], run.bossId, {
              reducedMotion:prefs.reducedMotion, speed:prefs.speed,
              kicker:run.rehearsal?.journal==='bosses'?'Boss study':undefined
            });
          }
        }
        if(!run.playtest && run.ante>=10){
          const eBannerKey=(run.runId || '')+':endless:'+run.ante;
          if(eBannerKey!==lastEndlessBannerKey){
            lastEndlessBannerKey=eBannerKey;
            window.CWBossAtmosphere?.showEndlessBanner?.($('felt'), run.ante, { reducedMotion: prefs.reducedMotion, speed: prefs.speed });
          }
        }
      }
      if(!run.playtest && ['won','lost'].includes(run.phase) && run.runId && run.runId!==lastRecordedRunId){
        lastRecordedRunId=run.runId;
        const pid=profileStore.getProgress().profile?.id || 'default';
        window.CWRunHistory?.recordRun?.(pid,run,{won:run.phase==='won',itemName:id=>CW.item(id)?.name || id});
        if(run.dailyKey)window.CWDaily?.createTracker(undefined,pid).recordDailyRun(run,run.dailyKey);
      }
      CWP.sync();
      window.CWWalkthrough?.sync?.({page:CWP.getPage?.() || (showLobby?'lobby':run.phase),run});
    }
  }
  function toggle(c){
    if(busy || run.phase!=='play' || !c)return;
    orderCardId=c.id;
    if(selected.has(c.id)){selected.delete(c.id);audio.event('deselect');}
    else if(selected.size<5){selected.add(c.id);audio.event('select',selected.size-1);}
    else{toast('You can select up to 5 cards.');audio.event('error');return;}
    haptic('select');
    renderSelection();
  }
  function moveCard(id,position,restoreFocus=false){
    if(busy || CWP.isOpen() || run.phase!=='play')return false;
    const old=currentHand.findIndex(card=>card.id===id);
    if(id===CW.IOU || old<0 || position<0 || position>=run.hand.length || old===position)return false;
    const order=[...run.hand];
    order.splice(position,0,order.splice(old,1)[0]);
    run.cardOrderMode='manual';
    run.hand=order;
    orderCardId=id;
    renderHand();
    renderSelection();
    save();
    if(restoreFocus)focusCard(id);
    $('announce').textContent=cardName(order[position])+' moved to position '+(position+1)+'.';
    audio.event('select',position);
    return true;
  }
  function focusCard(id){
    [...$('hand').children].find(card=>card.dataset.card===id)?.focus({preventScroll:true});
  }
  function familiarSlot(ref, panel) {
    const index=run.familiars.indexOf(ref);
    if(index<0)return null;
    return panel ? panel.querySelector('[data-companion="'+index+'"]') : $('familiars').querySelector('[data-slot="'+index+'"]');
  }
  const frameTimers=new WeakMap();
  function familiarCue(fact, anchors, speed=prefs.speed, still=prefs.reducedMotion) {
    if(!fact?.familiarId || !anchors.source)return false;
    const id=CWMarket.splitVariant(fact.familiarId).id;
    const drew=CWFamiliarScoreFX.play(id,{...anchors,speed,reducedMotion:still,facts:fact});
    if(drew){
      const frame=anchors.source.matches?.('[data-familiar-frame]') ? anchors.source : anchors.source.querySelector?.('[data-familiar-frame]');
      if(frame){
        if(fact.charge){
          const item=CW.ownedItem(run,'familiars',run.familiars.indexOf(fact.familiarId));
          if(item?.charge){
            const trim=frame.querySelector('.cw-familiar-trim');
            if(trim){
              const updated={...item,charge:{...item.charge,value:fact.charge.after}};
              trim.outerHTML=CWFamiliarFrames.trim(updated,frame.classList.contains('familiar-tarot'));
            }
            const badge=frame.querySelector('.familiar-stack');
            if(badge && item.stackAmount)badge.textContent=item.stackAmount;
          }
        }
        clearTimeout(frameTimers.get(frame));
        frame.setAttribute('data-proc-active','');
        frame.setAttribute('data-proc-event',fact.event);
        if(id==='alabaster_finch' && fact.mult)frame.setAttribute('data-proc-solo','');
        if(id==='lattice_toad' && fact.contributors)frame.setAttribute('data-proc-ranks',fact.contributors.map((_,i)=>i+1).join(' '));
        if(id==='veil_firefly' && fact.contributors)frame.setAttribute('data-proc-suits',fact.contributors.map(entry=>entry.suit).join(' '));
        frameTimers.set(frame,setTimeout(()=>{
          for(const attr of ['data-proc-active','data-proc-event','data-proc-solo','data-proc-ranks','data-proc-suits'])frame.removeAttribute(attr);
        },480/speed));
      }
    }
    return drew;
  }
  function marketEventsFor(id){
    return window.CWFamiliarScoreFX?.marketEvents?.[id] || null;
  }
  // Depending on available height, the draw pile is a stack, a count or the Deck shortcut.
  function deckAnchor(){
    const stack=document.querySelector('.deck-stack');
    if(stack.getClientRects().length && getComputedStyle(stack).visibility==='visible'){
      const art=stack.querySelector('.deck-art');
      return art.getClientRects().length ? art : stack;
    }
    return document.querySelector('.quick-deck');
  }
  function visibleProcTarget(node){
    if(!node)return null;
    const rect=node.getBoundingClientRect();
    if(!rect.width || !rect.height)return null;
    const body=node.closest?.('.cw-body')?.getBoundingClientRect();
    const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
    return x>=Math.max(0,body?.left ?? 0) && x<=Math.min(window.innerWidth ?? Infinity,body?.right ?? Infinity)
      && y>=Math.max(0,body?.top ?? 0) && y<=Math.min(window.innerHeight ?? Infinity,body?.bottom ?? Infinity) ? node : null;
  }
  function growthText(growth){
    const value=Number(growth.after.toFixed(2));
    if(growth.stat==='xmult')return '×'+value+' Mult';
    return '+'+value+(growth.stat==='chips'?' Chips':' Mult');
  }
  function procWitness(rack, item, label, value, stat){
    const tile=document.createElement('div');
    tile.className='familiar-proc-witness';
    const icon=document.createElement('span');
    if(item){
      icon.className='proc-witness-portrait';
      const portrait=document.createElement('img');
      portrait.src=CWContent.portrait(item.art);
      portrait.alt='';
      icon.append(portrait);
      if(item.kind==='familiar'){
        icon.dataset.rarity=item.rarity;
        icon.setAttribute('data-familiar-frame',CWMarket.splitVariant(item.id).id);
        if(item.edition)icon.setAttribute('data-familiar-edition',item.edition);
        icon.insertAdjacentHTML('beforeend',CWFamiliarFrames.ornament(item));
      }
    }else icon.className='proc-witness-purse';
    const caption=document.createElement('span');
    caption.textContent=label;
    if(value){
      const amount=document.createElement('strong');
      amount.setAttribute('data-stat',stat);
      amount.textContent=value;
      caption.append(amount);
    }
    tile.append(icon,caption);
    rack.append(tile);
    return tile;
  }
  async function playFamiliarEvents(card, discardCards=[]) {
    const events=CW.drainFamiliarEvents(run);
    if(!events.length)return;
    const panel=document.querySelector('.cw-backdrop:not([hidden]) .cw-dialog');
    const messages=[];
    let discardBeat=false, marketBeat=0, rack, wallet;
    function witness(...args){
      if(!rack){
        rack=document.createElement('div');
        rack.className='familiar-proc-witnesses';
        rack.setAttribute('aria-hidden','true');
        panel.querySelector('.familiar-proc-witnesses')?.remove();
        panel.append(rack);
        setTimeout(()=>rack.remove(),Math.max(1100,1500/prefs.speed));
      }
      return procWitness(rack,...args);
    }
    for(const fact of events){
      const id=CWMarket.splitVariant(fact.familiarId).id;

      const market=marketEventsFor(id)?.includes(fact.event);
      if(!market && !(fact.event==='discard' && discardCards.length))continue;
      let source=familiarSlot(fact.familiarId,panel);
      const spell=fact.created?.find(entry=>entry.category==='consumables');
      let consumable=spell && (panel ? panel.querySelector('[data-owned-category="consumables"][data-slot="'+spell.index+'"]') : $('spells').children[spell.index]);
      let money=panel ? null : $('table-purse');
      if(panel && !visibleProcTarget(source)){
        const item=CW.ownedItem(run,'familiars',run.familiars.indexOf(fact.familiarId));
        if(!item)continue;
        const value=fact.growth ? growthText(fact.growth) : fact.money ? '+$'+fact.money : fact.freeReroll ? 'Free Reroll' : '';
        source=witness(item,item.name,value,fact.growth ? (fact.growth.stat==='chips'?'chips':'mult') : 'money');
      }
      if(panel && (fact.money || fact.debt)){
        wallet ||= visibleProcTarget(panel.querySelector('.pack-purse')) || visibleProcTarget(panel.querySelector('.cw-purse'))
          || witness(null,'Coin purse','$'+run.money.toLocaleString(),'money');
        money=wallet;
      }
      if(panel && spell && !visibleProcTarget(consumable)){
        const created=CW.item(spell.id);
        consumable=witness(created,created.name);
      }
      const startDelay=market && !prefs.reducedMotion ? Math.min(240,marketBeat*110) : 0;
      const neighborRef=fact.victimId || fact.copiedFrom;
      const neighbor=neighborRef ? familiarSlot(neighborRef,panel) : null;
      const deck=panel ? null : deckAnchor();
      if(!familiarCue(fact,{source,card,cards:discardCards,consumable,money,deck,neighbor,startDelay}))continue;
      if(market)marketBeat++;
      let soundStep=0;
      if(market){
        const double=(id==='brass_lantern' && spell) || (id==='silken_broker' && fact.debt)
          || (id==='shopbell_sprite' && fact.freeReroll);
        soundStep=double ? 2 : 1;
      }
      const sound=(fact.charge?'charge-':'proc-')+id;
      if(startDelay)setTimeout(()=>{if(source?.isConnected)audio.event(sound,soundStep);},startDelay/prefs.speed);
      else audio.event(sound,soundStep);
      const name=CW.item(fact.familiarId).name;
      if(fact.money)messages.push(name+' earned $'+fact.money+'.');
      if(spell)messages.push(name+' created '+CW.item(spell.id).name+'.');
      if(fact.growth)messages.push(name+' grew to '+growthText(fact.growth)+'.');
      if(fact.levelUp)messages.push(name+' raised '+fact.levelUp.hand+' to Lv.'+fact.levelUp.after+'.');
      if(fact.freeReroll)messages.push(name+' granted a free reroll.');
      if(fact.debt)messages.push(name+' covered $'+fact.debt.borrowed+' on credit.');
      if(fact.cardAdded)messages.push(name+' added a card to your deck.');
      if(fact.extraDiscards)messages.push(name+' added +'+fact.extraDiscards+' discard.');
      if(fact.charge){
        const amount=Number(fact.charge.after.toFixed(2));
        const next=fact.charge.stat==='retriggers' ? 'a repeat' :
          fact.charge.stat==='chips' ? '+'+amount+' Chips' : '×'+amount+' Mult';
        messages.push(name+' has '+next+' ready for the next hand.');
      }
      if(discardCards.length && !prefs.reducedMotion){
        discardBeat=true;
        await wait(120);
      }
    }
    if(discardBeat)await wait(200);
    if(messages.length){
      const live=panel?.querySelector('.cw-familiar-announcement') || $('announce');
      live.textContent=(discardCards.length ? live.textContent+' ' : '')+messages.join(' ');
    }
  }
  function animateCards(ids,discarding){
    const lane = $('cast-prompt').querySelector('.cw-fx-lane');
    const nodes = [...$('hand').children];
    const moving = !prefs.reducedMotion && typeof Element.prototype.animate === 'function';
    if(discarding && !moving)return [];
    const count = ids.length;
    const laneWidth = lane?.clientWidth || 0;
    const laneHeight=lane?.clientHeight || 0;
    const width = lane ? Math.max(15, Math.min(74, laneHeight * .55, laneWidth / (1 + (count - 1) * .53))) : 0;
    const spread = Math.min(width + 4, (laneWidth - width) / Math.max(1, count - 1));
    const rowWidth = width + (count - 1) * spread;
    // Measure the whole deal before inserting any floating cards.
    const pile=discarding && document.querySelector('[data-action="discard"]').getBoundingClientRect();
    const destination=!discarding && moving && lane.getBoundingClientRect();
    const sources=ids.map(id=>nodes.find(node=>node.dataset.card===String(id)));
    const starts=sources.map(node=>node?.getBoundingClientRect());
    return ids.map((id,i)=>{
      const source = sources[i];
      if(!source || (!lane && !moving)) return null;
      const start = starts[i];
      const ghost = source.cloneNode(true);
      ghost.removeAttribute('data-card');
      ghost.removeAttribute('aria-pressed');
      ghost.removeAttribute('draggable');
      ghost.setAttribute('aria-hidden','true');
      ghost.tabIndex = -1;
      ghost.disabled = true;
      ghost.classList.add('card-fly');
      source.style.visibility = 'hidden';
      let animation;
      if(discarding){
        Object.assign(ghost.style,{left:start.left+'px',top:start.top+'px',height:start.height+'px',width:start.width+'px',maxHeight:'none',transform:'none'});
        document.body.append(ghost);
        const dx=pile.left+pile.width/2-start.left-start.width/2;
        const dy=pile.top+pile.height/2-start.top-start.height/2;
        animation=ghost.animate([
          {transform:'none',opacity:1},
          {transform:'translateY(-14px) rotate(-6deg)',offset:.24},
          {transform:'translate('+dx+'px,'+dy+'px) rotate(22deg) scale(.16)',opacity:0}
        ],{duration:fxTime(285),delay:fxTime(i*30),easing:'ease-in',fill:'both'});
      }else{
        const height = width / .707;
        ghost.classList.add('cw-fx-card');
        const left=(laneWidth-rowWidth)/2+i*spread, top=(laneHeight-height)/2;
        Object.assign(ghost.style,{left:left+'px',top:top+'px',height:height+'px',width:width+'px',zIndex:String(i+1)});
        ghost.style.setProperty('--fx-rank',Math.max(8,width*.29)+'px');
        lane.append(ghost);
        if(moving){
          const end={left:destination.left+left,top:destination.top+top,width,height};
          const flyFrom = 'translate('+(start.left-end.left)+'px,'+(start.top-end.top)+'px) scale('+(start.width/end.width)+','+(start.height/end.height)+')';
          animation = ghost.animate([{transform:flyFrom},{transform:'none'}],{duration:fxTime(195),delay:fxTime(i*12),easing:'cubic-bezier(.2,.77,.3,1)',fill:'backwards'});
        }
      }
      return {id,ghost,animation};
    }).filter(Boolean);
  }
  function dismissGhosts(ghosts){
    for(const {ghost,animation} of ghosts){animation?.cancel();ghost.remove();}
  }
  async function dimTableForRewards(){
    const dusk=document.createElement('div');
    dusk.className='rewards-dissolve';
    dusk.setAttribute('aria-hidden','true');
    document.body.append(dusk);
    const timing={duration:fxTime(210),easing:'ease-in-out',fill:'both'};
    const fade=dusk.animate([{opacity:0},{opacity:1}],timing);
    await fade.finished.catch(()=>{});
    return ()=>{
      const reveal=dusk.animate([{opacity:1},{opacity:0}],{...timing,duration:fxTime(340)});
      reveal.finished.then(()=>dusk.remove(),()=>dusk.remove());
    };
  }
  function showHandFireworks(){
    const compactEffects=CWCardTip.mobile || matchMedia('(pointer: coarse)').matches;
    const rayCount=compactEffects?8:18;
    const layer=document.createElement('div');
    layer.className='hand-fireworks'+(compactEffects?' hand-fireworks-compact':'');
    layer.setAttribute('aria-hidden','true');
    layer.innerHTML=['sapphire','ruby','gold'].map((color,index)=>{
      const rays=Array.from({length:rayCount},(_,i)=>{
        const angle=(i/rayCount+index/48)*Math.PI*2;
        const length=i%2===0?43:31;
        const x=Math.cos(angle)*length, y=Math.sin(angle)*length;
        const endX=x.toFixed(1), endY=(y+7).toFixed(1);
        return '<path pathLength="1" d="M0 0 Q'+(x*.55).toFixed(1)+' '+(y*.55-2).toFixed(1)+' '+endX+' '+endY+'"/>'+
          '<circle cx="'+endX+'" cy="'+endY+'" r="'+(i%3===0?1.5:.9)+'"/>';
      }).join('');
      return '<div class="hand-burst '+color+'"><svg viewBox="-52 -52 104 110"><g>'+rays+'</g></svg></div>';
    }).join('');
    $('cast-zone').append(layer);
    return layer;
  }
  async function commit(discarding=false){
    if(busy || run.phase!=='play' || CWP.isOpen())return;
    if(!selected.size){toast(discarding?'Select cards to discard.':'Select up to 5 cards first.');return;}
    if(discarding && !run.discards){toast('No discards left this blind.');return;}
    if(!discarding && selected.has(CW.IOU)){toast('Discard the IOU to repay it.');return;}
    cancelTableGestures();
    const ids=selectedInPlayOrder();
    const held=new Set(currentHand.map(card=>String(card.id)));
    const area=$('cast-prompt');
    const moving=!prefs.reducedMotion && typeof Element.prototype.animate === 'function';
    const pulse=(node,keyframes,duration)=>{
      if(moving && node)node.animate(keyframes,{duration:fxTime(duration),easing:'ease-out'});
    };
    const priorBest=run.stats.bestScore;
    const roundBefore=run.score;
    const walletBefore=run.money;
    const roundsWonBefore=run.stats.roundsWon;
    const discardCards=discarding ? [...$('hand').children].filter(el=>selected.has(el.dataset.card)).map(el=>el.getBoundingClientRect()) : [];
    const counters=$('chips').closest('.score-components');
    let revealRewards,fireworks,bondNotice,clearFlourish;
    let ghosts=[];
    busy=true;
    $('felt').classList.add('is-resolving-hand');
    CWP.dismissSell();
    try{
      const result=discarding?CW.discard(run,ids):CW.play(run,ids);
      if(!result){toast('That action is unavailable.');return;}
      if(!discarding && CWScoreFlourish.newRecord(run,priorBest))result.personalBest=true;
      if(!discarding)bondNotice=window.CWBonds?.takeNotice(run,()=>profileStore.getProgress());
      if(!discarding)window.CWWalkthrough?.onAction?.('hand-played');
      selected.clear();
      const clearBtn=document.querySelector('[data-action="clear-selection"]');
      if(clearBtn)clearBtn.hidden=true;
      save();
      document.querySelectorAll('.action-btn').forEach(el=>el.disabled=true);
      $('selected-count').textContent=discarding?'Discarding…':'Scoring…';
      audio.event(discarding?'discard':'play');
      if(discarding){
        ghosts=animateCards(ids,true);
        $('discards').textContent=run.discards;
        if(moving)await wait(285+30*(ids.length-1));
        $('announce').textContent=ids.length+' discarded. '+run.discards+' discards left.';
        // A newly woven spell needs its actual destination before its thread flies.
        $('spells').innerHTML=itemSlots('consumables',CW.capacity(run).consumables);
        await playFamiliarEvents(discardCards[0],discardCards);
        return;
      }
      area.classList.add('scoring','cw-fx-cast');
      area.innerHTML='<div class="cw-fx-lane" aria-hidden="true"></div><div class="cw-fx-receipt" aria-hidden="true"><div class="cw-fx-name"></div><div class="cw-fx-equation"><div class="potion-value score-vessel vessel-chips">'+vesselArt+'<b class="cw-fx-chips"></b></div><span>×</span><div class="potion-value score-vessel vessel-mult">'+vesselArt+'<b class="cw-fx-mult"></b></div></div><div class="cw-fx-call"></div></div>';
      const receipt=area.querySelector('.cw-fx-receipt');
      const title=area.querySelector('.cw-fx-name');
      const equation=area.querySelector('.cw-fx-equation');
      const chipText=area.querySelector('.cw-fx-chips');
      const multText=area.querySelector('.cw-fx-mult');
      const call=area.querySelector('.cw-fx-call');
      title.innerHTML=handTitleMarkup(result);
      ghosts=animateCards(ids,false);
      const scoring=new Set(result.scoring);
      const cardNodes=new Map([...$('hand').children].map(node=>[node.dataset.card,node]));
      for(const {id,ghost} of ghosts)cardNodes.set(id,ghost);
      for(const card of ghosts){if(!scoring.has(card.id))card.ghost.classList.add('cw-fx-quiet');}
      const steps=result.steps;
      if(steps.some(st=>st.fact?.created?.length)){
        $('spells').innerHTML=itemSlots('consumables',CW.capacity(run).consumables);
      }
      let peak=-1, importance=0;
      for(let i=1;i<steps.length;i++){
        const factors=[...steps[i].text.matchAll(/[×x]\s*([\d.]+)\s*mult/gi)];
        const factor=factors.reduce((value,match)=>value*Number(match[1]),1);
        const gain=(steps[i].mult||0)-(steps[i-1].mult||0);
        const strength=factor>1?1000+factor:gain;
        if(strength>importance){
          peak=i;importance=strength;

        }
      }
      const report=CWScoreFlourish.describe(run);
      const {cleared,single,rescue,headline,tier,overkill,combo,tags}=report;
      const flourish=single || rescue || tier>=3 || overkill>=5;
      $('table-kitten').dataset.mood=cleared || result.personalBest || flourish ? 'delighted' : 'watch';
      const rewardsHoldMs=!moving ? 450 : flourish ? 2000 : tags.length ? 1250 : 920;
      const count=(chips,mult)=>{
        chipText.textContent=compact(chips);
        multText.textContent=compact(mult);
        setCounter($('chips'),chipText.textContent);
        setCounter($('mult'),multText.textContent);
        equation.style.setProperty('--fx-digits',chipText.textContent.length+multText.textContent.length+2);
      };
      $('hands').textContent=run.hands;
      count(steps[0]?.chips??0,steps[0]?.mult??0);
      call.textContent=result.blocked?(result.ruling || steps[0]?.label):'Base hand';
      const shine=[{filter:'brightness(1)'},{filter:'brightness(1.22) drop-shadow(0 0 4px #edc174)',offset:.29},{filter:'brightness(1)'}];
      const featured=new Set();
      const bridgedRanks=new Set();
      const creditTimers=new WeakMap();
      function showProc(step,still,pace=1){
        const fact=step.fact;
        if(!fact?.familiarId)return false;
        const first=!featured.has(fact.familiarId);
        const id=CWMarket.splitVariant(fact.familiarId).id;
        const matchingRank=id==='moss_badger' && fact.contributors?.[0]?.rank;
        const groupKey=matchingRank && fact.familiarId+'-'+matchingRank;
        const newGroup=Boolean(groupKey && !bridgedRanks.has(groupKey));
        if(!first && still && !newGroup)return false;
        const card=cardNodes.get(fact.cardId);
        const cards=fact.contributors?.map(entry=>cardNodes.get(entry.cardId));
        const face=fact.retriggers && currentHand.find(c=>c.id===fact.cardId);
        const cloneId=fact.cloned?.cardId || fact.returnCard;
        const handSlot=cloneId ? ($('hand').querySelector('[data-card="'+cloneId+'"]') || $('hand')) : null;
        const createdSpell=fact.created?.find(entry=>entry.category==='consumables');
        const consumable=createdSpell ? ($('spells').children[createdSpell.index] || $('spells')) : null;
        let holdMs=260;
        const triggered=familiarCue(fact,{
          source:familiarSlot(fact.familiarId), card,cards,newGroup,handSlot,consumable,
          // Let the last scoop or wave reach the counter before showing its new total.
          onTiming:duration=>{
            if((cards && !fact.copiedFrom) || id==='alabaster_finch')holdMs=Math.max(260,Math.min(750,duration-120));
          },
          cardFace:face && {rank:face.rank,suit:face.suit,stone:face.enhancement==='stone'},
          neighbor:fact.copiedFrom && familiarSlot(fact.copiedFrom),
          chips:chipText,mult:multText,money:$('table-purse'),deck:deckAnchor()
        },effectiveSpeed()*(first?1:2)*pace,still);
        if(triggered){
          if(fact.returnCard && handSlot && card && !still){
            const from=card.getBoundingClientRect(), to=handSlot.getBoundingClientRect();
            card.classList.remove('cw-fx-quiet');
            card.animate([{transform:'none'},{transform:'translate('+(to.left-from.left)+'px,'+(to.top-from.top)+'px)'}],
              {duration:fxTime(360),fill:'forwards',easing:'ease-in-out'});
            holdMs=390;
          }
          featured.add(fact.familiarId);
          if(newGroup)bridgedRanks.add(groupKey);
          if(cards && !fact.copiedFrom){
            // Brighten the actual cards supplying this reward during its cue.
            const credited=new Set(cards);
            if(matchingRank)credited.add(card);
            for(const node of credited){
              if(!node)continue;
              clearTimeout(creditTimers.get(node));
              node.setAttribute('data-proc-credit',fact.mult?'mult':fact.retriggers || fact.skippedRank?'rule':'chips');
              const hold=first?Math.max(520,holdMs):300;
              creditTimers.set(node,setTimeout(()=>node.removeAttribute('data-proc-credit'),fxTime(hold)));
            }
          }
        }
        return triggered && {id,first,holdMs};
      }
      if(moving){
        await wait(180);
        let wallet=walletBefore, prior=0, lastShake=-Infinity, lastNote=-Infinity;
        for(const {index:i,pace,note,wait:beat} of CWScoreFlourish.rhythm(steps,peak)){
          const step=steps[i],last=steps[i-1],strongest=i===peak;
          const signature=showProc(step,false,pace);
          if(signature && signature.first){
            audio.event('proc-'+signature.id,Number(signature.id==='alabaster_finch' && Boolean(step.fact.mult)));
            await wait(signature.holdMs/pace);
          }
          count(step.chips??0,step.mult??0);
          // Even when a long chain skips repeated animation, never skip its cash.
          for(let j=prior+1;j<=i;j++){
            if(steps[j].fact?.money){wallet+=steps[j].fact.money;$('money').textContent='$'+num(wallet);}
          }
          prior=i;
          call.textContent=step.fact?.familiarId || step.fact?.event==='tally' ? step.label+' · '+step.text : step.text;
          window.CWContent.colorStats(call);
          call.classList.toggle('cw-fx-peak',strongest);
          let source=ghosts.find(c=>c.id===step.cardId)?.ghost;
          if(!source && step.cardId)source=[...$('hand').children].find(c=>c.dataset.card===String(step.cardId));
          if(step.familiarId)source=[...$('familiars').querySelectorAll('[data-item]')].find(c=>c.dataset.item===step.familiarId || c.dataset.baseItem===step.familiarId);
          if(!signature)pulse(source,shine,190);
          if(source && !signature){
            const multGain=step.mult-last.mult;
            const chipGain=step.chips-last.chips;
            const badge=document.createElement('b');
            badge.className='score-ticket'+(multGain?' mult-ticket':'');
            const chipsLabel=chipGain?(chipGain>0?'+':'')+compact(chipGain)+' Chips':'';
            const multLabel=multGain?(step.text.match(/[×x]\s*[\d.]+\s*mult/i)?.[0] || (multGain>0?'+':'')+compact(multGain)+' Mult'):'';
            badge.textContent=[chipsLabel,multLabel].filter(Boolean).join(' · ');
            window.CWContent.colorStats(badge);
            const box=source.getBoundingClientRect();
            badge.style.left=(box.left+box.width/2)+'px';
            badge.style.top=(box.top+4)+'px';
            if(multGain || chipGain){
              document.body.append(badge);
              badge.animate([{opacity:0,transform:'translate(-50%,0) scale(.7)'},{opacity:1,transform:'translate(-50%,-12px) scale(1.13)',offset:.22},{opacity:1,offset:.68},{opacity:0,transform:'translate(-50%,-33px)'}],{duration:fxTime(460)}).onfinish=()=>badge.remove();
            }
            pulse(source,[{translate:'0 0'},{translate:'0 -8px',rotate:'-3deg',offset:.3},{translate:'0 0'}],210);
          }
          if(last.chips!==step.chips){
            pulse(chipText,[{scale:'1.16'},{scale:'1'}],135);
            if(step.chips>last.chips)pulse(chipText.parentElement,[
              {filter:'drop-shadow(0 0 6px #68cfff) brightness(1.35)'},{filter:'none'}
            ],175);
          }
          if(last.mult!==step.mult){
            pulse(multText,[{scale:strongest?'1.31':'1.16'},{scale:'1'}],190);
            if(step.mult>last.mult)pulse(multText.parentElement,[
              {filter:'drop-shadow(0 0 2px #ff547e)'},{filter:'drop-shadow(0 0 10px #ff4472) brightness(1.22)',offset:.34},{filter:'none'}
            ],strongest?340:210);
          }
          const xmultFactor=scoringMultiplier(step);
          if(xmultFactor>1 && (strongest || performance.now()-lastShake>=240)){
            lastShake=performance.now();
            audio.event('xmult',xmultFactor);
            haptic('xmult');
            triggerTableShake();
          }else if(!signature?.first && performance.now()-lastNote>=34){
            lastNote=performance.now();
            audio.event('score',note);
          }
          await wait(beat);
        }
      }else{
        for(const step of steps)showProc(step,true);
        if(steps.some(step=>scoringMultiplier(step)>1))haptic('xmult');
      }
      count(result.chips,result.mult);
      if(cleared)title.textContent=headline;
      if(tags.length){
        area.dataset.tier=tier;
        const insignia=document.createElement('div');
        insignia.className='cw-score-insignia';
        insignia.textContent=tags[0];
        area.querySelector('.cw-fx-lane').append(insignia);
        if(combo){
          for(const ref of run.familiars){
            if(report.contributors.includes(CWChronicle.compactId(ref)))pulse(familiarSlot(ref),shine,420);
          }
        }
      }
      call.classList.remove('cw-fx-peak');
      const handTotal='+'+compact(result.total);
      if(cleared){
        if(result.secondary){
          equation.textContent=compact(result.primaryTotal)+' + '+compact(result.secondary.total);
          equation.style.setProperty('--fx-digits',equation.textContent.length);
        }
        call.textContent=handTotal;
        call.classList.add('cw-winning-total');
        if(flourish && moving){
          fireworks=showHandFireworks();
          for(const animation of fireworks.getAnimations?.({subtree:true}) || [])animation.playbackRate=effectiveSpeed();
          for(const group of [equation,counters]){
            group.style.setProperty('--brew-cycle',fxTime(rewardsHoldMs)+'ms');
            group.classList.add('potion-eruption');
          }
        }
      }else{
        if(result.blocked)call.textContent=result.ruling || steps[0]?.text || 'Blocked by the blind';
        else if(result.secondary)call.textContent=result.name+' + '+result.secondary.name;
        else if(peak>0){call.textContent=steps[peak].text;window.CWContent.colorStats(call);}
        else call.textContent=compact(result.chips)+' x '+compact(result.mult);
        equation.classList.add('cw-fx-total');
        equation.textContent=handTotal;
        equation.style.setProperty('--fx-digits',handTotal.length);
      }
      receipt.classList.toggle('cw-fx-cleared',cleared);
      renderRoundScore();
      $('score-progress').style.width=Math.min(100,100*run.score/run.target)+'%';
      $('score-progress').parentElement.setAttribute('aria-valuenow',Math.min(run.score,run.target));
      clearFlourish=CWScoreFlourish.finish({felt:$('felt'),rack:$('familiars'),progress:$('score-progress').parentElement,
        result,report,crossed:roundBefore<run.target && run.score>=run.target,ms:fxTime(550),moving});
      if(moving){
        $('round-score').classList.add('score-pop');
        pulse(cleared?call:equation,[{scale:'.94'},{scale:'1.04',offset:.4},{scale:'1'}],260);
      }
      const activated=[...featured].map(ref=>CW.item(ref).name).join(', ');
      const tallyNotice=run.tallyPerPlay?' Each played card banked '+num(run.tallyPerPlay)+' Chips.':'';
      $('announce').textContent=result.name+', '+num(result.total)+' chips. Round score '+num(run.score)+'.'+tallyNotice+(activated?' Activated '+activated+'.':'')+(headline?' '+headline+'.':'')+(tags.length?' '+tags.join('. ')+'.':'');
      if(run.blind===2 && !run.bossDisabled){
        if(cleared){
          audio.event('boss-fall',CWDuels.motif(run.bossId));
          if(moving)pulse(document.querySelector('.cw-boss-token-svg'),
            [{scale:'1'},{scale:'1.35',rotate:'-12deg',offset:.27},{scale:'0.05',rotate:'70deg',opacity:0,offset:.72},{scale:'1',rotate:'0deg'}],530);
        }else if(run.phase==='play' && run.hands===1)audio.event('last-stand');
      }
      if(cleared)audio.event(rescue?'rescue':'win',tier);
      else if(run.phase==='play' && tags.length)audio.event('flourish',tier);
      if(run.stats.roundsWon>roundsWonBefore)haptic('clear');
      if(run.phase==='lost')audio.event('lose');
      const toRewards=moving && run.phase==='payout';
      if(cleared)await wait(rewardsHoldMs);
      else await wait(moving?(tags.length?660:380):160);
      if(toRewards)revealRewards=await dimTableForRewards();
    }finally{
      clearFastForward();
      clearTimeout(shakeTimer);
      $('felt').classList.remove('cw-table-shake','is-resolving-hand');
      fireworks?.remove();
      clearFlourish?.();
      counters.classList.remove('potion-eruption');
      dismissGhosts(ghosts);
      delete area.dataset.tier;
      area.classList.remove('cw-fx-cast','scoring');
      $('round-score').classList.remove('score-pop');
      busy=false;
      render(false);
      revealRewards?.();
      if(bondNotice)unlockQueue.push(bondNotice);
      showUnlock();
      if(run.phase==='play'){
        audio.event('deal');
        if(discarding && moving){
          const deck=deckAnchor().getBoundingClientRect();
          const incoming=[...$('hand').children].filter(node=>!held.has(node.dataset.card));
          const positions=incoming.map(node=>node.getBoundingClientRect());
          incoming.forEach((node,i)=>{
            const slot=positions[i];
            node.animate([
              {translate:(deck.left-slot.left)+'px '+(deck.top-slot.top)+'px',scale:'.4',rotate:'14deg',opacity:0},
              {opacity:1,offset:.28},
              {translate:'0 0',scale:'1',rotate:'0deg',opacity:1}
            ],{duration:fxTime(295),delay:fxTime(i*32),fill:'backwards',easing:'cubic-bezier(.18,.8,.28,1)'});
          });
        }
      }
    }
  }
  function startPractice(id){
    if(busy)return;
    enterPractice(CWPlaytest.start(id));
  }
  function enterPractice(practice){
    if(busy || !practice?.playtest || practice.phase!=='play')return false;
    const kind=practice.playtest==='first_pair'?'lesson':practice.playtest==='last-chance'?'rehearsal':
      practice.rehearsal?'rematch':CWPlaytest.deals[practice.playtest]?.puzzle?'puzzle':'practice';
    profileStore.recordFeature(kind);
    if(!suspendedRun)suspendedRun={run,showLobby,selected:[...selected],orderCardId,note:$('save-note').innerHTML};
    suspendedRun.retry=practice.rehearsal ? structuredClone(practice) : null;
    run=practice;
    selected.clear();
    orderCardId=null;
    showLobby=false;
    audio.event('deal');
    render();
    $('hand').querySelector('button')?.focus({preventScroll:true});
    return true;
  }
  function retryPractice(){
    if(suspendedRun?.retry)return enterPractice(structuredClone(suspendedRun.retry));
    if(run.playtest)startPractice(run.playtest);
  }
  function exitPractice(){
    if(!suspendedRun || busy)return false;
    const journal=run.rehearsal?.journal;
    run=suspendedRun.run;
    showLobby=suspendedRun.showLobby;
    selected.clear();
    suspendedRun.selected.forEach(id=>selected.add(id));
    orderCardId=suspendedRun.orderCardId;
    $('save-note').innerHTML=suspendedRun.note;
    suspendedRun=null;
    render(false);
    if(journal && showLobby)CWP.open('journal',journal);
    return true;
  }
  function restart(deckId,seed,stakeId,challengeId,extra={}){
    suspendedRun=null;
    selected.clear();
    orderCardId=null;
    lastRecordedRunId='';
    run=CW.newRun(seed,deckId || 'arcane',{
      stakeId,challengeId,unlocked:profileStore.getProgress().unlocked,
      grimoireMode:Boolean(extra?.grimoireMode),
      dailyKey:extra?.dailyKey || null,
      sideSlot:extra?.sideSlot
    });
    hasRun=true;
    showLobby=false;
    busy=false;
    audio.event('deal');
    render();
  }
  function resumeSideRun(slot){
    const saved=profileStore.getSideRun(slot);
    const restored=saved && CW.restore(saved);
    if(!restored || busy)return false;
    suspendedRun=null;
    selected.clear();
    orderCardId=null;
    run=restored;
    hasRun=true;
    showLobby=false;
    audio.event('deal');
    render();
    return true;
  }
  function loadCampaign(){
    suspendedRun=null;
    selected.clear();
    orderCardId=null;
    run=loadRun();
    hasRun=Boolean(run);
    if(!run)run=CW.newRun(undefined,'arcane');
  }
  function showMenu(){
    if(busy)return false;
    if(suspendedRun){
      run=suspendedRun.run;
      selected.clear();
      suspendedRun.selected.forEach(id=>selected.add(id));
      orderCardId=suspendedRun.orderCardId;
      $('save-note').innerHTML=suspendedRun.note;
      suspendedRun=null;
    }
    // The parlor's main Resume button always refers to this profile's campaign.
    // Each challenge has its own resume action, even after the browser restarts.
    if(run.sideSlot)loadCampaign();
    showLobby=true;
    render(false);
    return true;
  }
  function continueRun(){
    if(!hasRun)return false;
    if(showLobby){
      profileStore.resumeRun(run);
      announceUnlocks();
    }
    showLobby=false;
    render(false);
    return true;
  }
  function changeProfile(result){
    if(!result)return null;
    mastery=profileStore.getMastery();
    clearTimeout(unlockTimer);
    unlockTimer=null;
    unlockQueue.length=0;
    $('familiar-unlock').hidden=true;
    applyCardStyle();
    loadCampaign();
    showLobby=true;
    render();
    return result;
  }
  function openPanel(name,id){if(!busy)CWP.open(name,id);}
  for(const name of ['pointerover','focusin'])$('familiars').addEventListener(name,e=>{const item=e.target.closest('[data-item]');if(item)describeFamiliar(item.dataset.item);});
  $('familiars').addEventListener('pointerleave',()=>describeFamiliar(run.familiars[0]));
  const hand=$('hand');
  hand.addEventListener('focusin',e=>{
    const card=e.target.closest('[data-card]');
    if(card && orderCardId!==card.dataset.card){
      orderCardId=card.dataset.card;
      updateOrderTools();
    }
  });
  // Capture the pointer so overlapping cards and gaps remain valid drop positions.
  let drag=null, suppressClick=false;
  const touchHoldMs=250, inspectHoldMs=450, touchSlop=10;
  const movable='#hand [data-card], #familiars [data-item], .companion-slots [data-companion]';
  function capturePointer(control,id){try{control.setPointerCapture(id);}catch{}}
  function positionHeldCard(state,x,y){
    const ghost=state.ghost;
    if(!ghost)return;
    const left=Math.max(4,Math.min(state.viewportWidth-state.ghostWidth-4,x-state.ghostWidth/2));
    const top=Math.max(4,Math.min(state.viewportHeight-state.ghostHeight-4,y-state.ghostHeight-16));
    ghost.style.transform='translate3d('+left+'px,'+top+'px,0)';
  }
  function markDropSlot(state){
    const slot=state.slots[state.to];
    Object.assign(state.marker.style,{
      left:(slot.x-slot.width/2)+'px',top:(slot.y-slot.height/2)+'px',
      width:slot.width+'px',height:slot.height+'px'
    });
  }
  function liftTouchCard(state){
    if(drag!==state || state.mode!=='pending')return;
    if(busy || CWP.isOpen() || !state.card.isConnected){finishDrag(false);return;}
    clearTimeout(state.holdTimer);
    state.active=true;
    state.mode='held';
    // A lone card or the pinned IOU can still be inspected on release.
    if(state.card.dataset.card===CW.IOU || run.hand.length<2)return;
    const card=state.card;
    state.ghost=card.cloneNode(true);
    state.ghost.removeAttribute('data-card');
    state.ghost.removeAttribute('data-card-tip');
    state.ghost.setAttribute('aria-hidden','true');
    state.ghost.inert=true;
    state.ghost.tabIndex=-1;
    state.ghost.classList.add('touch-drag-ghost');
    state.viewportWidth=innerWidth;
    state.viewportHeight=innerHeight;
    const slot=state.slots[state.from];
    state.ghostWidth=Math.max(44,Math.round(slot.width*1.12));
    state.ghostHeight=Math.round(state.ghostWidth*slot.height/slot.width);
    state.ghost.style.width=state.ghostWidth+'px';
    state.ghost.style.height=state.ghostHeight+'px';
    positionHeldCard(state,state.clientX,state.clientY);
    state.marker=document.createElement('span');
    state.marker.className='touch-drop-slot';
    state.marker.setAttribute('aria-hidden','true');
    markDropSlot(state);
    hand.classList.add('is-touch-reordering');
    card.classList.add('touch-drag-source');
    hand.append(state.marker);
    document.body.append(state.ghost);
    haptic('select');
  }
  function cardAtPoint(cards,clientX,clientY){
    // Use stable hit areas throughout a swipe, even as selected cards lift.
    const handBox=drag.handBox ??= hand.getBoundingClientRect();
    const boxes=drag.hitBoxes ??= cards.map(card=>card.getBoundingClientRect());
    if(clientY<handBox.top-48 || clientY>handBox.bottom+48)return null;
    let fallback=null, bestDist=Infinity;
    for(let i=cards.length-1;i>=0;i--){
      const box=boxes[i];
      if(clientX>=box.left && clientX<=box.right && clientY>=box.top-24 && clientY<=box.bottom+24){
        return {el:cards[i],index:i};
      }
      const dist=Math.abs(clientX-(box.left+box.width/2));
      if(dist<bestDist && dist<=box.width*0.6){
        bestDist=dist;
        fallback={el:cards[i],index:i};
      }
    }
    return fallback;
  }
  function applySwipeCard(el){
    const id=el.dataset.card;
    if(drag.visited.has(id))return false;
    drag.visited.add(id);
    if(drag.paintSelect){
      if(selected.has(id))return false;
      if(selected.size>=5){
        if(!drag.warnedLimit){
          drag.warnedLimit=true;
          toast('You can select up to 5 cards.');
          audio.event('error');
        }
        return false;
      }
      selected.add(id);
      audio.event('select',selected.size-1);
    }else{
      if(!selected.delete(id))return false;
      audio.event('deselect');
    }
    orderCardId=id;
    return true;
  }
  function paintSwipeRange(toIndex){
    if(!drag || toIndex==null || toIndex<0 || toIndex>=drag.cards.length)return;
    const start=drag.lastSwipeIndex==null ? toIndex : drag.lastSwipeIndex;
    const step=toIndex>=start ? 1 : -1;
    let changed=false;
    for(let i=start;;i+=step){
      if(applySwipeCard(drag.cards[i]))changed=true;
      if(i===toIndex)break;
    }
    drag.lastSwipeIndex=toIndex;
    if(changed)haptic('swipe');
    if(changed && !swipePreviewFrame){
      swipePreviewFrame=requestAnimationFrame(()=>{
        swipePreviewFrame=0;
        if(!busy && run.phase==='play')renderSelection();
      });
    }
  }
  document.addEventListener('dragstart',e=>{if(e.target.closest(movable))e.preventDefault();});
  document.addEventListener('contextmenu',e=>{
    if((CWCardTip.mobile || e.pointerType==='touch') && e.target.closest('#hand,#familiars,.moon-roost .moon-companion-slot,#felt.is-resolving-hand'))e.preventDefault();
  });
  $('felt').addEventListener('pointerdown',e=>{
    if(busy && !CWP.isOpen() && e.isPrimary && e.button===0 && ffPointerId===null){
      ffPointerId=e.pointerId;
      capturePointer($('felt'),e.pointerId);
      syncFastForward();
    }
  });
  document.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || drag)return;
    suppressClick=false;
    if(busy)return;
    const grip=e.target.closest('#familiars .familiar-drag-handle');
    const control=grip?.parentElement.querySelector('[data-item]') || e.target.closest(movable);
    const card=control?.closest('.familiar-slot') || control;
    if(!card){
      if(!CWP.isOpen() && run.phase==='play' && e.target.closest('#hand')){
        const cards=[...hand.children].filter(el=>el.dataset.card!==undefined);
        if(cards.length>=2){
          drag={card:hand,capture:hand,cards,slots:[],id:e.pointerId,x:e.clientX,y:e.clientY,from:-1,to:-1,active:false,
            isHandCard:true,mode:'swipe-edge',startedAt:performance.now(),paintSelect:true,visited:new Set(),lastSwipeIndex:null,warnedLimit:false};
          capturePointer(hand,e.pointerId);
        }
      }
      return;
    }
    if(card.closest('.moon-roost') && window.CWShopRoost)return;
    const isHandCard=card.dataset.card!==undefined;
    const touchHand=isHandCard && e.pointerType==='touch';
    if(isHandCard && (CWP.isOpen() || run.phase!=='play'))return;
    if(!isHandCard && e.pointerType==='touch' && !grip)return;
    const cards=[...card.parentElement.children].filter(el=>el.matches(movable+', .familiar-slot'));
    if(cards.length<2 && !touchHand)return;
    const slots=cards.map(el=>({
      width:el.offsetWidth,height:el.offsetHeight,
      x:el.offsetLeft+el.offsetWidth/2, y:el.offsetTop+el.offsetHeight/2,
      rotation:el.style.getPropertyValue('--rot'), arc:el.style.getPropertyValue('--arc')
    }));
    const from=cards.indexOf(card);
    const capture=grip || control;
    drag={card,capture,cards,slots,id:e.pointerId,x:e.clientX,y:e.clientY,from,to:from,active:false,
      isHandCard,touchHand,clientX:e.clientX,clientY:e.clientY,moved:false,mode:isHandCard?'pending':'reorder',startedAt:performance.now(),
      paintSelect:isHandCard?!selected.has(card.dataset.card):true,visited:new Set(),lastSwipeIndex:null,warnedLimit:false};
    if(touchHand){
      const state=drag;
      state.holdTimer=setTimeout(()=>liftTouchCard(state),touchHoldMs);
    }
    capturePointer(capture,e.pointerId);
  });
  function updateDrag(e){
    if(!drag || drag.id!==e.pointerId)return;
    const {card,cards,slots,from}=drag, dx=e.clientX-drag.x, dy=e.clientY-drag.y, dist=Math.hypot(dx,dy);
    if(drag.touchHand){
      drag.clientX=e.clientX;
      drag.clientY=e.clientY;
      if(dist>=touchSlop)drag.moved=true;
    }
    if(drag.mode==='swipe-edge'){
      if(Math.abs(dx)<8 || Math.abs(dx)<Math.abs(dy))return;
      drag.active=true;
      drag.mode='swipe';
      hand.classList.add('is-swiping');
    }
    if(drag.mode==='pending'){
      if(dist<(drag.touchHand?touchSlop:6))return;
      const elapsed=performance.now()-drag.startedAt;
      const hit=cardAtPoint(cards,e.clientX,e.clientY);
      const crossedCard=Boolean(hit && hit.index!==from);
      if(drag.touchHand && (elapsed>=touchHoldMs || Math.abs(dy)>Math.abs(dx))){
        liftTouchCard(drag);
        if(!drag)return;
      }else if(!drag.touchHand && ((Math.abs(dy)>=10 && Math.abs(dy)>=Math.abs(dx)*0.65) || (elapsed>=200 && !crossedCard && Math.abs(dx)<22))){
        drag.mode='reorder';
      }else if(drag.touchHand || (crossedCard && Math.abs(dx)>Math.abs(dy)*1.25) || (Math.abs(dx)>=22 && Math.abs(dx)>Math.abs(dy)*1.6)){
        clearTimeout(drag.holdTimer);
        drag.mode='swipe';
        drag.active=true;
        hand.classList.add('is-swiping');
        drag.lastSwipeIndex=from;
        paintSwipeRange(hit?.index ?? from);
        return;
      }else{
        return;
      }
    }
    if(drag.mode==='swipe'){
      const hit=cardAtPoint(cards,e.clientX,e.clientY);
      if(hit)paintSwipeRange(hit.index);
      return;
    }
    if(!drag.active && dist<6)return;
    drag.active=true;
    let distances;
    if(drag.mode==='held'){
      positionHeldCard(drag,e.clientX,e.clientY);
      if(!drag.marker || !drag.moved)return;
      // Compare original slot centers, independent of the fan animation and finger height.
      distances=slots.slice(0,run.hand.length).map(slot=>Math.abs(slot.x-slots[from].x-dx));
    }else{
      card.classList.add('lifted');
      card.style.translate=dx+'px '+dy+'px';
      distances=slots.map(slot=>Math.hypot(slot.x-slots[from].x-dx,slot.y-slots[from].y-dy));
    }
    const to=distances.indexOf(Math.min(...distances));
    if(to===drag.to || (drag.marker && distances[drag.to]-distances[to]<5))return;
    drag.to=to;
    if(drag.marker)markDropSlot(drag);
    const order=cards.slice();
    order.splice(to,0,order.splice(from,1)[0]);
    order.forEach((el,position)=>{
      if(el===card)return;
      const origin=slots[cards.indexOf(el)], target=slots[position];
      el.classList.add('reorder-preview');
      el.style.translate=(target.x-origin.x)+'px '+(target.y-origin.y)+'px';
      if(target.rotation)el.style.setProperty('--rot',target.rotation);
      if(target.arc)el.style.setProperty('--arc',target.arc);
    });
  }
  document.addEventListener('pointermove',updateDrag);
  function finishDrag(drop){
    if(!drag)return;
    const {card,capture,id,cards,slots,from,to,active,mode,ghost,marker,moved,startedAt,holdTimer}=drag;
    drag=null;
    clearTimeout(holdTimer);
    ghost?.remove();
    marker?.remove();
    card.classList.remove('touch-drag-source');
    hand.classList.remove('is-swiping','is-touch-reordering');
    if(capture.hasPointerCapture(id))capture.releasePointerCapture(id);
    if(!active)return;
    if(mode==='swipe'){
      suppressClick=true;
      return;
    }
    cards.forEach((el,i)=>{
      el.classList.remove('lifted','reorder-preview');
      el.style.translate='';
      if(slots[i].rotation)el.style.setProperty('--rot',slots[i].rotation);
      if(slots[i].arc)el.style.setProperty('--arc',slots[i].arc);
    });
    suppressClick=true;
    if(drop && mode==='held' && !moved && performance.now()-startedAt>=inspectHoldMs && !busy && !CWP.isOpen()){
      const handCard=currentHand.find(c=>c.id===card.dataset.card);
      if(handCard)CWP.inspectSelection(card,()=>toggle(handCard),selected.size>=5 && !selected.has(handCard.id));
      return;
    }
    if(!drop || from===to || busy)return;
    if(card.dataset.card)moveCard(card.dataset.card,to,true);
    else CWP.moveFamiliar(from,to);
  }
  function endDrag(e){
    if(e.pointerId===ffPointerId){ffPointerId=null;syncFastForward();}
    if(!drag || drag.id!==e.pointerId)return;
    const drop=e.type==='pointerup';
    if(drop)updateDrag(e);
    finishDrag(drop);
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,endDrag);
  function cancelTableGestures(){
    clearFastForward();
    finishDrag(false);
  }
  for(const event of ['blur','pagehide'])window.addEventListener(event,cancelTableGestures);
  matchMedia('(orientation: landscape)').addEventListener('change',cancelTableGestures);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return;
    cancelTableGestures();
    if(prefs.haptics)cancelHaptics();
  });
  document.addEventListener('click',e=>{
    if(suppressClick && e.detail){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}
  },true);
  const moreTools=document.querySelector('.header-more');
  function closeTools(){
    moreTools.setAttribute('aria-expanded','false');
  }
  moreTools.addEventListener('click',()=>{
    moreTools.setAttribute('aria-expanded',String(moreTools.getAttribute('aria-expanded')!=='true'));
  });
  document.addEventListener('click',e=>{
    if(!moreTools.contains(e.target))closeTools();
  },true);
  document.addEventListener('focusin',e=>{
    if(!e.target.closest('.header-tools'))closeTools();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && moreTools.getAttribute('aria-expanded')==='true'){
      e.preventDefault();
      closeTools();
      moreTools.focus();
    }
  });
  document.addEventListener('click',e=>{
    if(CWP.isOpen())return;
    const button=e.target.closest('button');if(!button || button.disabled)return;
    if(button.matches('[data-cw-inspect]') && !busy)return CWP.inspect(button);
    if(button.dataset.card!==undefined){
      const card=currentHand.find(c=>String(c.id)===button.dataset.card);
      return toggle(card);
    }
    if(button.dataset.move){
      const i=currentHand.findIndex(c=>c.id===orderCardId);
      if(moveCard(orderCardId,i+Number(button.dataset.move)) && button.disabled)focusCard(orderCardId);
      return;
    }
    if(button.dataset.sort && !busy){
      run.cardOrderMode=prefs.sort=button.dataset.sort;
      store(prefKey,prefs);
      audio.event('select');
      return render();
    }
    if(button.dataset.item && !busy)return CWP.toggleSell(button,Number(button.dataset.slot),button.closest('#spells')?'consumables':'familiars');
    const a=button.dataset.action;
    if(a==='deck-odds')return openPanel('deck');
    if(a==='blind-details' && !busy)return CWP.inspect(button);
    if(a==='deck' && CWCardTip.mobile && !busy){
      const counts=Array.from($('deck-suits').children,node=>node.getAttribute('aria-label')+(node.querySelector('.boss-cross')?' (debuffed)':''));
      return CWP.inspect(button,[{label:'View deck',run:()=>openPanel('deck')}],{text:['Draw pile',$('deck-count').textContent+' cards',...counts].join('\n')});
    }
    if(a==='clear-selection' && !busy){
      if(selected.size){
        selected.clear();
        audio.event('deselect');
        renderSelection();
      }
      return;
    }
    if(a==='brew-spells' && !busy && window.CWGrimoire){
      openPanel('cauldron');
      return;
    }
    if(a==='mute')setSetting('muted',!prefs.muted);
    else if(a==='retry-practice' && run.playtest)retryPractice();
    else if(a==='menu')run.rehearsal && e.target.closest('#practice-tools')?exitPractice():showMenu();
    else if(a==='play' || a==='discard')void commit(a==='discard');
    else if(a)openPanel(a);
  });
  document.addEventListener('keydown',e=>{
    if((e.code==='Space' || e.key===' ') && busy && !CWP.isOpen()){
      e.preventDefault();
      if(!ffKey){ffKey=true;syncFastForward();}
      return;
    }
    if(CWP.isOpen() || busy || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey)return;
    if(e.altKey){
      const card=e.target.closest?.('[data-card]');
      if(card && ['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();
        const i=currentHand.findIndex(c=>c.id===card.dataset.card);
        moveCard(card.dataset.card,i+(e.key==='ArrowLeft'?-1:1),true);
      }else if(['ArrowLeft','ArrowRight'].includes(e.key)){
        const familiar=e.target.closest?.('#familiars [data-item]');
        if(familiar){
          e.preventDefault();
          const from=Number(familiar.dataset.slot);
          const to=from+(e.key==='ArrowLeft'?-1:1);
          if(to>=0 && to<run.familiars.length)CWP.moveFamiliar(from,to);
        }
      }
      return;
    }
    const k=e.key.toLowerCase();
    if(/^[1-9]$/.test(k)){e.preventDefault();toggle(currentHand[Number(k)-1]);}
    else if(k==='enter' && (!document.activeElement?.closest('button') || document.activeElement.matches('.playing-card,[data-action="play"]'))){e.preventDefault();void commit();}
    else if(k==='d'){e.preventDefault();void commit(true);}
    else if(k==='escape'){selected.clear();renderSelection();}
    else if(k==='h')openPanel('guide');
    else if(k==='m')showMenu();
  });
  document.addEventListener('keyup',e=>{
    if(e.code==='Space' || e.key===' '){
      if(ffKey){ffKey=false;syncFastForward();}
    }
  });
  function moveFocus(direction){
    const scope=document.querySelector('.moon-preview[open]') || document.querySelector('.cw-backdrop:not([hidden])') || document.querySelector('.game');
    const controls=[...scope.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary')].filter(el=>el.getClientRects().length);
    const active=document.activeElement;
    if(!controls.includes(active)){controls[0]?.focus();return;}
    const horizontal=direction>=14;
    const sign=direction===12 || direction===14?-1:1;
    if(active instanceof HTMLSelectElement && horizontal){
      const enabled=Array.from(active.options).flatMap((option,i)=>option.disabled?[]:[i]);
      const next=enabled[enabled.indexOf(active.selectedIndex)+sign];
      if(next!==undefined){
        active.selectedIndex=next;
        active.dispatchEvent(new Event('change',{bubbles:true}));
      }
      return;
    }
    if(active.matches('input[type="range"]') && horizontal){
      if(sign<0)active.stepDown();
      else active.stepUp();
      active.dispatchEvent(new Event('input',{bubbles:true}));
      active.dispatchEvent(new Event('change',{bubbles:true}));
      return;
    }
    const center=el=>{
      const box=el.getBoundingClientRect();
      return [box.left+box.width/2,box.top+box.height/2];
    };
    const [x,y]=center(active);
    let neighbor, distance=Infinity;
    for(const control of controls){
      const [cx,cy]=center(control);
      const step=(horizontal?cx-x:cy-y)*sign;
      const across=Math.abs(horizontal?cy-y:cx-x);
      if(step<=1 || step+across*3>=distance)continue;
      neighbor=control;
      distance=step+across*3;
    }
    neighbor?.focus();
  }
  let pollHandle=0, pressed=new Set();
  function pollGamepad(){
    const pad=[...(navigator.getGamepads?.() || [])].find(c=>c && c.mapping==='standard');
    if(!pad){pollHandle=0;pressed.clear();return;}
    const active=new Set([...pad.buttons].flatMap((button,i)=>button.pressed?[i]:[]));
    if(pad.axes[0]<-.55)active.add(14);
    if(pad.axes[0]>.55)active.add(15);
    if(pad.axes[1]<-.55)active.add(12);
    if(pad.axes[1]>.55)active.add(13);
    if(!document.hidden)for(const code of active){
      if(pressed.has(code))continue;
      if(code>=12 && code<=15)moveFocus(code);
      else if(code===0)document.activeElement?.click?.();
      else if(code===1)document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'Escape'}));
      else if(code===2 || code===3)void commit(code===2);
      else if(code===4 || code===5){
        const i=currentHand.findIndex(c=>c.id===orderCardId);
        moveCard(orderCardId,i+(code===4?-1:1),true);
      }else if(code===9)showMenu();
    }
    pressed=active;
    pollHandle=requestAnimationFrame(pollGamepad);
  }
  window.addEventListener('gamepadconnected',()=>{if(!pollHandle)pollGamepad();});
  CWP.configure({
    cardPreview:(c,packTarget,layout)=>cardMarkup(c,layout?.index ?? 0,layout?.total ?? 1,true,packTarget,layout?.theme || null),
    getState:()=>run,
    getSelection:spell=>['rankCopy','suitCopy'].includes(spell?.effect) ? [...selected] : selectedInPlayOrder(),
    getSettings:()=>({...prefs}),
    getProgress:()=>profileStore.getProgress(),
    setObservations:enabled=>profileStore.setObservations(enabled),
    recordFeature:name=>profileStore.recordFeature(name),
    equipMasteryBack:id=>{
      if(!profileStore.equipMasteryBack(id))return false;
      mastery=profileStore.getMastery();
      return true;
    },
    equipCardStyle:id=>{
      if(!profileStore.equipCardStyle(id))return false;
      mastery=profileStore.getMastery();
      applyCardStyle();
      render(false);
      return true;
    },
    equipCardSet:id=>{
      if(!profileStore.equipCardSet(id))return false;
      applyCardStyle();
      render(false);
      return true;
    },
    setDeckDifficulty:(deckId,stakeId)=>profileStore.setDeckDifficulty(deckId,stakeId),
    getProfiles:()=>profileStore.profiles(),
    changeProfile:id=>changeProfile(profileStore.switchProfile(id)),
    createProfile:name=>changeProfile(profileStore.createProfile(name)),
    wantsLobby:()=>showLobby,
    hasSavedRun:()=>hasRun,
    hasRun:()=>hasRun,
    getSideRun:slot=>profileStore.getSideRun(slot),
    resumeSideRun,
    getCampaign:()=>profileStore.getRun(),
    showMenu,continueRun,setSetting,restart,startPractice,enterPractice,retryPractice,exitPractice,
    startSandbox:id=>startPractice('sandbox:'+id),
    upgradeAge,saveRun:save,toast,onChange:render,playFamiliarEvents,
    playSound:(name,step)=>audio.event(name,step),haptic
  });
  window.CWWalkthrough?.init?.();
  updatePrefs();render();
})();
