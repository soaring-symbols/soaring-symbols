import type { DefineComponent } from 'vue'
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
export interface MarkProps<T extends string> {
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
     * `loading` or `@load` do nothing there. Other variants ignore it.
     */
    color?: string
    /**
     * Where the files are, instead of jsDelivr: the folder holding
     * `airlines/` and `alliances/`, like the package's `dist/` (`'/marks'`,
     * or `https://unpkg.com/soaring-symbols@<version>/dist`). `''` links
     * them from the site's root.
     */
    baseUrl?: string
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

/** Its `fallback` slot is rendered when the airline or the file doesn't exist. */
export declare const AirlineLogo: DefineComponent<AirlineLogoProps>
/** Its `fallback` slot is rendered when the alliance or the file doesn't exist. */
export declare const AllianceLogo: DefineComponent<AllianceLogoProps>
