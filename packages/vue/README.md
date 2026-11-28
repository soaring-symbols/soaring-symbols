# @soaring-symbols/vue

Vue component for [Soaring Symbols](https://github.com/soaring-symbols/soaring-symbols): an airline's logo, icon or tail by IATA or ICAO code, slug or name.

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
  <AirlineLogo airline="vietnam-airlines" type="logo" variant="auto" :size="64" />
  <!-- On a site with its own theme switch; in Nuxt,
       isDark = useColorMode().value === 'dark' -->
  <AirlineLogo airline="VN" :dark="isDark" />
  <AirlineLogo airline="ZZ">
    <template #fallback><span>ZZ</span></template>
  </AirlineLogo>
</template>
```

`AirlineLogo` renders an `<img>` linking the SVG on jsDelivr, pinned to that `soaring-symbols` release, so your bundle gets the catalog (about 15 kB gzipped) but none of the marks. It renders on the server as it does in the browser.

| Prop                      | Default        | Description                                                                                                                                                                                                                                                                                                                                                                       |
| :------------------------ | :------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `airline`                 | (required)     | An `Airline` from `soaring-symbols`, or anything `getAirline()` finds: IATA or ICAO code, slug, name, alias or former name.                                                                                                                                                                                                                                                       |
| `type`                    | `'icon'`       | `'icon'`, `'logo'`, `'logo-stacked'` or `'tail'`.                                                                                                                                                                                                                                                                                                                                 |
| `variant`                 | `'color'`      | `'color'`, `'mono'`, `'dark'` (for dark backgrounds) or `'auto'`: the color file in a `<picture>` that switches to the dark one under `prefers-color-scheme: dark`.                                                                                                                                                                                                               |
| `dark`                    | `false`        | The page is dark, as its own theme switch says: the file for dark backgrounds when there is one, else the one `variant` names. Use it on a site with a theme switch, which `variant: 'auto'` (the reader's system setting) doesn't follow.                                                                                                                                        |
| `lightClass`, `darkClass` |                | Render both files, the color one with `lightClass` and the one for dark backgrounds with `darkClass`, for the page's CSS to show one (`dark:hidden` and `hidden dark:block` in Tailwind). Use them where the page is rendered on the server and the theme is only known in the browser (a theme switch set to follow the system), since `dark` would hydrate with the wrong file. |
| `since`                   |                | Year an older mark from the airline's `history` was introduced, to show that one.                                                                                                                                                                                                                                                                                                 |
| `baseUrl`                 | jsDelivr       | URL of a copy of `soaring-symbols`' `dist/` folder, to serve the files yourself.                                                                                                                                                                                                                                                                                                  |
| `size`                    | `24`           | Width and height: a number of pixels, for the `width` and `height` attributes, or any CSS length (`'4rem'`), for the style.                                                                                                                                                                                                                                                       |
| `alt`                     | airline's name | The image's alt text; the name on the mark for an older one.                                                                                                                                                                                                                                                                                                                      |

The `fallback` slot is rendered when the airline or the file does not exist; nothing by default. Any other attribute goes to the `<img>`.

For everything else (listing airlines, alliances, the data model), use [`soaring-symbols`](https://github.com/soaring-symbols/soaring-symbols/blob/main/API.md) itself, which this package installs.

## License

MIT for the code. The marks are trademarks of their owners; see the [disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md).
