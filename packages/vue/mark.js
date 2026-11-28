// Shared by the framework packages: packages/*/mark.js are the same file,
// which the root tests check, since each package ships its own copy.
import {
    getAirline,
    getAlliance,
    getAllianceAssetUrl,
    getAssetUrl,
} from 'soaring-symbols'

export const VARIANTS = ['color', 'mono']

/**
 * How a component handles dark backgrounds: `light` shows the file
 * `variant` names; `dark` the file for dark backgrounds when there is one,
 * else that file; `system` a <picture> switching to it under
 * `prefers-color-scheme: dark`; `class` both files, each with its
 * THEME_CLASSES class and a `data-theme` of `light` or `dark`, for the
 * page's CSS to show one.
 */
export const THEMES = ['light', 'dark', 'system', 'class']

// Tailwind's dark variant, on the two images of `theme: 'class'`; other CSS
// picks them by `data-theme`
export const THEME_CLASSES = { light: 'dark:hidden', dark: 'hidden dark:block' }

export const DARK_MEDIA = '(prefers-color-scheme: dark)'

// How each kind of entry is looked up and its files linked
const KINDS = {
    airline: { find: getAirline, url: getAssetUrl },
    alliance: { find: getAlliance, url: getAllianceAssetUrl },
}

const check = (name, value, values) => {
    if (!values.includes(value)) {
        throw new TypeError(
            `Unknown ${name} "${value}", expected one of: ${values.join(', ')}`,
        )
    }
}

/**
 * What a component renders for one mark of an airline or (`kind:
 * 'alliance'`) an alliance, found by `query` (any getAirline() or
 * getAlliance() query, or the entry itself): `src`, the file to show, and
 * for `theme: 'system'` and `theme: 'class'` `darkSrc`, the one for dark
 * backgrounds when there is one, and `name`, the alt text (a former name
 * for an older mark used under it). Undefined when the entry or the file
 * doesn't exist.
 */
export function resolveMark({
    kind = 'airline',
    query,
    type = 'icon',
    variant = 'color',
    theme = 'light',
    since,
}) {
    check('variant', variant, VARIANTS)
    check('theme', theme, THEMES)
    const { find, url } = KINDS[kind]
    const entry = typeof query === 'string' ? find(query) : query
    if (!entry) return undefined
    const options = { since }
    const darkFile = () => url(entry, type, { ...options, dark: true })
    const src =
        (theme === 'dark' && darkFile()) ||
        url(entry, type, { ...options, mono: variant === 'mono' })
    if (!src) return undefined
    const darkSrc =
        theme === 'system' || theme === 'class' ? darkFile() : undefined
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
