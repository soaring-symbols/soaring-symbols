import type { Component, Snippet } from 'svelte'
import type { HTMLImgAttributes } from 'svelte/elements'
import type { Airline, AssetType } from 'soaring-symbols'

/**
 * `color` (the default), `mono`, `dark` (for dark backgrounds), or `auto`:
 * the color file, switching to the dark one under
 * `prefers-color-scheme: dark` when the airline has one.
 */
export type AirlineLogoVariant = 'color' | 'mono' | 'dark' | 'auto'

export interface AirlineLogoProps extends Omit<
    HTMLImgAttributes,
    'src' | 'srcset' | 'width' | 'height' | 'alt'
> {
    /** An `Airline`, or any `getAirline()` query: IATA or ICAO code, slug or name. */
    airline: Airline | string
    /** Defaults to `'icon'`. */
    type?: AssetType
    variant?: AirlineLogoVariant
    /**
     * The page is dark, as its own theme switch says: show the file for dark
     * backgrounds when there is one, else the one `variant` names. Unlike
     * `variant: 'dark'`, which renders the fallback when there is none. Only
     * where the server knows the theme; else use `lightClass` and `darkClass`.
     */
    dark?: boolean
    /**
     * Class of the color (or mono) image. With it or `darkClass`, the
     * component renders both files and the page's CSS shows one, e.g.
     * `dark:hidden` in Tailwind: the way to follow a theme switch on a page
     * rendered on the server, where `dark` can't know the theme.
     */
    lightClass?: string
    /** Class of the image for dark backgrounds, e.g. `hidden dark:block`. */
    darkClass?: string
    /** The older mark introduced that year, from the airline's `history`. */
    since?: number
    /** URL of a copy of soaring-symbols' `dist/` folder; defaults to jsDelivr. */
    baseUrl?: string
    /**
     * Width and height: pixels (the `width` and `height` attributes) or any
     * CSS length (the style's); defaults to 24.
     */
    size?: number | string
    /** Defaults to the airline's name. */
    alt?: string
    /** Rendered when the airline or the file doesn't exist. */
    fallback?: Snippet
}

export declare const AirlineLogo: Component<AirlineLogoProps>
