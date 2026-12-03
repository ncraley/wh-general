import React, { useMemo } from 'react';
import { matchup } from '../engine/matchup.js';
import { METRICS, heat } from './Matrix.jsx';
import { UnitCard } from './Detail.jsx';

function Ranked({ title, items, metric, onPick }) {
  const m = METRICS[metric];
  const max = m.max ?? Math.max(0.0001, ...items.map((i) => m.val(i.r)));
  return (
    <div className="ranked">
      <h4>{title}</h4>
      <table>
        <tbody>
          {items.map(({ other, r, a, d }) => (
            <tr key={other.id} onClick={() => onPick({ a, d })} style={heat(m.val(r), max)}>
              <td>{other.name}{other.copies > 1 ? ` \u00d7${other.copies}` : ''}</td>
              <td className="num"><b>{m.fmt(r)}</b></td>
              <td className="num">{r.damage.toFixed(1)} dmg</td>
              <td className="num">{r.modelsKilled.toFixed(1)} / {other.models} models</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Explorer({ listA, listB, unitId, setUnitId, opts, excluded, metric, onPick }) {
  const all = [...listA.units, ...listB.units];
  const unit = all.find((u) => u.id === unitId) ?? all[0];
  const enemies = unit.side === 'A' ? listB.units : listA.units;

  const { dealt, taken } = useMemo(() => {
    const o = { ...opts, excluded };
    const m = METRICS[metric];
    const sorter = (x, y) => m.val(y.r) - m.val(x.r);
    return {
      dealt: enemies.map((e) => ({ other: e, a: unit.id, d: e.id, r: matchup(unit, e, o, !!m.sim) })).sort(sorter),
      taken: enemies.map((e) => ({ other: e, a: e.id, d: unit.id, r: matchup(e, unit, o, !!m.sim) })).sort(sorter),
    };
  }, [unit, enemies, opts, excluded, metric]);

  return (
    <div className="explorer">
      <div className="explorer-head">
        <label>
          Unit:&nbsp;
          <select value={unit.id} onChange={(e) => setUnitId(e.target.value)}>
            <optgroup label={listA.name}>
              {listA.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </optgroup>
            <optgroup label={listB.name}>
              {listB.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </optgroup>
          </select>
        </label>
        <UnitCard unit={unit} />
      </div>
      <div className="explorer-cols">
        <Ranked title="Damage dealt to (best targets first)" items={dealt} metric={metric} onPick={onPick} />
        <Ranked title="Damage taken from (biggest threats first)" items={taken} metric={metric} onPick={onPick} />
      </div>
    </div>
  );
}
