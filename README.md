# NewRecruit Matchup Simulator

A React web app that imports two [NewRecruit](https://newrecruit.eu) JSON roster exports and shows how every unit in one list fares against every unit in the other: expected results, plus the likelihood of different outcomes from dice-roll simulation.

## Features
- Import two NewRecruit JSON exports (file upload or paste); exact duplicate units are merged (shown as `x2`).
- **Matrix view**: every unit vs every unit, heat-coloured by % of wounds removed, models killed, damage, or simulated chance to remove 50%+ / destroy the unit. Rows expand to show each weapon profile separately.
- **Unit explorer**: best targets and biggest threats for any unit.
- **Detail panel**: per-weapon hits / wounds / unsaved / damage, a breakdown of what each keyword (Sustained Hits, Lethal Hits, Devastating Wounds, Anti-X, Twin-linked, Blast/Cleave, Rapid Fire, Melta, Torrent) contributes, and a Monte Carlo simulation showing outcome probabilities and damage distribution.
- Filters for shooting / fighting, "within half range", and per-weapon exclusion.

## Rules modelled
Hit / wound / save sequence, invulnerable saves, Feel No Pain, Torrent, Lethal Hits, Sustained Hits, Devastating Wounds, Anti-X, Twin-linked, Rapid Fire, Melta, Blast / Cleave. Not modelled: modifiers, other re-rolls, cover, Heavy, Precision, Lance, and unit abilities. Expected values assume fresh models, so they can overstate damage when weapon damage exceeds a model's wounds; the simulation handles this exactly.

## Getting started
```bash
npm install
npm run dev     # start dev server
npm test        # run engine tests
npm run build   # production build in dist/
```

## Project layout
- `src/engine/` - roster parsing (`parse.js`), expected-value maths (`calc.js`), Monte Carlo (`sim.js`), dice helpers, tests
- `src/components/` - matrix, explorer, detail panel, list loader
- `src/sample.js` - small sample rosters for trying the app

## Deployment
Pushes to `main` build and deploy to GitHub Pages via `.github/workflows/deploy.yml`. One-time setup: in the repo go to **Settings > Pages** and set **Source** to **GitHub Actions**. The site is then served at `https://<user>.github.io/<repo>/`.

## Notes
NewRecruit exports store weapon counts as totals on each selection, so counts are not multiplied by parent models.

