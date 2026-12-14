// The shop repaints synchronously. Keep the original face and its coordinates
// across that repaint, but never play an effect until the action succeeds.
(function(root) {
  'use strict';

  function point(rect) {
    if (!rect?.width || !rect.height) return null;
    return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,width:rect.width,height:rect.height};
  }
  // Swiping the sheet can select an offer on a completely different shelf.
  // Scope its origin to this click, even if the purchase is refused.
  const previews=new WeakMap();
  function fromPreview(control,rect) {
    previews.set(control,point(rect));
    queueMicrotask(()=>previews.delete(control));
  }
  function capture(layer,run,action,args,sourceRect) {
    if (!['buy','buyLanternCard','buyAndUse','tradeFamiliar','reroll'].includes(action)) return;
    if (action==='reroll') return {layer,reroll:true,origin:point(sourceRect),balance:run.money};
    const trade=action==='tradeFamiliar';
    const index=trade ? 0 : args[0];
    const lantern=action==='buyLanternCard' && run.ferryman?.lantern?.packs?.[index];
    const ref=lantern ? lantern.choices[args[1]] : run.offers[index];
    const kind=action!=='buyAndUse' && root.CW.item(ref)?.kind;
    const slot=kind==='familiar' ? run.familiars.length-Number(trade) : run.consumables.length;
    const control=layer.querySelector(lantern ? '.lantern-choice[data-value="'+index+','+args[1]+'"]'
      : '.moon-purchase[data-value="'+index+'"]');
    const art=lantern ? control?.firstElementChild : control?.querySelector('.moon-art');
    const origin=previews.get(control) || point(art?.getBoundingClientRect()) || point(sourceRect);
    return {layer,kind,slot,art,origin,balance:run.money};
  }

  // Both the page and the Familiar rail can scroll. A clipped slot is a poor
  // landing point, especially behind the sticky section shortcuts.
  function visible(node) {
    const p=point(node?.getBoundingClientRect());
    return p && node.contains(document.elementFromPoint(p.x,p.y)) ? node : null;
  }
  function destination(layer,kind,slot) {
    if (kind==='card') return visible(layer.querySelector('.cw-footer [data-value="deck"]'));
    if (kind!=='spell' && kind!=='familiar') return;
    const selector=kind==='spell' ? '.moon-spell-card[data-slot="'+slot+'"]' : '[data-companion="'+slot+'"]';
    return visible(layer.querySelector('.moon-roost '+selector)) ||
      visible(layer.querySelector('.market-jumps [data-value="moon-roost"]'));
  }

  function glow(node,style,speed) {
    if (!node) return;
    node.dataset.marketGlow=style;
    setTimeout(()=>delete node.dataset.marketGlow,Math.max(440,690/speed));
  }

  // These are potential scoring partners. A purchase alone never earns a Bond.
  function partners(layer,run,slot,speed) {
    if (run.rules.noFamiliarEffects) return false;
    const roster=run.familiars.map(root.CWChronicle.compactId);
    const acquired=roster[slot];
    const matches=new Set();
    for (const {ids} of root.CWBonds.signatures) {
      if (ids.includes(acquired)) ids.forEach(id=>matches.add(id));
    }
    for (const cov of root.CWGrimoire.activeCovenants(run)) {
      if (!cov.members.includes(acquired)) continue;
      cov.members.forEach(id=>matches.add(id));
      glow(layer.querySelector('.grimoire-covenant[data-covenant="'+cov.id+'"]'),'pair',speed);
    }
    let linked=false;
    roster.forEach((id,i)=>{
      if (id===acquired || !matches.has(id) || root.CW.ownedItem(run,'familiars',i)?.debuffed) return;
      linked=true;
      glow(layer.querySelector('.moon-roost [data-companion="'+i+'"]'),'pair',speed);
    });
    return linked;
  }

  function fly(body,from,to,art,delay,speed) {
    const sprite=document.createElement('span');
    sprite.className=art ? 'market-flight' : 'payout-coin market-spend';
    sprite.setAttribute('aria-hidden','true');
    sprite.inert=true;
    sprite.style.left=from.x+'px';
    sprite.style.top=from.y+'px';
    if (art) {
      sprite.style.width=from.width+'px';
      sprite.style.height=from.height+'px';
      sprite.append(art.cloneNode(true));
    }
    body.append(sprite);
    const dx=to.x-from.x, dy=to.y-from.y;
    const size=art ? Math.min(.86,to.width/from.width,to.height/from.height) : .65;
    const animation=sprite.animate([
      {transform:'scale(1)',opacity:1},
      {transform:'translate('+(dx*.42)+'px,'+(dy*.42-18)+'px) rotate('+(art?-6:45)+'deg) scale(.93)',opacity:1,offset:.42},
      {transform:'translate('+dx+'px,'+dy+'px) scale('+size+')',opacity:0}
    ],{duration:(art?320:210)/speed,delay:delay/speed,easing:'cubic-bezier(.24,.6,.26,1)',fill:'both'});
    animation.oncancel=animation.onfinish=()=>sprite.remove();
  }

  function play(fx,run,settings={}) {
    if (!fx || run.phase!=='shop') return;
    const {layer,kind,slot,origin,art,reroll}=fx;
    const body=layer.querySelector('.cw-body');
    const speed=settings.speed || 1;
    const moving=body.animate && !settings.reducedMotion && !document.body.classList.contains('still') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paid=fx.balance-run.money;
    const purse=visible(layer.querySelector('.market-jumps strong')) || visible(layer.querySelector('.cw-purse strong'));
    const target=destination(layer,kind,slot);
    const paired=kind==='familiar' && partners(layer,run,slot,speed);
    if (paid) glow(purse,'balance',speed);
    glow(target,paired?'pair':'arrived',speed);
    if (reroll) {
      // On phones the footer remains actionable while stock is out of view.
      glow(layer.querySelector('.moon-reroll'),'arrived',speed);
      if (!moving) return;
      body.querySelectorAll('.moon-stock .moon-art').forEach((face,i)=>{
        face.animate([
          {transform:'translateY(8px) rotate('+(i%2?5:-5)+'deg) scale(.92)',opacity:.55},
          {transform:'translateY(-2px) scale(1.02)',opacity:1},
          {transform:'none',opacity:1}
        ],{duration:220/speed,delay:Math.min(i,3)*26/speed,easing:'ease-out',fill:'backwards'});
      });
    }
    if (!moving || !origin || run.pack) return;
    if (target && art) fly(body,origin,point(target.getBoundingClientRect()),art,0,speed);
    // The credit Familiar has its own coin sequence when a purchase adds debt.
    if (purse && run.money>=0 && paid>0) {
      const from=point(purse.getBoundingClientRect());
      for (let i=0;i<Math.min(paid,3);i++) fly(body,from,origin,null,i*34,speed);
    }
  }
  root.CWMarketMotion={fromPreview,capture,play};
})(globalThis);
