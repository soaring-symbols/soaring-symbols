# Soaring Symbols

![Soaring Symbols: airline logos, icons and tails in SVG, installed with npm install soaring-symbols, with apps and plugins for the tools you use](https://raw.githubusercontent.com/soaring-symbols/soaring-symbols/main/docs/banner.png)

A curated collection of 1,300+ SVG logos, icons and tail designs from 250+ airlines, for travelers, aviation enthusiasts and designers.

> [!IMPORTANT]
> "Soaring Symbols" provides airline logos/icons in SVG for informational and reference purposes only. We do not claim ownership of any trademarks or copyrighted materials. The logos remain the intellectual property of their respective airlines, are not covered by this project's license, and may need their owner's permission to use: read the [Disclaimer](DISCLAIMER.md) first.

## Features

- Airline logos, icons and tail designs as SVG, drawn to one set of rules ([CONTRIBUTING.md](CONTRIBUTING.md)), with a stacked logo beside the horizontal one where the airline has its own, a monochrome version in `currentColor` for every single-color mark and many multi-color ones, and a dark-background version wherever one can be made.
- A catalog of every airline with its IATA and ICAO codes, callsign, country, hubs, alliance, founding year, brand color, shorter names (SWISS, THAI) and whether it flies only cargo, plus a small JS API to look airlines up by code, slug or name ([API.md](API.md)).
- Earlier logos, by the year each came in, in `airlines/<slug>/history/<year>/` ([Older marks](CONTRIBUTING.md#older-marks-logo-history)).
- Other tail designs an airline flies beside its usual one, by name, in `airlines/<slug>/tails/<tail slug>/` ([Other Tails](CONTRIBUTING.md#other-tails)).
- Renames and mergers: an old name or slug still finds the airline and its files, and a merged airline points to its `successor` ([Renames and mergers](CONTRIBUTING.md#renames-and-mergers)).
- Alliance marks, starting with the oneworld, SkyTeam and Star Alliance icons, in `alliances/<slug>/` ([Alliance marks](CONTRIBUTING.md#alliance-marks)).
- Hub coordinates in `airports.json`, for maps.
- The SVG validator and fixer behind the website's validate page, for any browser app (`soaring-symbols/svg-validator`, `soaring-symbols/svg-fixer`).

## Website

Browse the collection, download any airline's or alliance's marks from its page, and check new SVGs against the contribution guidelines at <https://soaringsymbols.org>. The site's source is in [soaring-symbols/website](https://github.com/soaring-symbols/website).

The site also serves a JSON and image API, no key needed: [`/api/airlines/VN`](https://soaringsymbols.org/api/airlines/VN) for an airline's data and links to its marks, [`/api/airlines/VN/icon.png`](https://soaringsymbols.org/api/airlines/VN/icon.png) for a mark as SVG, or PNG for apps that can't render SVG, with monochrome marks in any color and `?viewbox=auto` to crop a mark to its drawing, [`/api/airlines?code=SL`](https://soaringsymbols.org/api/airlines?code=SL) for every airline holding a code, and alliances at [`/api/alliances`](https://soaringsymbols.org/api/alliances) and [`/api/alliances/skyteam/icon.png`](https://soaringsymbols.org/api/alliances/skyteam/icon.png). The [API docs](https://soaringsymbols.org/docs/api) list every parameter.

For digital wallet passes, which take PNG only, `?preset=` gives the logos they ask for: `apple-wallet`, `apple-wallet@2x` and `apple-wallet@3x` for an Apple Wallet pass's `logo.png`, `logo@2x.png` and `logo@3x.png`, cropped to the drawing within 160 × 50 points, and `google-wallet` for a Google Wallet pass's 660 px logo, clear of the circle Google cuts it to ([`/api/airlines/LH/logo-mono.png?color=ffffff&preset=apple-wallet@2x`](https://soaringsymbols.org/api/airlines/LH/logo-mono.png?color=ffffff&preset=apple-wallet@2x)). The API docs have a recipe for each wallet.

AI assistants can use the collection through the MCP server at `https://soaringsymbols.org/mcp` (Streamable HTTP, no key needed): its tools search airlines, return an airline's or alliance's entry, and fetch a mark as SVG source or PNG. In Claude Code, `claude mcp add --transport http soaring-symbols https://soaringsymbols.org/mcp`; the [MCP docs](https://soaringsymbols.org/docs/mcp) cover each tool and the setup in other clients. The [MCP Registry](https://registry.modelcontextprotocol.io/?q=org.soaringsymbols%2Fmcp) lists it as `org.soaringsymbols/mcp`.

## Roadmap

The one roadmap for the collection and every integration around it, including those in other repositories (the website's API and the apps and plugins under [Ecosystem](#ecosystem)). What exists is under [Features](#features), [Website](#website) and [Ecosystem](#ecosystem); plans for the website itself are in the [website's README](https://github.com/soaring-symbols/website#roadmap).

- [ ] Automatic patch releases, so a merged airline reaches npm, the CDNs, the website and the apps without a manual release
- [ ] Flutter package on pub.dev, with an `AirlineLogo` widget that finds an airline by slug or code and loads its mark from jsDelivr, pinned to a release line, rather than bundling marks that go stale (see Swift and Android under [Not planned](#not-planned))

### Not planned

- Iconify icon set: Iconify declined the collection, as airline logos are too niche for its users ([iconify/icon-sets#223](https://github.com/iconify/icon-sets/issues/223)). A self-published Iconify JSON would miss what makes Iconify useful (its API, search and auto-installed `@iconify-json` packages), so use the SVGs from npm or a CDN.
- Swift and Android packages: bundled marks go stale until the app ships an update, and Android needs every SVG converted to a VectorDrawable. Native apps can load the marks by URL instead, from jsDelivr, unpkg or the image endpoint. We'll reconsider if someone asks.

## Installation

```bash
# Using npm
npm install soaring-symbols

# Using yarn
yarn add soaring-symbols

# Using pnpm
pnpm add soaring-symbols

# Using bun
bun add soaring-symbols
```

## Ecosystem

The [ecosystem page](https://soaringsymbols.org/ecosystem) explains how to use each of them, in the same three groups, with snippets and setup steps: the launchers besides Raycast that run its extension, the draw.io libraries opened in one click, the Home Assistant card's templates.

### In your code

Components, the JSON and image API, and CDNs.

| Tool / Integration | Author |
| :--- | :--- |
| [npm package](https://www.npmjs.com/package/soaring-symbols) <img src="https://cdn.simpleicons.org/npm/000/CB3837" alt="npm" align=left width=24 height=24 /> | [anhthang] |
| [React package](https://www.npmjs.com/package/@soaring-symbols/react) <img src="https://cdn.simpleicons.org/react/000/61DAFB" alt="React" align=left width=24 height=24 /> | [anhthang] |
| [Vue package](https://www.npmjs.com/package/@soaring-symbols/vue) <img src="https://cdn.simpleicons.org/vuedotjs/000/4FC08D" alt="Vue" align=left width=24 height=24 /> | [anhthang] |
| [Svelte package](https://www.npmjs.com/package/@soaring-symbols/svelte) <img src="https://cdn.simpleicons.org/svelte/000/FF3E00" alt="Svelte" align=left width=24 height=24 /> | [anhthang] |
| [JSON API](https://soaringsymbols.org/ecosystem#json-api) <img src="https://cdn.simpleicons.org/json/000/000000" alt="JSON" align=left width=24 height=24 /> | [anhthang] |
| [Image API](https://soaringsymbols.org/ecosystem#image-api) <img src="https://cdn.simpleicons.org/svg/000/FFB13B" alt="SVG" align=left width=24 height=24 /> | [anhthang] |
| [jsDelivr CDN](https://www.jsdelivr.com/package/npm/soaring-symbols) <img src="https://cdn.simpleicons.org/jsdelivr/000/E84D3D" alt="jsDelivr" align=left width=24 height=24 /> | [jsDelivr](https://www.jsdelivr.com) |
| [unpkg CDN](https://app.unpkg.com/soaring-symbols) <img src="https://cdn.simpleicons.org/unpkg/000/000000" alt="unpkg" align=left width=24 height=24 /> | [unpkg](https://unpkg.com) |

#### CDN

Link any mark from the npm package through jsDelivr or unpkg, with nothing to install. `<slug>` is the airline's name in lowercase with hyphens (e.g. `vietnam-airlines`; every airline's page on [soaringsymbols.org](https://soaringsymbols.org) shows it); swap `logo` for `icon` or `tail` for the other marks, or `logo-stacked` for the vertical lockup of an airline that has one.

```text
https://cdn.jsdelivr.net/npm/soaring-symbols/dist/airlines/<slug>/logo.svg
https://unpkg.com/soaring-symbols/dist/airlines/<slug>/logo.svg
```

Alliance marks sit beside them under `alliances/`, with an icon and, for some, a logo:

```text
https://cdn.jsdelivr.net/npm/soaring-symbols/dist/alliances/skyteam/icon.svg
```

> [!NOTE]
> Until 0.6, airline marks were in `dist/assets/`: links to an earlier release keep that path, and [Changes in 0.6](UPGRADING.md#changes-in-06) says what to update.

Both serve any release: add a release line (`soaring-symbols@0.6`) for new airlines and fixes with nothing removed, or an exact release (`soaring-symbols@0.4.0`) to freeze the files ([Versioning](API.md#versioning)). jsDelivr caches a release line for up to 12 hours, so each release purges the files it changed there; unpkg redirects a release line to the exact release and caches that redirect only a few minutes.

### In your designs

Plugins for design, whiteboard and diagram tools.

| Tool / Integration | Author |
| :--- | :--- |
| [draw.io libraries](packages/drawio) <img src="https://cdn.simpleicons.org/diagramsdotnet/000/F08705" alt="draw.io" align=left width=24 height=24 /> | [anhthang] |
| [Figma plugin](https://www.figma.com/community/plugin/1701522206126108009) <img src="https://cdn.simpleicons.org/figma/000/F24E1E" alt="Figma" align=left width=24 height=24 /> | [anhthang] |
| [Framer plugin](https://www.framer.com/marketplace/plugins/soaring-symbols/) <img src="https://cdn.simpleicons.org/framer/000/0055FF" alt="Framer" align=left width=24 height=24 /> | [anhthang] |
| [Miro app](https://github.com/soaring-symbols/miro#install) <img src="https://cdn.simpleicons.org/miro/000/FFD02F" alt="Miro" align=left width=24 height=24 /> | [anhthang] |
| [Penpot plugin](https://github.com/soaring-symbols/penpot#install) <img src="https://cdn.simpleicons.org/penpot/000/fff" alt="Penpot" align=left width=24 height=24 /> | [anhthang] |
| [Sketch plugin](https://github.com/soaring-symbols/sketch#install) <img src="https://cdn.simpleicons.org/sketch/000/F7B500" alt="Sketch" align=left width=24 height=24 /> | [anhthang] |
| [Webflow app](https://github.com/soaring-symbols/webflow#add-it-to-your-workspace) <img src="https://cdn.simpleicons.org/webflow/000/146EF5" alt="Webflow" align=left width=24 height=24 /> | [anhthang] |

### In your assistants

The MCP server, Raycast and more.

| Tool / Integration | Author |
| :--- | :--- |
| [MCP server](https://soaringsymbols.org/ecosystem#mcp) <img src="https://cdn.simpleicons.org/modelcontextprotocol/000/fff" alt="MCP" align=left width=24 height=24 /> | [anhthang] |
| [Raycast extension](https://www.raycast.com/anhthang/soaring-symbols) <img src="https://cdn.simpleicons.org/raycast/000/FF6363" alt="Raycast" align=left width=24 height=24 /> | [anhthang] |
| [Home Assistant](https://github.com/Springvar/home-assistant-flightradar24-card) <img src="https://cdn.simpleicons.org/homeassistant/000/18BCF2" alt="Home Assistant" align=left width=24 height=24 /> | [Springvar](https://github.com/Springvar) |

## Usage

```js
import { listAirlines, getAirline, getAssetPath } from 'soaring-symbols'

// Every airline, sorted by name
const all = listAirlines()

// One airline, by IATA code, ICAO code, slug or name
const vna = getAirline('VN')

/* output example
{
    "name": "Vietnam Airlines",
    "slug": "vietnam-airlines",
    "iata": "VN",
    "icao": "HVN",
    "callsign": "VIET NAM AIRLINES",
    "country": "VN",
    "flag_carrier": true,
    "business_model": "full-service",
    "website": "https://www.vietnamairlines.com",
    "alliance": "SkyTeam",
    "hubs": ["HAN", "SGN"],
    "founded": 1956,
    "branding": {
        "primary_color": "#d99e09",
        "tagline": "Reach Further",
        "guidelines": "https://web.archive.org/web/20210515192059/https://www.vietnamairlines.com/~/media/FilesDownload/AboutUs/Corporate-Identity/GSM-2017-Web1.pdf",
        "dark_color": ["icon"]
    },
    "assets": {
        "icon": { "color": true, "mono": true, "dark": true, "colors": ["#d99e09"] },
        "logo": { "color": true, "mono": true, "dark": true, "colors": ["#d99e09", "#005e80"] }
    }
}
*/

// Package path of an SVG, or undefined if the airline has no such file
getAssetPath('VN', 'logo') // 'soaring-symbols/airlines/vietnam-airlines/logo.svg'
getAssetPath('VN', 'logo', { mono: true }) // '.../logo-mono.svg'
getAssetPath('VN', 'logo', { dark: true }) // '.../logo-dark.svg', for dark backgrounds

// Read the markup in Node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const svg = readFileSync(
    fileURLToPath(import.meta.resolve(getAssetPath('VN', 'logo'))),
    'utf8',
)

// Alliances work the same way, by name or slug
import { getAlliance, getAllianceAssetPath } from 'soaring-symbols'

getAlliance(vna.alliance).slug // 'skyteam'
getAllianceAssetPath('SkyTeam', 'icon') // 'soaring-symbols/alliances/skyteam/icon.svg'
```

For every function and the data it returns, see the [API Reference](./API.md). Upgrading from `0.1.0-alpha.14` or earlier, which had `getAssets()` and `getAssetContent()`? See its [migration guide](./UPGRADING.md#migrating-from-the-old-api).

### Components

To show a mark in a React, Vue or Svelte app, the framework packages render it as an image from jsDelivr, pinned to the `soaring-symbols` release they install, so your bundle gets the catalog but none of the SVGs.

```bash
npm install @soaring-symbols/react # or @soaring-symbols/vue, @soaring-symbols/svelte
```

```jsx
import { AirlineLogo, AllianceLogo } from '@soaring-symbols/react'

<AirlineLogo airline="VN" />
<AirlineLogo airline="vietnam-airlines" type="logo" variant="dark" size={64} />
<AirlineLogo airline="VN" variant="mono" color="currentColor" />
<AllianceLogo alliance="SkyTeam" />
```

`airline` takes an IATA or ICAO code, slug, name, alias or former name. The props are `type` (`icon`, `logo`, `logo-stacked` or `tail`), `variant` (`color`, `mono` or `dark`), `size`, `color` (mono marks only), `since` (an older mark), `tail` (one of an airline's other tails) and `baseUrl` (files served from your own site or another CDN), with a `fallback` when the airline or file is missing. Each package's README covers them in full: [React](packages/react#readme), [Vue](packages/vue#readme), [Svelte](packages/svelte#readme).

## Contributing

Contributions are welcome!

Add new logos, improve existing ones or suggest features: see the [Contribution Guidelines](https://github.com/soaring-symbols/soaring-symbols/blob/main/CONTRIBUTING.md) for how.

Missing an airline, or seen one rebrand? [Request an airline](https://github.com/soaring-symbols/soaring-symbols/issues/new?template=new-airline.yml) or [report a rebrand](https://github.com/soaring-symbols/soaring-symbols/issues/new?template=rebrand.yml) with a link to its marks, and someone can add them.

## License

The source code and the catalog data (`airlines.json`, `alliances.json`, `airports.json`) are MIT licensed, see [LICENSE](./LICENSE). The logos, icons and tail designs are not: they belong to their airlines and alliances, and the [Disclaimer](./DISCLAIMER.md) explains what that means for using them and how an owner can ask for a mark's removal.

[anhthang]: https://github.com/anhthang
