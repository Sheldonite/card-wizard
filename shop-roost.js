(function (root) {
  "use strict";

  // Smooth pointer drag-to-reorder for owned familiars.
  const DRAG_THRESHOLD = 8;
  const slotSelector = ".moon-roost .companion-slots .moon-companion-slot";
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
      ".moon-roost .companion-slots.roost-dragging .moon-companion-slot:not(.lifted){opacity:.92;}" +
      slotSelector + ".lifted{" +
        "z-index:40;cursor:grabbing;transition:none;filter:drop-shadow(0 12px 10px #090510b8);" +
      "}" +
      slotSelector + ".lifted .grimoire-card{" +
        "transform:translateY(-6px) scale(1.06) rotate(0deg);outline:2px solid var(--rarity-color);outline-offset:2px;" +
        "box-shadow:0 0 12px color-mix(in srgb,var(--rarity-color) 40%,transparent);" +
      "}" +
      slotSelector + ".roost-held .grimoire-card{transform:none;outline:none;}" +
      slotSelector + ".reorder-preview{" +
        "transition:translate .16s ease-out;pointer-events:none;" +
      "}" +
      slotSelector + ".reorder-preview .grimoire-card{" +
        "transition:transform .16s ease-out;" +
      "}" +
      "body.still " + slotSelector + ".reorder-preview," +
      "body.still " + slotSelector + ".reorder-preview .grimoire-card{transition:none;}" +
      "@media(prefers-reduced-motion:reduce){" +
        slotSelector + ".reorder-preview," +
        slotSelector + ".reorder-preview .grimoire-card{transition:none;}" +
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
        hint.title = "Familiars trigger left to right. Hold a portrait and drag to reorder. Place +Mult before ×Mult.";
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

  function resetDragVisuals(drag) {
    drag.container.classList.remove("roost-dragging");
    drag.cards.forEach((el, i) => {
      el.classList.remove("lifted", "roost-held", "reorder-preview");
      el.style.translate = "";
      if (drag.slots[i].tilt) el.style.setProperty("--tilt", drag.slots[i].tilt);
      if (drag.slots[i].drop) el.style.setProperty("--drop", drag.slots[i].drop);
    });
  }

  // One gesture owner across the table, blind picker, shop and pack inventory.
  // Only owned familiar buttons qualify. A pack choice is never a drag source.
  const familiar = '#familiars [data-item],.companion-slots [data-companion],.pack-fan-card[data-owned-category="familiars"]';
  const grip = ".familiar-drag-handle";
  const holdMs = 250;
  function attach({blocked, onReorder, playSound, haptic}) {
    ensureStyles();
    let drag = null, suppressClick = false;

    function valid() {
      return drag && drag.control.isConnected && !blocked(drag.control);
    }
    function lift() {
      if (!valid()) return finish(false);
      drag.active = true;
      root.CWP.dismissSell();
      drag.container.classList.add("roost-dragging");
      drag.card.classList.add("lifted");
      if (drag.liftY != null) {
        drag.card.classList.add("roost-held");
        drag.card.style.translate = "0px " + drag.liftY + "px";
      }
      playSound("select", drag.from);
      haptic("select");
    }
    // Leave native rail/page scrolling and pinch zoom alone until pickup. Changing
    // touch-action after the pointer is already down cannot claim the gesture.
    function keepHold(e) {
      if (e.touches.length > 1) return finish(false);
      if (drag?.active && e.cancelable) e.preventDefault();
    }
    document.addEventListener("dragstart", e => {
      if (e.target.closest(familiar)) e.preventDefault();
    });
    document.addEventListener("contextmenu", e => {
      if ((root.CWCardTip.mobile || e.pointerType === "touch") && e.target.closest(familiar + "," + grip)) e.preventDefault();
    });
    document.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0 || drag) {
        if (drag && e.pointerType === "touch" && drag.id !== e.pointerId) finish(false);
        return;
      }
      suppressClick = false;
      const handle = e.target.closest(grip);
      const control = handle?.parentElement.querySelector(familiar) || e.target.closest(familiar);
      if (!control || blocked(control)) return;
      const card = control.closest(".familiar-slot") || control;
      const container = card.parentElement;
      const cards = [...container.children].filter(el => el.matches(".familiar-slot," + familiar));
      const from = cards.indexOf(card);
      if (cards.length < 2 || from < 0) return;
      const rail = container.closest(".pack-fan-scroll") || container;
      const slots = cards.map(el => {
        const rect = el.getBoundingClientRect();
        return {
          x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
          tilt: el.style.getPropertyValue("--tilt"), drop: el.style.getPropertyValue("--drop")
        };
      });
      const capture = handle || control;
      const hold = e.pointerType === "touch" && !handle;
      // Overflow clips portraits when a thumb arcs above or below a horizontal
      // rail. Keep the art on that row and lift only into the available padding.
      const source = card.getBoundingClientRect();
      const singleRow = slots.every(slot => Math.abs(slot.y - slots[from].y) < source.height / 2);
      const liftY = e.pointerType === "touch" && singleRow
        ? Math.min(0, Math.max(-5, rail.getBoundingClientRect().top - source.top)) : null;
      drag = {
        card, control, capture, container, cards, slots, rail, scroll:rail.scrollLeft,
        maxScroll:rail.scrollWidth - rail.clientWidth, hold, liftY, active:false,
        id:e.pointerId, x:e.clientX, y:e.clientY, from, to:from
      };
      if (hold) {
        control.addEventListener("touchmove", keepHold, {passive:false});
        drag.timer = setTimeout(lift, holdMs);
      }
      try { capture.setPointerCapture(e.pointerId); } catch {}
    });

    function preview() {
      if (!valid()) return finish(false);
      const dx = drag.clientX - drag.x + drag.rail.scrollLeft - drag.scroll;
      const dy = drag.liftY ?? (drag.clientY - drag.y);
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
      playSound("select", to);
      haptic("swipe");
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
    }
    // Long rows can extend past the edge of the phone.
    function panRail() {
      if (!valid()) return finish(false);
      const {rail, maxScroll, clientX} = drag;
      const {left, right} = rail.getBoundingClientRect();
      const delta = clientX < left + 20 ? -4 : clientX > right - 20 ? 4 : 0;
      const before = rail.scrollLeft;
      rail.scrollLeft = Math.max(0, Math.min(maxScroll, before + delta));
      if (rail.scrollLeft === before) return;
      preview();
      drag.frame = requestAnimationFrame(panRail);
    }
    function update(e) {
      if (drag?.id !== e.pointerId) return;
      if (!valid()) return finish(false);
      if (!drag.active) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= DRAG_THRESHOLD) return;
        if (drag.hold) return finish(false, true);
        lift();
      }
      drag.clientX = e.clientX;
      drag.clientY = e.clientY;
      preview();
      cancelAnimationFrame(drag.frame);
      if (drag.maxScroll > 1 && e.type === "pointermove") drag.frame = requestAnimationFrame(panRail);
    }
    function finish(drop, scrolled = false) {
      if (!drag) return;
      const current = drag;
      const commit = drop && current.active && current.from !== current.to && valid();
      drag = null;
      clearTimeout(current.timer);
      cancelAnimationFrame(current.frame);
      current.control.removeEventListener("touchmove", keepHold);
      if (current.capture.hasPointerCapture(current.id)) current.capture.releasePointerCapture(current.id);
      if (current.active) resetDragVisuals(current);
      suppressClick = current.active || scrolled;
      if (commit) onReorder(current.from, current.to);
    }
    document.addEventListener("pointermove", update);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      document.addEventListener(type, e => {
        if (drag?.id !== e.pointerId) return;
        const drop = type === "pointerup";
        if (drop) update(e);
        finish(drop);
      });
    }
    const cancel = () => finish(false);
    for (const type of ["blur", "pagehide"]) root.addEventListener(type, cancel);
    root.matchMedia("(orientation: landscape)").addEventListener("change", cancel);
    document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); });
    document.addEventListener("click", e => {
      if (suppressClick && e.detail) {
        suppressClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      // A tap on the instant-drag grip is still a tap on its portrait.
      const handle = e.target.closest?.(grip);
      if (!handle) return;
      const control = handle.parentElement.querySelector(familiar);
      if (control && !blocked(control)) {
        e.stopPropagation();
        control.click();
      }
    }, true);
    document.addEventListener("keydown", e => {
      if (drag && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        return cancel();
      }
      if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat || drag || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      const control = e.target.closest?.(familiar);
      if (!control || blocked(control)) return;
      e.preventDefault();
      const from = Number(control.dataset.companion ?? control.dataset.slot);
      const to = from + (e.key === "ArrowLeft" ? -1 : 1);
      const container = control.closest("#familiars,.companion-slots,.pack-inventory-fan");
      if (to >= 0 && to < container.querySelectorAll(familiar).length) onReorder(from, to);
    }, true);
  }

  const api = { attach, syncHint };
  root.CWShopRoost = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
