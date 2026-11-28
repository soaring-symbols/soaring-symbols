import { createElement } from 'react'
import { markSize, resolveMark } from './mark.js'

// The markup both components render for one mark
function renderMark(
    kind,
    query,
    { type, variant, since, size = 24, fallback = null, style, ...rest },
) {
    const mark = resolveMark({ kind, query, type, variant, since })
    if (!mark) return fallback
    const { pixels, css } = markSize(size)

    return createElement('img', {
        src: mark.src,
        alt: mark.name,
        width: pixels,
        height: pixels,
        loading: 'lazy',
        decoding: 'async',
        ...rest,
        style: css ? { width: css, height: css, ...style } : style,
    })
}

/**
 * An airline's mark as an `<img>` linking its SVG on jsDelivr, pinned to
 * the soaring-symbols release this package came with: the `variant` file
 * (`color`, `mono` or `dark`), which you pick for the background behind it.
 * Renders `fallback` (nothing by default) when the airline or that file
 * doesn't exist. Other props go to the `<img>`.
 */
export function AirlineLogo({ airline, ...props }) {
    return renderMark('airline', airline, props)
}

/**
 * An alliance's mark, its icon (the default) or logo, as AirlineLogo renders
 * an airline's: `alliance` is its name ("Star Alliance"), slug or
 * `Alliance` object.
 */
export function AllianceLogo({ alliance, ...props }) {
    return renderMark('alliance', alliance, props)
}
