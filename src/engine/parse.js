import { parseDice } from './dice.js';

// ---------- helpers for the (BattleScribe-style) NewRecruit JSON ----------

const charValue = (c) => String(c?.$text ?? c?.value ?? c?.text ?? '').trim();

function chars(profile) {
  const out = {};
  const list = profile?.characteristics;
  if (Array.isArray(list)) for (const c of list) out[String(c.name).toUpperCase()] = charValue(c);
  else if (list && typeof list === 'object') {
    for (const [k, v] of Object.entries(list)) out[k.toUpperCase()] = typeof v === 'object' ? charValue(v) : String(v);
  }
  return out;
}

const numOf = (s, fallback = 0) => {
  const m = /-?\d+/.exec(String(s ?? ''));
  return m ? Number(m[0]) : fallback;
};
const plusOf = (s) => {
  const m = /(\d)\s*\+/.exec(String(s ?? ''));
  return m ? Number(m[1]) : null;
};

const isUnitProfile = (p) => /^unit$/i.test(p?.typeName ?? p?.type ?? '');
const isWeaponProfile = (p) => /weapon/i.test(p?.typeName ?? p?.type ?? '');

function subtreeProfiles(sel, acc = []) {
  for (const p of sel.profiles || []) acc.push(p);
  for (const s of sel.selections || []) subtreeProfiles(s, acc);
  return acc;
}

function modelCount(sel) {
  const walk = (s, mult) => {
    let total = 0;
    for (const c of s.selections || []) {
      const m = mult * (c.number ?? 1);
      if (c.type === 'model') total += m;
      else total += walk(c, m);
    }
    return total;
  };
  const own = sel.number ?? 1;
  const n = walk(sel, own);
  if (n > 0) return n;
  return own || 1;
}

