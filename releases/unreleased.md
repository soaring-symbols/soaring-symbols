---
title: Cruising Altitude
authors:
  - anhthang
  - name: Claude
    icon: simple-icons:claude
    color: '#D97757'
    to: https://claude.com/claude-code
---

The first stable release: version numbers now say what a release can change, and the React, Vue and Svelte packages leave beta. Code written for 0.6 needs two checks: an airline may now have no IATA code, and a deprecated type name is removed. Also eleven new airlines, Air Cambodia, Air Mekong, AirZeta, Cambodia Airways, Canaryfly, Chengdu Airlines, Fuji Dream Airlines, GX Airlines, StarFlyer, Starlux Cargo and Vietstar Airlines, and tails for twenty-four more.

### Breaking changes

- Make `iata` optional: an airline IATA gave no code, such as Vietstar Airlines, has no `iata` key, while every airline still has an `icao`
- Remove the deprecated `AirlineBranding` type: import `Branding`, the same type under the name it has had since 0.5

[Changes in 1.0](https://github.com/soaring-symbols/soaring-symbols/blob/main/UPGRADING.md#changes-in-10) lists what to update, CDN links included: `soaring-symbols@0.6` keeps working but gets no new airlines, so move to `soaring-symbols@1.0`.

### Features

- From 1.0, a patch release adds and fixes, a minor release can remove data (an airline, a mark, an old slug) and only a major release changes the fields, the file layout or the functions. Pin `soaring-symbols@1.0` or `~1.0.0` to get patches only; [Versioning](https://github.com/soaring-symbols/soaring-symbols/blob/main/API.md#versioning) has the details
- `@soaring-symbols/react`, `@soaring-symbols/vue` and `@soaring-symbols/svelte` are stable: install them without `@beta`. They carry the version of the `soaring-symbols` release they come with, and their props change only in a major release

### Airlines

- Add Air Cambodia (K6, KHV), formerly Cambodia Angkor Air, with its tail
- Add Air Mekong (P8, MKG), which stopped flying in 2013, with its tail and its own colors for dark backgrounds
- Add AirZeta (KJ, AIH), formerly Air Incheon, with its tail and a link to its brand guidelines
- Add Cambodia Airways (KR, KME), with its stacked logo, tail and white and red icon and logos for dark backgrounds
- Add Canaryfly (PM, CNF), with its own light blue icon and logo for dark backgrounds
- Add Chengdu Airlines (EU, UEA), with its tail
- Add Fuji Dream Airlines (JH, FDA)
- Add GX Airlines (GX, CBG), with its tail
- Add StarFlyer (7G, SFJ), with its stacked logo and tail
- Add Starlux Cargo (JX, SJX), with its own logo and Starlux Airlines' icon and tail
- Add Vietstar Airlines (VSM), the first airline without an IATA code
- Add tails drawn on the shared fin for Air Astana, Air Dolomiti, Air Europa, China Eastern Airlines, Juneyao Air, KLM, LEVEL, Paranair, Parata Air, RwandAir, Ryanair, Saudia, Shandong Airlines, Shenzhen Airlines, Sichuan Airlines, Silver Airways, SriLankan Airlines, Starlux Airlines, Swiss International Air Lines, Syrian Airlines, Transavia (its 2015 livery's too), Uzbekistan Airways, Virgin Atlantic and XiamenAir
- Rename Vietravel Airlines to VietPhoenixAir, with its new icon, logo and stacked logo; its 2020 marks, redrawn, move to its history, and its old name and slug still find it
- Update Air Astana's icon and primary color to the gold of its logo (`#9b804d`)
- Use one green (`#006937`) for Saudia's icon, logo and primary color, redraw its logo and add its stacked logo
- Update Shandong Airlines' icon, logo and primary color to a darker blue (`#051f36`), with the marks redrawn
- Update Swiss International Air Lines' icon, logo and primary color to a new red (`#cc0000`), with the cross filled in white
- Redraw Juneyao Air's icon and logo
- Write LEVEL's name in capitals, as the airline does, instead of Level (its slug stays `level`), and redraw its icon and logo
- Redraw Shenzhen Airlines' icon and logos
- Redraw Sichuan Airlines' icon
- Add RwandAir's monochrome icon and logo
- Fix Virgin Australia's icon, whose lettering was cut out instead of white, add its monochrome icon and redraw its stacked logo in a smaller file
- Fix China Airlines' icon, whose petals had lost their gradients and showed black, and its logo, whose gradients were off the petals
- Use one red for Air Arabia's icon and logo (`#ed1b48`), airberlin's (`#cc2234`) and Pegasus Airlines' (`#e31f26`, now its primary color too, instead of yellow), and one set of colors for American Airlines' icon and logo
- Match the colors of Riyadh Air's and Turkish Cargo's stacked logos to their logos
- Correct the callsigns of AJet (ANATOLIA) and Viva (AEROENLACES)
- Correct China Express Airlines' hub, now Chongqing alone
- Leave `hubs` out for the cargo brands that fly under their parent's codes, such as Qatar Airways Cargo: they were the parent's, which `parent` leads to
- Leave `flag_carrier` out for China Southern Airlines, Delta Air Lines, EVA Air, JetBlue Airways and Pacific Airlines, which had `false`, as for every other airline that is no flag carrier

### Fixes

- Releases also refresh jsDelivr's cache of `soaring-symbols@1` links, so they serve new marks as soon as `@1.0` links do
