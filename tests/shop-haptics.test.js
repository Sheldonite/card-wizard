const test=require('node:test');
const {runPhoneTable,skip}=require('./browser-fixture');

async function exerciseHaptics() {
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const click=s=>{
    const button=document.querySelector(s);
    check(button && !button.disabled,'missing '+s);
    button.click();
  };
  const pulses=[];
  const record=pattern=>{pulses.push(pattern);return true;};
  navigator.vibrate=record;
  const store=CWProgress.createStore(), profile=store.createProfile('Haptics');
  const run=CW.newRun('theme13');
  Object.assign(run,{phase:'payout',payout:{total:40},familiars:['merlin','coven','night_owl','window_basilisk']});
  CW.cashOut(run);
  run.offers.splice(0,2,'plume_ferret','paper_king');
  store.saveRun(run);
  CWP.open('profiles');
  click('[data-cw="change-profile"][data-value="'+profile.id+'"]');
  click('[data-cw="continue-run"]');
  const offer='.moon-purchase[data-value="0"]',buy='[data-preview-action="0"]';
  const toggle='[data-cw="toggle-setting"][data-value="haptics"]';
  click(offer);
  click('.moon-preview-close');
  check(!pulses.length,'haptics should default to off');
  CWP.open('settings');
  click(toggle);
  CWP.close();
  click(offer);
  check(pulses.length===1 && pulses[0]>0,'no inspect tick');
  await wait(80);
  click('[data-step="1"]');
  check(pulses.length===2 && pulses[1]<pulses[0],'browse should be lighter than inspection');
  click('[data-step="-1"]');
  click('[data-step="1"]');
  check(pulses.length===2,'rapid browsing should coalesce');
  click(buy);
  check(store.getRun().familiars.includes('paper_king') && pulses.length===3 && pulses[2].length===5,
    'a rare purchase should have a single celebratory pattern even after browsing');
  await wait(130);
  click(offer);
  check(pulses[3]?.length===3 && document.querySelector(buy)?.disabled,'blocked purchase should feel different');
  click('.moon-preview-close');
  await wait(130);
  click('.moon-roost [data-companion="4"]');
  click('[data-preview-action="2"]');
  const sold=pulses.at(-1);
  check(!store.getRun().familiars.includes('paper_king') && sold>pulses[0],'missing sale pulse');
  await wait(130);
  click(offer);
  click(buy);
  check(store.getRun().familiars.includes('plume_ferret') && pulses.at(-1)>sold,'missing purchase pulse');
  await wait(130);
  click('.moon-reroll');
  check(pulses.at(-1).length===3 && pulses.at(-1).join()!==pulses[3].join(),'reroll should not feel blocked');
  Object.defineProperty(document,'hidden',{configurable:true,value:true});
  document.dispatchEvent(new Event('visibilitychange'));
  const count=pulses.length;
  check(pulses.at(-1)===0,'hidden page did not cancel vibration');
  await wait(130);
  click('.moon-reroll');
  check(pulses.length===count,'background vibration');
  delete document.hidden;
  navigator.vibrate=undefined;
  click('.moon-reroll');
  navigator.vibrate=()=>{throw Error('access denied');};
  const prior=store.getRun().rerolls;
  click('.moon-reroll');
  check(store.getRun().rerolls===prior+1,'vibration failure interrupted reroll');
  navigator.vibrate=record;
  CWP.open('settings');
  click(toggle);
  check(pulses.length===count+1 && pulses.at(-1)===0,'turning off haptics must cancel active patterns');
}

test('shop feedback is opt-in, distinct, rate limited and optional on unsupported devices',{skip},t=>
  runPhoneTable(t,exerciseHaptics,{sizes:[[390,844]],
    setup:()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone'})}));
