// Presentation only. Every hand still has its full, ordered ledger.
(function (root) {
  'use strict';
  const chronicle = root.CWChronicle || (typeof require === 'function' && require('./chronicle'));
  const tiers = [1000, 10000, 100000, 1000000];
  const names = ['', '1K · Starlight', '10K · Moonfire', '100K · Supernova', '1M · Eclipse'];
  const compact = n => Math.abs(n) >= 1e7 ? Number(n).toExponential(2) : Number(n).toLocaleString('en-US', { maximumFractionDigits:3 });

  function newRecord(run, priorBest) {
    const best = Math.max(run.startingRecords?.bestScore || 0, priorBest);
    return chronicle.career(run) && Boolean(run.startingRecords) && best > 0 && run.lastScore.total > best;
  }

  function describe(run) {
    const {lastScore:result, score, target, playedCount} = run;
    const cleared = run.phase === 'payout' || run.phase === 'won';
    const single = cleared && playedCount === 1 && score >= target;
    const rescue = cleared && !single && run.hands === 0 && score >= target;
    const headline = !cleared ? '' : single ? 'One-hand clear' : rescue ? 'Last-hand rescue' :
      score < target ? 'Blind survived' : 'Blind cleared';
    // The hand and the round have different totals. Only the round can exceed a blind.
    const ratio = cleared && target > 0 ? score / target : 0;
    const overkill = ratio >= 10 ? 10 : ratio >= 5 ? 5 : ratio >= 2 ? 2 : 0;
    const tier = tiers.filter(n=>result.total >= n).length;
    const contributors = chronicle.contributions(result).filter(c=>c.points > 0);
    const combo = contributors.length >= 2 ? contributors.length : 0;
    const bond = root.CWBonds?.matches?.(result)?.[0]?.name;
    const tags = [result.personalBest && 'Personal best', names[tier],
      overkill && overkill + '× target', bond || (combo && combo + ' Familiar combo')].filter(Boolean);
    return {cleared,single,rescue,headline,tier,overkill,combo,tags};
  }

  // Highlight up to two Familiars in trigger order. Sum additive changes, keep
  // multiplicative factors separate and retain the exact play order in the ledger.
  function highlights(result) {
    const summary = root.CWTacticalHud.summarizeSteps(result);
    const groups = new Map();
    for (const step of summary.steps) {
      if (!step.familiarId) continue;
      const key = chronicle.compactId(step.familiarId);
      const effect = groups.get(key) || {label:step.label,chips:0,mult:0,factor:1,cash:0};
      effect.chips += step.deltaChips;
      effect.mult += step.deltaMult;
      effect.factor *= step.xmult;
      effect.cash += step.deltaMoney;
      groups.set(key,effect);
    }
    const signed = n => (n > 0 ? '+' : '') + compact(n);
    const lines = [];
    for (const row of groups.values()) {
      const effects = [row.chips && signed(row.chips)+' Chips',row.mult && signed(row.mult)+' Mult',
        row.factor !== 1 && '×'+compact(row.factor)+' Mult',row.cash && (row.cash>0 ? '+$' : '−$')+compact(Math.abs(row.cash))].filter(Boolean);
      if (effects.length) lines.push(row.label+' '+effects.join(' '));
      if (lines.length >= 2) break;
    }
    if (!lines.length && summary.peakStep) lines.push(summary.peakStep.label+' '+summary.peakStep.text);
    return lines.join(' · ');
  }

  function payout(run, esc) {
    const result = run.lastScore;
    if (!result?.steps?.length || !root.CWTacticalHud) return '';
    const {headline,tier,tags} = describe(run);
    const line = highlights(result);
    const product = compact(result.chips)+' × '+compact(result.mult);
    const formula = result.secondary ? compact(result.primaryTotal)+' + '+compact(result.secondary.total)
      : result.chips*result.mult === result.total ? product : '⌊'+product+'⌋';
    return '<details id="finishing-hand" class="finishing-hand" data-tier="'+tier+'"><summary>'+
      '<span class="finish-top"><b>'+esc([headline,...tags].join(' · '))+'</b><span>Ledger</span></span>'+
      '<strong>'+esc(result.name+' · '+formula+' = '+compact(result.total))+'</strong>'+
      (line ? '<small>'+esc(line)+'</small>' : '')+'</summary>'+
      root.CWTacticalHud.renderScoreLedger(run)+'</details>';
  }

  // Let the first few cards breathe, then play a quick coda. Long retrigger
  // chains still get their first source, the peak, and the exact final total.
  function rhythm(steps, peak) {
    const beats = [];
    const seen = new Set();
    const stride = Math.max(1, Math.ceil((steps.length - 7) / 14));
    for (let i=1;i<steps.length;i++) {
      const step = steps[i];
      const source = step.familiarId || step.cardId;
      const first = source && !seen.has(source);
      if (first) seen.add(source);
      if (i > 6 && !first && i !== peak && i !== steps.length-1 && i % stride) continue;
      beats.push(i);
    }
    const pace = Math.max(1, beats.length / 12);
    return beats.map((index,i)=>({
      index, pace,
      note:Math.round(i*Math.min(1.5,24/Math.max(1,beats.length-1))),
      wait:Math.round((Math.max(46,120-6*i) + (index === peak ? 190 : 0))/pace)
    }));
  }

  const api = {describe,newRecord,highlights,payout,rhythm};
  root.CWScoreFlourish = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