export function parseWeaponKeywords(text) {
  const t = String(text || '');
  const kw = {
    raw: t === '-' ? '' : t,
    torrent: /torrent/i.test(t),
    lethal: /lethal hits/i.test(t),
    devastating: /devastating wounds/i.test(t),
    twin: /twin-?linked/i.test(t),
    blast: 0,
    sustained: 0,
    rapidFire: 0,
    melta: 0,
    anti: [], // [{keyword, target}]
  };
  let m = /sustained hits\s*(\d+)/i.exec(t);
  if (m) kw.sustained = Number(m[1]);
  else if (/sustained hits/i.test(t)) kw.sustained = 1;
  m = /\b(?:blast|cleave)\s*(\d*)/i.exec(t);
  if (m) kw.blast = m[1] ? Number(m[1]) : 1;
  m = /rapid fire\s*(\d+)/i.exec(t);
  if (m) kw.rapidFire = Number(m[1]);
  m = /melta\s*(\d+)/i.exec(t);
  if (m) kw.melta = Number(m[1]);
  for (const a of t.matchAll(/anti-([a-z' ]+?)\s*(\d)\+/gi)) {
    kw.anti.push({ keyword: a[1].trim().toUpperCase(), target: Number(a[2]) });
  }
  return kw;
}

function parseWeapon(profile, count) {
  const c = chars(profile);
  const melee = /melee/i.test(profile.typeName ?? '') || 'WS' in c;
  const skillRaw = melee ? c.WS : c.BS;
  const kw = parseWeaponKeywords(c.KEYWORDS ?? c.ABILITIES ?? '');
  const skill = plusOf(skillRaw);
  return {
    key: `${profile.name}|${c.A}|${skillRaw}|${c.S}|${c.AP}|${c.D}|${kw.raw}`,
    name: profile.name,
    type: melee ? 'melee' : 'ranged',
    count,
    range: c.RANGE ?? '',
    attacks: parseDice(c.A),
    attacksRaw: c.A ?? '',
    skill: skill, // null => auto-hit (torrent / N/A)
    skillRaw: skillRaw ?? '',
    strength: numOf(c.S, 0),
    strengthRaw: c.S ?? '',
    ap: Math.abs(numOf(c.AP, 0)),
    apRaw: c.AP ?? '',
    damage: parseDice(c.D),
    damageRaw: c.D ?? '',
    kw,
    autoHit: kw.torrent || skill === null,
  };
}

function collectWeapons(unitSel) {
  const map = new Map();
  // NewRecruit exports absolute counts on each selection (e.g. 5 Boltguns under 5 models), so don't multiply by parents.
  const walk = (sel, mult) => {
    for (const p of sel.profiles || []) {
      if (!isWeaponProfile(p)) continue;
      const w = parseWeapon(p, mult);
      const ex = map.get(w.key);
      if (ex) ex.count += mult;
      else map.set(w.key, w);
    }
    for (const c of sel.selections || []) walk(c, c.number ?? 1);
  };
  walk(unitSel, unitSel.number ?? 1);
  return [...map.values()];
}

function collectKeywords(sel) {
  const set = new Set();
  const walk = (s) => {
    for (const c of s.categories || []) {
      const n = String(c.name || '').replace(/^faction:\s*/i, '').trim().toUpperCase();
      if (n) set.add(n);
    }
    for (const c of s.selections || []) walk(c);
  };
  walk(sel);
  return set;
}

function parseUnit(sel, side, index) {
  const profiles = subtreeProfiles(sel);
  const unitProfiles = profiles.filter(isUnitProfile);
  const sc = chars(unitProfiles[0]);
  let inv = null;
  let fnp = null;
  for (const p of profiles) {
    const name = String(p.name || '');
    const text = Object.values(chars(p)).join(' ');
    if (/invulnerable/i.test(name) && !isWeaponProfile(p)) inv = Math.min(inv ?? 7, plusOf(name) ?? plusOf(text) ?? 7);
    if (/feel no pain/i.test(name) || /feel no pain\s*\d\+/i.test(text)) {
      const f = plusOf(name.replace(/.*feel no pain/i, '')) ?? plusOf(text.replace(/.*feel no pain/i, ''));
      if (f) fnp = Math.min(fnp ?? 7, f);
    }
    const invText = /invulnerable save of (\d)\+/i.exec(text);
    if (invText && !isWeaponProfile(p)) inv = Math.min(inv ?? 7, Number(invText[1]));
  }
  const insv = plusOf(sc.INSV);
  if (insv) inv = Math.min(inv ?? 7, insv);
  const ruleList = [];
  const gatherRules = (s) => { for (const r of s.rules || []) ruleList.push(r); for (const c of s.selections || []) gatherRules(c); };
  gatherRules(sel);
  for (const r of ruleList) {
    const f = /^feel no pain\s*(\d)\+/i.exec(r.name || '');
    if (f) fnp = Math.min(fnp ?? 7, Number(f[1]));
  }
  if (inv === 7) inv = null;
  const keywords = collectKeywords(sel);
  const models = modelCount(sel);
  const weapons = collectWeapons(sel);
  const w = numOf(sc.W, 1) || 1;
  const t = numOf(sc.T, 4);
  return {
    id: `${side}:${index}`,
    name: sel.name,
    points: (sel.costs || []).find((c) => /pts|points/i.test(c.name))?.value ?? null,
    models,
    toughness: t,
    save: plusOf(sc.SV) ?? 7,
    saveRaw: sc.SV ?? '',
    wounds: w,
    invuln: inv,
    fnp,
    keywords,
    weapons,
    totalWounds: models * w,
    stats: sc,
  };
}

/** Parse a NewRecruit JSON export (text or object) into a normalised list of units. */
export function parseRoster(input) {
  const data = typeof input === 'string' ? JSON.parse(input) : input;
  const root = data?.roster ?? data;
  const units = [];
  const side = '';
  const visit = (sel) => {
    const topType = sel.type === 'unit' || sel.type === 'model';
    if (topType && subtreeProfiles(sel).some(isUnitProfile)) {
      units.push(sel);
      return;
    }
    for (const c of sel.selections || []) visit(c);
  };
  const forceVisit = (f) => {
    for (const s of f.selections || []) visit(s);
    for (const sub of f.forces || []) forceVisit(sub);
  };
  for (const f of root?.forces || []) forceVisit(f);
  if (!units.length && Array.isArray(root?.selections)) root.selections.forEach(visit);
  if (!units.length) throw new Error('No units found – is this a NewRecruit JSON export?');

  const faction = root?.forces?.[0]?.catalogueName ?? root?.forces?.[0]?.name ?? '';
  return {
    name: root?.name || 'Roster',
    faction,
    units: dedupeUnits(units.map((u, i) => parseUnit(u, side, i))),
  };
}

/** Prefix unit ids with a side label so ids are unique across both lists. */
export function tagRoster(roster, side) {
  return {
    ...roster,
    side,
    units: roster.units.map((u, i) => ({ ...u, id: `${side}:${i}`, side })),
  };
}

/** Merge units that are exactly the same (stats, models and wargear); keeps the first and counts copies. */
function dedupeUnits(list) {
  const seen = new Map();
  const out = [];
  for (const u of list) {
    const sig = JSON.stringify([
      u.name, u.models, u.toughness, u.save, u.wounds, u.invuln, u.fnp,
      [...u.keywords].sort(),
      u.weapons.map((w) => [w.key, w.count]).sort(),
    ]);
    const first = seen.get(sig);
    if (first) first.copies++;
    else {
      u.copies = 1;
      seen.set(sig, u);
      out.push(u);
    }
  }
  return out.map((u, i) => ({ ...u, id: `:${i}` }));
}
