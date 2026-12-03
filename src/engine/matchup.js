import { unitVsUnit } from './calc.js';
import { simulate } from './sim.js';

const TRIALS = 600;

/** Expected results plus (optionally) simulated outcome probabilities for a unit matchup. */
export function matchup(attacker, target, opts, needSim) {
  const r = unitVsUnit(attacker, target, opts);
  if (!needSim) return r;
  const s = simulate(attacker, target, opts, TRIALS);
  return { ...r, pWipe: s.pWipe, pHalf: s.pHalf, pAny: s.pAny };
}

/** Same for a single weapon profile row. */
export function profileMatchup(attacker, row, target, opts, needSim) {
  const damage = Math.min(row.damage, target.totalWounds);
  const r = {
    ...row,
    damage,
    pctOfUnit: target.totalWounds ? damage / target.totalWounds : 0,
    modelsKilled: Math.min(target.models, damage / target.wounds),
  };
  if (!needSim) return r;
  const s = simulate(attacker, target, { ...opts, only: row.weapon.key }, TRIALS);
  return { ...r, pWipe: s.pWipe, pHalf: s.pHalf, pAny: s.pAny };
}
