// Shared by the framework packages: packages/*/mark.js are the same file,
// which the root tests check, since each package ships its own copy.
import { getAirline, getAssetUrl } from 'soaring-symbols'

export const VARIANTS = ['color', 'mono', 'dark', 'auto']

export const DARK_MEDIA = '(prefers-color-scheme: dark)'

/**
 * What a component renders for one airline mark: the file's URL, for
 * `variant: 'auto'` the one for dark backgrounds when there is one, and the
 * name to use as alt text (a former one for an older mark used under it).
 * With `dark`, the page is dark (its own theme switch says so): the file for
 * dark backgrounds when there is one, else the file `variant` names. With
 * `both`, the component shows both files and CSS classes pick one, so
 * `darkSrc` is set for any variant but `dark`.
 * Undefined when the airline or the file doesn't exist.
 */
export function resolveMark({
    airline,
    type = 'icon',
    variant = 'color',
    dark = false,
    both = false,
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
    const darkFile = () => getAssetUrl(entry, type, { ...options, dark: true })
    const src =
        (dark && darkFile()) ||
        getAssetUrl(entry, type, {
            ...options,
            mono: variant === 'mono',
            dark: variant === 'dark',
        })
    if (!src) return undefined
    const darkSrc =
        (variant === 'auto' || (both && variant !== 'dark')) && !dark
            ? darkFile()
            : undefined
    const mark =
        since === undefined
            ? undefined
            : entry.history?.find((era) => era.since === since)

    return { src, darkSrc, name: mark?.name ?? entry.name }
}

/**
 * A component's `size` as `width` and `height` attributes when it is a
 * number of pixels (48 or '48'), else as a CSS length for its style
 * ('4rem'), since the attributes take pixels only.
 */
export function markSize(size) {
    if (size === undefined || size === null || size === '') return {}
    if (/^\d+$/.test(String(size))) return { pixels: Number(size) }

    return { css: String(size) }
}
