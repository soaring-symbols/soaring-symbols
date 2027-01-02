---
authors:
  - anhthang
  - name: Claude
    icon: simple-icons:claude
    color: '#D97757'
    to: https://claude.com/claude-code
---

Twenty-six new airlines, among them Air Calédonie, AirBorneo, China Cargo Airlines, Corsair International, the three BBN Airlines and Tigerair, tails for three more, and new marks for Frontier Airlines and Gol Linhas Aéreas.

### Features

- `npm run mark-from-svg`, an experiment for contributors, turns any SVG into an icon, a logo or a monochrome version and compares it with the original: see [Making a Mark from an SVG](https://github.com/soaring-symbols/soaring-symbols/blob/main/docs/mark-from-svg.md) (#126)

### Airlines

- Add 9 Air (AQ, JYH)
- Add Air Astra (2A, AWA), with its tail
- Add Air Calédonie (TY, TPC), with its stacked logo, tail and a link to its brand guidelines
- Add Air Premia (YP, APZ), with its tail and a link to its brand guidelines
- Add Air Premia Cargo, with its own logo and Air Premia's icon and tail
- Add AirBorneo (MY, MWG), formerly MASwings
- Add Airlink (4Z, LNK), formerly South African Airlink and SA Airlink
- Add Amelia (8R, AIA), formerly Regourd Aviation
- Add Arkia (IZ, AIZ)
- Add BBN Airlines Indonesia (0B, BBL), with its tail and its own icon and logo for dark backgrounds
- Add BBN Airlines Thailand (TZ, THB), formerly Thai SmartLynx, with its own logo and BBN Airlines Indonesia's icon and tail
- Add BBN Airlines Türkiye (B5, BBT), with its tail
- Add Bluebird Airways (BZ, BBG), with its tail and its own icon and logo for dark backgrounds
- Add Carpatair (V3, KRP), with its tail
- Add Chair Airlines (CS, CSW), formerly Germania Flug, with its tail
- Add Chalair Aviation (CE, CLG)
- Add China Cargo Airlines (CK, CKK), with its own icon and logo and China Eastern Airlines' tail
- Add Clic Air (VE, EFY), formerly EasyFly, logo only
- Add Corendon Airlines (XC, CAI), with its tail
- Add Corsair International (SS, CRL), formerly Corse Air International and Corsairfly
- Add Dan Air (DN, DNA), formerly Just Us Air, with its tail and its own logo for dark backgrounds
- Add DHL Air UK (D0, DHK), formerly Elan Air, with its tail and a link to its brand guidelines
- Add Discover Airlines (4Y, OCN), formerly Eurowings Discover, with its stacked logo, no icon yet
- Add Tigerair (TR, TGW), formerly Tiger Airways, which merged into Scoot in 2017, logo only
- Add Tigerair Australia (TT, TGG), formerly Tiger Airways Australia, which stopped flying in 2020, with Tigerair's logo
- Add Tigerair Taiwan (IT, TTW), logo only
- Add tails for Air Botswana, HK Express and Peach Aviation (its 2026 livery)
- Add Gol Linhas Aéreas' icon and logo for dark backgrounds
- Update Frontier Airlines' icon and logo to the airline's own shapes, and its primary color to its website's green (`#006643`)
- Write STARLUX in capitals in the names of STARLUX Airlines and STARLUX Cargo, as the airline does; their slugs stay the same
- Add the codes Scoot flew under until 2017 (TZ, SCO), before it took over Tigerair's
- List only the main hub of Air Mekong (Phu Quoc) and Syrian Airlines (Damascus)

### Fixes

- `lint-svg.js --fix` flattens nested groups with a leftover `id`, `class`, `data-*` or `stroke="none"` in one run instead of two
- `lint-svg.js` and the SVG validator report `gradientTransform`, and `--fix` and `npm run optimize` apply it to the gradient's coordinates, except where it squeezes a radial gradient into an ellipse
- Apply `gradientTransform` in 23 SVGs of 10 airlines, such as Air India, British Airways and Iberia, with no visible change
