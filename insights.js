// Personal, optional playtest notes. Read only the active profile's aggregates.
(function(root){
  'use strict';
  const study=root.CWObservations || require('./observations');
  const milestones={played:'Played a hand',discarded:'Discarded cards',market:'Reached the market',
    equipped:'Chose a Familiar',used:'Played with a Familiar afterward',bond:'Triggered a bond',boss:'Faced a boss'};
  function returnStatus(notes,offset,now=new Date()){
    if(notes.dayZero==null)return 'Awaiting first hand';
    if(notes.returns[offset])return 'Played';
    const elapsed=study.day(now)-notes.dayZero;
    return elapsed>offset?'Missed':elapsed===offset?'Today · awaiting play':'Pending';
  }
  function duration(ms){
    const seconds=Math.round(ms/1000), minutes=Math.floor(seconds/60);
    if(!seconds)return 'Under 1s';
    if(minutes>=60)return Math.floor(minutes/60)+'h '+minutes%60+'m';
    return (minutes?minutes+'m ':'')+seconds%60+'s';
  }
  function render({data,button,esc,num}){
    const notes=data.observations;
    if(!notes)return '<section class="study-info"><h3 tabindex="-1">Playtest notes are off</h3>'+
      '<p>See how you build a team, which bosses stop you and what you try after a loss. This optional study has no effect on rewards.</p>'+
      '<p>Keep totals on this profile in this browser. Starting now counts new runs by mode and tool use, including practice. From your next Classic campaign, it also tracks market choices, first-run milestones, boss outcomes, time to a bond, quick retries and play on days 1 and 7.</p>'+
      '<p>Timing uses your device clock. No names, seeds or card lists are added to the notes. Nothing is sent anywhere. You can stop and erase the notes here.</p>'+
      button('journal-notes-enable','Start local notes','cw-primary')+'</section>';
    const row=(key,value)=>'<div class="journal-row"><span>'+esc(key)+'</span><strong>'+esc(value)+'</strong></div>';
    const tile=(key,value)=>'<div class="journal-card"><small>'+esc(key)+'</small><b>'+esc(value)+'</b></div>';
    const section=(title,inside)=>'<details><summary>'+esc(title)+'</summary>'+inside+'</details>';
    const totals=(map,labels)=>Object.entries(labels).map(([id,label])=>row(label,num(map[id]||0))).join('');
    const first=notes.campaigns?(notes.first.result || 'In progress'):'Awaiting start';
    const progress=Object.entries(milestones).map(([key,label])=>
      '<li'+(notes.first[key]?' class="met"':'')+'><span aria-label="'+(notes.first[key]?'Reached':'Unreached')+'">'+(notes.first[key]?'✓':'–')+'</span> '+label+'</li>').join('');
    const offers=Object.entries(notes.offers).sort((a,b)=>b[1]-a[1]);
    const bosses=Object.entries(notes.bosses).sort((a,b)=>b[1].lost-a[1].lost || b[1].faced-a[1].faced);
    const bossRows=bosses.map(([id,b])=>row(root.CW.BOSSES[id]?.name || 'Unknown boss',
      num(b.lost)+' lost · '+num(b.cleared)+' cleared · '+num(b.faced)+' faced'));
    const choices=offers.map(([id,n])=>row(root.CW.item(id)?.name || 'Unknown Familiar',
      num(notes.takes[id]||0)+' taken / '+num(n)+' offered'));
    return '<section class="study-info"><h3 tabindex="-1">Local notes are on</h3>'+
      '<p>Only this profile in this browser. No uploads. Classic campaigns started since opting in supply the figures below, up to victory or defeat.</p>'+
      '<div class="journal-grid">'+tile('Campaigns started',num(notes.campaigns))+
      tile('First bond · average',notes.synergies?duration(notes.elapsed/notes.synergies):'No bonds yet')+
      tile('Quick retries',num(notes.retries)+' / '+num(notes.losses)+' losses')+'</div>'+
      '<p class="study-hint">First bond time includes breaks and covers '+num(notes.synergies)+' campaigns with a bond. A quick retry means playing a hand in a new campaign within 10 minutes of losing.</p>'+
      '<h3>First campaign · '+esc(first)+'</h3><ul>'+progress+'</ul>'+
      section('Return visits', '<p>Local calendar days after the first Classic hand. Playing another Classic hand on the specified day counts.</p>'+
        row('Day 1',returnStatus(notes,1))+row('Day 7',returnStatus(notes,7)))+
      section('Bosses by losses',bossRows.join('') || '<p>No bosses faced yet.</p>')+
      section('Familiar choices',choices.length?'<p>Market counter and opened packs. Each new offer counts, including rerolls.</p>'+choices.join(''):'<p>No Familiar offers yet.</p>')+
      section('Starts and tools · all modes',totals(notes.modes,study.modes)+'<h3>Tool and practice uses</h3>'+totals(notes.features,study.features))+
      section('Stop and erase notes','<p>Turn off the study and permanently erase these notes? Your campaign and rewards stay intact. Close this section to cancel.</p>'+
        button('journal-notes-erase','Confirm stop and erase'))+'</section>';
  }
  function act({name,options,data,control,announce}){
    const enable=name==='journal-notes-enable';
    if(enable ? data.observations : name!=='journal-notes-erase' || !data.observations || !control.closest('details[open]'))return;
    const body=control.closest('.cw-body');
    const saved=options.setObservations(enable);
    announce(saved ? enable?'Local notes started.':'Notes erased. Tracking is off.' :
      enable?'Storage unavailable. Notes last only for this session.':'Stopped for this session. Browser storage could not be updated.');
    body.scrollTop=0;
    body.querySelector('.study-info h3')?.focus({preventScroll:true});
  }
  root.CWJournal?.register('insights',{order:90,title:'Playtest notes',art:'key',render,act,
    summary:data=>data.observations?'On · Local to this profile':'Off · Optional local study'});
  if(typeof module!=='undefined')module.exports={render,returnStatus,duration};
})(globalThis);
