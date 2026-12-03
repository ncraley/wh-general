import React, { useEffect, useMemo, useState } from 'react';
import { unitVsUnit, weaponKey, weaponEffects } from '../engine/calc.js';
import { simulate } from '../engine/sim.js';

const f1 = (x) => x.toFixed(2);

export function UnitCard({ unit }) {
  return (
    <div className="unitcard">
      <strong>{unit.name}{unit.copies > 1 ? ` \u00d7${unit.copies}` : ''}</strong>
      <span>
        {unit.models} model{unit.models > 1 ? 's' : ''} · T{unit.toughness} · {unit.saveRaw || '–'}
        {unit.invuln ? ` / ${unit.invuln}++` : ''} · W{unit.wounds}
        {unit.fnp ? ` · FNP ${unit.fnp}+` : ''}
      </span>
    </div>
  );
}

function ProbBar({ label, p }) {
  return (
    <div className="probbar" title={`${(p * 100).toFixed(1)}%`}>
      <span className="pl">{label}</span>
      <div className="track"><div style={{ width: `${p * 100}%` }} /></div>
      <b>{p >= 0.995 ? '>99%' : p > 0 && p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`}</b>
    </div>
  );
}

function DamageHist({ hist, mean }) {
  const max = Math.max(...hist.probs);
  const { size } = hist;
  return (
    <div className="hist">
      {hist.probs.map((p, i) => {
        const lo = i * size;
        const label = size === 1 ? `${lo}` : `${lo}-${lo + size - 1}`;
        const hasMean = mean >= lo && mean < lo + size;
        return (
          <div key={i} className={`hbar ${hasMean ? 'mean' : ''}`} title={`${label} damage: ${(p * 100).toFixed(1)}%`}>
            <em>{p >= 0.01 ? Math.round(p * 100) : ''}</em>
            <div style={{ height: `${max ? (p / max) * 100 : 0}%` }} />
            <span>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function Detail({ attacker, defender, opts, excluded, toggleWeapon, onClose }) {
  const [mc, setMc] = useState(null);
  const res = useMemo(() => unitVsUnit(attacker, defender, { ...opts, excluded }), [attacker, defender, opts, excluded]);

  const [trials, setTrials] = useState(5000);
  useEffect(() => {
    setMc(null);
    const t = setTimeout(() => setMc(simulate(attacker, defender, { ...opts, excluded }, trials)), 30);
    return () => clearTimeout(t);
  }, [attacker, defender, opts, excluded, trials]);

  return (
    <div className="detail">
      <div className="detail-head">
        <div>
          <UnitCard unit={attacker} />
          <div className="vs">attacks</div>
          <UnitCard unit={defender} />
        </div>
        <button className="ghost" onClick={onClose}>✕</button>
      </div>

      <table>
        <thead>
          <tr>
            <th></th><th>Weapon</th><th>×</th><th>A</th><th>Skill</th><th>S</th><th>AP</th><th>D</th><th>Keywords</th>
            <th>Hits</th><th>Wounds</th><th>Unsaved</th><th>Damage</th>
          </tr>
        </thead>
        <tbody>
          {res.rows.map((r) => {
            const fx = weaponEffects(r.weapon, defender, opts);
            return (
            <React.Fragment key={r.weapon.key}>
            <tr className={r.included ? '' : 'off'}>
              <td>
                <input type="checkbox" checked={r.included} onChange={() => toggleWeapon(weaponKey(attacker.id, r.weapon))} />
              </td>
              <td>{r.weapon.name} <em>{r.weapon.type}</em></td>
              <td>{r.weapon.count}</td>
              <td>{r.weapon.attacksRaw}</td>
              <td>{r.weapon.autoHit ? 'auto' : `${r.weapon.skill}+`}</td>
              <td>{r.weapon.strengthRaw}</td>
              <td>{r.weapon.apRaw}</td>
              <td>{r.weapon.damageRaw}</td>
              <td className="kw">{r.weapon.kw.raw}</td>
              <td>{f1(r.hits)}</td>
              <td>{f1(r.wounds)}</td>
              <td>{f1(r.unsaved)}</td>
              <td>{f1(r.damage)}</td>
            </tr>
            {fx.length > 0 && (
              <tr className={`fx-row ${r.included ? '' : 'off'}`}>
                <td></td>
                <td colSpan={12}>
                  <ul className="fx">
                    {fx.map((e) => (
                      <li key={e.label}>
                        <b>{e.label}</b> {e.text}
                        {e.damageDelta != null && e.damageDelta !== 0 && (
                          <span className={e.damageDelta > 0 ? 'pos' : 'neg'}> ({e.damageDelta > 0 ? '+' : '-'}{Math.abs(e.damageDelta).toFixed(2)} dmg)</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            )}
            </React.Fragment>
            );
          })}
          {!res.rows.length && <tr><td colSpan={13}>No weapons for this phase.</td></tr>}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={9}>Total (expected)</td>
            <td>{f1(res.hits)}</td><td>{f1(res.wounds)}</td><td>{f1(res.unsaved)}</td><td>{f1(res.damage)}</td>
          </tr>
        </tfoot>
      </table>

      <div className="summary">
        <div><b>{f1(res.modelsKilled)}</b><span>models destroyed (of {defender.models})</span></div>
        <div><b>{(res.pctOfUnit * 100).toFixed(0)}%</b><span>of unit's wounds removed</span></div>
        <div><b>{f1(res.damage)}</b><span>expected damage (of {defender.totalWounds})</span></div>
      </div>

      <div className="mc">
        <h4>Likelihood of outcomes</h4>
        {!mc && <p className="muted">Rolling {trials.toLocaleString()} simulated rounds...</p>}
        {mc && (
          <>
            <div className="prob-grid">
              <div>
                <h5>Chance to remove at least...</h5>
                {mc.thresholds.map((t) => (
                  <ProbBar
                    key={t.pct}
                    label={t.pct === 1 ? 'Destroy the whole unit' : `${t.pct * 100}% of unit's wounds (${Math.ceil(defender.totalWounds * t.pct)})`}
                    p={t.p}
                  />
                ))}
                <ProbBar label="Any damage at all" p={mc.pAny} />
              </div>
              {defender.models > 1 && (
                <div>
                  <h5>Chance to kill at least N models</h5>
                  {mc.killsAtLeast.slice(1).map((p, i) => (
                    <ProbBar key={i} label={`${i + 1} model${i ? 's' : ''}`} p={p} />
                  ))}
                </div>
              )}
            </div>

            <h5>Damage distribution</h5>
            <DamageHist hist={mc.dmgHist} mean={mc.meanDamage} />

            <div className="summary">
              <div><b>{f1(mc.meanDamage)}</b><span>mean damage (calc: {f1(res.damage)})</span></div>
              <div><b>{mc.dmgP10} / {mc.dmgP50} / {mc.dmgP90}</b><span>damage 10th / median / 90th percentile</span></div>
              <div><b>{f1(mc.meanKilled)}</b><span>mean models killed</span></div>
              <div><b>{mc.p10} / {mc.p50} / {mc.p90}</b><span>kills 10th / median / 90th</span></div>
            </div>
            <div className="row">
              <button className="ghost" onClick={() => setMc(simulate(attacker, defender, { ...opts, excluded }, trials))}>Re-roll</button>
              <select value={trials} onChange={(e) => setTrials(Number(e.target.value))}>
                <option value={1000}>1,000 rounds</option>
                <option value={5000}>5,000 rounds</option>
                <option value={20000}>20,000 rounds</option>
              </select>
            </div>
            <small>Simulation allocates damage model-by-model, so overkill and partially wounded models are handled exactly.</small>
          </>
        )}
      </div>
    </div>
  );
}
