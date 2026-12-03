import React, { useMemo, useState } from 'react';
import ListLoader from './components/ListLoader.jsx';
import Matrix, { METRICS } from './components/Matrix.jsx';
import Explorer from './components/Explorer.jsx';
import Detail from './components/Detail.jsx';
import { sampleMarines, sampleOrks } from './sample.js';

export default function App() {
  const [listA, setListA] = useState(null);
  const [listB, setListB] = useState(null);
  const [view, setView] = useState('matrix');
  const [direction, setDirection] = useState('AB'); // who attacks in the matrix
  const [phase, setPhase] = useState('both');
  const [close, setClose] = useState(false);
  const [metric, setMetric] = useState('pct');
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState(null); // {a: unitId, d: unitId}
  const [explorerUnit, setExplorerUnit] = useState(null);
  const [excluded, setExcluded] = useState(() => new Set());

  const opts = useMemo(() => ({ phase, close }), [phase, close]);
  const ready = listA && listB;

  const toggleWeapon = (key) =>
    setExcluded((prev) => {
      const n = new Set(prev);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });

  const byId = (id) => [...(listA?.units ?? []), ...(listB?.units ?? [])].find((u) => u.id === id);
  const attackers = direction === 'AB' ? listA : listB;
  const defenders = direction === 'AB' ? listB : listA;
  const sel = selected && byId(selected.a) && byId(selected.d) ? selected : null;

  return (
    <div className="app">
      <header>
        <h1>⚔️ NewRecruit Matchup Simulator</h1>
        <p>Import two NewRecruit JSON rosters to see how every unit fares against every unit in the other list.</p>
      </header>

      <section className="loaders">
        <ListLoader side="A" label="List A" roster={listA} onLoad={(r) => { setListA(r); setSelected(null); }} sample={sampleMarines} />
        <ListLoader side="B" label="List B" roster={listB} onLoad={(r) => { setListB(r); setSelected(null); }} sample={sampleOrks} />
      </section>

      {ready && (
        <>
          <section className="controls">
            <div className="tabs">
              <button className={view === 'matrix' ? 'active' : ''} onClick={() => setView('matrix')}>Matrix</button>
              <button className={view === 'explorer' ? 'active' : ''} onClick={() => setView('explorer')}>Unit explorer</button>
            </div>
            {view === 'matrix' && (
              <label>
                Attacker:&nbsp;
                <select value={direction} onChange={(e) => setDirection(e.target.value)}>
                  <option value="AB">{listA.name} → {listB.name}</option>
                  <option value="BA">{listB.name} → {listA.name}</option>
                </select>
              </label>
            )}
            <label>
              Phase:&nbsp;
              <select value={phase} onChange={(e) => setPhase(e.target.value)}>
                <option value="both">Shooting + Fighting</option>
                <option value="ranged">Shooting only</option>
                <option value="melee">Fighting only</option>
              </select>
            </label>
            <label>
              Show:&nbsp;
              <select value={metric} onChange={(e) => setMetric(e.target.value)}>
                {Object.entries(METRICS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label title="Applies Rapid Fire and Melta bonuses">
              <input type="checkbox" checked={close} onChange={(e) => setClose(e.target.checked)} /> Within half range
            </label>
            {view === 'matrix' && (
              <input className="search" placeholder="Filter units…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            )}
          </section>

          {view === 'matrix' ? (
            <Matrix
              attackers={attackers} defenders={defenders} opts={opts} excluded={excluded}
              metric={metric} filter={filter} selected={sel} onSelect={setSelected}
            />
          ) : (
            <Explorer
              listA={listA} listB={listB} unitId={explorerUnit} setUnitId={setExplorerUnit}
              opts={opts} excluded={excluded} metric={metric} onPick={setSelected}
            />
          )}

          {sel && (
            <Detail
              attacker={byId(sel.a)} defender={byId(sel.d)} opts={opts}
              excluded={excluded} toggleWeapon={toggleWeapon} onClose={() => setSelected(null)}
            />
          )}

          <footer>
            Expected values use 10th-edition style core rules: hit/wound/save sequence, Torrent, Lethal Hits, Sustained Hits,
            Devastating Wounds, Anti-X, Twin-linked, Rapid Fire, Melta, Blast, invulnerable saves and Feel No Pain. Modifiers,
            re-rolls (other than Twin-linked), cover, Heavy, Precision and abilities are not modelled.
            Uncheck weapons in the detail view to exclude them (e.g. alternate profiles).
          </footer>
        </>
      )}
    </div>
  );
}
