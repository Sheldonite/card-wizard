(function (root) {
  "use strict";

  const registry = root.CWFamiliarScoreFX;
  const roller = '<path d="M2 14h28v5H2z" fill="#a6a69c" stroke="#302a35" stroke-width="1.4"/><path d="m5 13 4-4h14l4 3v8l-4 3H9l-4-3z" fill="#715040" stroke="#322b35" stroke-width="1.8"/><path d="m9 13 3-2m-4 5 6-4m1 6 7-5m-3 7 5-4" fill="none" stroke="#ad9469" stroke-width="1.4" stroke-linecap="round"/><path d="M7 20q9 3 18-1l-2 3H10z" fill="#39464a"/>';
  const hammer = '<path d="m6 27-3-4L19 9l4 4Z" fill="#c78d58" stroke="#413442" stroke-width="1.6"/><path d="m15 10 7-8 8 5-7 9z" fill="#8799a0" stroke="#343341" stroke-width="1.8"/><path d="m19 9 5-5 4 3-5 5z" fill="#e5d9b3"/><path d="M6 23 16 14" stroke="#f4c792" stroke-width="1.4"/>';
  const gear = '<path d="m13 2 6 0 1 4 3 2 4-1 3 5-3 3v3l3 3-3 5-4-1-3 1-1 4h-6l-1-4-3-1-4 1-3-5 3-3v-3l-3-3 3-5 4 1 3-2z" fill="#a58e6c" stroke="#403645" stroke-width="1.6"/><circle cx="16" cy="16" r="7" fill="#574e5a" stroke="#efcd89" stroke-width="1.8"/><circle cx="16" cy="16" r="2.7" fill="#ddc089"/>';
  const looseFlake = '<path d="m4 15 13-8 12 8-7 10-13-3z" fill="#8a9aa9" stroke="#3e3a4a" stroke-width="1.8"/><path d="m7 15 10-5 5 4-8 4z" fill="#c2ced5"/>';
  const maggot = '<path d="M4 21c1-7 7-3 10-8 2-5 8-8 13-4 4 3 2 9-2 11-5 0-6 6-14 6-5 0-8-2-7-5Z" fill="#e3cda9" stroke="#473743" stroke-width="1.7"/><path d="M8 18q5 2 4 6m2-10q6 2 5 7m1-12q5 2 5 9" fill="none" stroke="#a58e76" stroke-width="2"/><path d="m26 11 4-4-1 7Z" fill="#cfa343" stroke="#544339" stroke-width="1.2"/><circle cx="25" cy="11" r="1.2" fill="#342c37"/>';
  const glint = '<path d="m4 23 9-10 6 2 9-9-3 11-7 1-8 9Z" fill="#fff4af" stroke="#926a43" stroke-width="1.3"/>';

  function text(value, y, fill) {
    return '<text x="16" y="' + y + '" fill="' + fill + '" font-family="Arial,sans-serif" font-size="7.5" font-weight="bold" text-anchor="middle">' + value + '</text>';
  }

  const ranks = {11:"J",12:"Q",13:"K",14:"A"};
  const suits = {S:"♠",H:"♥",C:"♣",D:"♦"};
  function clonedSheet(cloned, enhancement) {
    const rank = cloned?.rank ? (ranks[cloned.rank] || cloned.rank) : "";
    const wild = enhancement === "wild";
    const suit = wild ? "" : suits[cloned?.suit] || "";
    const label = rank && (wild || suit) ? rank + suit : "COPY";
    return '<path d="m4 5 18-2 6 23-18 3Z" fill="#d8ccb0" stroke="#465149" stroke-width="1.8"/>' +
      '<path d="m7 9 13-1.5 3.5 16-13 1.8Z" fill="#2f5668" stroke="#83d9dc" stroke-width="1"/>' +
      text(label, 19, "#d8ffef");
  }

  function stoneSlab() {
    return '<path d="m2 7 4-3 20 1 4 4-6 17-7 3-9-3z" fill="#677d8b" stroke="#353746" stroke-width="1.8"/>' +
      '<path d="m4 8 3-2 18 1 3 2-5 3-16-1z" fill="#99adba"/>' +
      '<path d="m7 12 16 1-2 11-11-1z" fill="#465a69"/>' +
      text("+50", 20, "#e2f4ef");
  }

  function dial(total) {
    const cuts = Math.min(10, Math.max(0, Math.round(total / 2)));
    let notches = "";
    for (let i=0; i<10; i++) notches += '<path d="M16 4v3" transform="rotate(' + (-135 + i*30) + ' 16 16)" stroke="' + (i < cuts ? "#fff0a6" : "#826e59") + '" stroke-width="1.5"/>';
    return '<circle cx="16" cy="16" r="14" fill="#785a42" stroke="#332c39" stroke-width="1.8"/><circle cx="16" cy="16" r="10.8" fill="#51444b" stroke="#c3985e" stroke-width="1.3"/>' + notches + text("+"+Number(total.toFixed(0)), 19, "#ffdfa1");
  }

  // Mire Printer (DNA): open a round with 1 card to clone it into hand & deck.
  function printer(fx, fact) {
    if (!fact.cloned && !(fact.event === "before" && fact.cardAdded)) return;
    const sheet = clonedSheet(fact.cloned, fact.cardAdded?.enhancement);
    if (fx.still) {
      fx.sprite(sheet, "mire-new-impression", fx.source, fx.source, {size:40});
      return;
    }
    const card = fx.card || fx.source;
    const dest = fx.handSlot || fx.point(fx.source, 0, 26);
    if (fx.card) {
      fx.trail(card, fx.source, {color:"#73bfc1", width:3, arc:15, duration:190});
      fx.sprite(sheet, "mire-sold-paper", card, fx.source, {size:28, arc:15, rotation:10, duration:200});
    }
    fx.sprite(roller, "mire-upper-drum", fx.point(fx.source, 0, -12), fx.point(fx.source, 0, -3), {size:44, delay:80, duration:205});
    fx.sprite(roller, "mire-lower-drum", fx.point(fx.source, 0, 12), fx.point(fx.source, 0, 3), {size:44, delay:80, duration:205});
    fx.trail(fx.source, dest, {color:"#83d9dc", width:3.5, arc:-12, delay:205, duration:245});
    fx.sprite(sheet, "mire-new-impression", fx.source, dest, {size:34, arc:-12, delay:205, duration:255});
    fx.burst(dest, {color:"#b8f5eb", count:4, reach:14, delay:415, duration:155});
  }

  // Granite Tinker (Marble Joker): add a Stone card to deck at blindStart.
  function tinker(fx, fact) {
    if (fact.event !== "blindStart" || !fact.cardAdded) return;
    const slab = stoneSlab();
    if (fx.still) {
      fx.sprite(slab, "granite-new-notch", fx.source, fx.source, {size:40});
      return;
    }
    const seam = fx.point(fx.source, 0, -16);
    const dest = fx.deck || fx.point(fx.source, 0, 28);
    fx.sprite(gear, "granite-booster-gear", seam, fx.source, {size:24, arc:14, rotation:100, duration:210});
    fx.sprite(hammer, "granite-mallet", fx.point(fx.source, 9, -20), fx.source, {size:36, arc:3, rotation:-52, delay:95, duration:160});
    fx.sprite(looseFlake, "granite-fresh-cut", fx.source, fx.point(fx.source, -14, 6), {size:14, arc:8, delay:200, duration:160});
    fx.trail(fx.source, dest, {color:"#c7dfed", width:3, arc:14, delay:210, duration:255});
    fx.sprite(slab, "granite-new-notch", fx.source, dest, {size:36, arc:14, delay:210, duration:260});
    fx.burst(dest, {color:"#c7dfed", count:4, reach:14, delay:415, duration:150});
  }

  // Vault Maggot (Flash Card): each shop reroll banks +2 Mult; pays +Mult on hand.
  function vault(fx, fact) {
    const g = fact.growth;
    if (fact.event === "reroll" && g?.stat === "mult" && g.after > g.before) {
      if (fx.still) {
        fx.sprite(dial(g.after), "vault-cut-notch", fx.source, fx.source, {size:42});
        return;
      }
      if (fx.card) fx.trail(fx.card, fx.source, {color:"#e8ba6f", width:2, arc:14, duration:175});
      fx.sprite(dial(g.before), "vault-turn-dial", fx.source, fx.source, {size:40, rotation:30, duration:265});
      const bite = fx.point(fx.source, 9, -7);
      fx.sprite(maggot, "vault-cutting-maggot", fx.point(fx.source, -11, 6), bite, {size:32, arc:6, rotation:20, duration:250});
      fx.sprite(glint, "vault-brass-filing", bite, fx.point(bite, 7, -6), {size:17, delay:177, duration:130});
      fx.sprite(dial(g.after), "vault-cut-notch", fx.source, fx.source, {size:42, delay:225, duration:225});
      return;
    }
    if (fact.event !== "hand" || !(fact.mult > 0)) return;
    const target = fx.mult || fx.source;
    const engraved = dial(fact.mult);
    if (fx.still) { fx.sprite(engraved, "vault-mult-engraving", target, target, {size:40}); return; }
    fx.sprite(engraved, "vault-spin", fx.source, fx.source, {size:38, rotation:-30, duration:230});
    fx.sprite(glint, "vault-brass-reflection", fx.source, target, {size:24, arc:-17, delay:125, duration:240});
    fx.trail(fx.source, target, {color:"#f4d091", width:3, arc:-17, delay:125, duration:240});
    fx.sprite(engraved, "vault-mult-engraving", target, target, {size:36, delay:312, duration:165});
  }

  registry.register("mire_printer", printer);
  registry.register("granite_tinker", tinker);
  registry.register("vault_maggot", vault);
})(typeof window !== "undefined" ? window : globalThis);
