// Small NewRecruit-style sample rosters so the app can be tried without exports.

const ch = (obj) => Object.entries(obj).map(([name, $text]) => ({ name, $text: String($text) }));
const unitProfile = (name, o) => ({ name, typeName: 'Unit', characteristics: ch(o) });
const ranged = (name, o) => ({
  name,
  typeName: 'Ranged Weapons',
  characteristics: ch({ Range: '24"', A: 1, BS: '3+', S: 4, AP: 0, D: 1, Keywords: '-', ...o }),
});
const melee = (name, o) => ({
  name,
  typeName: 'Melee Weapons',
  characteristics: ch({ Range: 'Melee', A: 1, WS: '3+', S: 4, AP: 0, D: 1, Keywords: '-', ...o }),
});
const cat = (...names) => names.map((name) => ({ name }));
const model = (name, number, profiles, selections = []) => ({ name, type: 'model', number, profiles, selections });
const unit = (name, categories, profiles, selections) => ({
  name, type: 'unit', number: 1, categories: cat(...categories), profiles, selections,
});
const roster = (name, units) => ({ roster: { name, forces: [{ name: 'Army', selections: units }] } });

export const sampleMarines = roster('Sample – Space Marines', [
  unit('Intercessor Squad', ['Infantry', 'Battleline', 'Imperium'], [], [
    model('Intercessor', 5, [unitProfile('Intercessor', { M: '6"', T: 4, SV: '3+', W: 2, LD: '6+', OC: 2 })], [
      { name: 'Bolt rifle', type: 'upgrade', number: 5, profiles: [ranged('Bolt rifle', { Range: '24"', A: 2, S: 4, AP: -1, D: 1, Keywords: 'Assault, Heavy' })] },
      { name: 'Close combat weapon', type: 'upgrade', number: 5, profiles: [melee('Close combat weapon', { A: 3, S: 4, AP: 0 })] },
    ]),
  ]),
  unit('Redemptor Dreadnought', ['Vehicle', 'Walker', 'Imperium'], [], [
    model('Redemptor Dreadnought', 1, [unitProfile('Redemptor Dreadnought', { M: '8"', T: 10, SV: '2+', W: 12, LD: '6+', OC: 4 })], [
      { name: 'Macro plasma incinerator', type: 'upgrade', number: 1, profiles: [ranged('Macro plasma incinerator', { Range: '36"', A: 'D6', S: 8, AP: -3, D: 2, Keywords: 'Blast' })] },
      { name: 'Redemptor fist', type: 'upgrade', number: 1, profiles: [melee('Redemptor fist', { A: 5, WS: '3+', S: 12, AP: -2, D: 3 })] },
    ]),
  ]),
  unit('Eradicator Squad', ['Infantry', 'Imperium'], [], [
    model('Eradicator', 3, [unitProfile('Eradicator', { M: '5"', T: 5, SV: '3+', W: 3, LD: '6+', OC: 1 })], [
      { name: 'Melta rifle', type: 'upgrade', number: 3, profiles: [ranged('Melta rifle', { Range: '24"', A: 1, S: 9, AP: -4, D: 'D6', Keywords: 'Melta 2, Anti-Vehicle 4+' })] },
      { name: 'Close combat weapon', type: 'upgrade', number: 3, profiles: [melee('Close combat weapon', { A: 3, S: 4 })] },
    ]),
  ]),
]);

export const sampleOrks = roster('Sample – Orks', [
  unit('Boyz', ['Infantry', 'Battleline', 'Orks'], [], [
    model('Boy', 10, [unitProfile('Boy', { M: '6"', T: 5, SV: '5+', W: 1, LD: '7+', OC: 2 })], [
      { name: 'Slugga', type: 'upgrade', number: 10, profiles: [ranged('Slugga', { Range: '12"', A: 1, BS: '5+', S: 4, AP: 0, D: 1, Keywords: 'Pistol' })] },
      { name: 'Choppa', type: 'upgrade', number: 10, profiles: [melee('Choppa', { A: 3, WS: '3+', S: 4, AP: -1, D: 1 })] },
    ]),
  ]),
  unit('Meganobz', ['Infantry', 'Orks'], [
    { name: 'Feel No Pain', typeName: 'Abilities', characteristics: ch({ Description: 'Feel No Pain 6+' }) },
  ], [
    model('Meganob', 3, [unitProfile('Meganob', { M: '5"', T: 6, SV: '2+', W: 3, LD: '7+', OC: 1 })], [
      { name: 'Kustom shoota', type: 'upgrade', number: 3, profiles: [ranged('Kustom shoota', { Range: '18"', A: 3, BS: '5+', S: 5, AP: 0, D: 1, Keywords: 'Assault' })] },
      { name: 'Power klaw', type: 'upgrade', number: 3, profiles: [melee('Power klaw', { A: 3, WS: '4+', S: 9, AP: -2, D: 2 })] },
    ]),
  ]),
  unit('Battlewagon', ['Vehicle', 'Transport', 'Orks'], [], [
    model('Battlewagon', 1, [unitProfile('Battlewagon', { M: '10"', T: 10, SV: '3+', W: 16, LD: '7+', OC: 5 })], [
      { name: 'Big shoota', type: 'upgrade', number: 2, profiles: [ranged('Big shoota', { Range: '36"', A: 3, BS: '5+', S: 5, AP: 0, D: 1, Keywords: 'Rapid Fire 2' })] },
      { name: 'Grot blasta', type: 'upgrade', number: 1, profiles: [ranged('Flamer', { Range: '12"', A: 'D6', BS: 'N/A', S: 4, AP: 0, D: 1, Keywords: 'Torrent, Ignores Cover' })] },
      { name: 'Deff rolla', type: 'upgrade', number: 1, profiles: [melee('Deff rolla', { A: 6, WS: '3+', S: 9, AP: -1, D: 2, Keywords: 'Sustained Hits 1, Lethal Hits' })] },
    ]),
  ]),
]);

