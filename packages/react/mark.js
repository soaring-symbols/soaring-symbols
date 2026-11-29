// Shared by the framework packages: packages/*/mark.js are the same file,
// which the root tests check, since each package ships its own copy.
import {
    getAirline,
    getAlliance,
    getAllianceAssetUrl,
    getAssetUrl,
} from 'soaring-symbols'

/**
 * Which file a component shows, as the package ships them: `color`, `mono`
 * (one color) or `dark` (the version for dark backgrounds, else the color
 * file where a mark has none). Which suits the background behind the mark
 * is the app's call.
 */
export const VARIANTS = ['color', 'mono', 'dark']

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
 * getAlliance() query, or the entry itself): `src`, the `variant` file (the
 * color one for `dark` when the mark has no dark file), and `name`, the alt
 * text (a former name for an older mark used under it). Files are linked
 * on jsDelivr at the installed release, or under `baseUrl` (the folder
 * holding `airlines/` and `alliances/`, like the package's `dist/`).
 * Undefined when the entry or the file doesn't exist.
 */
export function resolveMark({
    kind = 'airline',
    query,
    type = 'icon',
    variant = 'color',
    since,
    baseUrl,
}) {
    check('variant', variant, VARIANTS)
    const { find, url } = KINDS[kind]
    const entry = typeof query === 'string' ? find(query) : query
    if (!entry) return undefined
    const src =
        url(entry, type, {
            since,
            baseUrl,
            mono: variant === 'mono',
            dark: variant === 'dark',
        }) ||
        // Most marks have a dark file; the others keep their colors
        (variant === 'dark' ? url(entry, type, { since, baseUrl }) : undefined)
    if (!src) return undefined
    const mark =
        since === undefined
            ? undefined
            : entry.history?.find((era) => era.since === since)

    return { src, name: mark?.name ?? entry.name }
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

/**
 * How a component paints a `mono` mark in `color` (any CSS color,
 * `currentColor` for the text's): a `<span>` masked by the file, its
 * `attrs` (named `alt`, the mark's name unless given, or hidden for
 * `alt=""`) and its `style`, as camelCase properties. Undefined for any
 * other variant, which `color` doesn't change, so the component renders its
 * `<img>`.
 */
export function maskMark(mark, { variant, color, size, alt = mark.name }) {
    if (!color || variant !== 'mono') return undefined
    const { pixels, css } = markSize(size)
    const length = css ?? (pixels === undefined ? '1em' : `${pixels}px`)
    const mask = `url("${mark.src}") center / contain no-repeat`

    return {
        attrs:
            alt === ''
                ? { 'aria-hidden': 'true' }
                : { role: 'img', 'aria-label': alt },
        style: {
            display: 'inline-block',
            width: length,
            height: length,
            backgroundColor: color,
            mask,
            // Kept in high contrast mode, which drops background colors
            // (currentColor still follows its text color), and in print
            forcedColorAdjust: 'none',
            printColorAdjust: 'exact',
        },
    }
}
