(function (root) {
  "use strict";

  // Smooth pointer drag-to-reorder for the Moonlit Market familiar roost.
  const DRAG_THRESHOLD = 8;
  const attached = new WeakMap();
  let styleInjected = false;

  function ensureStyles() {
    if (styleInjected || typeof document === "undefined" || !document.head) return;
    if (document.getElementById("cw-shop-roost-style")) {
      styleInjected = true;
      return;
    }
    const style = document.createElement("style");
    style.id = "cw-shop-roost-style";
    style.textContent =
      ".moon-roost-order-hint{" +
        "display:inline-flex;align-items:center;gap:4px;margin-left:auto;padding:2px 8px;" +
        "border:1px solid #725b7ab3;border-radius:999px;background:#241b30cc;color:#ccb9d4;" +
        "font:700 10px/1.25 var(--mono,monospace);letter-spacing:.03em;white-space:nowrap;" +
      "}" +
      ".moon-roost-order-hint .roost-add{color:#ff9a9e;}" +
      ".moon-roost-order-hint .roost-arrow{color:#e7c489;}" +
      ".moon-roost-order-hint .roost-mul{color:#ffd479;}" +
      ".moon-roost .companion-slots.roost-dragging .moon-companion:not(.lifted){opacity:.92;}" +
      ".moon-roost .companion-slots .moon-companion.lifted{" +
        "z-index:40;cursor:grabbing;transition:none;filter:drop-shadow(0 12px 10px #090510b8);" +
      "}" +
      ".moon-roost .companion-slots .moon-companion.lifted>.grimoire-card{" +
        "transform:translateY(-6px) scale(1.06) rotate(0deg);outline:2px solid var(--rarity-color);outline-offset:2px;" +
        "box-shadow:0 0 12px color-mix(in srgb,var(--rarity-color) 40%,transparent);" +
      "}" +
      ".moon-roost .companion-slots .moon-companion.reorder-preview{" +
        "transition:translate .16s ease-out;pointer-events:none;" +
      "}" +
      ".moon-roost .companion-slots .moon-companion.reorder-preview>.grimoire-card{" +
        "transition:transform .16s ease-out;" +
      "}" +
      "body.still .moon-roost .companion-slots .moon-companion.reorder-preview," +
      "body.still .moon-roost .companion-slots .moon-companion.reorder-preview>.grimoire-card{transition:none;}" +
      "@media(prefers-reduced-motion:reduce){" +
        ".moon-roost .companion-slots .moon-companion.reorder-preview," +
        ".moon-roost .companion-slots .moon-companion.reorder-preview>.grimoire-card{transition:none;}" +
      "}" +
      "@media(max-width:650px){" +
        ".moon-roost-order-hint{font-size:9px;padding:2px 6px;}" +
      "}";
    document.head.append(style);
    styleInjected = true;
  }

  function syncHint(layer, run) {
    if (!layer?.querySelector) return;
    const title = layer.querySelector(".moon-roost-title") ||
      layer.closest?.(".moon-roost")?.querySelector(".moon-roost-title");
    if (!title) return;
    const cards = layer.querySelectorAll(".moon-roost .companion-slots [data-companion], .companion-slots [data-companion]");
    const count = Array.isArray(run?.familiars) ? run.familiars.length : cards.length;
    const existing = title.querySelector(".moon-roost-order-hint");
    if (count >= 2) {
      if (!existing) {
        const hint = document.createElement("span");
        hint.className = "moon-roost-order-hint";
        hint.setAttribute("data-colored-term", "");
        hint.title = "Familiars trigger left to right. Drag to reorder — place +Mult before ×Mult.";
        hint.innerHTML =
          '<span class="roost-add">+Mult</span> ' +
          '<span class="roost-arrow" aria-hidden="true">→</span> ' +
          '<span class="roost-mul">×Mult</span>';
        title.append(hint);
      }
      cards.forEach(card => {
        if (!card.hasAttribute("aria-keyshortcuts")) {
          card.setAttribute("aria-keyshortcuts", "Alt+ArrowLeft Alt+ArrowRight");
        }
      });
    } else if (existing) {
      existing.remove();
    }
  }

  function isShopCompanion(card) {
    const dialog = card.closest?.(".cw-dialog");
    if (dialog && dialog.dataset.page && dialog.dataset.page !== "shop") return false;
    return Boolean(card.closest?.(".companion-slots"));
  }

  function resetDragVisuals(drag) {
    if (!drag) return;
    drag.container?.classList.remove("roost-dragging");
    drag.cards.forEach((el, i) => {
      el.classList.remove("lifted", "reorder-preview");
      el.style.translate = "";
      if (drag.slots[i].tilt) el.style.setProperty("--tilt", drag.slots[i].tilt);
      if (drag.slots[i].drop) el.style.setProperty("--drop", drag.slots[i].drop);
    });
  }

  function performReorder(state, from, to) {
    if (from === to) return;
    if (typeof state.onReorder === "function") {
      state.onReorder(from, to);
    } else if (state.run && typeof root.CW?.reorder === "function") {
      root.CW.reorder(state.run, from, to);
    }
  }

  function bindLayer(layer, state) {
    layer.addEventListener("dragstart", e => {
      if (e.target?.closest?.(".companion-slots [data-companion]")) e.preventDefault();
    });

    layer.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0 || state.drag) return;
      const card = e.target?.closest?.("[data-companion]");
      if (!card || !isShopCompanion(card)) return;
      const container = card.closest(".companion-slots");
      const cards = [...container.children].filter(el => el.matches("[data-companion]"));
      if (cards.length < 2) return;
      const from = cards.indexOf(card);
      if (from < 0) return;

      const slots = cards.map(el => {
        const rect = el.getBoundingClientRect();
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          tilt: el.style.getPropertyValue("--tilt"),
          drop: el.style.getPropertyValue("--drop")
        };
      });

      state.drag = {
        card, container, cards, slots,
        id: e.pointerId, x: e.clientX, y: e.clientY,
        from, to: from, active: false
      };
      try { card.setPointerCapture(e.pointerId); } catch {}
      // Prevent document-level drag listeners (e.g. table.js) from double-handling this roost drag.
      e.stopPropagation();
    });

    layer.addEventListener("pointermove", e => {
      const drag = state.drag;
      if (!drag || drag.id !== e.pointerId) return;
      e.stopPropagation();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.active) {
        if (Math.hypot(dx, dy) <= DRAG_THRESHOLD) return;
        drag.active = true;
        root.CWP?.dismissSell?.();
        drag.container.classList.add("roost-dragging");
        drag.card.classList.add("lifted");
        state.playSound?.("select", drag.from);
      }
      drag.card.style.translate = dx + "px " + dy + "px";

      const cx = drag.slots[drag.from].x + dx;
      const cy = drag.slots[drag.from].y + dy;
      let to = drag.from, best = Infinity;
      for (let i = 0; i < drag.slots.length; i++) {
        const d = Math.hypot(drag.slots[i].x - cx, (drag.slots[i].y - cy) * 0.4);
        if (d < best) { best = d; to = i; }
      }
      if (to === drag.to) return;
      drag.to = to;
      state.playSound?.("select", to);

      const order = drag.cards.slice();
      order.splice(to, 0, order.splice(drag.from, 1)[0]);
      order.forEach((el, pos) => {
        if (el === drag.card) return;
        const origin = drag.slots[drag.cards.indexOf(el)];
        const target = drag.slots[pos];
        el.classList.add("reorder-preview");
        el.style.translate = (target.x - origin.x) + "px " + (target.y - origin.y) + "px";
        if (target.tilt) el.style.setProperty("--tilt", target.tilt);
        if (target.drop) el.style.setProperty("--drop", target.drop);
      });
    });

    function endDrag(e) {
      const drag = state.drag;
      if (!drag || drag.id !== e.pointerId) return;
      state.drag = null;
      if (!drag.active) return;
      e.stopPropagation();
      resetDragVisuals(drag);
      state.suppressClick = true;
      if (state.suppressTimer) root.clearTimeout(state.suppressTimer);
      state.suppressTimer = root.setTimeout(() => {
        state.suppressClick = false;
        state.suppressTimer = 0;
      }, 90);
      if (e.type === "pointerup" && drag.from !== drag.to) {
        performReorder(state, drag.from, drag.to);
      }
    }

    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      layer.addEventListener(type, endDrag);
    }

    layer.addEventListener("click", e => {
      if (!state.suppressClick) return;
      state.suppressClick = false;
      if (state.suppressTimer) {
        root.clearTimeout(state.suppressTimer);
        state.suppressTimer = 0;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    layer.addEventListener("keydown", e => {
      if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      const card = e.target?.closest?.("[data-companion]");
      if (!card || !isShopCompanion(card)) return;
      const container = card.closest(".companion-slots");
      const cards = [...container.children].filter(el => el.matches("[data-companion]"));
      const from = cards.indexOf(card);
      const to = from + (e.key === "ArrowLeft" ? -1 : 1);
      if (from < 0 || to < 0 || to >= cards.length) return;
      e.preventDefault();
      e.stopPropagation();
      state.playSound?.("select", to);
      performReorder(state, from, to);
      const moved = layer.querySelector('.moon-roost .companion-slots [data-companion="' + to + '"], .companion-slots [data-companion="' + to + '"]');
      moved?.focus?.({ preventScroll: true });
    });
  }

  function attach(layer, opts = {}) {
    if (!layer || typeof layer.addEventListener !== "function") return;
    ensureStyles();
    let state = attached.get(layer);
    if (!state) {
      state = {
        run: opts.run || null,
        onReorder: opts.onReorder || null,
        playSound: opts.playSound || null,
        drag: null,
        suppressClick: false,
        suppressTimer: 0
      };
      attached.set(layer, state);
      bindLayer(layer, state);
    } else {
      state.run = opts.run || null;
      state.onReorder = opts.onReorder || null;
      state.playSound = opts.playSound || null;
      if (state.drag && !state.drag.card?.isConnected) {
        state.drag = null;
      }
    }
    syncHint(layer, state.run);
  }

  const api = { attach };
  root.CWShopRoost = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
