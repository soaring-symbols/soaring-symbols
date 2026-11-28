import type { DefineComponent } from 'vue'
import type {
    Airline,
    Alliance,
    AllianceAssetType,
    AssetType,
} from 'soaring-symbols'

/**
 * `color` (the default), `mono`, `dark` (for dark backgrounds), or `auto`:
 * the color file, switching to the dark one under
 * `prefers-color-scheme: dark` when the airline has one.
 */
export type AirlineLogoVariant = 'color' | 'mono' | 'dark' | 'auto'

/** The props AirlineLogo and AllianceLogo share; `T` is the asset type. */
export interface MarkProps<T extends string> {
    /** Defaults to `'icon'`. */
    type?: T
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
    lightClass?: string | unknown[] | Record<string, boolean>
    /** Class of the image for dark backgrounds, e.g. `hidden dark:block`. */
    darkClass?: string | unknown[] | Record<string, boolean>
    /** The older mark introduced that year, from the `history`. */
    since?: number
    /** URL of a copy of soaring-symbols' `dist/` folder; defaults to jsDelivr. */
    baseUrl?: string
    /**
     * Width and height: pixels (the `width` and `height` attributes) or any
     * CSS length (the style's); defaults to 24.
     */
    size?: number | string
    /** Defaults to the airline's or alliance's name. */
    alt?: string
}

export interface AirlineLogoProps extends MarkProps<AssetType> {
    /** An `Airline`, or any `getAirline()` query: IATA or ICAO code, slug or name. */
    airline: Airline | string
}

export interface AllianceLogoProps extends MarkProps<AllianceAssetType> {
    /** An `Alliance`, or its name ("Star Alliance") or slug. */
    alliance: Alliance | string
}

/** Its `fallback` slot is rendered when the airline or the file doesn't exist. */
export declare const AirlineLogo: DefineComponent<AirlineLogoProps>
/** Its `fallback` slot is rendered when the alliance or the file doesn't exist. */
export declare const AllianceLogo: DefineComponent<AllianceLogoProps>
