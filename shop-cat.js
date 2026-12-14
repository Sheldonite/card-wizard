(function (root) {
  "use strict";

  // Animate a small patch of the painted banner, in its original art coordinates.
  const width = 400, height = 256, step = 16;
  const cols = width / step + 1, rows = height / step + 1;
  const IDLE_FRAME_DELAY = 70, REACTION_FRAME_DELAY = 40;
  const motionPreference = root.matchMedia?.("(prefers-reduced-motion:reduce)");
  const idleFrames = new Map();
  let scene, surface, brush, portrait, vertices, mounted = false;
  let frameTimer = null, rafId = null, lastIdlePose = null;
  let petButton, heartsLayer, bubble, bubbleText;
  let saleVisit = "", swipeStart = -Infinity, swipePending = false;
  let petStart = -Infinity, happyBlinkStart = -Infinity;
  let currentVisit = "", lastRun = null, visitRerolls = 0, petCount = 0;
  let reaction = null, reactionTimer = 0;

  const PURR_LINES = [
    "Purrr… good luck on your next hand!",
    "Mrrp! Right behind the hat, please~",
    "Prrrr… careful, pets cost extra charm.",
    "*purrs softly* May the stars align~",
    "Hehe, soft paws bring sharp draws!"
  ];
  const BUY_LINES = [
    "Pleasure doing business!",
    "Fine choice, wizard!",
    "May it bring you grand hands~"
  ];
  const RARE_LINES = [
    "Rare find! That one’s a keeper.",
    "Sharp eye—a Rare familiar!"
  ];
  const LEGENDARY_LINES = [
    "A Legendary?! Treat them well!",
    "Legendary magic—what a prize!"
  ];
  const REROLL_LINES = [
    "Fresh off the velvet shelf!",
    "Let’s see what the moon turns up…"
  ];
  const MANY_REROLL_LINES = [
    "Chasing a favorite, are we?",
    "Stockroom’s working overtime tonight!",
    "Picky wizard! Still hunting for treasure?"
  ];
  const BREW_LINES = [
    "Bubbling nicely! Potent alchemy~",
    "Ooh, spicy brew—handle with care!"
  ];
  const AMBIENT_LINES = [
    "Fresh charms under a crescent moon.",
    "Browse freely—no hexes on the prices.",
    "Familiars fire left to right—order counts!",
    "Need more Mult? Check the counter."
  ];

  function influence(x, y, cx, cy, rx, ry) {
    const t = Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2);
    return t * t;
  }
  function vertex(x, y) {
    return {
      x, y, dx: x, dy: y,
      head: influence(x, y, 148, 105, 133, 98),
      tail: influence(x, y, 338, 151, 69, 76),
      paw: influence(x, y, 105, 226, 45, 35) + .25 * influence(x, y, 73, 206, 37, 36)
    };
  }
  function triangle(a, b, c) {
    const mx = (a.dx + b.dx + c.dx) / 3, my = (a.dy + b.dy + c.dy) / 3;
    brush.save();
    brush.beginPath();
    // Slightly overlap the painted triangles to keep antialiasing off their seams.
    brush.moveTo(mx + (a.dx - mx) * 1.06, my + (a.dy - my) * 1.06);
    brush.lineTo(mx + (b.dx - mx) * 1.06, my + (b.dy - my) * 1.06);
    brush.lineTo(mx + (c.dx - mx) * 1.06, my + (c.dy - my) * 1.06);
    brush.closePath();
    brush.clip();
    const scaleX = (b.dx - a.dx) / (b.x - a.x), skewY = (b.dy - a.dy) / (b.x - a.x);
    const skewX = (c.dx - a.dx) / (c.y - a.y), scaleY = (c.dy - a.dy) / (c.y - a.y);
    brush.setTransform(scaleX, skewY, skewX, scaleY, a.dx - scaleX * a.x - skewX * a.y, a.dy - skewY * a.x - scaleY * a.y);
    const x = Math.max(0, Math.min(a.x, b.x) - 1), y = Math.max(0, Math.min(a.y, c.y) - 1);
    const w = Math.min(width - x, step + 2), h = Math.min(height - y, step + 2);
    brush.drawImage(portrait, x, y, w, h, x, y, w, h);
    brush.restore();
  }
  function eyelid(x, y, wide, angle, blink, breathe, happy = false) {
    brush.save();
    const motion = influence(x, y, 148, 105, 133, 98) * breathe;
    brush.translate(x + motion * .8, y + motion * 2);
    brush.rotate(angle);
    brush.beginPath();
    brush.moveTo(-wide, 0);
    brush.bezierCurveTo(-wide * .68, -13, wide * .64, -14, wide, 0);
    brush.quadraticCurveTo(wide * .82, 8, 0, 8);
    brush.quadraticCurveTo(-wide * .8, 8, -wide, 0);
    brush.clip();
    if (happy) {
      brush.globalAlpha = Math.min(1, blink * 1.5);
      brush.fillStyle = "#9954ba";
      brush.fillRect(-wide - 1, -15, wide * 2 + 2, 24);
      brush.beginPath();
      brush.moveTo(-wide * .88, 2.5);
      brush.quadraticCurveTo(0, -9.5, wide * .88, 2.5);
      brush.strokeStyle = "#42204e";
      brush.lineWidth = 2.8;
      brush.lineCap = "round";
      brush.stroke();
    } else {
      const line = -13 + 24 * blink;
      brush.fillStyle = "#9954ba";
      brush.fillRect(-wide - 1, -15, wide * 2 + 2, line + 15);
      brush.beginPath();
      brush.moveTo(-wide, line - 1);
      brush.quadraticCurveTo(0, line + 4, wide, line - 1);
      brush.strokeStyle = "#42204e";
      brush.lineWidth = 2.5;
      brush.stroke();
    }
    brush.restore();
  }
  function swipeGlints(progress) {
    const reach = Math.min(1, progress * 4), fade = Math.min(1, (1 - progress) * 2.2);
    brush.save();
    brush.globalAlpha = fade;
    brush.shadowColor = "#ffb242"; brush.shadowBlur = 4;
    brush.strokeStyle = "#ffe8a8"; brush.lineWidth = 2; brush.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const x = 98 - i * 4, y = 215 + i * 3;
      brush.beginPath(); brush.moveTo(x, y);
      brush.quadraticCurveTo(x - 32 * reach, y - 4 * reach, x - (53 + i * 2) * reach, y - (27 - i * 2) * reach);
      brush.stroke();
    }
    brush.fillStyle = "#fff1bb";
    for (let i = 0; i < 5; i++) {
      const x = 45 - i * 6 + Math.sin(i * 4) * 8, y = 193 - i * 3 - progress * (10 + i);
      const r = 2.5 + Math.sin(i + progress * 7) * 1.5;
      brush.beginPath(); brush.moveTo(x, y - r * 1.8); brush.lineTo(x + r * .4, y - r * .4);
      brush.lineTo(x + r, y); brush.lineTo(x + r * .3, y + r * .4); brush.lineTo(x, y + r * 1.8);
      brush.lineTo(x - r * .4, y + r * .3); brush.lineTo(x - r, y); brush.lineTo(x - r * .3, y - r * .4);
      brush.closePath(); brush.fill();
    }
    brush.restore();
  }
  function paintPose(tail, breathe, paw) {
    brush.drawImage(portrait, 0, 0);
    for (const p of vertices) {
      p.dx = p.x + p.head * breathe * .8 + p.tail * tail * 8 - p.paw * paw * 15;
      p.dy = p.y + p.head * breathe * 2 - p.tail * tail * 4 - p.paw * paw * 17;
    }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i, a = vertices[k], b = vertices[k + 1], c = vertices[k + cols], d = vertices[k + cols + 1];
      if (a.dx === a.x && b.dx === b.x && c.dx === c.x && d.dx === d.x) continue;
      triangle(a, b, c); triangle(d, c, b);
    }
  }
  function draw(time) {
    const pose = Math.round(Math.sin(time / 870) * 8), tail = pose / 8;
    const breathe = .2 * (1 - tail * tail) - tail * .8;
    const saleElapsed = (time - swipeStart) / 1000;
    const salePaw = saleElapsed < .3 ? 0 : saleElapsed < .58 ? Math.sin((saleElapsed - .3) / .28 * Math.PI / 2) :
      saleElapsed < 1.22 ? (1 + Math.cos((saleElapsed - .58) / .64 * Math.PI)) / 2 : 0;
    const petElapsed = (time - petStart) / 1000;
    const petPaw = petElapsed >= 0 && petElapsed < .96
      ? (petElapsed < .22 ? Math.sin((petElapsed / .22) * Math.PI / 2) : (1 + Math.cos(((petElapsed - .22) / .74) * Math.PI)) / 2)
      : 0;
    const paw = Math.max(salePaw, petPaw);
    const excited = petElapsed >= 0 && petElapsed < 1.1;
    const tailBoost = excited ? Math.sin(petElapsed * 15) * .42 * (1 - petElapsed / 1.1) : 0;
    const headBoost = excited ? -Math.sin(Math.min(1, petElapsed / .42) * Math.PI) * .9 : 0;
    const happyElapsed = (time - happyBlinkStart) / 1000;
    const happyBlink = happyElapsed >= 0 && happyElapsed < .88 ? Math.sin((happyElapsed / .88) * Math.PI) : 0;
    const happy = happyBlink > .02;
    const blink = happy ? happyBlink : Math.max(0, 1 - Math.abs((time % 5670) - 4320) / 145);
    const saleGlint = saleElapsed > .49 && saleElapsed < 1.55;
    const petGlint = petElapsed > .08 && petElapsed < 1.02;
    const idle = !paw && !excited && !blink && !saleGlint && !petGlint;
    if (idle && lastIdlePose === pose) return;
    lastIdlePose = idle ? pose : null;

    if (!paw && !excited && idleFrames.has(pose)) brush.drawImage(idleFrames.get(pose), 0, 0);
    else {
      paintPose(tail + tailBoost, breathe + headBoost, paw);
      if (!paw && !excited) {
        const frame = document.createElement("canvas");
        frame.width = width; frame.height = height; frame.getContext("2d").drawImage(surface, 0, 0);
        idleFrames.set(pose, frame);
      }
    }

    if (blink > 0) {
      eyelid(120, 101, 14, -.2, blink, breathe + headBoost, happy);
      eyelid(178, 112, 16, .25, blink, breathe + headBoost, happy);
    }

    if (saleGlint) swipeGlints((saleElapsed - .49) / 1.06);
    else if (petGlint) swipeGlints((petElapsed - .08) / .94);
  }

  const still = () =>
    Boolean(root.document?.body?.classList.contains("still")) ||
    Boolean(motionPreference?.matches);
  const visible = () => mounted && scene?.isConnected && !document.hidden;

  function tick(now) {
    rafId = null;
    if (!visible()) return;
    if (swipePending) { swipeStart = now; swipePending = false; }
    if (still()) {
      brush.drawImage(portrait, 0, 0);
      lastIdlePose = null;
      return;
    }
    draw(now);
    const reacting = now - swipeStart < 1550 || now - petStart < 1100 || now - happyBlinkStart < 880;
    schedule(reacting ? REACTION_FRAME_DELAY : IDLE_FRAME_DELAY);
  }

  function schedule(delay = 0) {
    if (frameTimer !== null || rafId !== null || !portrait || !visible()) return;
    if (delay > 0) {
      frameTimer = root.setTimeout(() => {
        frameTimer = null;
        schedule();
      }, delay);
    } else {
      rafId = root.requestAnimationFrame(tick);
    }
  }

  function stopAnimation() {
    if (frameTimer !== null) root.clearTimeout(frameTimer);
    if (rafId !== null) root.cancelAnimationFrame(rafId);
    frameTimer = rafId = null;
  }

  function syncMotion() {
    stopAnimation();
    schedule();
  }

  function prepare() {
    const painting = scene.firstElementChild, image = new Image();
    // The downloadable game embeds the same CSS texture as a data URL.
    const url = root.getComputedStyle(painting).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
    if (!url) return;
    image.onload = () => {
      portrait = document.createElement("canvas");
      portrait.width = width; portrait.height = height;
      portrait.getContext("2d").drawImage(image, 1040, 120, width, height, 0, 0, width, height);
      surface = painting.querySelector("canvas");
      brush = surface.getContext("2d");
      vertices = Array.from({ length: cols * rows }, (_, i) => vertex(i % cols * step, Math.floor(i / cols) * step));
      schedule();
    };
    image.src = url;
  }

  function spawnParticles(kind = "pet") {
    if (!heartsLayer || still()) return;
    while (heartsLayer.childElementCount > 10) heartsLayer.firstElementChild?.remove();
    const sets = {
      pet: [
        { glyph: "♥", cls: "is-heart", x: 38, y: 26, dx: -14, rise: 34, delay: 0 },
        { glyph: "✦", cls: "is-spark", x: 64, y: 22, dx: 12, rise: 38, delay: 80 },
        { glyph: "♡", cls: "is-heart", x: 52, y: 14, dx: 4, rise: 42, delay: 150 },
        { glyph: "✧", cls: "is-spark", x: 26, y: 42, dx: -16, rise: 28, delay: 190 }
      ],
      sparkle: [
        { glyph: "✦", cls: "is-spark", x: 34, y: 22, dx: -14, rise: 36, delay: 0 },
        { glyph: "★", cls: "is-gold", x: 56, y: 16, dx: 10, rise: 42, delay: 70 },
        { glyph: "✧", cls: "is-spark", x: 68, y: 34, dx: 16, rise: 30, delay: 140 }
      ],
      brew: [
        { glyph: "✦", cls: "is-arcane", x: 40, y: 24, dx: -10, rise: 36, delay: 0 },
        { glyph: "✧", cls: "is-spark", x: 58, y: 18, dx: 12, rise: 40, delay: 90 },
        { glyph: "✦", cls: "is-arcane", x: 48, y: 34, dx: 2, rise: 32, delay: 160 }
      ]
    };
    const batch = sets[kind] || sets.pet;
    for (const item of batch) {
      const node = document.createElement("span");
      node.className = "moon-cat-float " + item.cls;
      node.textContent = item.glyph;
      const jitter = (Math.random() - .5) * 10;
      node.style.setProperty("--x", (item.x + jitter).toFixed(1) + "%");
      node.style.setProperty("--y", item.y + "%");
      node.style.setProperty("--dx", (item.dx + jitter * .6).toFixed(1) + "px");
      node.style.setProperty("--rise", item.rise + "px");
      node.style.setProperty("--delay", item.delay + "ms");
      heartsLayer.append(node);
      root.setTimeout(() => node.remove(), 1100 + item.delay);
    }
  }

  function pickAmbientLine(run) {
    if (!run || typeof run !== "object") return { text: AMBIENT_LINES[0], mood: "idle" };
    if (run.catSale) {
      return { text: "Cat’s favor! Half off everything tonight~", mood: "sale" };
    }
    const rerolls = Math.max(Number(run.rerolls) || 0, visitRerolls);
    if (rerolls >= 3) {
      return { text: MANY_REROLL_LINES[rerolls % MANY_REROLL_LINES.length], mood: "tease" };
    }
    const specialty = root.CWNightMarket?.special(run);
    if (specialty) return {text:specialty.line,mood:"welcome"};
    if (run.offers?.some(ref=>root.CW?.item?.(ref)?.rarity==="Rare")) {
      return {text:"See that glint? I saved you a rare one.",mood:"rare"};
    }
    if (typeof run.money === "number" && run.money < 3) {
      return { text: "Window shopping? Pockets look light~", mood: "tease" };
    }
    if (run.blind === 1) {
      const bossName = !run.bossDisabled && root.CW?.BOSSES?.[run.bossId]?.name;
      if (bossName && bossName.length <= 18) {
        return { text: bossName + " waits ahead—stock up!", mood: "boss" };
      }
      return { text: "Boss blind next—don’t hold back!", mood: "boss" };
    }
    if (run.ante === 1 && (Number(run.shopsVisited) || 0) <= 1) {
      return { text: "Welcome to the Moonlit Market, wizard!", mood: "welcome" };
    }
    if (Number(run.ante) >= 8) {
      return { text: "So close to the crown… make it count!", mood: "boss" };
    }
    const index = ((Number(run.shopsVisited) || 0) + (Number(run.ante) || 1)) % AMBIENT_LINES.length;
    return { text: AMBIENT_LINES[index], mood: "idle" };
  }

  function renderBubble(text, mood, isReaction) {
    if (!bubble || !bubbleText) return;
    const changed = bubbleText.textContent !== text;
    bubbleText.textContent = text;
    bubble.dataset.mood = mood || "idle";
    bubble.classList.toggle("is-reacting", Boolean(isReaction));
    if (changed && isReaction && !still()) {
      bubble.classList.remove("is-pop");
      void bubble.offsetWidth;
      bubble.classList.add("is-pop");
    }
  }

  function showReaction(text, mood, duration = 4200) {
    const now = Date.now();
    reaction = { text, mood, until: now + duration, at: now };
    renderBubble(text, mood, true);
    if (reactionTimer) root.clearTimeout(reactionTimer);
    reactionTimer = root.setTimeout(() => {
      reactionTimer = 0;
      if (!reaction || Date.now() < reaction.until - 20) return;
      reaction = null;
      const ambient = pickAmbientLine(lastRun);
      renderBubble(ambient.text, ambient.mood, false);
    }, duration);
  }

  function pet() {
    const now = root.performance?.now?.() ?? Date.now();
    petStart = now;
    happyBlinkStart = now;
    root.CWSound?.event?.("purr");
    spawnParticles("pet");
    const line = lastRun?.catSale && petCount % 3 === 0
      ? "Purrr~ Enjoy my 50% off favor!"
      : PURR_LINES[petCount % PURR_LINES.length];
    petCount++;
    showReaction(line, "pet", 4300);
    syncMotion();
  }

  function react(event, payload) {
    const kind = String(event || "").toLowerCase();
    const now = root.performance?.now?.() ?? Date.now();
    if (kind === "pet") {
      pet();
      return;
    }
    if (kind === "trade") {
      happyBlinkStart = now;
      spawnParticles("sparkle");
      showReaction("A fair swap. I counted all the paws.", "buy", 3900);
      syncMotion();
      return;
    }
    if (kind === "buy") {
      const item = payload?.item || (payload && typeof payload === "object" ? payload : null);
      const rarity = String(item?.rarity || (typeof payload === "string" ? payload : "")).toLowerCase();
      const itemKind = String(item?.kind || "").toLowerCase();
      if (rarity === "legendary") {
        petStart = now;
        happyBlinkStart = now;
        spawnParticles("sparkle");
        showReaction(LEGENDARY_LINES[petCount++ % LEGENDARY_LINES.length], "legendary", 5000);
        syncMotion();
      } else if (rarity === "rare") {
        happyBlinkStart = now;
        spawnParticles("sparkle");
        showReaction(RARE_LINES[petCount++ % RARE_LINES.length], "rare", 4500);
        syncMotion();
      } else if (itemKind === "voucher") {
        happyBlinkStart = now;
        showReaction("Stamped and sealed. Wise upgrade!", "buy", 3800);
        syncMotion();
      } else if (itemKind === "pack") {
        showReaction("Ooh, unwrap it—let’s see inside!", "buy", 3600);
      } else {
        showReaction(BUY_LINES[petCount++ % BUY_LINES.length], "buy", 3400);
      }
      return;
    }
    if (kind === "reroll") {
      const passed = typeof payload === "number" ? payload : (payload?.count ?? payload?.rerolls);
      visitRerolls = Math.max(visitRerolls + 1, Number(passed) || 0, Number(lastRun?.rerolls) || 0);
      if (visitRerolls >= 3) {
        showReaction(MANY_REROLL_LINES[visitRerolls % MANY_REROLL_LINES.length], "tease", 4600);
      } else {
        showReaction(REROLL_LINES[visitRerolls % REROLL_LINES.length], "reroll", 3400);
      }
      return;
    }
    if (kind === "brew") {
      petStart = now;
      happyBlinkStart = now;
      spawnParticles("brew");
      showReaction(BREW_LINES[petCount++ % BREW_LINES.length], "brew", 4800);
      syncMotion();
    }
  }

  function mount(header, run) {
    if (!header) return;
    const first = !scene;
    if (first) {
      scene = document.createElement("div");
      scene.className = "moon-stall-scene";
      scene.innerHTML =
        '<div class="moon-stall-painting">' +
          '<canvas width="400" height="256" aria-hidden="true"></canvas>' +
          '<button type="button" class="moon-cat-pet" aria-label="Pet the Moonlit Market cat">' +
            '<span class="moon-cat-hearts" aria-hidden="true"></span>' +
          "</button>" +
        "</div>" +
        '<div class="moon-cat-bubble" role="status" aria-live="polite" aria-atomic="true">' +
          '<span class="moon-cat-bubble-text" data-colored-term=""></span>' +
        "</div>";
      petButton = scene.querySelector(".moon-cat-pet");
      heartsLayer = scene.querySelector(".moon-cat-hearts");
      bubble = scene.querySelector(".moon-cat-bubble");
      bubbleText = scene.querySelector(".moon-cat-bubble-text");
      petButton.addEventListener("click", (e) => {
        e.stopPropagation();
        pet();
      });
    }
    header.append(scene);
    mounted = true;
    if (first) prepare();

    lastRun = run || {};
    const visit = (lastRun.runId || "") + ":" + (lastRun.shopsVisited ?? 0);
    if (visit !== currentVisit) {
      currentVisit = visit;
      visitRerolls = Number(lastRun.rerolls) || 0;
      petCount = 0;
      if (reaction && Date.now() - reaction.at > 600) {
        reaction = null;
        if (reactionTimer) { root.clearTimeout(reactionTimer); reactionTimer = 0; }
      }
    } else {
      visitRerolls = Math.max(visitRerolls, Number(lastRun.rerolls) || 0);
    }

    if (lastRun.catSale) {
      if (saleVisit !== visit) {
        saleVisit = visit;
        try {
          swipePending = root.sessionStorage.getItem("cw-last-cat-sale") !== visit;
          root.sessionStorage.setItem("cw-last-cat-sale", visit);
        } catch { swipePending = true; }
      }
      const label = document.createElement("span");
      label.className = "moon-cat-sale";
      label.textContent = "Cat’s favor · 50% off";
      label.title = "All stock and paid rerolls are half price this visit, rounded down to a minimum of $1.";
      header.firstElementChild?.append(label);
    } else {
      swipeStart = -Infinity;
      swipePending = false;
    }

    if (reaction && Date.now() < reaction.until) {
      renderBubble(reaction.text, reaction.mood, true);
    } else {
      reaction = null;
      const ambient = pickAmbientLine(lastRun);
      renderBubble(ambient.text, ambient.mood, false);
    }
    schedule();
  }

  function unmount() {
    mounted = false;
    stopAnimation();
  }

  motionPreference?.addEventListener?.("change", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
  root.CWShopCat = { mount, unmount, syncMotion, react };
})(typeof globalThis !== "undefined" ? globalThis : window);
