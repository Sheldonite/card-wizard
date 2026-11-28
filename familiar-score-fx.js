(function (root) {
  "use strict";

  const svgNS = "http://www.w3.org/2000/svg";
  const scenes = new Map();
  const active = new Map();
  let layer;

  function svg(tag, attributes = {}) {
    const node = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }
  function anchor(value) {
    if (!value) return null;
    const rect = value.getBoundingClientRect ? value.getBoundingClientRect() : value;
    const width = rect.width ?? rect.w ?? 0;
    const height = rect.height ?? rect.h ?? 0;
    const x = rect.left == null ? rect.x : rect.left + width / 2;
    const y = rect.top == null ? rect.y : rect.top + height / 2;
    if (![x, y].every(Number.isFinite) || (value.getBoundingClientRect && (!width || !height))) return null;
    return {x, y, w:width, h:height};
  }
  function point(at, dx = 0, dy = 0) {
    return at && {x:at.x + dx, y:at.y + dy, w:0, h:0};
  }
  function remove(group) {
    clearTimeout(active.get(group));
    active.delete(group);
    for (const animation of group.getAnimations?.({subtree:true}) || []) animation.cancel();
    group.remove();
    if (!active.size) { layer?.remove(); layer = null; }
  }
  function clear() {
    for (const group of [...active.keys()]) remove(group);
  }
  function attachment() {
    // The game's panels are ordinary fixed layers. A native modal, if present,
    // owns its top layer and therefore also owns any overlay above its contents.
    return document.querySelector("dialog:modal") || document.body;
  }
  function play(id, options = {}) {
    const draw = scenes.get(id);
    const source = anchor(options.source);
    if (!draw || !source) return false;
    const host = attachment();
    if (!host) return false;
    if (layer && layer.parentNode !== host) clear();
    if (active.size >= 12) remove(active.keys().next().value);
    if (!layer) {
      layer = svg("svg", {class:"familiar-proc-layer", "aria-hidden":"true", focusable:"false"});
      host.append(layer);
    }
    const group = svg("g", {"data-familiar-proc":id});
    layer.append(group);
    const speed = Math.min(4, Math.max(.35, Number(options.speed) || 1));
    const leadIn = Math.min(240, Math.max(0, Number(options.startDelay) || 0));
    const still = options.reducedMotion || root.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !group.animate;
    const fx = {source, point, still, cardFace:options.cardFace, newGroup:options.newGroup};
    // A single Wild can occupy several suit slots. Preserve their positions even
    // when another contributor has no visible card in this layout.
    if (Array.isArray(options.cards)) fx.cards = options.cards.map(anchor);
    // Extra anchor names allow shop and consumable effects to share this layer.
    for (const [name, value] of Object.entries(options)) {
      if (name === "facts" || name === "source" || name === "cards" || name === "cardFace" || !value || typeof value !== "object") continue;
      const location = anchor(value);
      if (location) fx[name] = location;
    }
    let lifespan = 0;
    let elements = 0;
    function motion(node, frames, delay, duration) {
      delay = (leadIn + Math.min(1000, Math.max(0, delay))) / speed;
      duration = Math.min(1100, Math.max(65, duration)) / speed;
      lifespan = Math.max(lifespan, delay + duration);
      node.animate(frames, {delay, duration, fill:"both", easing:"linear"});
    }
    fx.sprite = (markup, cssClass, from, to = from, settings = {}) => {
      if (!from || !to || elements >= 26 || (still && elements)) return;
      const {size = 32, arc = 0, rotation = 0, delay = 0, duration = 420, scale = 1} = settings;
      elements++;
      const sprite = svg("g", {class:"familiar-proc-mark " + cssClass});
      const glyph = svg("svg", {x:-size/2,y:-size/2,width:size,height:size,viewBox:"0 0 32 32",overflow:"visible"});
      // Only authored SVG paths from locally registered scenes reach this call.
      glyph.innerHTML = markup;
      sprite.append(glyph);
      group.append(sprite);
      if (still) {
        sprite.setAttribute("transform", "translate(" + from.x + " " + from.y + ")");
        lifespan = 280;
        return;
      }
      const frames = [0, .16, .36, .55, .77, .9, 1].map(t => {
        const x = from.x + (to.x - from.x) * t;
        const y = from.y + (to.y - from.y) * t - 4 * arc * t * (1 - t);
        const zoom = t < .16 ? .65 : t > .9 ? .72 : 1;
        return {offset:t, transform:"translate("+x+"px,"+y+"px) rotate("+(rotation*t)+"deg) scale("+(zoom*scale)+")", opacity:t === 0 || t === 1 ? 0 : 1};
      });
      motion(sprite, frames, delay, duration);
    };
    fx.trail = (from, to, {color = "#f9dea4", arc = 0, delay = 0, duration = 370, width = 3} = {}) => {
      if (still || !from || !to || elements >= 26) return;
      elements++;
      const midX = (from.x + to.x)/2, midY = (from.y + to.y)/2 - 2*arc;
      const path = svg("path", {
        class:"familiar-proc-trail", d:"M"+from.x+" "+from.y+" Q"+midX+" "+midY+" "+to.x+" "+to.y,
        fill:"none", stroke:color, "stroke-width":width, "stroke-linecap":"round", pathLength:100,
        "stroke-dasharray":"24 120"
      });
      group.append(path);
      motion(path, [{strokeDashoffset:"24",opacity:0},{offset:.12,opacity:.95},{offset:.85,opacity:.8},{strokeDashoffset:"-100",opacity:0}],delay,duration);
    };
    fx.burst = (at,{color = "#ffd787", count = 5, reach = 20, delay = 0, duration = 280} = {}) => {
      if (still || !at) return;
      count = Math.max(1,Math.min(9,count));
      for (let i=0;i<count;i++) {
        const angle = -Math.PI/2 + i*2*Math.PI/count;
        const end = point(at,Math.cos(angle)*reach,Math.sin(angle)*reach);
        fx.sprite('<path fill="'+color+'" d="M12 2h8v9h9v9h-9v10h-8V20H3v-9h9z"/>',"proc-speck",at,end,{size:i%2 ? 5 : 8,delay,duration,rotation:45});
      }
    };
    try {
      draw(fx, options.facts || {});
    } finally {
      active.set(group, setTimeout(()=>remove(group), lifespan + 35));
    }
    if (!elements) remove(group);
    else if (!still) options.onTiming?.(lifespan * speed);
    return elements > 0;
  }

  const ink = "#282035";
  const minnow = '<path fill="'+ink+'" d="M1 10l8 3 4-6h11l7 7v4l-7 5H13l-5-5-7 5z"/><path fill="#4194bc" d="m3 13 7 2 5-5h8l6 5-7 5h-8l-4-4-7 4z"/><path fill="#b9fff2" d="m11 15 5-4h6l4 3-9 3h-5z"/><path fill="#eec879" d="m13 10 2-5 6 4zm3 10 1 5 5-5z"/><path fill="'+ink+'" d="M23 12h3v3h-3z"/>';
  const pebble = '<path fill="#233d64" d="M5 11l7-6h11l5 6v11l-6 5H11l-6-5z"/><path fill="#47a5d2" d="m8 13 6-5h8l3 5v8l-5 3h-7l-5-4z"/><path fill="#d7ffee" d="m9 14 6-5h5v3l-7 4z"/>';
  const bell = '<path fill="'+ink+'" d="M13 2h6v3l6 5v9l4 4v3H3v-3l4-4v-9l6-5z"/><path fill="#b7ccdb" d="M10 11l5-4h3l5 4v8l3 4H6l4-4z"/><path fill="#fcdf92" d="M14 3h4v4h-4zM6 22h20v3H6zm7 4h6l-2 4h-3z"/><path fill="#fff2c9" d="M12 10h4v3h-3v6h-3v-6h2z"/><path fill="#627889" d="M19 11h3v8h-3z"/>';
  const ring = '<g fill="none" stroke-linecap="square"><ellipse cx="16" cy="16" rx="10" ry="12" stroke="#5f778c" stroke-width="4"/><ellipse cx="16" cy="16" rx="11" ry="13" stroke="#ffdf90" stroke-width="2"/><path d="m2 5 3 2m22 18 3 2" stroke="#fff5ca" stroke-width="2"/></g>';
  const press = '<path fill="'+ink+'" d="M6 27v-5h9v-3h-4v-5l2-5 9-7h7l-1 7-9 8h-2v5h9v5z"/><path fill="#c57e49" d="M8 23h16v3H8zm5-9 2-4 8-6h4l-1 4-8 7-5 2z"/><path fill="#ffe1a0" d="m14 16 10-10 2-1-9 11zM9 23h14v1H9z"/>';
  const stamp = '<circle cx="16" cy="16" r="12" fill="#8e4b32" stroke="#ffda85" stroke-width="2"/><circle cx="16" cy="16" r="9" fill="none" stroke="#e8aa65"/><path fill="#ffeab4" d="m9 20 5-9 8-3-3 9-5 1-4 5z"/>';
  const coin = '<path fill="#805329" stroke="#3c2931" stroke-width="2" d="m7 5 14-2 5 4v17l-5 5-14-1-3-4V10z"/><path fill="#eeb34a" d="m8 7 11-2 4 3v14l-5 4-10-1-2-4V11z"/><path fill="none" stroke="#ffeaa4" stroke-width="2" d="m10 10 7-2 3 2v10l-3 3-6-1-2-3z"/><path fill="#fff1bc" d="m14 11 4 4-4 5-3-4z"/>';

  const mirrorPrism = '<path fill="#27314a" stroke="#9ef2ff" stroke-width="1.6" d="m16 2 12 14-12 14L4 16Z"/><path fill="#58a8c7" d="m16 5 9 11-9 11-9-11Z"/><path fill="#e2ffff" d="m16 6 5 10-5 8-3-8Z"/><path fill="#fff3c4" d="m15 11 4 5-4 5-2-5Z"/>';
  const echoRing = (stroke, inner) => '<g fill="none" stroke-linecap="round"><circle cx="16" cy="16" r="12" stroke="' + stroke + '" stroke-width="2.6"/><circle cx="16" cy="16" r="7.5" stroke="' + inner + '" stroke-width="1.6" stroke-dasharray="6 4"/><path d="M16 2v4m0 20v4M2 16h4m20 0h4" stroke="' + inner + '" stroke-width="1.5"/></g>';
  const royalCrown = '<path fill="#3b263b" d="m2 9 7 5 7-11 7 11 7-5-4 17H6Z"/><path fill="#f2bf59" d="m4 11 6 5 6-10 6 10 6-5-3 13H7Z"/><path fill="#fff1b8" d="M8 21h16v3H8zm6-7 2-4 2 4-2 3z"/><circle cx="16" cy="5" r="2" fill="#ffe6a0"/><circle cx="6" cy="10" r="1.7" fill="#ffd98a"/><circle cx="26" cy="10" r="1.7" fill="#ffd98a"/>';
  const royalGleam = '<path fill="#fff1b0" stroke="#99643a" stroke-width="1.2" d="m16 2 3 10 11 4-11 4-3 10-3-10L2 16l11-4Z"/><circle cx="16" cy="16" r="3" fill="#ffffff"/>';
  const arcaneShard = (fill, edge) => '<path fill="' + fill + '" stroke="' + edge + '" stroke-width="1.5" d="m16 2 7 9-4 18-6 1-5-16Z"/><path fill="#ffffff" opacity=".65" d="m15 5 4 7-3 10-2-9Z"/>';
  const arcaneSigil = (fill, rim) => '<circle cx="16" cy="16" r="12" fill="#251d36" stroke="' + rim + '" stroke-width="2"/><path fill="' + fill + '" d="m16 5 4 8 8 3-8 3-4 8-4-8-8-3 8-3Z"/><circle cx="16" cy="16" r="3.2" fill="#fff6d6"/>';

  function badgeMarkup(glyph, text, accent = "#ffe5ab") {
    return '<g transform="translate(3,-2) scale(.8)">' + glyph + '</g>' +
      '<rect x="1" y="21" width="30" height="10" rx="3.5" fill="#241c33" stroke="' + accent + '" stroke-width="1"/>' +
      '<text x="16" y="28.7" text-anchor="middle" fill="' + accent + '" font-family="Arial,sans-serif" font-weight="bold" font-size="8">' + text + '</text>';
  }

  // Daybreak Minnow (Cavendish): ×3 Mult on hand scoring.
  scenes.set("daybreak_minnow", (fx, facts) => {
    if (facts.event !== "hand" || !(facts.xmult > 1)) return;
    const target = fx.mult || fx.source;
    const shown = "×" + Number(facts.xmult.toFixed(2));
    if (fx.still) {
      fx.sprite(badgeMarkup(minnow, shown, "#fff0a5"), "proc-minnow", target, target, {size:40});
      return;
    }
    fx.sprite(minnow,"proc-minnow",fx.source,target,{size:42,arc:36,duration:360});
    fx.trail(fx.source,target,{color:"#75dee5",arc:36,duration:360,width:4});
    fx.trail(fx.source,target,{color:"#fff0a5",arc:24,delay:45,duration:330,width:2});
    for (let i=0;i<3;i++) {
      const from = point(fx.source,(i-1)*8,0);
      fx.sprite(pebble,"proc-pebble",from,target,{size:16,arc:20+i*12,rotation:i%2 ? -45 : 35,delay:90+i*55,duration:310});
    }
    fx.burst(target,{color:"#fff0a5",delay:310,reach:18,count:6});
  });

  // Tin Echo (Walkie Talkie): +10 Chips & +4 Mult on scoring 4s and 10s.
  scenes.set("tin_echo", (fx, facts) => {
    if (facts.event !== "scoredCard" || (!facts.chips && !facts.mult)) return;
    const card = fx.card || fx.source;
    if (fx.still) {
      fx.sprite(badgeMarkup(bell, "+" + (facts.chips || 10) + "/+" + (facts.mult || 4), "#ffe19a"), "proc-bell", card, card, {size:40});
      return;
    }
    const left = point(fx.source,-9,-6), right = point(fx.source,9,-6);
    fx.sprite(bell,"proc-bell",left,point(left,-3,-2),{size:27,rotation:-23,duration:330});
    fx.sprite(bell,"proc-bell",right,point(right,3,-2),{size:27,rotation:23,delay:45,duration:330});
    for (let i=0;i<2;i++) {
      const origin = i ? right : left;
      fx.trail(origin,card,{color:i ? "#ffe19a" : "#b8e6f5",arc:18-i*12,delay:80+i*50,duration:290,width:3});
      fx.sprite(ring,"proc-wave",origin,card,{size:20+i*6,arc:18-i*12,delay:80+i*50,duration:290});
    }
    if (facts.chips && fx.chips) fx.trail(card,fx.chips,{color:"#b8e6f5",arc:16,delay:230,duration:240,width:3});
    if (facts.mult && fx.mult) fx.trail(card,fx.mult,{color:"#ffc0cb",arc:-16,delay:245,duration:240,width:3});
    fx.burst(card,{color:"#ffe5ab",count:6,reach:19,delay:320});
  });

  // Copper Plover (Even Steven): +4 Mult on scoring even ranks (2, 4, 6, 8, 10).
  scenes.set("copper_plover", (fx, facts) => {
    if (facts.event !== "scoredCard" || !(facts.mult > 0)) return;
    const card = fx.card || fx.source;
    const target = fx.mult || card;
    if (fx.still) {
      fx.sprite(badgeMarkup(stamp, "+" + facts.mult, "#ffb8b0"), "proc-stamp", card, card, {size:38});
      return;
    }
    fx.sprite(press,"proc-press",fx.source,point(card,0,-7),{size:43,arc:35,duration:230,rotation:-9});
    fx.sprite(stamp,"proc-stamp",card,card,{size:34,delay:180,duration:255});
    fx.trail(card,target,{color:"#f7929b",arc:18,delay:195,duration:280,width:4});
    fx.burst(card,{color:"#e5a666",count:5,reach:22,delay:185});
    if (target !== card) fx.burst(target,{color:"#ffb8c0",count:4,reach:14,delay:420,duration:170});
  });

  // Mirror Grebe (Blueprint): mirror copy-beam from right neighbor to score target.
  scenes.set("mirror_grebe", (fx, facts) => {
    if (!facts.copiedFrom) return;
    const destinations = [
      [facts.chips, fx.chips || fx.card || fx.source, "#9ef2ff"],
      [facts.mult || (facts.xmult && facts.xmult !== 1), fx.mult || fx.card || fx.source, "#ffc6d4"],
      [facts.money, fx.money || fx.source, "#ffe08c"],
      [facts.retriggers, fx.card || fx.source, "#d8c8ff"],
      [facts.created?.length, fx.consumable || fx.source, "#a8f0d8"],
      [facts.cloned || facts.cardAdded || facts.levelUp || facts.tally || facts.growth, fx.card || fx.source, "#bceeff"]
    ].filter(([applied]) => applied);
    if (!destinations.length) destinations.push([true, fx.card || fx.mult || fx.chips || fx.source, "#9ef2ff"]);
    if (fx.still) {
      fx.sprite(mirrorPrism, "proc-mirror", fx.source, fx.source, {size:38});
      return;
    }
    const donor = fx.neighbor || point(fx.source, 36, 0);
    fx.sprite(mirrorPrism, "proc-mirror", donor, donor, {size:28, duration:210});
    fx.trail(donor, fx.source, {color:"#9ef2ff", width:3.5, arc:-12, duration:175});
    fx.sprite(mirrorPrism, "proc-mirror", fx.source, fx.source, {size:34, delay:110, duration:230, rotation:45});
    for (const [, target, color] of destinations) {
      fx.trail(fx.source, target, {color, width:3, arc:18, delay:135, duration:270});
      fx.sprite(mirrorPrism, "proc-mirror", fx.source, target, {size:22, arc:18, rotation:90, delay:135, duration:275});
      fx.burst(target, {color, count:4, reach:14, delay:350, duration:150});
    }
  });

  // Retrigger archetype family: crisp echo rings around the triggered card.
  const retriggerPalette = {
    porcelain_wyrm: ["#ffe1a0", "#fff4d4"],
    vesper: ["#f49aaa", "#ffd9e2"],
    vesper_s_twin: ["#d8b4ff", "#f3e5ff"],
    marble_wasp: ["#ffd280", "#fff0be"],
    night_scintilla: ["#8cc9ee", "#d8f5ff"]
  };
  for (const [id, [outer, inner]] of Object.entries(retriggerPalette)) {
    scenes.set(id, (fx, facts) => {
      if ((facts.event !== "scoredCard" && facts.event !== "heldCard") || !(facts.retriggers > 0)) return;
      const card = fx.card || fx.source;
      const glyph = echoRing(outer, inner);
      if (fx.still) {
        fx.sprite(badgeMarkup(glyph, "×" + (facts.retriggers + 1), inner), "proc-retrigger", card, card, {size:38});
        return;
      }
      const rings = Math.min(3, Math.max(1, facts.retriggers));
      fx.trail(fx.source, card, {color:outer, width:2.5, arc:16, duration:210});
      for (let i = 0; i < rings; i++) {
        fx.sprite(glyph, "proc-retrigger", card, card, {size:28 + i * 10, delay:95 + i * 75, duration:270, scale:1.18, rotation:i % 2 ? -35 : 35});
      }
      fx.burst(card, {color:inner, count:5, reach:17, delay:170, duration:180});
    });
  }

  // Royal held/scored archetype family: gilded crown xMult gleam.
  for (const id of ["paper_king", "crown_glass", "aurelia_of_the_eclipse"]) {
    scenes.set(id, (fx, facts) => {
      if ((facts.event !== "heldCard" && facts.event !== "scoredCard") || !(facts.xmult > 1)) return;
      const card = fx.card || fx.source;
      const target = fx.mult || card;
      const shown = "×" + Number(facts.xmult.toFixed(2));
      if (fx.still) {
        fx.sprite(badgeMarkup(royalCrown, shown, "#ffe59e"), "proc-royal", target, target, {size:40});
        return;
      }
      const brow = point(card, 0, -10);
      fx.sprite(royalCrown, "proc-royal", fx.source, brow, {size:34, arc:24, duration:220});
      fx.trail(brow, target, {color:"#f6c762", width:3.5, arc:28, delay:155, duration:285});
      fx.sprite(royalGleam, "proc-royal", brow, target, {size:26, arc:28, rotation:60, delay:155, duration:295});
      fx.burst(target, {color:"#fff0b5", count:6, reach:18, delay:390, duration:170});
    });
  }

  // Shatter/Absorb growth archetype family: arcane surge into familiar on growth, and into mult counter on payoff.
  const growthPalette = {
    rook_of_glass: ["#9be8ff", "#d9f7ff"],
    the_orchard_below: ["#f296a8", "#ffd4de"],
    briar_lamprey: ["#e0728f", "#ffc4d4"],
    glass_kestrel: ["#8cd4ff", "#e0f6ff"],
    ravel_the_weaver: ["#d6a4ff", "#f2dcff"]
  };
  for (const [id, [fill, rim]] of Object.entries(growthPalette)) {
    scenes.set(id, (fx, facts) => {
      const g = facts.growth;
      const shardGlyph = arcaneShard(fill, rim);
      const sigilGlyph = arcaneSigil(fill, rim);
      if (g && g.after > g.before) {
        const shown = g.stat === "xmult" ? "×" + Number(g.after.toFixed(2)) : "+" + g.after;
        if (fx.still) {
          fx.sprite(badgeMarkup(sigilGlyph, shown, rim), "proc-growth", fx.source, fx.source, {size:40});
          return;
        }
        const origins = (fx.cards || []).filter(Boolean);
        if (!origins.length) {
          origins.push(fx.card || point(fx.source, -28, -14), point(fx.source, 28, -14));
        }
        for (let i = 0; i < Math.min(4, origins.length); i++) {
          const delay = i * 42;
          fx.trail(origins[i], fx.source, {color:fill, width:2.5, arc:14, delay, duration:220});
          fx.sprite(shardGlyph, "proc-growth", origins[i], fx.source, {size:20, arc:14, rotation:i % 2 ? -40 : 40, delay, duration:225});
        }
        fx.sprite(sigilGlyph, "proc-growth", fx.source, fx.source, {size:38, delay:140, duration:270, rotation:45});
        fx.burst(fx.source, {color:rim, count:5, reach:16, delay:220, duration:170});
        return;
      }
      if (facts.event === "hand" && facts.xmult > 1) {
        const target = fx.mult || fx.source;
        const shown = "×" + Number(facts.xmult.toFixed(2));
        if (fx.still) {
          fx.sprite(badgeMarkup(sigilGlyph, shown, rim), "proc-growth", target, target, {size:40});
          return;
        }
        fx.sprite(sigilGlyph, "proc-growth", fx.source, fx.source, {size:36, duration:210, rotation:-30});
        fx.trail(fx.source, target, {color:fill, width:4, arc:24, delay:95, duration:285});
        fx.sprite(shardGlyph, "proc-growth", fx.source, target, {size:26, arc:24, rotation:55, delay:95, duration:290});
        fx.burst(target, {color:rim, count:6, reach:18, delay:340, duration:175});
      }
    });
  }

  // Non-score event map for table.js playFamiliarEvents() integration.
  const marketEvents = {
    vault_maggot: ["reroll"],
    shopbell_sprite: ["reroll"],
    silken_broker: ["buy", "reroll", "rerollBoss", "disableBoss"],
    granite_tinker: ["blindStart"],
    needle_crow: ["blindStart"],
    kettle_hag: ["blindStart", "discard"],
    kiln_crawler: ["discard"],
    dusk_undertaker: ["discard"],
    alabaster_finch: ["discard"],
    rook_of_glass: ["destroyed"],
    the_orchard_below: ["destroyed"],
    glass_kestrel: ["cardAdded"],
    ravel_the_weaver: ["discard"]
  };

  root.CWFamiliarScoreFX = {
    play,
    clear,
    register: (id, draw) => scenes.set(id, draw),
    hasScene: id => scenes.has(id),
    listScenes: () => [...scenes.keys()],
    marketEvents
  };
})(typeof window !== "undefined" ? window : globalThis);
