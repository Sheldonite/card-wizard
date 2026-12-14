(function (global) {
  'use strict';

  const stock='.moon-purchase,[data-cw="inspect-offer"],[data-cw="inspect-lantern"]';
  const direct=event=>event.pointerType==='touch' || event.pointerType==='pen';
  const reduced=()=>document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A touch on a hybrid laptop must never take the desktop mouse shortcut.
  // Keep native scrolling and click synthesis, but discard clicks after a pan.
  function watchShelf(layer,inspect) {
    let press, lastTap;
    const shelfControl=stock+',.moon-cast,[data-cw="reroll"],[data-cw="leave-shop"]';
    function cancel() {
      if (press) press.cancelled=true;
    }
    layer.addEventListener('pointerdown',event=>{
      if (event.isPrimary===false) return cancel();
      press=null;
      const control=event.target.closest(shelfControl+',.market-sheet button');
      if (!control || !direct(event) || event.button!==0) return;
      press={control,id:event.pointerId,x:event.clientX,y:event.clientY,scroll:control.closest('.cw-body')?.scrollTop};
    },true);
    const track=event=>{
      if (press?.id===event.pointerId && Math.hypot(event.clientX-press.x,event.clientY-press.y)>10) cancel();
    };
    layer.addEventListener('pointermove',track,true);
    layer.addEventListener('pointerup',track,true);
    layer.addEventListener('pointercancel',cancel,true);
    window.addEventListener('blur',cancel);
    window.addEventListener('pagehide',cancel);
    window.addEventListener('orientationchange',cancel);
    document.addEventListener('visibilitychange',cancel);
    layer.addEventListener('click',event=>{
      const touch=press;
      press=null;
      if (!direct(event) && (!touch || !event.detail)) return;
      const control=event.target.closest(shelfControl+',.market-sheet button');
      const now=performance.now();
      const repeated=lastTap && now-lastTap.time<280 && Math.hypot(event.clientX-lastTap.x,event.clientY-lastTap.y)<24;
      const interrupted=touch && (touch.cancelled || touch.control!==control || touch.scroll!==control.closest('.cw-body')?.scrollTop);
      // A second tap at the old Buy position can hit Reroll, Next blind or
      // a pack choice once the sheet closes. Repeated browse arrows are safe.
      if (!interrupted && !(repeated && (lastTap.closing || control?.matches(shelfControl)))) {
        if (!control) return;
        if (!control.dataset.step) lastTap={x:event.clientX,y:event.clientY,time:now,closing:!!control.closest('.market-sheet')};
        if (!control.matches('.moon-purchase,.moon-cast')) return;
        const tile=control.closest('.moon-item')?.querySelector('.moon-purchase');
        if (tile) inspect(tile);
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    },true);
  }

  function create(trigger,{describe,escape:esc,dismiss,haptic}) {
    const cards=Array.from(trigger.closest('.cw-body').querySelectorAll(stock)).filter(b=>b.getClientRects().length);
    let index=cards.indexOf(trigger), offer, drag, ignoreClick=false, openedAt;
    if (index<0) return;
    const popup=document.createElement('dialog');
    popup.className='moon-preview market-sheet';
    popup.setAttribute('aria-labelledby','item-preview-name');
    popup.setAttribute('aria-describedby','market-effects market-terms');
    popup.innerHTML='<div class="market-brow">'+
      '<button type="button" class="cw-x moon-preview-close" aria-label="Close details" autofocus>&times;</button>'+
      (cards.length>1 ? '<button type="button" data-step="-1" aria-label="Previous offer">‹</button>'+
      '<span class="market-count"></span><button type="button" data-step="1" aria-label="Next offer">›</button>' : '')+
      '</div><div class="moon-preview-body">'+
      '<div class="preview-art" aria-hidden="true"></div>'+
      '<div class="market-copy" tabindex="0"><header class="moon-preview-head" aria-live="polite"></header>'+
      '<div id="market-effects"></div></div><div id="market-terms"></div></div>'+
      '<div class="moon-preview-actions"></div>';
    const art=popup.querySelector('.preview-art'), copy=popup.querySelector('.market-copy');
    const actions=popup.querySelector('.moon-preview-actions');
    function show(step) {
      index=(index+step+cards.length)%cards.length;
      offer=describe(cards[index]);
      if (!offer) return false;
      openedAt=performance.now();
      const {type,details:[name,...effects],reason,balance}=offer;
      if (cards.length>1) popup.querySelector('.market-count').textContent=(index+1)+' / '+cards.length;
      art.innerHTML=offer.art;
      const face=art.querySelector('.playing-card');
      if (face) {
        face.classList.add('moon-preview-card');
        art.replaceChildren(face);
      }
      popup.querySelector('.moon-preview-head').innerHTML='<div><small>'+esc(type)+'</small>'+
        '<h3 id="item-preview-name">'+esc(name)+'</h3></div>';
      popup.querySelector('#market-effects').innerHTML=effects.map(line=>'<p>'+esc(line)+'</p>').join('');
      popup.querySelector('#market-terms').innerHTML=(reason?'<span class="moon-preview-reason">'+esc(reason)+'</span>':'')+
        (balance?'<span>'+esc(balance)+'</span>':'');
      const primary=offer.actions.findIndex(a=>!a.disabled);
      if (actions.contains(document.activeElement)) popup.querySelector('.moon-preview-close').focus({preventScroll:true});
      actions.innerHTML=offer.actions.map((a,i)=>'<button type="button" class="cw-btn'+(primary===i?' cw-primary':'')+
        '" data-preview-action="'+i+'"'+(a.disabled?' disabled':'')+'>'+esc(a.label)+'</button>').join('');
      copy.scrollTop=0;
      if (step) global.CWContent.colorStats(popup);
      haptic?.(primary<0?'shop-blocked':step?'shop-browse':'shop-inspect');
      return true;
    }
    if (!show(0)) return;
    function stepBy(step) {
      if (cards.length>1 && !show(step)) dismiss();
    }
    popup.addEventListener('keydown',event=>{
      if (event.altKey || event.metaKey || event.ctrlKey || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      stepBy(event.key==='ArrowRight'?1:-1);
    });
    popup.addEventListener('click',event=>{
      event.stopPropagation();
      if (!popup.open || (ignoreClick && event.detail)) return;
      const button=event.target.closest('button');
      if (event.target===popup) {
        const rect=popup.getBoundingClientRect();
        if (event.clientX<rect.left || event.clientX>=rect.right || event.clientY<rect.top || event.clientY>=rect.bottom) dismiss();
        return;
      }
      if (!button || button.disabled) return;
      if (button.dataset.step) return stepBy(Number(button.dataset.step));
      const action=offer.actions[button.dataset.previewAction];
      if (action && event.detail && performance.now()-openedAt<220) return;
      if (action) {
        // The swipe target spans the whole sheet. Fly just the illustrated
        // card, at its layout size even if the reveal is still animating.
        const box=art.getBoundingClientRect(), face=art.firstElementChild;
        const width=face.offsetWidth, height=face.offsetHeight;
        global.CWMarketMotion?.fromPreview?.(cards[index],{
          left:box.left+(box.width-width)/2,top:box.top+(box.height-height)/2,width,height
        });
      }
      dismiss();
      action?.run();
    });

    // The art and handle stay available for swiping even when the details scroll.
    function cancel() {
      drag=null;
      ignoreClick=true;
      popup.style.removeProperty('translate');
    }
    popup.addEventListener('pointerdown',event=>{
      if (event.isPrimary===false) return cancel();
      ignoreClick=false;
      if (event.button!==0 || event.target===popup || event.target.closest('button')) return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,scroll:copy.scrollTop,
        inCopy:copy.contains(event.target)};
      if (popup.hasPointerCapture && event.isTrusted) popup.setPointerCapture(event.pointerId);
    });
    popup.addEventListener('pointermove',event=>{
      if (drag?.id!==event.pointerId) return;
      const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
      if (Math.hypot(dx,dy)<9) return;
      ignoreClick=true;
      if (!reduced() && dy>0 && dy>Math.abs(dx)*1.3 && (!drag.inCopy || !drag.scroll))
        popup.style.translate='0 '+Math.min(dy*.65,130)+'px';
    });
    popup.addEventListener('pointerup',event=>{
      if (drag?.id!==event.pointerId) return;
      const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
      const scrolled=drag.inCopy && (drag.scroll || copy.scrollTop);
      cancel();
      if (Math.abs(dx)>=40 && Math.abs(dx)>Math.abs(dy)*1.3) stepBy(dx<0?1:-1);
      else if (!scrolled && dy>=55 && dy>Math.abs(dx)*1.3) dismiss();
    });
    popup.addEventListener('pointercancel',cancel);
    popup.addEventListener('lostpointercapture',event=>{if (drag?.id===event.pointerId) cancel();});
    const abort=new AbortController();
    for (const event of ['blur','pagehide','orientationchange','visibilitychange'])
      (event==='visibilitychange'?document:window).addEventListener(event,cancel,{signal:abort.signal});
    popup.addEventListener('close',()=>abort.abort(),{once:true});
    return popup;
  }

  global.CWMarketSheet={create,watchShelf};
})(window);
