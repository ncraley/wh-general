// Dice expression helpers: "6", "D6", "2D6+3", "D3+1" ...

export function parseDice(input) {
  const str = String(input ?? '').trim().replace(/\s+/g, '');
  let m = /^(\d+)$/.exec(str);
  if (m) return build(0, 0, Number(m[1]), true);
  m = /^(\d*)[dD](\d+)([+-]\d+)?$/.exec(str);
  if (m) return build(m[1] ? Number(m[1]) : 1, Number(m[2]), m[3] ? Number(m[3]) : 0, true);
  // unparseable (e.g. "-", "User") -> treat as 0 / flagged invalid
  return { ...build(0, 0, 0, false), raw: str };
}

function build(n, sides, plus, valid) {
  let dist = new Map([[plus, 1]]);
  for (let i = 0; i < n; i++) {
    const next = new Map();
    for (const [v, p] of dist) {
      for (let f = 1; f <= sides; f++) next.set(v + f, (next.get(v + f) || 0) + p / sides);
    }
    dist = next;
  }
  let mean = 0;
  for (const [v, p] of dist) mean += v * p;
  return { n, sides, plus, valid, dist, mean, raw: `${n ? `${n}D${sides}` : ''}${n && plus ? (plus > 0 ? '+' : '') : ''}${!n || plus ? plus : ''}` };
}

export function rollDice(d) {
  let t = d.plus;
  for (let i = 0; i < d.n; i++) t += 1 + Math.floor(Math.random() * d.sides);
  return Math.max(0, t);
}

/** E[min(D + add, cap)] */
export function expectedCapped(d, cap, add = 0) {
  let e = 0;
  for (const [v, p] of d.dist) e += Math.min(Math.max(v + add, 0), cap) * p;
  return e;
}
