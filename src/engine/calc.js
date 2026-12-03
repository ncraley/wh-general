import { expectedCapped } from './dice.js';

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function woundTarget(s, t) {
  if (s >= 2 * t) return 2;
  if (s > t) return 3;
  if (s === t) return 4;
  if (s * 2 <= t) return 6;
  return 5;
}

/** Best save target (lower is better); >6 means no save possible. */
export function saveTarget(target, ap) {
  const armour = target.save + ap;
  return target.invuln ? Math.min(armour, target.invuln) : armour;
}

export function antiThreshold(weapon, target) {
  let best = 7;
  for (const a of weapon.kw.anti) if (target.keywords.has(a.keyword)) best = Math.min(best, a.target);
  return best;
}

export function weaponAppliesToPhase(weapon, phase) {
  return phase === 'both' || weapon.type === phase;
}

/**
 * Exact expected values for one weapon profile (all `count` copies) against a unit.
 * opts.close -> within half range (Rapid Fire / Melta bonuses apply)
 */
export function weaponVsUnit(weapon, target, opts = {}) {
  const { kw } = weapon;
  const close = !!opts.close;

  let attacks = weapon.attacks.mean;
  if (close) attacks += kw.rapidFire;
  if (kw.blast) attacks += Math.floor(target.models / 5) * kw.blast;
  attacks *= weapon.count;

  const pHit = weapon.autoHit ? 1 : clamp((7 - weapon.skill) / 6, 1 / 6, 5 / 6);
  const pCrit = weapon.autoHit ? 0 : 1 / 6;

  const lethalAuto = kw.lethal ? pCrit : 0;
  const rolledHits = pHit - lethalAuto + pCrit * kw.sustained;
  const hits = pHit + pCrit * kw.sustained;

  let pW = clamp((7 - woundTarget(weapon.strength, target.toughness)) / 6, 1 / 6, 5 / 6);
  const critThr = Math.min(6, antiThreshold(weapon, target));
  let pCW = (7 - critThr) / 6;
  pW = Math.max(pW, pCW);
  if (kw.twin) {
    pW = 1 - (1 - pW) ** 2;
    pCW = 1 - (1 - pCW) ** 2;
  }

  const woundRolls = rolledHits * pW;
  const critWounds = kw.devastating ? rolledHits * pCW : 0;
  const saveWounds = woundRolls - critWounds + lethalAuto;

  const st = saveTarget(target, weapon.ap);
  const pSave = st > 6 ? 0 : clamp((7 - st) / 6, 0, 5 / 6);
  const unsavedNormal = saveWounds * (1 - pSave);

  const add = close ? kw.melta : 0;
  const normalDmg = expectedCapped(weapon.damage, target.wounds, add);
  const mortalDmg = weapon.damage.mean + add;
  const fnpFactor = target.fnp ? 1 - clamp((7 - target.fnp) / 6, 0, 5 / 6) : 1;

  const perAttack = {
    hits,
    wounds: woundRolls + lethalAuto,
    unsaved: unsavedNormal + critWounds,
    damage: (unsavedNormal * normalDmg + critWounds * mortalDmg) * fnpFactor,
  };
  return {
    attacks,
    hits: perAttack.hits * attacks,
    wounds: perAttack.wounds * attacks,
    unsaved: perAttack.unsaved * attacks,
    damage: perAttack.damage * attacks,
    pHit,
    pWound: pW,
    pSave,
    pCrit,
    pCritWound: pCW,
    critHits: pCrit * attacks,
    sustainedHits: pCrit * kw.sustained * attacks,
    lethalWounds: lethalAuto * attacks,
    devWounds: critWounds * attacks,
    mortalDamage: critWounds * mortalDmg * fnpFactor * attacks,
    fnpFactor,
  };
}

const pct = (x) => `${Math.round(x * 100)}%`;
const sgn = (x) => `${x >= 0 ? '+' : '-'}${Math.abs(x).toFixed(2)}`;

/**
 * Explains what each weapon keyword / target defence contributes against this target.
 * damageDelta = expected damage with the effect minus expected damage without it.
 */
