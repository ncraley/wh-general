import React, { useState } from 'react';
import { parseRoster, tagRoster } from '../engine/parse.js';

export default function ListLoader({ side, label, roster, onLoad, sample }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const load = (input) => {
    try {
      onLoad(tagRoster(parseRoster(input), side));
      setError('');
      setText('');
    } catch (e) {
      setError(e.message);
    }
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (f) load(await f.text());
    e.target.value = '';
  };

  return (
    <div className={`loader side-${side}`}>
      <h3>{label}</h3>
      {roster ? (
        <div className="loaded">
          <strong>{roster.name}</strong>
          <span>{roster.units.length} units</span>
          <button onClick={() => onLoad(null)}>Clear</button>
        </div>
      ) : (
        <>
          <input type="file" accept=".json,application/json" onChange={onFile} />
          <textarea
            placeholder="…or paste NewRecruit JSON export here"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
          />
          <div className="row">
            <button disabled={!text.trim()} onClick={() => load(text)}>Import pasted JSON</button>
            <button className="ghost" onClick={() => load(sample)}>Load sample</button>
          </div>
        </>
      )}
      {error && <div className="error">{error}</div>}
    </div>
  );
}
