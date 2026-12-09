---
authors:
  - anhthang
  - name: Claude
    icon: simple-icons:claude
    color: '#D97757'
    to: https://claude.com/claude-code
---

Airlines that fly several tail designs at once can now ship each of them, most airlines now say how they sell their flights (full-service, low-cost and others), new tails are drawn on one shared fin, AirAsia keeps its red logo on dark backgrounds, the collection reaches 100 countries with SriLankan Airlines and 100 flag carriers with Air Greenland, Value Alliance gets its icon and logo, and U-FLY Alliance its icon.

### Features

- Other tails: an airline that flies several tail designs at the same time, such as JetBlue's patterns, lists them in a new `tails` field, each with its `name`, `slug` and `assets`, and keeps their files in `airlines/<slug>/tails/<tail slug>/` (`tail.svg` with its `-mono` and `-dark`). No airline has other tails yet; the field is optional, so nothing changes for code that doesn't read it (#119)
- `getAssetPath(airline, 'tail', { tail })` and `getAssetUrl` return one of those tails by its slug, and `undefined` for a slug the airline doesn't have (#119)
- The React, Vue and Svelte `AirlineLogo` take a `tail` prop with `type="tail"`, to show one of the other tails in place of the usual one (#119)
- The draw.io tail libraries list each airline's other tails after its own, titled with the tail's name and found by it in draw.io's search (#119)
- New tails are drawn by hand on one shared fin, `templates/tail-fin.svg`, from the livery the airline flies: "Drawing a Tail" in `CONTRIBUTING.md` explains how, and an airline without a source gets no tail. The seven existing tails keep their own fins (#119)
- Business models: a new optional `business_model` field says how an airline sells its flights, one of `full-service`, `hybrid`, `low-cost`, `ultra-low-cost`, `leisure` and `charter`, typed `BusinessModel`. Most passenger airlines have it already and the rest get it gradually; a cargo airline never has one. "Business models" in `CONTRIBUTING.md` says how to pick, and `npm run sync:data` suggests one from Wikipedia for an airline without it (#120)

### Airlines

- Add Air Burkina (2J, VBW)
- Add Air Greenland (GL, GRL): the collection's 100th flag carrier
- Add Air Macau (NX, AMU)
- Add Air Tahiti Nui (TN, THT)
- Add Aurigny Air Services (GR, AUR)
- Add Boliviana de Aviación (OB, BOV)
- Add CEIBA Intercontinental (C2, CEL)
- Add Georgian Airways (A9, TGZ)
- Add Jeju Air (7C, JJA)
- Add Silver Airways (3M, SIL)
- Add Somon Air (SZ, SMR)
- Add SriLankan Airlines (UL, ALK): Sri Lanka is the collection's 100th country
- Add Tunisair (TU, TAR)
- Add Turkmenistan Airlines (T5, TUA)
- Add Vanilla Air (JW, VNL)
- Add the U-FLY Alliance icon
- Add the Value Alliance icon and logo, and list Cebu Pacific among its former members
- Keep AirAsia's red logo on dark backgrounds, as its brand guidelines show it, and link them
