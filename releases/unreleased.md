---
authors:
  - anhthang
  - name: Claude
    icon: simple-icons:claude
    color: '#D97757'
    to: https://claude.com/claude-code
---

Eight new airlines, among them UPS Airlines, Atlas Air and Cathay Cargo; twenty-three airlines get a tail and six have theirs redrawn, all on the shared fin; Air Algérie's icon and logo are fixed, Jin Air and Peach Aviation get their current marks, and marks made from CC BY files can now carry the credit their license asks for.

### Features

- Attribution: a new optional `attribution` field on airlines and alliances credits each CC BY source file a mark was made from, with its `source`, `author`, `license` and `changes`; an item with `since` credits an older mark and moves to it in `history`, and an airline with `marks` also gets the credit of the marks it takes
- Tails keep their colors on dark backgrounds: `npm run generate` lists `tail` in `branding.dark_color` for every airline with a `tail.svg` of its own and no `tail-dark.svg`, so a tail's dark version is its color file rather than its monochrome tail in white, and the contrast warnings leave tails out
- `npm run optimize` and `lint-svg.js --fix` write at most four decimals: `--precision` takes 3 or 4, and five decimals are no longer tried when four would move the artwork (the lint warns about older files at five)
- Drawing a tail has its own page, `docs/TAILS.md`, with illustrated guides and guide templates in `templates/` for placing an airline's mark on the shared fin (#124)

### Airlines

- Add Air Hong Kong (LD, AHK)
- Add AJet (VF, TKJ), with its tail
- Add Atlas Air (5Y, GTI), with its tail
- Add Avelo Airlines (XP, VXP), with its tail
- Add Cathay Cargo (CX, CPA)
- Add China Express Airlines (G5, HXA)
- Add Eastar Jet (ZE, ESR)
- Add UPS Airlines (5X, UPS)
- Add tails drawn on the shared fin for Aegean Airlines, Aer Lingus, Aeromexico, Air Canada, Air China, Air New Zealand, airBaltic, Bangkok Airways, Cathay Pacific (flown by Cathay Cargo too), Ethiopian Airlines, Japan Airlines, Korean Air, Lufthansa (flown by Lufthansa Cargo too), Riyadh Air, Singapore Airlines, Sun PhuQuoc Airways, Thai Airways and Turkish Airlines
- Redraw the China Southern Airlines, EVA Air, Icelandair, ITA Airways, KM Malta Airlines and Royal Air Maroc tails on the shared fin, and add monochrome EVA Air, KM Malta Airlines and Royal Air Maroc tails
- Add EVA Air's monochrome icon and logo
- Fix Air Algérie's icon and logo, which since v0.2.0 filled the inside of the ring in red instead of leaving it white, and add its tail
- Update Jin Air's icon and logo and its green (`#bfd600`), add its stacked logo, monochrome versions and tail, and link its brand guidelines
- Update Peach Aviation to its 2026 logo, with the 2011 logo in its history and its primary color now pink
- Add stacked logos for Cathay Pacific and Riyadh Air
- Mark Asiana Airlines defunct, merged into Korean Air on 17 December 2026, with Air Busan and Air Seoul now under Korean Air
