// Facts from committed hands only. The score preview must never advance a record.
(function (root) {
  'use strict';

  const compactId = ref => String(ref?.id || ref || '').split('~')[0];
  const finite = value => Number.isFinite(value) && value > 0 ? value : 0;
  const add = (object, key, delta = 1) => {
    if (key && !Object.hasOwn(Object.prototype, key)) object[key] = finite(object[key]) + delta;
  };
  const blank = () => ({ bosses:{}, hands:{}, decks:{}, pairs:{}, familiarHands:{} });
  const career = run => !run.seeded && !run.playtest && !run.sideSlot && !run.dailyKey;

  // A contribution is the change in the running product at the moment of a
  // trigger. It is not a hypothetical final score with the Familiar removed.
  function contributions(result) {
    const gains = new Map();
    let prior = 0;
    for (const step of result?.steps || []) {
      const product = finite(Math.floor(step.chips * step.mult));
      const id = compactId(step.familiarId);
      if (id && !Object.hasOwn(Object.prototype,id)) {
        const row = gains.get(id) || {id, triggers:0, points:0};
        row.triggers++;
        row.points += Math.max(0, product - prior);
        gains.set(id, row);
      }
      prior = product;
    }
    return [...gains.values()].sort((a,b)=>b.points-a.points || b.triggers-a.triggers);
  }

  function onPlay(run, result, played = []) {
    if (run.playtest || !result) return;
    const state = run.chronicle ||= {impact:{}, fired:{}, bosses:{}};
    const rows = contributions(result);
    for (const row of rows) {
      add(state.impact,row.id,row.points);
      add(state.fired,row.id);
    }
    if (!state.best || result.total > state.best.score) {
      state.best = {name:result.name, score:result.total, ante:run.ante, round:run.round,
        cards:played.slice(0,5).map(({rank,suit})=>({rank,suit})),
        contributors:rows.slice(0,5), chips:result.chips, mult:result.mult};
    }
    if (run.blind === 2) {
      const entry = state.bosses[run.bossId] ||= {faced:0, clears:0, perfect:0, best:0};
      // A save from before the Journal can resume halfway through a boss.
      // Its first recorded play need not be the first hand of the blind.
      if (run.playedCount === 1 || !entry.faced) entry.faced++;
      entry.best = Math.max(entry.best, run.score);
      if (run.phase === 'payout') {
        entry.clears++;
        if (run.playedCount === 1 && run.score >= run.target) entry.perfect++;
      }
    }
    const bonds = root.CWBonds || (typeof require === 'function' && require('./bonds'));
    bonds?.onPlay(run, result);
  }

  // A run may be saved many times between actions. Persist each delta once,
  // beside the existing counter ledger, so reloading cannot duplicate credit.
  function track(profile, tracking, run) {
    if (!career(run)) return;
    const book = profile.chronicle ||= blank();
    const seen = tracking.chronicle ||= {};
    const state = run.chronicle || {};
    const delta = (key, value) => {
      const diff = Math.max(0, finite(value) - finite(seen[key]));
      if (diff) seen[key] = value;
      return diff;
    };
    const deck = book.decks[run.deckId] ||= {best:0, ante:0, clears:0};
    deck.best = Math.max(deck.best,finite(run.stats.bestScore));
    deck.ante = Math.max(deck.ante,finite(run.ante));
    deck.clears += delta('rounds',run.stats.roundsWon);
    for (const [id,record] of Object.entries(state.bosses || {})) {
      if (!Object.hasOwn(root.CW.BOSSES,id)) continue;
      const boss = book.bosses[id] ||= {faced:0, clears:0, perfect:0, best:0};
      for (const k of ['faced','clears','perfect']) boss[k] += delta('boss.'+id+'.'+k,record[k]);
      boss.best = Math.max(boss.best,finite(record.best));
    }
    for (const [name,count] of Object.entries(run.seenHands || {})) {
      if (!Object.hasOwn(root.CW.HANDS,name)) continue;
      const hand = book.hands[name] ||= {played:0,best:0};
      hand.played += delta('hand.'+name,count);
      if (name === run.lastScore?.name) hand.best = Math.max(hand.best,finite(run.lastScore.total));
    }
    for (const [id,count] of Object.entries(state.fired || {})) {
      add(book.familiarHands,id,delta('fam.'+id,count));
    }
    for (const [id,count] of Object.entries(state.pairs || {})) {
      add(book.pairs,id,delta('pair.'+id,count));
    }
  }

  const api = {blank,career,compactId,contributions,onPlay,track};
  root.CWChronicle = api;
  if (typeof module !== 'undefined') module.exports=api;
})(globalThis);
