// A short, layout-independent thread for a signature pair in the chosen hand.
// All real discoveries and the score presentation still belong to the tally.
(function(root) {
  'use strict';
  function pairFor(view,cards) {
    if (!view || cards.length<2) return;
    const ready=new Map();
    cards.forEach((card,index)=>{
      if(card.classList.contains('will-proc') && !ready.has(card.dataset.baseItem))
        ready.set(card.dataset.baseItem,index);
    });
    if (ready.size<2) return;
    // Heartfire depends on a coin flip. Don't leak its outcome in a preview.
    const pair=root.CWBonds.matches(view).find(p=> !p.improvised &&
      !p.ids.includes('carmine_crab') && p.ids.every(id=>ready.has(id)));
    if (!pair) return;
    const [a,b]=pair.ids.map(id=>ready.get(id));
    return {pair,left:Math.min(a,b),right:Math.max(a,b)};
  }

  function preview(rail, cards, view) {
    const link=pairFor(view,cards);
    if (rail.dataset.previewBond===link?.pair.id) return;
    delete rail.dataset.previewBond;
    for (const slot of rail.querySelectorAll('[data-bond-link]')) {
      delete slot.dataset.bondLink;
      slot.querySelector('[data-item]')?.removeAttribute('aria-description');
    }
    if (!link) return;
    const {pair,left,right}=link;
    for (let i=left;i<=right;i++) {
      const slot=cards[i].closest('.familiar-slot');
      slot.dataset.bondLink=i===left ? 'left' : i===right ? 'right' : 'bridge';
      if (i===left || i===right) cards[i].setAttribute('aria-description',pair.name+' · '+pair.hint);
    }
    rail.dataset.previewBond=pair.id;
  }
  root.CWFamiliarLife={preview};
})(globalThis);
