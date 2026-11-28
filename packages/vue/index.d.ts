import type { DefineComponent } from 'vue'
import type { Airline, AssetType } from 'soaring-symbols'

/**
 * `color` (the default), `mono`, `dark` (for dark backgrounds), or `auto`:
 * the color file, switching to the dark one under
 * `prefers-color-scheme: dark` when the airline has one.
 */
export type AirlineLogoVariant = 'color' | 'mono' | 'dark' | 'auto'

export interface AirlineLogoProps {
    /** An `Airline`, or any `getAirline()` query: IATA or ICAO code, slug or name. */
    airline: Airline | string
    /** Defaults to `'icon'`. */
    type?: AssetType
    variant?: AirlineLogoVariant
    /** The older mark introduced that year, from the airline's `history`. */
    since?: number
    /** URL of a copy of soaring-symbols' `dist/` folder; defaults to jsDelivr. */
    baseUrl?: string
    /** Width and height, in pixels or any CSS length; defaults to 24. */
    size?: number | string
    /** Defaults to the airline's name. */
    alt?: string
}

/** Its `fallback` slot is rendered when the airline or the file doesn't exist. */
export declare const AirlineLogo: DefineComponent<AirlineLogoProps>
