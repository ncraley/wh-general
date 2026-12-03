import { describe, it, expect } from 'vitest';
import { parseDice } from './dice.js';
import { parseRoster, tagRoster } from './parse.js';
import { unitVsUnit } from './calc.js';
import { simulate } from './sim.js';
import { sampleMarines, sampleOrks } from '../sample.js';

describe('dice', () => {
  it('parses expressions', () => {
    expect(parseDice('D6').mean).toBeCloseTo(3.5);
    expect(parseDice('2D6+1').mean).toBeCloseTo(8);
    expect(parseDice('4').mean).toBe(4);
  });
});

describe('parse + calc + sim', () => {
  const a = tagRoster(parseRoster(sampleMarines), 'A');
  const b = tagRoster(parseRoster(sampleOrks), 'B');

  it('parses units, models and weapons', () => {
    expect(a.units.map((u) => u.name)).toEqual(['Intercessor Squad', 'Redemptor Dreadnought', 'Eradicator Squad']);
    expect(a.units[0].models).toBe(5);
    expect(a.units[0].weapons.find((w) => w.name === 'Bolt rifle').count).toBe(5);
    expect(b.units[1].fnp).toBe(6);
    expect(b.units[2].weapons.find((w) => w.name === 'Big shoota').count).toBe(2);
  });

  it('merges exact duplicate units', () => {
    const dup = JSON.parse(JSON.stringify(sampleOrks));
    dup.roster.forces[0].selections.push(JSON.parse(JSON.stringify(dup.roster.forces[0].selections[0])));
    const r = parseRoster(dup);
    expect(r.units).toHaveLength(3);
    expect(r.units[0].copies).toBe(2);
  });

  it('computes known value: 5 intercessors vs boyz', () => {
    // 10 attacks, 3/6 hit, S4 v T5 -> 5+ (2/6), save 5+ -1 => 6+ (1/6 save) => fail 5/6, dmg 1
    const r = unitVsUnit(a.units[0], b.units[0], { phase: 'ranged' });
    expect(r.damage).toBeCloseTo(10 * (4 / 6) * (2 / 6) * (5 / 6), 5);
  });

  it('Monte Carlo agrees with the analytic result', () => {
    for (const [i, j] of [[0, 0], [1, 2], [2, 2], [1, 1]]) {
      const opts = { phase: 'both', close: true };
      const exp = unitVsUnit(a.units[i], b.units[j], opts);
      const mc = simulate(a.units[i], b.units[j], opts, 20000);
      expect(Math.abs(mc.meanDamage - exp.damage)).toBeLessThan(Math.max(0.35, exp.damage * 0.2));
    }
  });
});
