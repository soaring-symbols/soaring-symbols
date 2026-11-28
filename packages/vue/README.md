# @soaring-symbols/vue

Vue components for [Soaring Symbols](https://github.com/soaring-symbols/soaring-symbols): an airline's logo, icon or tail by IATA or ICAO code, slug or name, and an alliance's mark.

```sh
npm install @soaring-symbols/vue
```

It needs Vue 3.3 or later. Each release carries the version of the `soaring-symbols` release it came with and takes any later patch of it (`~0.6.2` for 0.6.2), so it shares the copy your app installs. The marks always match that copy's catalog, since their links name its version.

## Usage

```vue
<script setup>
import { AirlineLogo } from '@soaring-symbols/vue'
</script>

<template>
  <AirlineLogo airline="VN" />
  <AirlineLogo airline="vietnam-airlines" type="logo" theme="system" :size="64" />
  <!-- On a site with its own theme switch, such as Tailwind's dark class -->
  <AirlineLogo airline="VN" theme="class" />
  <AirlineLogo airline="ZZ">
    <template #fallback><span>ZZ</span></template>
  </AirlineLogo>
</template>
```

`AirlineLogo` renders an `<img>` linking the SVG on jsDelivr, pinned to that `soaring-symbols` release, so your bundle gets the catalog (about 15 kB gzipped) but none of the marks. It renders on the server as it does in the browser.

| Prop      | Default    | Description                                                                                                                                                                                                                                                                                                                                                                                                               |
| :-------- | :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `airline` | (required) | An `Airline` from `soaring-symbols`, or anything `getAirline()` finds: IATA or ICAO code, slug, name, alias or former name.                                                                                                                                                                                                                                                                                               |
| `type`    | `'icon'`   | `'icon'`, `'logo'`, `'logo-stacked'` or `'tail'`.                                                                                                                                                                                                                                                                                                                                                                         |
| `variant` | `'color'`  | `'color'` or `'mono'`.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `theme`   | `'light'`  | How dark backgrounds are handled: `'light'` shows the file `variant` names; `'dark'` the file for dark backgrounds when there is one, else that file; `'system'` a `<picture>` that switches to it under `prefers-color-scheme: dark`; `'class'` both files, for your CSS to show one (see below). A site with its own theme switch takes `'class'`: it works with server rendering, where `'dark'` can't know the theme. |
| `since`   |            | Year an older mark from the airline's `history` was introduced, to show that one.                                                                                                                                                                                                                                                                                                                                         |
| `size`    | `24`       | Width and height: a number of pixels, for the `width` and `height` attributes, or any CSS length (`'4rem'`), for the style.                                                                                                                                                                                                                                                                                               |

The `fallback` slot is rendered when the airline or the file does not exist; nothing by default. Any other attribute goes to the `<img>`, `alt` included, which is the airline's name unless you give one (the name on the mark, for an older one): pass `alt=""` where the name is already written next to the mark.

To serve the files yourself instead of from jsDelivr, render an `<img>` with `getAssetUrl(airline, type, { baseUrl })` from `soaring-symbols`.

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

The components show each file as it is drawn: they add no background, crop or recolor nothing and never put one mark on another, so how marks sit together is up to your page. Airlines' brand guidelines often ask for clear space around a mark and a minimum size, and rule out overlapping it with another mark, cropping it (a `border-radius` on the `<img>` crops it too), or putting it on a background of your own. Keep marks apart, as above, and check the guidelines of the airlines you show; see the [disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md).

On a page with a theme switch, give each component `theme="class"`. It renders both files, marked `data-theme="light"` and `data-theme="dark"`, with Tailwind's `dark:hidden` and `hidden dark:block`, so a site on Tailwind's dark variant needs nothing more. Other sites show one with a rule of their own, `.dark` being whatever the theme switch sets:

```css
img[data-theme="dark"] { display: none }
.dark img[data-theme="light"] { display: none }
.dark img[data-theme="dark"] { display: revert }
```

For everything else (listing airlines, alliances, the data model), use [`soaring-symbols`](https://github.com/soaring-symbols/soaring-symbols/blob/main/API.md) itself, which this package installs.

## License

MIT for the code. The marks are trademarks of their owners; see the [disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md).
