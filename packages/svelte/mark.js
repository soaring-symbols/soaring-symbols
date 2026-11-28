// Shared by the framework packages: packages/*/mark.js are the same file,
// which the root tests check, since each package ships its own copy.
import { getAirline, getAssetUrl } from 'soaring-symbols'

export const VARIANTS = ['color', 'mono', 'dark', 'auto']

/**
 * What a component renders for one airline mark: the file's URL, for
 * `variant: 'auto'` the one for dark backgrounds when there is one, and the
 * name to use as alt text (a former one for an older mark used under it).
 * Undefined when the airline or the file doesn't exist.
 */
export function resolveMark({
    airline,
    type = 'icon',
    variant = 'color',
    since,
    baseUrl,
}) {
    if (!VARIANTS.includes(variant)) {
        throw new TypeError(
            `Unknown variant "${variant}", expected one of: ${VARIANTS.join(', ')}`,
        )
    }
    const entry = typeof airline === 'string' ? getAirline(airline) : airline
    if (!entry) return undefined
    const options = { since, baseUrl }
    const src = getAssetUrl(entry, type, {
        ...options,
        mono: variant === 'mono',
        dark: variant === 'dark',
    })
    if (!src) return undefined
    const darkSrc =
        variant === 'auto'
            ? getAssetUrl(entry, type, { ...options, dark: true })
            : undefined
    const mark =
        since === undefined
            ? undefined
            : entry.history?.find((era) => era.since === since)

    return { src, darkSrc, name: mark?.name ?? entry.name }
}

export const DARK_MEDIA = '(prefers-color-scheme: dark)'
