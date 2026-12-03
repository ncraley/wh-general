import { rollDice } from './dice.js';
import { woundTarget, saveTarget, antiThreshold, weaponAppliesToPhase, weaponKey } from './calc.js';

const d6 = () => 1 + Math.floor(Math.random() * 6);

/** One full resolution of an attacker's weapons against a target unit. */
function runOnce(weapons, target, close) {
  let alive = target.models;
  let cur = target.wounds;
  let dealt = 0;

  const apply = (dmg, spill) => {
    while (dmg > 0 && alive > 0) {
      const d = Math.min(dmg, cur);
      cur -= d;
      dealt += d;
      dmg = spill ? dmg - d : 0;
      if (cur <= 0) {
        alive--;
        cur = target.wounds;
      }
    }
  };

  for (const w of weapons) {
    if (alive <= 0) break;
    const kw = w.kw;
    const wt = woundTarget(w.strength, target.toughness);
    const critThr = Math.min(6, antiThreshold(w, target));
    const st = saveTarget(target, w.ap);
    for (let copy = 0; copy < w.count; copy++) {
      let attacks = rollDice(w.attacks);
      if (close) attacks += kw.rapidFire;
      if (kw.blast) attacks += Math.floor(target.models / 5) * kw.blast;
      for (let a = 0; a < attacks && alive > 0; a++) {
        let rolled = 0;
        let auto = 0;
        if (w.autoHit) rolled = 1;
        else {
          const r = d6();
          if (r === 6 || (r !== 1 && r >= w.skill)) {
            if (r === 6) {
              if (kw.lethal) auto = 1;
              else rolled = 1;
              rolled += kw.sustained;
            } else rolled = 1;
          }
        }
        const outcomes = [];
        for (let i = 0; i < auto; i++) outcomes.push('normal');
        for (let i = 0; i < rolled; i++) {
          let wr = d6();
          const ok = (x) => x === 6 || (x !== 1 && x >= wt) || (x !== 1 && x >= critThr);
          if (!ok(wr) && kw.twin) wr = d6();
          if (!ok(wr)) continue;
          const crit = wr === 6 || (wr !== 1 && wr >= critThr);
          outcomes.push(crit && kw.devastating ? 'mortal' : 'normal');
        }
        for (const o of outcomes) {
          if (alive <= 0) break;
          if (o === 'normal') {
            const failed = st > 6 || (() => { const s = d6(); return s === 1 || s < st; })();
            if (!failed) continue;
          }
          let dmg = rollDice(w.damage) + (close ? kw.melta : 0);
          if (target.fnp) {
            let prevented = 0;
            for (let i = 0; i < dmg; i++) if (d6() >= target.fnp) prevented++;
            dmg -= prevented;
          }
          apply(dmg, o === 'mortal');
        }
      }
    }
  }
  return { killed: target.models - alive, damage: dealt };
}

/**
 * Monte Carlo simulation of attacker vs target.
 * opts.only: restrict to a single weapon profile key (ignores exclusions).
 * Returns probabilities of different outcomes, not just averages.
 */
export function simulate(attacker, target, opts = {}, trials = 5000) {
  const { phase = 'both', close = false, excluded, only } = opts;
  const weapons = attacker.weapons.filter((w) =>
    only ? w.key === only : weaponAppliesToPhase(w, phase) && !excluded?.has(weaponKey(attacker.id, w)),
  );
  const killed = [];
  const damage = [];
  for (let i = 0; i < trials; i++) {
    const r = runOnce(weapons, target, close);
    killed.push(r.killed);
    damage.push(r.damage);
  }
  const total = target.totalWounds;
  const frac = (pred) => damage.reduce((n, d, i) => n + (pred(d, killed[i]) ? 1 : 0), 0) / trials;

  // P(models killed >= k), k = 0..models
  const killsAtLeast = new Array(target.models + 1).fill(0);
  for (const k of killed) killsAtLeast[k]++;
  for (let k = target.models - 1; k >= 0; k--) killsAtLeast[k] += killsAtLeast[k + 1];
  for (let k = 0; k <= target.models; k++) killsAtLeast[k] /= trials;

  // Damage histogram in buckets
  const size = Math.max(1, Math.ceil(total / 20));
  const buckets = new Array(Math.floor(total / size) + 1).fill(0);
  for (const d of damage) buckets[Math.min(buckets.length - 1, Math.floor(d / size))]++;

  const sorted = [...damage].sort((a, b) => a - b);
  const pctile = (p) => sorted[Math.min(trials - 1, Math.floor(p * trials))];
  const mean = (a) => a.reduce((x, y) => x + y, 0) / trials;
  const thresholds = [0.25, 0.5, 0.75].map((t) => ({ pct: t, p: frac((d) => d >= Math.ceil(total * t)) }));
  const pWipe = frac((d, k) => k >= target.models);
  thresholds.push({ pct: 1, p: pWipe });

  return {
    trials,
    meanDamage: mean(damage),
    meanKilled: mean(killed),
    pWipe,
    pHalf: thresholds[1].p,
    pAny: frac((d) => d > 0),
    thresholds,
    killsAtLeast,
    killsHist: killsAtLeast.map((p, k) => p - (killsAtLeast[k + 1] ?? 0)),
    dmgHist: { size, probs: buckets.map((c) => c / trials) },
    dmgP10: pctile(0.1),
    dmgP50: pctile(0.5),
    dmgP90: pctile(0.9),
    p10: killed.slice().sort((a, b) => a - b)[Math.floor(trials * 0.1)],
    p50: killed.slice().sort((a, b) => a - b)[Math.floor(trials * 0.5)],
    p90: killed.slice().sort((a, b) => a - b)[Math.floor(trials * 0.9)],
  };
}
