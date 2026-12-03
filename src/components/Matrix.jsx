import React, { useMemo, useState } from 'react';
import { matchup, profileMatchup } from '../engine/matchup.js';

export const METRICS = {
  pct: { label: '% of unit wounds', fmt: (r) => `${Math.round(r.pctOfUnit * 100)}%`, val: (r) => r.pctOfUnit, max: 1 },
  models: { label: 'Models killed', fmt: (r) => r.modelsKilled.toFixed(1), val: (r) => r.modelsKilled, max: null },
  damage: { label: 'Damage', fmt: (r) => r.damage.toFixed(1), val: (r) => r.damage, max: null },
  pHalf: { label: 'Chance to remove 50%+ of unit (simulated)', fmt: (r) => `${Math.round(r.pHalf * 100)}%`, val: (r) => r.pHalf, max: 1, sim: true },
  pWipe: { label: 'Chance to destroy unit (simulated)', fmt: (r) => `${Math.round(r.pWipe * 100)}%`, val: (r) => r.pWipe, max: 1, sim: true },
};

export function heat(v, max) {
  const t = Math.max(0, Math.min(1, max ? v / max : 0));
  // transparent -> amber -> red
  const hue = 50 - 50 * t;
  return { background: `hsla(${hue}, 85%, 50%, ${0.08 + 0.6 * t})` };
}

export default function Matrix({ attackers, defenders, opts, excluded, metric, filter, selected, onSelect, swap }) {
  const m = METRICS[metric];
  const [open, setOpen] = useState(() => new Set());
  const [all, setAll] = useState(false);
  const isOpen = (id) => all || open.has(id);
  const toggle = (id) => setOpen((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const match = (u) => u.name.toLowerCase().includes(filter.toLowerCase());
  const rows = attackers.units.filter(match);
  const cols = defenders.units.filter(match);

  const cells = useMemo(
    () => rows.map((a) => cols.map((d) => matchup(a, d, { ...opts, excluded }, !!m.sim))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, cols, opts, excluded, m.sim],
  );
  const max = m.max ?? Math.max(0.0001, ...cells.flat().map(m.val));
  const rowsHeader = null;

  return (
    <>
    <div className="matrix-toggle"><label><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Expand all weapon profiles</label> <small>(or click a unit name)</small>{m.sim && <small className="simnote">Probabilities come from 600 simulated rounds per cell and may vary by a few % on refresh.</small>}</div>
    <div className="matrix-wrap">
      <table className="matrix">
        <thead>
          <tr>
            <th className="corner">
              <div className="atk">{attackers.name} (attacking ↓)</div>
              <div className="def">{defenders.name} (defending →)</div>
            </th>
            {cols.map((d) => (
              <th key={d.id} className="colhead">
                <span>{d.name}{d.copies > 1 ? ` \u00d7${d.copies}` : ''}</span>
                <small>{d.models}× T{d.toughness} {d.saveRaw}{d.invuln ? `/${d.invuln}++` : ''} W{d.wounds}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((a, i) => (
            <React.Fragment key={a.id}>
            <tr>
              <th className="rowhead clickable" onClick={() => toggle(a.id)}>
                <span>{isOpen(a.id) ? '\u25be' : '\u25b8'} {a.name}{a.copies > 1 ? ` \u00d7${a.copies}` : ''}</span>
                <small>{a.models} model{a.models > 1 ? 's' : ''} · {a.weapons.length} weapon profiles</small>
              </th>
              {cols.map((d, j) => {
                const r = cells[i][j];
                const sel = selected && selected.a === a.id && selected.d === d.id;
                return (
                  <td
                    key={d.id}
                    className={`cell ${sel ? 'sel' : ''}`}
                    style={heat(m.val(r), max)}
                    onClick={() => onSelect({ a: a.id, d: d.id })}
                    title={`${a.name} → ${d.name}: ${r.damage.toFixed(1)} dmg, ${r.modelsKilled.toFixed(1)} models`}
                  >
                    <b>{m.fmt(r)}</b>
                    <small>{r.damage.toFixed(1)} dmg</small>
                  </td>
                );
              })}
            </tr>
            {isOpen(a.id) && cells[i][0]?.rows.map((_, k) => (
              <tr key={k} className="subrow">
                <th className="rowhead sub">
                  <span>{cells[i][0].rows[k].weapon.count}&times; {cells[i][0].rows[k].weapon.name}</span>
                  <small>{cells[i][0].rows[k].weapon.type} &middot; A{cells[i][0].rows[k].weapon.attacksRaw} {cells[i][0].rows[k].weapon.autoHit ? 'auto' : `${cells[i][0].rows[k].weapon.skill}+`} S{cells[i][0].rows[k].weapon.strengthRaw} AP{cells[i][0].rows[k].weapon.apRaw} D{cells[i][0].rows[k].weapon.damageRaw}</small>
                </th>
                {cols.map((d, j) => {
                  const wr = profileMatchup(a, cells[i][j].rows[k], d, opts, !!m.sim);
                  return (
                    <td key={d.id} className="cell subcell" style={heat(m.val(wr), max)} onClick={() => onSelect({ a: a.id, d: d.id })}
                      title={`${wr.weapon.name} \u2192 ${d.name}`}>
                      <b>{m.fmt(wr)}</b>
                      <small>{wr.damage.toFixed(1)} dmg</small>
                    </td>
                  );
                })}
              </tr>
            ))}
            </React.Fragment>
          ))}
          {!rows.length && <tr><td colSpan={cols.length + 1}>No matching units.</td></tr>}
        </tbody>
      </table>
    </div>
    </>
  );
}