export function weaponEffects(weapon, target, opts = {}) {
  const close = !!opts.close;
  const kw = weapon.kw;
  const full = weaponVsUnit(weapon, target, opts);
  const without = (patch) => {
    const w2 = { ...weapon, kw: { ...kw, ...patch } };
    return full.damage - weaponVsUnit(w2, target, opts).damage;
  };
  const out = [];
  const per = weapon.count;

  if (kw.blast) {
    const extra = Math.floor(target.models / 5) * kw.blast * per;
    out.push({
      label: `Blast/Cleave ${kw.blast}`,
      text: extra ? `+${extra} attacks (target has ${target.models} models)` : `no bonus (target has ${target.models} models, needs 5+)`,
      damageDelta: without({ blast: 0 }),
    });
  }
  if (kw.rapidFire) {
    out.push({
      label: `Rapid Fire ${kw.rapidFire}`,
      text: close ? `+${kw.rapidFire * per} attacks (within half range)` : 'inactive - enable "Within half range"',
      damageDelta: close ? without({ rapidFire: 0 }) : 0,
    });
  }
  if (kw.torrent) out.push({ label: 'Torrent', text: 'automatically hits, no hit roll (cannot critical)', damageDelta: null });
  if (kw.sustained) {
    out.push({
      label: `Sustained Hits ${kw.sustained}`,
      text: `${full.critHits.toFixed(2)} critical hits -> +${full.sustainedHits.toFixed(2)} extra hits`,
      damageDelta: without({ sustained: 0 }),
    });
  }
  if (kw.lethal) {
    out.push({
      label: 'Lethal Hits',
      text: `${full.critHits.toFixed(2)} critical hits auto-wound (skip wound roll)`,
      damageDelta: without({ lethal: false }),
    });
  }
  const antiHit = kw.anti.filter((a) => target.keywords.has(a.keyword));
  if (kw.anti.length) {
    out.push({
      label: kw.anti.map((a) => `Anti-${a.keyword} ${a.target}+`).join(', '),
      text: antiHit.length ? `applies: critical wound on ${Math.min(...antiHit.map((a) => a.target))}+` : 'target lacks keyword - no effect',
      damageDelta: antiHit.length ? without({ anti: [] }) : 0,
    });
  }
  if (kw.devastating) {
    out.push({
      label: 'Devastating Wounds',
      text: `${full.devWounds.toFixed(2)} critical wounds (${pct(full.pCritWound)} each) become mortal wounds, ignoring saves`,
      damageDelta: without({ devastating: false }),
    });
  }
  if (kw.twin) {
    out.push({
      label: 'Twin-linked',
      text: `re-roll wounds: success chance -> ${pct(full.pWound)}`,
      damageDelta: without({ twin: false }),
    });
  }
  if (kw.melta) {
    out.push({
      label: `Melta ${kw.melta}`,
      text: close ? `+${kw.melta} damage per unsaved wound (within half range)` : 'inactive - enable "Within half range"',
      damageDelta: close ? without({ melta: 0 }) : 0,
    });
  }
  if (target.invuln && target.invuln < target.save + weapon.ap) {
    out.push({ label: `Invulnerable ${target.invuln}++`, text: `used instead of ${target.save + weapon.ap}+ armour (save chance ${pct(full.pSave)})`, damageDelta: null });
  }
  if (target.fnp) {
    out.push({ label: `Target FNP ${target.fnp}+`, text: `prevents ${pct(1 - full.fnpFactor)} of damage`, damageDelta: null });
  }
  return out;
}

export function weaponKey(unitId, weapon) {
  return `${unitId}|${weapon.key}`;
}

/** Expected result of `attacker` shooting/fighting `target`. */
export function unitVsUnit(attacker, target, opts = {}) {
  const { phase = 'both', close = false, excluded } = opts;
  const rows = [];
  const total = { attacks: 0, hits: 0, wounds: 0, unsaved: 0, damage: 0 };
  for (const w of attacker.weapons) {
    if (!weaponAppliesToPhase(w, phase)) continue;
    const included = !excluded?.has(weaponKey(attacker.id, w));
    const r = weaponVsUnit(w, target, { close });
    rows.push({ weapon: w, included, ...r });
    if (included) for (const k of Object.keys(total)) total[k] += r[k];
  }
  const damage = Math.min(total.damage, target.totalWounds);
  return {
    rows,
    ...total,
    damage,
    rawDamage: total.damage,
    pctOfUnit: target.totalWounds ? damage / target.totalWounds : 0,
    modelsKilled: Math.min(target.models, damage / target.wounds),
  };
}
