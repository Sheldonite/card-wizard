const test = require("node:test");
const {runPhoneTable,skip} = require("./browser-fixture");

function checkParlor() {
  const get=s=>document.querySelector(s);
  const rect=s=>get(s).getBoundingClientRect();
  function check(ok,msg) {if(!ok)throw Error(msg);}
  function inFrame(selector) {
    const r=rect(selector);
    check(r.width>0 && r.height>0 && r.top>=-1 && r.left>=-1 &&
      r.right<=innerWidth+1 && r.bottom<=innerHeight+1,selector+' outside phone');
  }
  const checkLobby=()=>{
    for (const s of ['.parlor-painting','.hearth-seal','.parlor-play','.parlor-links']) inFrame(s);
    check(get('.parlor-hero').scrollHeight<=get('.parlor-hero').clientHeight+1,'Title controls overflow');
    check(getComputedStyle(get('.parlor-painting')).backgroundImage.includes('cover.webp'),'Missing painted cover');
    get('[data-cw="deal-trick"]').click();
    check(rect('.dealer-call').bottom<=rect('.hearth-seal').top,'Trick covered by hearth');
  };
  checkLobby();
  const store=CWProgress.createStore();
  const profile=store.createProfile('Parlor '+innerWidth);
  const run=CW.newRun('LEARN91');
  run.familiars=['merlin','coven','window_basilisk','twin_lights','paper_king'];
  store.saveRun(run);
  CWP.open('profiles');
  get('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
  checkLobby();
  get('[data-cw="continue-run"]').click();
  for(const s of ['.companion-rail','.roost-purse strong','.trial-nav','.current .tag-bonus',
    '[data-cw="start-blind"]','[data-cw="skip"]'])inFrame(s);
  const slots=get('.companion-slots');
  check(slots.scrollWidth<=slots.clientWidth+1,'Fifth portrait clipped');
  check(rect('.roost-purse strong').bottom<=rect('.companion-rail').bottom,'Balance outside inventory');
  check(rect('.current .cw-primary').height>=44,'Play target too small');
  for(const tier of ['.tier-0','.tier-1']) {
    const art=get(innerWidth>innerHeight ? tier+' .blind-stamp' : tier);
    check(getComputedStyle(art).backgroundImage.includes('-ticket.webp'),'Missing engraved art on '+tier);
  }
  run.blind=2;
  CWP.configure({getState:()=>run,wantsLobby:()=>false});
  for(const id of Object.keys(CW.BOSSES)) {
    run.bossId=id;
    CWP.sync();
    const board=get('.blind-board');
    board.scrollLeft=board.scrollWidth;
    inFrame('.tier-2 .cw-primary');
    check(get('.tier-2').scrollHeight<=get('.tier-2').clientHeight+1,id+' ticket cropped');
  }
}

test('phone parlor, painted tickets and boss choices fit in both orientations',{skip},t=>
  runPhoneTable(t,checkParlor,{sizes:[[320,568],[360,640],[375,667],[390,844],[568,320],[667,375],[844,390]]}));
