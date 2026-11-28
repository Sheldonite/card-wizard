(function (root) {
  "use strict";

  const fxRegistry = root.CWFamiliarScoreFX;

  // All illustrations use the compositor's 32 × 32 sprite view box.
  const needle = '<path class="linen-needle-metal" d="M4 27 23 4c3-3 7 1 4 4L4 27Z"/><path class="linen-needle-eye" d="m23 8 2-2"/><path class="linen-needle-tail" d="M25 6q5 2 4 9"/>';
  const spellWeave = '<path class="linen-spell-edge" d="m6 4 17-2 4 23-17 3ZM4 8l3 22 16-2"/><path class="linen-weft" d="m9 9 10-1m-9 5 12-1m-11 5 12-1m-11 5 9-1"/><path class="linen-warp" d="m12 6 2 17m3-18 2 17"/>';
  const nib = '<path class="fox-nib" d="m4 28 4-15L23 2l6 7-13 15-12 4Z"/><path class="fox-quill-cut" d="m6 26 11-13m-3 0 5-2-2 5"/>';
  const inkPaw = '<path class="fox-ink" d="M7 23c1-3 4-4 5-7 2-4 5-4 8 0 2 3 5 4 5 8-1 5-6 2-10 2-4 1-10 2-8-3Z"/><g class="fox-gold"><ellipse cx="6" cy="15" rx="2.2" ry="3.5" transform="rotate(-28 6 15)"/><ellipse cx="12" cy="9" rx="2.2" ry="3.5" transform="rotate(-12 12 9)"/><ellipse cx="20" cy="8" rx="2.3" ry="3.5" transform="rotate(15 20 8)"/><ellipse cx="26" cy="14" rx="2.1" ry="3.2" transform="rotate(25 26 14)"/></g>';
  const shadowMark = '<path class="shadow-offset" d="m9 5 16 2-3 20-16-2Z"/><path class="shadow-plate" d="m5 7 15-3 4 20-15 3Z"/><path class="shadow-wing" d="m9 12 5 2 4-5-1 7 4 3-6-1-3 5-1-7Z"/>';
  const shadowEcho = '<path class="shadow-echo-back" d="M4 9c8 2 9 5 11 7 2-4 6-7 13-10-1 8-4 13-10 14l-3 7-2-6C6 20 4 16 4 9Z"/><path class="shadow-echo-front" d="m9 12 6 5 8-7-5 10-3 3-2-4Z"/>';

  // Linen Sprite (Smiley Face): +5 Mult on scoring face cards.
  function linenSprite(fx, facts) {
    if (facts.event !== "scoredCard" || !(facts.mult > 0) || !fx.source) return;
    const card = fx.card || fx.source;
    const target = fx.mult || card;
    if (fx.still) {
      fx.sprite(spellWeave, "linen-woven-spell", card, card, {size:36});
      return;
    }
    fx.trail(fx.source, card, {color:"#e5aa90", width:2.5, arc:18, duration:210});
    fx.sprite(needle, "linen-spell-needle", fx.source, card, {size:27, arc:18, rotation:24, duration:220});
    fx.sprite(spellWeave, "linen-woven-spell", card, card, {size:30, delay:145, duration:230});
    fx.trail(fx.point(card, -3, 0), target, {color:"#e5aa90", width:2.5, arc:16, delay:160, duration:250});
    fx.trail(fx.point(card, 3, 1), target, {color:"#9edcc6", width:2, arc:-14, delay:185, duration:235});
    fx.burst(target, {color:"#ffe0c2", count:4, reach:14, delay:355, duration:160});
  }

  // Fox in Ink (Misprint): random +0..+23 Mult on hand scoring.
  function foxInInk(fx, facts) {
    if (facts.event !== "hand" || !(facts.mult > 0) || !fx.source) return;
    const target = fx.mult || fx.source;
    if (fx.still) {
      fx.sprite(inkPaw, "fox-ink-imprint", target, target, {size:38});
      return;
    }
    fx.trail(fx.source, target, {color:"#e2a2c7", width:3, arc:24, duration:260});
    fx.sprite(nib, "fox-ink-nib", fx.source, target, {size:28, arc:24, duration:260});
    fx.sprite(inkPaw, "fox-ink-imprint", target, target, {size:38, delay:185, duration:320});
    fx.burst(target, {color:"#f5b7d8", count:Math.min(7, Math.max(3, Math.ceil(facts.mult / 4))), reach:16, delay:250, duration:175});
  }

  fxRegistry.register("royal_reader",(fx,fact)=>{
    if (fact.event !== "heldCard" || !fact.mult) return;
    const queen = fx.card || fx.source, target = fx.mult || fx.source;
    const crown = '<path d="m3 8 7 6 6-10 6 10 7-6-4 16H7z" fill="#f2bf59" stroke="#654354" stroke-width="2"/><path d="M8 27h16" stroke="#ffe3a0" stroke-width="3"/>';
    fx.sprite(crown,"royal-command",queen,target,{size:34,arc:38,duration:380});
    fx.trail(queen,target,{color:"#f2cb85",arc:38,duration:380});
    fx.burst(target,{color:"#ffe5ab",delay:300,count:5});
  });
  fxRegistry.register("wayfinder",(fx,fact)=>{
    if (!fact.skippedRank) return;
    const route = (fx.cards || []).filter(Boolean);
    if (!route.length) route.push(fx.source);
    const star = '<path fill="#ffdb91" stroke="#685166" d="m16 1 4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/>';
    route.forEach((card,i)=>{
      fx.trail(i ? route[i-1] : fx.source,card,{color:"#90d9d5",delay:60*i,duration:195,arc:12});
      fx.sprite(star,"wayfinder-star",card,card,{size:20,delay:60*i,duration:245});
    });
  });

  // Second Shadow (Brainstorm): copy leftmost Familiar on any copied event.
  function secondShadow(fx, facts) {
    if (!facts.copiedFrom || !fx.source) return;
    const destinations = [
      [facts.chips, fx.chips || fx.card || fx.source, "#a7d8ff"],
      [facts.mult || (facts.xmult && facts.xmult !== 1), fx.mult || fx.card || fx.source, "#ffc0cb"],
      [facts.money, fx.money || fx.source, "#f5d384"],
      [facts.retriggers, fx.card || fx.source, "#d9c8ff"],
      [facts.created?.length, fx.consumable || fx.source, "#a8e7ce"],
      [facts.cloned || facts.cardAdded || facts.levelUp || facts.tally || facts.growth, fx.card || fx.source, "#d0c2f7"]
    ].filter(([applied, anchor]) => applied && anchor);
    if (!destinations.length) return;
    if (fx.still) {
      fx.sprite(shadowEcho, "shadow-result-echo", fx.source, fx.source, {size:34});
      return;
    }
    if (fx.neighbor) {
      fx.sprite(shadowMark, "shadow-copy-mark", fx.neighbor, fx.neighbor, {size:30, duration:180});
      fx.trail(fx.neighbor, fx.source, {color:"#cdb8ed", width:2, arc:-9, duration:160});
    }
    for (const [, target, color] of destinations) {
      const delay = fx.neighbor ? 95 : 0;
      fx.trail(fx.source, target, {color, width:2, arc:16, delay, duration:270});
      fx.sprite(shadowEcho, "shadow-result-echo", fx.source, target, {size:26, arc:16, delay, duration:290});
    }
  }

  fxRegistry.register("linen_sprite", linenSprite);
  fxRegistry.register("fox_in_ink", foxInInk);
  fxRegistry.register("second_shadow", secondShadow);
})(typeof window !== "undefined" ? window : globalThis);
