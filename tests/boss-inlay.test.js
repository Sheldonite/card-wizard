const test=require('node:test');
const {runPhoneTable,skip}=require('./browser-fixture');

test('boss inlays stay behind play, honor motion settings and clear after dispel',{skip},t=>{
  runPhoneTable(t,()=>{
    const check=(pass,label)=>{if(!pass)throw Error(label);};
    const felt=document.querySelector('#felt');
    document.body.classList.remove('panel-fullscreen','still');
    const run={phase:'play',blind:2,hands:3,score:0,target:600};
    const apply=()=>CWBossAtmosphere.applyTableTheme(felt,null,run);
    const art=new Set();
    for(const id of Object.keys(CW.BOSSES)){
      run.bossId=id;
      apply();
      const scene=felt.querySelector('.sky .boss-inlay');
      check(scene?.dataset.engraving===id,id+' engraving missing');
      check(getComputedStyle(scene).pointerEvents==='none',id+' intercepts taps');
      art.add(scene.querySelector('svg').innerHTML);
      apply();
      check(felt.querySelector('.boss-inlay')===scene,id+' restarted when redrawing');
    }
    check(art.size===Object.keys(CW.BOSSES).length,'Duplicate engravings');
    run.bossId='sandglass';
    apply();
    const animation=selector=>getComputedStyle(felt.querySelector(selector)).animationName;
    if(matchMedia('(prefers-reduced-motion:no-preference)').matches){
      check(animation('.boss-inlay i')==='boss-fall','Sand direction');
      check(animation('.boss-trickle')==='boss-grains','Hourglass stream');
      run.bossId='cinder';
      apply();
      check(animation('.boss-inlay i')==='boss-rise','Ember direction');
    }
    document.body.classList.add('still');
    run.bossId='sandglass';
    apply();
    check(animation('.boss-inlay i')==='none' && animation('.boss-trickle')==='none','Motion still running');
    run.bossDisabled=true;
    apply();
    check(!felt.querySelector('.boss-inlay'),'Disabled boss still present');
    run.bossDisabled=false;
    apply();
    run.blind=0;
    apply();
    check(!felt.querySelector('.boss-inlay'),'Ordinary blind still themed');
  });
});
