import type { Component, Snippet } from 'svelte'
import type { HTMLImgAttributes } from 'svelte/elements'
import type {
    Airline,
    Alliance,
    AllianceAssetType,
    AssetType,
} from 'soaring-symbols'

/** `color` (the default) or `mono`: which file to show. */
export type MarkVariant = 'color' | 'mono'

/**
 * How dark backgrounds are handled: `light` (the default) shows the file
 * `variant` names; `dark`, for a page that is dark, the file for dark
 * backgrounds when there is one, else that file; `system` switches to it
 * under `prefers-color-scheme: dark`; `class` renders both files, for the
 * page's CSS to show one, which is how a site's own theme switch works with
 * server rendering: each has `data-theme="light"` or `"dark"` and Tailwind's
 * `dark:hidden` or `hidden dark:block`.
 */
export type MarkTheme = 'light' | 'dark' | 'system' | 'class'

/** The props AirlineLogo and AllianceLogo share; `T` is the asset type. */
export interface MarkProps<T extends string> extends Omit<
    HTMLImgAttributes,
    'src' | 'srcset' | 'width' | 'height'
> {
    /** Defaults to `'icon'`. */
    type?: T
    variant?: MarkVariant
    theme?: MarkTheme
    /** The older mark introduced that year, from the `history`. */
    since?: number
    /**
     * Width and height: pixels (the `width` and `height` attributes) or any
     * CSS length (the style's); defaults to 24.
     */
    size?: number | string
    /** Rendered when the airline (or alliance) or the file doesn't exist. */
    fallback?: Snippet
}

export interface AirlineLogoProps extends MarkProps<AssetType> {
    /** An `Airline`, or any `getAirline()` query: IATA or ICAO code, slug or name. */
    airline: Airline | string
}

export interface AllianceLogoProps extends MarkProps<AllianceAssetType> {
    /** An `Alliance`, or its name ("Star Alliance") or slug. */
    alliance: Alliance | string
}

export declare const AirlineLogo: Component<AirlineLogoProps>
export declare const AllianceLogo: Component<AllianceLogoProps>
