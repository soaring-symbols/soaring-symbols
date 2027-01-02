---
authors:
  - anhthang
  - name: Claude
    icon: simple-icons:claude
    color: '#D97757'
    to: https://claude.com/claude-code
---

Twenty-one new airlines, among them Air Calédonie, AirBorneo, the three BBN Airlines and Tigerair, tails for Air Botswana, HK Express and Peach Aviation, and new marks for Frontier Airlines and Gol Linhas Aéreas.

### Features

- `npm run mark-from-svg`, an experiment for contributors, makes an icon, a logo or its monochrome version from any SVG and compares it with the original; [Making a Mark from an SVG](https://github.com/soaring-symbols/soaring-symbols/blob/main/docs/mark-from-svg.md) covers it and doing the same by hand (#126)

### Airlines

- Add 9 Air (AQ, JYH)
- Add Air Astra (2A, AWA), with its tail
- Add Air Calédonie (TY, TPC), with its stacked logo, tail and a link to its brand guidelines
- Add Air Premia (YP, APZ), with its tail and a link to its brand guidelines
- Add Air Premia Cargo, with its own logo and Air Premia's icon and tail
- Add AirBorneo (MY, MWG), formerly MASwings
- Add Airlink (4Z, LNK), formerly South African Airlink and SA Airlink
- Add Amelia (8R, AIA), formerly Regourd Aviation
- Add Arkia (IZ, AIZ), with monochrome versions of its icon and logo
- Add BBN Airlines Indonesia (0B, BBL), with its tail and its icon and logo for dark backgrounds
- Add BBN Airlines Thailand (TZ, THB), formerly Thai SmartLynx, with its own logo and BBN Airlines Indonesia's icon and tail
- Add BBN Airlines Türkiye (B5, BBT), with its tail
- Add Bluebird Airways (BZ, BBG), with its tail, its icon and logo for dark backgrounds and a monochrome logo
- Add Carpatair (V3, KRP), with its tail and a monochrome version of its logo
- Add Chalair Aviation (CE, CLG), with monochrome versions of its icon and logo
- Add Chair Airlines (CS, CSW), formerly Germania Flug, with its tail and monochrome versions of its icon and logo
- Add Corendon Airlines (XC, CAI), with its tail
- Add Corsair International (SS, CRL), formerly Corse Air International and Corsairfly
- Add Tigerair (TR, TGW), formerly Tiger Airways, which merged into Scoot in 2017
- Add Tigerair Australia (TT, TGG), formerly Tiger Airways Australia, which stopped flying in 2020, with Tigerair's logo
- Add Tigerair Taiwan (IT, TTW)
- Add tails drawn on the shared fin for Air Botswana and HK Express, with monochrome versions, and Peach Aviation, in its 2026 livery
- Add Gol Linhas Aéreas' icon and logo for dark backgrounds
- Update Frontier Airlines' icon and logo to the airline's own shapes, and its primary color to the green of its website (`#006643`)
- Write STARLUX Airlines' and STARLUX Cargo's names with STARLUX in capitals, as the airline does, instead of Starlux (their slugs stay `starlux-airlines` and `starlux-cargo`)
- Add the codes Scoot flew under until 2017 (TZ, SCO), before it took over Tigerair's

### Fixes

- `lint-svg.js --fix` flattens nested groups that still carry an `id`, a `class`, `data-*` or `stroke="none"` in one run instead of two
- `lint-svg.js` and the SVG validator report a gradient's `gradientTransform`, and `--fix` and `npm run optimize` apply it to the gradient's coordinates, except where a radial gradient is squeezed into an ellipse
- Apply `gradientTransform` in 23 SVGs of 10 airlines, such as Air India, British Airways and Iberia, which look the same
