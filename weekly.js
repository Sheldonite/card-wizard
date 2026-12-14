// Every preview, including an invitation, resolves through the same rotation.
// Browsing a week never writes to a run. A replacement requires a second click.
(function (root) {
  'use strict';
  const calendar=root.CWAlmanac || require('./almanac');
  const trial=cfg=>root.CW.CHALLENGES[cfg.challengeId];
  const parked=options=>{
    const saved=options.getSideRun('weekly');
    return saved && !['lost','won'].includes(saved.phase) ? saved : null;
  };
  const format=start=>new Date(start+'T00:00:00Z').toLocaleDateString('en-US',
    {timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
  function archive(data,now) {
    const recent=Array.from({length:12},(_,i)=>calendar.week(now.start,-i-1).code);
    const codes=new Set([...recent,...Object.keys(data.weekly || {})]);
    codes.delete(now.code);
    return [...codes].sort().reverse().map(code=>calendar.parse(code)).filter(Boolean);
  }
  function page(ctx,cfg,confirm=false) {
    const {button,data,num,options,esc}=ctx;
    const now=calendar.week(), current=cfg.code===now.code;
    const saved=parked(options), same=saved?.seed===cfg.code;
    const score=data.weekly?.[cfg.code];
    const familiar=root.CW.item(cfg.featured), challenge=trial(cfg);
    const puzzle=root.CWPlaytest.deals[cfg.puzzle];
    const choice=(label,code)=>button('journal-week-view',label,'',code);
    const goal=score?.goal?'✓ '+cfg.season.prize+' earned':
      'Keep this Familiar through a boss win to earn the '+cfg.season.prize+'.';
    const nav=confirm && saved ?
      '<div class="weekly-warning"><strong>Replace the saved Weekly run?</strong>'+
      '<p>'+esc(root.CW.CHALLENGES[saved.challengeId]?.name || 'Weekly')+' · Ante '+num(saved.ante)+
      ' will end. Your best scores and campaign stay saved.</p>'+
      '<div class="weekly-actions">'+choice('Cancel',cfg.code)+
      button('journal-week-replace','Replace Weekly','cw-primary',saved.runId)+'</div></div>'
      : '<div class="weekly-actions">'+
      (same?button('journal-week-resume','Resume · Ante '+num(saved.ante),'cw-primary'):'')+
      button('journal-week-play',same?'Start over':score?'Replay week':'Play week',same?'':'cw-primary')+
      (!current?choice('This week',now.code):'')+'</div>';
    const savedLine=saved && !same && !confirm ?
      '<div class="journal-row weekly-saved"><span>Saved Weekly · '+esc(root.CW.CHALLENGES[saved.challengeId]?.name || saved.seed)+
      '<small>Ante '+num(saved.ante)+' · '+esc(saved.seed)+'</small></span>'+button('journal-week-resume','Resume')+'</div>':'';
    const past=archive(data,now);
    const archiveList=past.map(entry=>{
      const row=data.weekly?.[entry.code];
      return '<div class="journal-row"><span>'+esc(trial(entry).name)+
        '<small>'+format(entry.start)+(row?.best?' · Best '+num(row.best):'')+
        (row?.won?' · Won':'')+(row?.goal?' · '+esc(entry.season.prize):'')+'</small></span>'+
        choice('Preview',entry.code)+'</div>';
    }).join('');
    return '<div class="weekly-sheet" data-season="'+cfg.season.id+'" data-code="'+cfg.code+'">'+
      '<section class="weekly-letter"><div class="weekly-heading"><div>'+
      '<small>'+cfg.season.symbol+' '+esc(cfg.season.name)+' · '+(current?'This week':'Archive')+' · '+format(cfg.start)+'</small>'+
      '<h3 tabindex="-1">'+esc(challenge.name)+'</h3>'+
      '<small>'+esc(root.CW.DECKS[challenge.deck].name)+' · '+esc(root.CW.STAKES[challenge.stake].name)+'</small></div>'+
      '<img src="'+esc(root.CWContent.portrait(familiar.art))+'" alt="'+esc(familiar.name)+'"></div>'+
      '<p>'+esc(challenge.description)+'</p>'+
      '<div class="weekly-goal"><b>'+esc(familiar.name)+'</b> · '+esc(goal)+'</div>'+
      '<p class="weekly-pb">'+(score?.best?'Best hand to beat · '+num(score.best)+' chips'+(score.won?' · Trial won':''):'Set a personal best with your highest scoring hand.')+'</p>'+
      nav+'</section>'+savedLine+
      '<div class="journal-row"><span>'+esc(puzzle.title)+'<small>Weekly puzzle · '+esc(puzzle.difficulty)+
      (data.puzzleWins?.[cfg.puzzle]?' · Solved':'')+'</small></span>'+button('start-practice','Play puzzle','',cfg.puzzle)+'</div>'+
      '<div class="journal-row"><span>Invite a friend<small class="weekly-code">'+cfg.code+'</small></span>'+
      button('journal-week-copy','Copy code')+'</div>'+
      '<form id="cw-week-invite"><label for="cw-week-code">Have a code?</label><input id="cw-week-code" name="code" type="text" '+
        'maxlength="24" placeholder="'+now.code+'" autocomplete="off" autocapitalize="characters" spellcheck="false">'+
        '<button class="cw-btn" type="submit">Preview</button></form>'+
      '<output class="weekly-feedback" role="status"></output>'+
      '<details><summary>Past weeks · '+num(past.length)+'</summary>'+archiveList+'</details>'+
      '<p class="weekly-footnote">A new trial and puzzle arrive each Monday at 00:00 UTC. Return any time. Weekly runs have their own save and records.</p></div>';
  }
  function act(ctx) {
    const {control,name,value,options}=ctx;
    const host=control.closest('[data-chapter="weekly"]');
    const cfg=calendar.parse(host?.querySelector('.weekly-sheet')?.dataset.code);
    if(!cfg)return;
    const status=host.querySelector('.weekly-feedback');
    const show=(next,confirm=false)=>{
      host.innerHTML=page(ctx,next,confirm);
      root.CWContent.colorStats(host);
      host.closest('.cw-body').scrollTop=0;
      host.querySelector(confirm?'.weekly-warning .cw-btn':'h3').focus({preventScroll:true});
    };
    if(name==='journal-week-view'){
      const next=calendar.parse(value);
      if(next)return show(next);
      status.textContent='Enter a released Monday code, such as '+calendar.week().code+'.';
      host.querySelector('input').focus();
    } else if(name==='journal-week-copy'){
      root.CWDaily.copyShareCard(cfg.code).then(ok=>{
        if(!status.isConnected)return;
        status.textContent=ok?'Code copied.':'Select the code above to copy it.';
        if(!ok)root.getSelection()?.selectAllChildren(host.querySelector('.weekly-code'));
      });
    } else if(name==='journal-week-resume'){
      if(!options.resumeSideRun('weekly'))ctx.announce('This Weekly run is no longer available.');
    } else if(name==='journal-week-play' || name==='journal-week-replace'){
      const saved=parked(options);
      if(saved && !(name==='journal-week-replace' && value===saved.runId))return show(cfg,true);
      options.restart(undefined,cfg.code,undefined,cfg.challengeId,{sideSlot:'weekly'});
    }
  }
  function verdict(run,data,num,esc) {
    if(run.sideSlot!=='weekly')return '';
    const cfg=calendar.parse(run.seed);
    if(!cfg)return '';
    const record=data.weekly?.[cfg.code];
    return '<p class="weekly-result">'+esc(cfg.season.symbol+' Weekly · '+cfg.code)+' · Best hand '+
      num(record?.best || run.stats.bestScore)+(record?.goal?' · '+esc(cfg.season.prize)+' earned':'')+'</p>';
  }
  root.CWJournal?.register('weekly',{
    title:'Weekly trial',order:30,art:'moth',
    summary:()=>trial(calendar.week()).name+' · Puzzle, codes & past weeks',
    render:ctx=>page(ctx,calendar.week()),act
  });
  const api={page,archive,verdict};
  root.CWWeekly=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
