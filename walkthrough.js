// Optional non-blocking 3-step first-run walkthrough for Card Wizard.
(function (root) {
  "use strict";

  const STORAGE_KEY = "card-wizard.walkthrough.1";

  const STEPS = Object.freeze([
    {
      id: "play",
      number: 1,
      title: "Play a Poker Hand",
      placement: "top",
      html: 'Select up to 5 cards, then press <strong>Play Hand</strong> to score.',
      text: "Select up to 5 cards, then press Play Hand to score.",
      confirmLabel: null
    },
    {
      id: "shop",
      number: 2,
      title: "Moonlit Market",
      placement: "bottom",
      html: 'Welcome to the <strong>Moonlit Market</strong>! Buy a <strong>Familiar</strong> to power up future hands.',
      text: "Welcome to the Moonlit Market! Buy a Familiar to power up future hands.",
      confirmLabel: null
    },
    {
      id: "reorder",
      number: 3,
      title: "Familiar Order Matters",
      placement: "bottom",
      html: 'Pro tip: Familiars trigger <strong>left to right</strong>. Drag <code class="cw-wt-plus">+Mult</code> familiars to the left of <code class="cw-wt-xmult">×Mult</code> familiars!',
      text: "Pro tip: Familiars trigger left to right. Drag +Mult familiars to the left of ×Mult familiars!",
      confirmLabel: "Got it!"
    }
  ]);

  const STEP_MAP = Object.fromEntries(STEPS.map(step => [step.id, step]));

  function browserStorage() {
    try { return root.localStorage || null; } catch { return null; }
  }

  function hasDOM() {
    return typeof document !== "undefined" && Boolean(document.body) && typeof document.createElement === "function";
  }

  function freshState() {
    return {
      version: 1,
      dismissed: false,
      completed: { play: false, shop: false, reorder: false }
    };
  }

  function readState(storage) {
    if (!storage) return freshState();
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return freshState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return freshState();
      return {
        version: 1,
        dismissed: Boolean(parsed.dismissed),
        completed: {
          play: Boolean(parsed.completed?.play),
          shop: Boolean(parsed.completed?.shop),
          reorder: Boolean(parsed.completed?.reorder)
        }
      };
    } catch {
      return freshState();
    }
  }

  function writeState(storage, state) {
    if (!storage) return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        dismissed: Boolean(state.dismissed),
        completed: {
          play: Boolean(state.completed.play),
          shop: Boolean(state.completed.shop),
          reorder: Boolean(state.completed.reorder)
        }
      }));
      return true;
    } catch {
      return false;
    }
  }

  function createWalkthrough(defaultStorage) {
    let storage = defaultStorage !== undefined ? defaultStorage : browserStorage();
    let state = null;
    let initialized = false;
    let lastContext = { page: "", run: null };
    let baselineHands = 0;
    let baselinePurchases = 0;
    let pendingBaseline = false;
    let container = null;
    let activeStepId = null;
    let spotlightEl = null;
    const compactTable = root.matchMedia?.("(max-width: 760px), (orientation: landscape) and (max-width: 1050px) and (max-height: 500px)");

    function ensureLoaded() {
      if (!state) state = readState(storage);
    }

    function persist() {
      ensureLoaded();
      writeState(storage, state);
    }

    function allCompleted() {
      ensureLoaded();
      return Boolean(state.completed.play && state.completed.shop && state.completed.reorder);
    }

    function isActive() {
      ensureLoaded();
      return !state.dismissed && !allCompleted();
    }

    function clearSpotlight() {
      if (spotlightEl) {
        spotlightEl.classList.remove("cw-wt-spotlight");
        spotlightEl = null;
      }
    }

    function resolveSpotlightTarget(stepId, page) {
      if (!hasDOM()) return null;
      if (stepId === "play") {
        return document.querySelector(".action-bar .action-btn.play") || document.getElementById("hand");
      }
      if (stepId === "shop") {
        return document.querySelector('.cw-dialog[data-page="shop"] .moon-stock');
      }
      if (stepId === "reorder") {
        if (page === "shop") {
          return document.querySelector('.cw-dialog[data-page="shop"] .moon-roost .companion-slots') ||
            document.querySelector('.cw-dialog[data-page="shop"] .moon-roost');
        }
        return document.getElementById("familiars");
      }
      return null;
    }

    function applySpotlight(stepId, page) {
      if (!hasDOM()) return;
      const target = stepId ? resolveSpotlightTarget(stepId, page) : null;
      if (target === spotlightEl) return;
      clearSpotlight();
      if (target) {
        target.classList.add("cw-wt-spotlight");
        spotlightEl = target;
      }
    }

    function ensureBanner() {
      if (!hasDOM()) return null;
      if (container && container.isConnected) return container;
      const existing = document.getElementById("cw-walkthrough");
      if (existing) {
        container = existing;
        return container;
      }
      const aside = document.createElement("aside");
      aside.id = "cw-walkthrough";
      aside.className = "cw-walkthrough";
      aside.setAttribute("role", "region");
      aside.setAttribute("aria-label", "Quick guide");
      aside.setAttribute("aria-live", "polite");
      aside.hidden = true;
      aside.addEventListener("click", event => {
        const btn = event.target.closest("[data-wt-action]");
        if (!btn) return;
        const action = btn.dataset.wtAction;
        if (action === "dismiss") {
          dismiss();
        } else if (action === "confirm") {
          const stepId = btn.dataset.wtStep || activeStepId;
          if (stepId && Object.hasOwn(state.completed, stepId)) {
            state.completed[stepId] = true;
            persist();
            render();
          }
        }
      });
      document.body.appendChild(aside);
      container = aside;
      return container;
    }

    function renderStepMarkup(step) {
      const pips = STEPS.map(item => {
        const done = state.completed[item.id];
        const current = item.id === step.id;
        const cls = "cw-wt-pip" + (done ? " is-done" : current ? " is-current" : "");
        return `<i class="${cls}" aria-hidden="true"></i>`;
      }).join("");

      const confirmBtn = step.confirmLabel
        ? `<button type="button" class="cw-wt-btn cw-wt-confirm" data-wt-action="confirm" data-wt-step="${step.id}">${step.confirmLabel}</button>`
        : "";

      return (
        '<div class="cw-wt-card" data-step="' + step.id + '">' +
          '<div class="cw-wt-head">' +
            '<span class="cw-wt-badge"><span aria-hidden="true">✦</span> Step ' + step.number + " / " + STEPS.length + "</span>" +
            '<span class="cw-wt-pips" aria-hidden="true">' + pips + "</span>" +
            '<button type="button" class="cw-wt-close" data-wt-action="dismiss" aria-label="Dismiss walkthrough" title="Dismiss guide">×</button>' +
          "</div>" +
          '<p class="cw-wt-copy">' + step.html + "</p>" +
          '<div class="cw-wt-actions">' +
            confirmBtn +
            '<button type="button" class="cw-wt-btn cw-wt-skip" data-wt-action="dismiss">Skip guide</button>' +
          "</div>" +
        "</div>"
      );
    }

    function determineVisibleStep(context) {
      ensureLoaded();
      if (!isActive()) return null;
      const run = context?.run || null;
      if (!run || run.playtest) return null;

      const page = typeof context?.page === "string" ? context.page : "";
      const onTable = (!page || page === "play") && run.phase === "play";
      const inShop = page === "shop" || (!page && run.phase === "shop");
      const familiarCount = Array.isArray(run.familiars) ? run.familiars.length : 0;

      if (onTable) {
        if (!state.completed.play) return "play";
        if (!state.completed.reorder && familiarCount >= 2) return "reorder";
        return null;
      }

      if (inShop) {
        if (!state.completed.shop) return "shop";
        if (!state.completed.reorder && familiarCount >= 2) return "reorder";
        return null;
      }

      return null;
    }

    function render() {
      const stepId = determineVisibleStep(lastContext);
      activeStepId = stepId;
      if (!hasDOM()) return stepId;

      const el = ensureBanner();
      if (!el) return stepId;

      if (!stepId) {
        el.hidden = true;
        el.removeAttribute("data-placement");
        el.removeAttribute("data-step");
        clearSpotlight();
        return null;
      }

      const step = STEP_MAP[stepId];
      const page = lastContext.page || lastContext.run?.phase;
      const inlineHost = stepId === "play" && compactTable?.matches && document.getElementById("cast-zone");
      const marketHost = page === "shop" && compactTable?.matches && document.querySelector('.cw-dialog[data-page="shop"] .cw-body');
      const host = inlineHost || marketHost || document.body;
      if (el.parentElement !== host) {
        if (marketHost) marketHost.prepend(el);
        else host.appendChild(el);
      }

      if (el.dataset.step !== stepId || el.hidden) {
        el.innerHTML = renderStepMarkup(step);
        el.dataset.step = stepId;
      }
      el.dataset.placement = inlineHost ? "inline" : marketHost ? "inline-market" : step.placement;
      el.hidden = false;
      applySpotlight(inlineHost ? null : stepId, page);
      return stepId;
    }

    function init(options = {}) {
      if (options && options.storage !== undefined) {
        storage = options.storage;
        state = null;
      }
      ensureLoaded();
      if (!initialized && hasDOM()) compactTable?.addEventListener("change", render);
      initialized = true;
      if (hasDOM()) ensureBanner();
      return api;
    }

    function sync(context = {}) {
      if (!initialized) init();
      ensureLoaded();

      const page = typeof context?.page === "string" ? context.page : "";
      const run = context?.run || null;
      lastContext = { page, run };

      if (run && !run.playtest && isActive()) {
        const handsPlayed = Math.max(0, Number(run.stats?.handsPlayed) || 0);
        const purchases = Math.max(0, Number(run.stats?.purchases) || 0);

        if (pendingBaseline) {
          baselineHands = handsPlayed;
          baselinePurchases = purchases;
          pendingBaseline = false;
        } else {
          if (handsPlayed < baselineHands) baselineHands = handsPlayed;
          if (purchases < baselinePurchases) baselinePurchases = purchases;
        }

        let changed = false;
        if (!state.completed.play && handsPlayed > baselineHands) {
          state.completed.play = true;
          changed = true;
        }
        if (!state.completed.shop && purchases > baselinePurchases) {
          state.completed.shop = true;
          changed = true;
        }
        if (changed) persist();
      }

      return render();
    }

    function onAction(kind) {
      if (!initialized) init();
      ensureLoaded();
      if (state.dismissed) return null;

      const normalized = String(kind || "").trim().toLowerCase();
      let stepKey = null;
      if (normalized === "hand-played" || normalized === "play" || normalized === "scored") {
        stepKey = "play";
      } else if (normalized === "bought" || normalized === "buy" || normalized === "purchase") {
        stepKey = "shop";
      } else if (normalized === "reordered" || normalized === "reorder") {
        stepKey = "reorder";
      }

      if (stepKey && !state.completed[stepKey]) {
        state.completed[stepKey] = true;
        persist();
      }

      return render();
    }

    function restart(runOverride) {
      if (!initialized) init();
      state = freshState();
      const refRun = runOverride || lastContext?.run || null;
      if (refRun && !refRun.playtest) {
        baselineHands = Math.max(0, Number(refRun.stats?.handsPlayed) || 0);
        baselinePurchases = Math.max(0, Number(refRun.stats?.purchases) || 0);
        pendingBaseline = false;
      } else {
        baselineHands = 0;
        baselinePurchases = 0;
        pendingBaseline = true;
      }
      persist();
      return render();
    }

    function dismiss() {
      if (!initialized) init();
      ensureLoaded();
      state.dismissed = true;
      persist();
      render();
      return false;
    }

    function getState() {
      ensureLoaded();
      return {
        dismissed: state.dismissed,
        completed: { ...state.completed },
        activeStep: activeStepId,
        active: isActive()
      };
    }

    const api = {
      STORAGE_KEY,
      STEPS,
      init,
      sync,
      onAction,
      restart,
      dismiss,
      isActive,
      getState,
      createWalkthrough
    };

    return api;
  }

  const defaultInstance = createWalkthrough();
  root.CWWalkthrough = defaultInstance;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = defaultInstance;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
