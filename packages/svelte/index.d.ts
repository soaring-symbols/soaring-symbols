import type { Component, Snippet } from 'svelte'
import type { HTMLImgAttributes } from 'svelte/elements'
import type {
    Airline,
    Alliance,
    AllianceAssetType,
    AssetType,
} from 'soaring-symbols'

/**
 * Which file to show: `color` (the default), `mono` (one color) or `dark`
 * (the version for dark backgrounds, else the color file where a mark has
 * none). Pick the one that suits the background behind the mark.
 */
export type MarkVariant = 'color' | 'mono' | 'dark'

/** The props AirlineLogo and AllianceLogo share; `T` is the asset type. */
export interface MarkProps<T extends string> extends Omit<
    HTMLImgAttributes,
    'src' | 'srcset' | 'width' | 'height'
> {
    /** Defaults to `'icon'`. */
    type?: T
    variant?: MarkVariant
    /** The older mark introduced that year, from the `history`. */
    since?: number
    /**
     * Width and height: pixels (the `width` and `height` attributes) or any
     * CSS length (the style's); defaults to 24.
     */
    size?: number | string
    /**
     * With `variant="mono"` only: paints the mark in this CSS color
     * (`currentColor` for the text's), rendering a `<span>` masked by the
     * file instead of the `<img>`, so `<img>`-only attributes such as
     * `loading` or `onload` do nothing there. Other variants ignore it.
     */
    color?: string
    /**
     * Where the files are, instead of jsDelivr: the folder holding
     * `airlines/` and `alliances/`, like the package's `dist/` (`'/marks'`,
     * or `https://unpkg.com/soaring-symbols@<version>/dist`). `''` links
     * them from the site's root.
     */
    baseUrl?: string
    /** Rendered when the airline (or alliance) or that file doesn't exist. */
    fallback?: Snippet
}

export interface AirlineLogoProps extends MarkProps<AssetType> {
    /** An `Airline`, or any `getAirline()` query: IATA or ICAO code, slug or name. */
    airline: Airline | string
    /**
     * With `type="tail"` only: the slug of one of the airline's other tails,
     * from its `tails` (`'dots'`), instead of its usual one. Not with `since`.
     */
    tail?: string
}

export interface AllianceLogoProps extends MarkProps<AllianceAssetType> {
    /** An `Alliance`, or its name ("Star Alliance") or slug. */
    alliance: Alliance | string
}

export declare const AirlineLogo: Component<AirlineLogoProps>
export declare const AllianceLogo: Component<AllianceLogoProps>
