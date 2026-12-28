# Soaring Symbols: Upgrading

What to change in your code when you move to a release of `soaring-symbols` that changed something it relied on, newest first: each major release, the minor releases before 1.0 (0.6 from 0.5), a few early patches, and the old API of `0.1.0-alpha.14` and earlier. From 1.0 a minor release only removes data, which its release notes list, and a patch only adds and fixes, though some additions need code ready for them: see [Versioning](API.md#versioning). Every function and field is in the [API Reference](API.md).

## Changes in 1.0

Two things can need an update in code written for 0.6: an airline may now have no `iata`, and one old type name is gone. The files and the functions are the same. What also changes is what a version number promises, from this release on ([Versioning](API.md#versioning)).

- **Move your CDN links to `soaring-symbols@1.0`.** `soaring-symbols@0.6` keeps working but gets no new airlines or fixes.
- **A minor release can remove data.** npm's default range, `^1.0.0`, installs 1.1 when it is out, while `^0.6.0` never installed 0.7. To get patch releases only, use `~1.0.0`.
- **`iata` can be missing.** An airline IATA gave no code has no `iata` key (Vietstar Airlines is the first), and the type is now `string | undefined`. Check for it before showing it or calling a string method on it, or use `icao`, which every airline has: `airline.iata ?? airline.icao`. To key a list or a map by airline, use `slug`.
- **`AirlineBranding` is gone from the types.** Import `Branding` instead, the same type under the name it has had since 0.5. Only TypeScript code that names the old one needs the change.
- **Code changes wait for a major release.** Fields, file paths and functions stay as they are in every 1.x release.

## Changes in 0.6

Airline marks moved from `assets/` to `airlines/`, beside `alliances/`, `airlines.json` and `alliances.json`. Nothing else in the data changed: the `assets` field keeps its name.

- **`getAssetPath()` returns `soaring-symbols/airlines/<slug>/…`.** Code that passes its result to `require.resolve`, `import.meta.resolve` or a bundler keeps working; a path written out by hand (`import logo from 'soaring-symbols/assets/…'`) needs `airlines/` instead.
- **CDN links use `dist/airlines/`.** `https://cdn.jsdelivr.net/npm/soaring-symbols@0.6/dist/airlines/vietnam-airlines/logo.svg`. Links to an earlier release (`soaring-symbols@0.5.2/dist/assets/…`) keep working, and so do those on its release line until you move to this one; a link without a version broke with this release.
- **Alliance marks are unchanged**, in `alliances/<slug>/`, and so is the website's image API (`/api/airlines/VN/logo.svg`).

## Changes in 0.5

0.5 gives every airline its full name and moves one wrongly kept name out of the catalog. Look airlines up by IATA or ICAO code where you can: codes didn't change.

- **`name` is the full name.** Shorter names in current use are in the new [`aliases`](API.md#aliases), which `getAirline()` also searches. Four airlines change name and slug; only SWISS keeps its old slug:

  | Up to 0.4                     | From 0.5                                                        | Still found by                                                         |
  | :---------------------------- | :-------------------------------------------------------------- | :--------------------------------------------------------------------- |
  | Azul (`azul`)                 | Azul Brazilian Airlines (`azul-brazilian-airlines`)             | `AD`, `AZU`                                                            |
  | GOL (`gol`)                   | Gol Linhas Aéreas (`gol-linhas-aereas`)                         | `G3`, `GLO`                                                            |
  | SWISS (`swiss`)               | Swiss International Air Lines (`swiss-international-air-lines`) | `LX`, `SWR`, the alias `SWISS` and its slug `swiss`                    |
  | Thai Airways (`thai-airways`) | Thai Airways International (`thai-airways-international`)       | `TG`, `THA` and the alias `THAI`, not `Thai Airways` or `thai-airways` |

  Files are published under the new slugs, and under `assets/swiss/` too; `assets/azul/`, `assets/gol/` and `assets/thai-airways/` are gone.

- **LATAM Airlines Chile no longer answers to `LATAM Airlines`.** That name was never its own, so `getAirline('latam-airlines')` returns `undefined` and `assets/latam-airlines/` is gone: use `latam-airlines-chile`, `LA` or `LAN`.
- **`Gulf Aviation` finds Gulf Air, not Oman Air.** It was Gulf Air's name until 1974; Oman Air's former name is now `Oman Aviation Services` (until 1993, ICAO `OAS`), and its `founded` is 1970, not 1949.
- **A new asset type.** `AssetType` adds `'logo-stacked'`, the vertical lockup some airlines have beside their `logo`, with its own key in `assets`. A `switch` over every `AssetType`, or code reading each `assets` key as one of three types, needs the new case.
- **Types for TypeScript.** `alliance`, `alliance_history[].alliance` and an alliance's `name` are typed `AllianceName`, the alliances the catalog knows, instead of `string`, so a misspelt `'Skyteam'` fails to compile. `AirlineBranding` is now `Branding`, shared with alliances; the old name remains as a deprecated alias until 1.0.

Nothing else changes for 0.4 code: the marks for dark backgrounds (`<type>-dark.svg`, `assets.<type>.dark`, `getAssetPath(..., { dark: true })` and `branding.dark_color`) are additions.

## Joint flag carriers in 0.4.1

0.4.1 gives every airline one `country`. Scandinavian Airlines, the only entry with several, is now `"SE"`, where it is based, and lists the three countries it is flag carrier of in the new `flag_carrier_countries`:

| Up to 0.4.0 | From 0.4.1 |
| :--- | :--- |
| `country: "DK,NO,SE"` | `country: "SE"`, `flag_carrier_countries: ["DK", "NO", "SE"]` |
| `airline.country.split(',')` | `[airline.country]` |
| Flag carrier of which nations | `airline.flag_carrier_countries ?? (airline.flag_carrier ? [airline.country] : [])` |

## Changes in 0.4

0.4 removes what 0.3 marked for removal:

- **`previous_names` and `previous_slugs` are gone.** Read the names and slugs in `former` instead, as the table below shows. `getAirline()` still finds a renamed airline by former names and slugs, and files under a former slug still ship.

## `former` in 0.3.2

0.3.2 adds `former`, holding an airline's former names together with its former codes. `previous_names` and `previous_slugs` stayed in 0.3 with the same values and are removed in 0.4:

| Up to 0.3.1 | From 0.3.2 |
| :--- | :--- |
| `airline.previous_names` | `airline.former.flatMap((f) => f.name ? [f.name] : [])` |
| `airline.previous_slugs` | `airline.former.flatMap((f) => f.slug ? [f.slug] : [])` |

## Changes in 0.3

0.3 removes what 0.2 marked for removal and fixes a name, so 0.2 code may need two changes:

- **`vectorized` is gone.** It said an airline's SVGs were vectorized by hand. Nothing in the package read it; each SVG's source is now recorded in its pull request.
- **Binter is Binter Canarias**, the name its website uses, with the slug `binter-canarias`. The old `binter` slug and its `assets/binter/` files are gone; `getAirline('NT')` and `getAirline('IBB')` find it either way.

## Subsidiaries in 0.2.2

`0.2.2` drops the `subsidiaries` field, in a patch release since nothing known read it. Each airline listed there is now its own entry, with its own codes, country, website and callsign, returned by `listAirlines()` and `getAirline()`. Its `parent` holds the slug of the airline that owns it.

| Up to 0.2.1 | From 0.2.2 |
| :--- | :--- |
| `getAirline('AK').subsidiaries` | `listAirlines().filter((a) => a.parent === 'airasia')` |
| `getAirline('FD')` returns `undefined` | Returns Thai AirAsia; `getAssetPath('FD', 'logo')` gives its logo. |
| A subsidiary used its parent's SVG files | It has files under its own slug: `assets/thai-airasia/logo.svg`. |

## Migrating from the old API

Versions up to `0.1.0-alpha.14` exported `getAssets()`, `getAssetContent()`, a default export and a `soaring-symbols/utils` subpath. They are gone: asset information now ships precomputed in each airline's `assets`, so the library no longer touches the file system.

| Old | New |
| :--- | :--- |
| `getAirline(key)` returns `null` when missing | Returns `undefined`. |
| `airline.branding.colors.logo` | `airline.assets.logo.colors` |
| `getAssets(key)` | `getAirline(key).assets` for metadata, `getAssetPath()` for paths. |
| `getAssets(key).logo.color` | `getAssetPath(key, 'logo')` |
| `getAssets(key).logo.monochrome` | `getAssetPath(key, 'logo', { mono: true })` |
| `getAssets(key).logo.colors` | `getAirline(key).assets.logo.colors` |
| `getAssets(key).logo.color_model` | `assets.logo.colors.length > 1 ? 'multi' : 'single'` |
| `getAssetContent(key).logo.color` | Read the file: see [Using the path](API.md#using-the-path). |
| `import soaringSymbols from 'soaring-symbols'` | `import { listAirlines, getAirline, getAssetPath } from 'soaring-symbols'` |
| `import { toSlug } from 'soaring-symbols/utils'` | Use `airline.slug`; look an airline up by name with `getAirline(name)`. |

Two behaviors changed:

- **Paths are package paths.** `getAssets()` returned `assets/<slug>/logo.svg`, relative to the package's `dist/` folder; `getAssetPath()` returns `soaring-symbols/assets/<slug>/logo.svg`, which `require.resolve`, `import.meta.resolve` and bundlers resolve directly.
- **No path for a missing file.** `getAssets()` always set `color`, even for an asset with only a `-mono.svg`; `getAssetPath()` returns `undefined`.

### Example: reading every logo

Before:

```js
import { listAirlines, getAssetContent } from 'soaring-symbols'

for (const airline of listAirlines()) {
    const svg = getAssetContent(airline.slug)?.logo?.color
    if (svg) save(airline.slug, svg)
}
```

After:

```js
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { listAirlines, getAssetPath } from 'soaring-symbols'

const require = createRequire(import.meta.url)

for (const airline of listAirlines()) {
    const path = getAssetPath(airline, 'logo')
    if (path) save(airline.slug, readFileSync(require.resolve(path), 'utf8'))
}
```
