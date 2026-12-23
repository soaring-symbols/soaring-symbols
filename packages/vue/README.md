# @soaring-symbols/vue

Vue components for [Soaring Symbols](https://github.com/soaring-symbols/soaring-symbols): an airline's logo, icon or tail by IATA or ICAO code, slug or name, and an alliance's mark.

```sh
npm install @soaring-symbols/vue
```

It needs Vue 3.3 or later. Each release carries the version of the `soaring-symbols` release it came with and takes any later patch of it (`~1.0.0` for 1.0.0), so it shares the copy your app installs. The marks always match that copy's catalog, since their links name its version. A minor release can remove an airline or a mark ([Versioning](https://github.com/soaring-symbols/soaring-symbols/blob/main/API.md#versioning)): keep this package on a `~` range to get patches only.

## Usage

```vue
<script setup>
import { AirlineLogo } from '@soaring-symbols/vue'
</script>

<template>
  <AirlineLogo airline="VN" />
  <AirlineLogo airline="vietnam-airlines" type="logo" variant="dark" :size="64" />
  <AirlineLogo airline="ZZ">
    <template #fallback><span>ZZ</span></template>
  </AirlineLogo>
</template>
```

`AirlineLogo` renders an `<img>` linking the SVG on jsDelivr, pinned to that `soaring-symbols` release, so your bundle gets the catalog (about 15 kB gzipped) but none of the marks. It renders on the server as it does in the browser.

| Prop | Default | Description |
| :--- | :--- | :--- |
| `airline` | (required) | An `Airline` from `soaring-symbols`, or anything `getAirline()` finds: IATA or ICAO code, slug, name, alias or former name. |
| `type` | `'icon'` | `'icon'`, `'logo'`, `'logo-stacked'` or `'tail'`. |
| `variant` | `'color'` | Which file: `'color'`, `'mono'` (one color) or `'dark'` (the version for dark backgrounds, else the color file where a mark has none). Pick the one that suits the background behind the mark (see below). |
| `since` | | Year an older mark from the airline's `history` was introduced, to show that one. |
| `tail` | | With `type` `tail`, the slug of one of the airline's other tails, from its `tails` (`dots`), to show that one instead of its usual tail. `AirlineLogo` only. |
| `size` | `24` | Width and height: a number of pixels, for the `width` and `height` attributes, or any CSS length (`'4rem'`), for the style. |
| `color` | | With `variant="mono"` only: any CSS color to paint the mark in, `currentColor` for the text's (see below). Other variants ignore it. |
| `baseUrl` | | Where the files are, instead of jsDelivr: the folder holding `airlines/` and `alliances/` (see below). |

The `fallback` slot is rendered when the airline or that file does not exist; nothing by default. Any other attribute goes to the `<img>`, `alt` included, which is the airline's name unless you give one (the name on the mark, for an older one): pass `alt=""` where the name is already written next to the mark.

To load the files from elsewhere, give a `baseUrl` (see [Your own files](#your-own-files)).

## Other tails

An airline that flies several tail designs at once keeps its usual one as its tail and lists the others in `tails` ([Other tails](https://github.com/soaring-symbols/soaring-symbols/blob/main/API.md#other-tails)), each with a `name` and a `slug`. `type="tail"` shows the usual one; add `tail` with a slug to show that one instead. `variant` and `color` work as for any mark.

```vue
<script setup>
import { getAirline } from 'soaring-symbols'
import { AirlineLogo } from '@soaring-symbols/vue'

const airline = getAirline('B6')
</script>

<template>
  <AirlineLogo airline="B6" type="tail" />
  <AirlineLogo airline="B6" type="tail" tail="dots" />
  <AirlineLogo airline="B6" type="tail" tail="dots" variant="mono" color="currentColor" />

  <!-- Every tail it flies: the usual one, then each other one, named -->
  <ul>
    <li><AirlineLogo :airline="airline" type="tail" :size="48" /> Tail</li>
    <li v-for="tail in airline.tails ?? []" :key="tail.slug">
      <AirlineLogo :airline="airline" type="tail" :tail="tail.slug" :size="48" alt="" /> {{ tail.name }}
    </li>
  </ul>
</template>
```

A slug the airline doesn't have renders the fallback; `tail` with another `type`, or with `since`, throws a `TypeError`. JetBlue Airways (`B6`) stands in for an airline with other tails here: none is in the collection yet.

## Alliances

`AllianceLogo` renders an alliance's mark the same way, with the same props, except that `alliance` (its name, as in "Star Alliance", its slug or an `Alliance` object) takes the place of `airline` and `type` is `'icon'` (the default) or `'logo'`.

```vue
<AllianceLogo alliance="SkyTeam" />
<AllianceLogo alliance="star-alliance" :size="32" />
```

## Several marks

Each component renders one mark, so a page with several puts them side by side. Some places that need more than one:

- **A connecting itinerary**, one mark for each leg's airline (HAN–CDG on Vietnam Airlines, then CDG–JFK on Air France).
- **A codeshare**, the airline selling the flight and the one operating it ("VN 1234 operated by Pacific Airlines").
- **An airline and its alliance**, the alliance's icon next to the airline's.

```vue
<script setup>
import { AirlineLogo, AllianceLogo } from '@soaring-symbols/vue'

const legs = [
  { from: 'HAN', to: 'CDG', airline: 'VN' },
  { from: 'CDG', to: 'JFK', airline: 'AF' },
]
</script>

<template>
  <ol>
    <li v-for="leg in legs" :key="leg.from" class="row">
      <AirlineLogo :airline="leg.airline" /> {{ leg.from }}–{{ leg.to }}
    </li>
  </ol>

  <p class="row">
    <AirlineLogo airline="VN" /> VN 1234, operated by
    <AirlineLogo airline="BL" alt="" /> Pacific Airlines
  </p>

  <p class="row">
    <AirlineLogo airline="VN" :size="32" />
    <AllianceLogo alliance="SkyTeam" :size="32" />
  </p>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 12px;
}
</style>
```

The components show each file as it is drawn: they add no background, crop nothing, recolor only a mono mark you give a `color` and never put one mark on another, so how marks sit together is up to your page. Airlines' brand guidelines often ask for clear space around a mark and a minimum size, and rule out overlapping it with another mark, cropping it (a `border-radius` on the `<img>` crops it too), or putting it on a background of your own. Keep marks apart, as above, and check the guidelines of the airlines you show; see the [disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md).

For everything else (listing airlines, alliances, the data model), use [`soaring-symbols`](https://github.com/soaring-symbols/soaring-symbols/blob/main/API.md) itself, which this package installs.

## Choosing the file

The component shows the file you pick and never swaps it for another: which one suits a mark depends on the background right behind it, which only your page knows. Airlines' brand guidelines usually ask for:

- the color mark on a light background (`variant="color"`, the default);
- their version for dark backgrounds on a dark one (`variant="dark"`), in white or with some colors changed, as each airline's guidelines show it;
- one color on a photo, a brand-colored panel or a one-color interface (`variant="mono"`).

Most marks have a dark file; where one has none, `variant="dark"` shows its color file, so check `assets.icon.dark` (from `getAirline()` in `soaring-symbols`) if you'd rather show something else there. A missing `mono` file renders `fallback`.

On a page with a theme switch, render the two files and let your CSS show one, here with Tailwind's dark variant:

```vue
<AirlineLogo airline="VN" class="dark:hidden" />
<AirlineLogo airline="VN" variant="dark" class="hidden dark:block" />
```

## One color of your own

A mono mark takes any `color`, like an icon font: `currentColor` paints it in the text's color, so it follows a link's hover or a theme without a second file.

```vue
<AirlineLogo airline="VN" variant="mono" color="currentColor" />
```

The component then renders a `<span role="img">` masked by the mono file instead of the `<img>`, named by `aria-label` (your `alt`, or hidden for `alt=""`) and sized only by `size` or your style. Only mono marks take a color: the mask keeps a mark's shape, not its colors, and a mark without a mono file renders `fallback`. Airlines' guidelines usually allow one color only in black, white or their own color, so check them before using another.

## Your own files

The files come from jsDelivr unless you give a `baseUrl`: the folder that holds `airlines/` and `alliances/`, as the package's `dist/` does. Use it to serve them yourself (a Content Security Policy that allows only your own images, no requests to a third party, an app without internet access) or to load them from another CDN.

```vue
<script setup>
import { AirlineLogo } from '@soaring-symbols/vue'
</script>

<template>
  <!-- /marks/airlines/vietnam-airlines/icon.svg -->
  <AirlineLogo airline="VN" base-url="/marks" />
  <!-- https://unpkg.com/soaring-symbols@0.6/dist/airlines/vietnam-airlines/icon.svg -->
  <AirlineLogo airline="VN" base-url="https://unpkg.com/soaring-symbols@0.6/dist" />
</template>
```

Everything else works as before: `variant="dark"` still shows the color file where a mark has none, `color` masks the file from there, and a missing file renders `fallback`. `''` links the files from your site's root (`/airlines/…`), and a trailing `/` is dropped.

On another CDN, name the release line you installed, as above: it always serves that line's latest patch, so it never lags behind your catalog. Change it when you move to the next minor release; without a version, the CDN serves the latest release, which may not match your catalog.

### Serving the files yourself

Copy `airlines/` and `alliances/` from the installed package into the folder your app serves as is, before each build, so they always match its catalog:

```json
{
  "scripts": {
    "prebuild": "node -e \"for (const d of ['airlines', 'alliances']) require('fs').cpSync('node_modules/soaring-symbols/dist/' + d, 'public/marks/' + d, { recursive: true })\""
  }
}
```

Run it before your dev server too, and add `public/marks/` to `.gitignore`. Vite projects can use `vite-plugin-static-copy` instead.

Nuxt needs no copy: `nitro.publicAssets` serves the folders straight from the installed package, in development and in the build, here under `/marks` for `base-url="/marks"`:

```ts
// nuxt.config.ts
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

const dist = resolve(
  dirname(createRequire(import.meta.url).resolve('soaring-symbols/package.json')),
  'dist',
)

export default defineNuxtConfig({
  nitro: {
    publicAssets: [
      { baseURL: '/marks/airlines', dir: resolve(dist, 'airlines') },
      { baseURL: '/marks/alliances', dir: resolve(dist, 'alliances') },
    ],
  },
})
```

### One `baseUrl` for every mark

The package has no app-wide setting: wrap the component in one of your own and use that instead (likewise for `AllianceLogo`).

```vue
<!-- Mark.vue -->
<script setup>
import { AirlineLogo } from '@soaring-symbols/vue'

defineOptions({ inheritAttrs: false })
</script>

<template>
  <AirlineLogo base-url="/marks" v-bind="$attrs">
    <template #fallback><slot name="fallback" /></template>
  </AirlineLogo>
</template>
```

```vue
<Mark airline="VN" variant="dark" :size="32" />
```

## Beyond the components

The components show a mark on a web page. Where you need the file itself, a PNG, or the data behind it, [soaringsymbols.org](https://soaringsymbols.org) serves the same marks, open to any site and with no key needed:

- **Images**: `https://soaringsymbols.org/api/airlines/<code>/<file>`, such as [`/api/airlines/VN/icon.png`](https://soaringsymbols.org/api/airlines/VN/icon.png), where file is `icon`, `logo`, `logo-stacked` or `tail`, with `-mono` or `-dark`, as `.svg` or `.png`, in any size (`?size=`) and, for a mono mark, any color (`?color=`). Alliances at `/api/alliances/<slug>/<file>`.
- **Wallet passes**: `?preset=` gives the PNG logos Apple Wallet and Google Wallet ask for, neither of which takes SVG. `apple-wallet`, `apple-wallet@2x` and `apple-wallet@3x` are a pass's `logo.png`, `logo@2x.png` and `logo@3x.png`, cropped to the drawing within 160 × 50 points; `google-wallet` is a pass's 660 px logo, clear of the circle Google cuts it to, best with an `icon`. Fetch them once, when you build the pass: [`/api/airlines/LH/logo-mono.png?color=ffffff&preset=apple-wallet@2x`](https://soaringsymbols.org/api/airlines/LH/logo-mono.png?color=ffffff&preset=apple-wallet@2x).
- **Data**: [`/api/airlines/VN`](https://soaringsymbols.org/api/airlines/VN) for an airline's entry and links to its marks, [`/api/airlines?code=SL`](https://soaringsymbols.org/api/airlines?code=SL) for every airline holding a code, [`/api/alliances`](https://soaringsymbols.org/api/alliances) for alliances.
- **AI assistants**: the MCP server at `https://soaringsymbols.org/mcp` (Streamable HTTP) lets an assistant search airlines and fetch a mark as SVG source or PNG, for instance to write a component like the ones above for you. In Claude Code: `claude mcp add --transport http soaring-symbols https://soaringsymbols.org/mcp`.

The [image API docs](https://soaringsymbols.org/docs/api) list every parameter, with recipes for both wallets, and the [MCP docs](https://soaringsymbols.org/docs/mcp) cover each tool and the setup in other clients.

## License

MIT for the code. The marks are trademarks of their owners; see the [disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md).
