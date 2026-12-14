const test=require('node:test');
const {runPhoneTable,skip}=require('./browser-fixture');

function exercise() {
  const get=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const store=CWProgress.createStore();
  const profile=store.createProfile('Threads '+innerWidth);
  const run=CW.newRun('LEARN91');
  run.familiars=['merlin','vault_watcher','plume_ferret~foil'];
  CW.startBlind(run);
  store.saveRun(run);
  CWP.open('profiles');
  get('[data-cw="change-profile"][data-value="'+profile.id+'"]').click();
  get('[data-cw="continue-run"]').click();
  const rail=get('#familiars');
  const kings=run.hand.filter(c=>c.rank===13).map(c=>get('[data-card="'+c.id+'"]'));
  const mood=()=>get('#table-kitten').dataset.mood;
  check(mood()==='idle','Initial dealer mood');
  const bounds=rail.getBoundingClientRect();
  kings[0].click();
  check(!rail.dataset.previewBond && mood()==='watch','A single King should only attract the dealer');
  kings[1].click();
  check(rail.dataset.previewBond==='merlin+plume_ferret','Missing signature pair on foil');
  check(all('[data-bond-link]').map(slot=>slot.dataset.bondLink).join(',')==='left,bridge,right','Nonadjacent thread');
  check(all('#familiars [aria-description^="Feather Quill"]').length===2,'Missing nonvisual bond description');
  check(rail.getBoundingClientRect().height===bounds.height,'Selection changed the inventory layout');
  const portrait=get('#familiars [data-base-item="plume_ferret"]');
  CWP.inspect(portrait);
  check(get('.preview-art .familiar-tarot[data-rarity] .edition-finish'),'Inspection lost the foil coating');
  check(!get('.preview-art button'),'Duplicate action targets');
  CWP.dismissPreview();
  CWP.inspect(kings[0]);
  const card=get('.preview-art .moon-preview-card');
  check(card?.offsetWidth>kings[0].offsetWidth && card.dataset.suit===kings[0].dataset.suit,'Card detail size or suit');
  check(card.querySelector('img.court')?.src===kings[0].querySelector('img.court')?.src,'Court identity');
  check(card.querySelector('.court-window').offsetHeight>0,'Missing court frame');
  check(card.querySelector('.flipped').offsetHeight>0,'Missing mirrored corner');
  CWP.dismissPreview();
  const ten=run.hand.find(c=>c.rank===10);
  CWP.inspect(get('[data-card="'+ten.id+'"]'));
  check(get('.preview-art .pips').offsetHeight>0 && all('.preview-art .pip').length===10,'Missing number pips');
  check(get('.preview-art .compact-suit-art').offsetHeight===0,'Duplicate suit on detail');
  CWP.dismissPreview();
  kings[1].click();
  check(!get('[data-bond-link]')&&!get('[aria-description^="Feather Quill"]'),'Stale bond after deselection');
  document.body.classList.add('still');
  check(getComputedStyle(portrait.querySelector('img')).animationName==='none','Idle feedback ignores reduced motion');
  check(getComputedStyle(get('#table-kitten')).animationName==='none','Dealer ignores reduced motion');
  const slots=rail.querySelectorAll('[data-item]');
  const steps=['ember_moth','carmine_crab'].map((id,i)=>{
    slots[i].classList.add('will-proc');
    slots[i].dataset.baseItem=id;
    return {familiarId:id,cardId:'H',label:CW.item(id).name,chips:10,mult:3+i};
  });
  const chance={total:40,steps};
  check(CWBonds.matches(chance)[0].name==='Heartfire','Invalid chance fixture');
  CWFamiliarLife.preview(rail,slots,chance);
  check(!rail.dataset.previewBond,'Preview revealed a lucky roll');
}

test('mobile signature bond across separated portraits, gallery and dealer mood',{skip},t=>
  runPhoneTable(t,exercise));
