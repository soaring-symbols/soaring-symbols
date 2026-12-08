import { createElement } from 'react'
import { markSize, maskMark, resolveMark } from './mark.js'

// The markup both components render for one mark
function renderMark(
    kind,
    query,
    {
        type,
        variant,
        since,
        tail,
        baseUrl,
        size = 24,
        color,
        fallback = null,
        style,
        ...rest
    },
) {
    const mark = resolveMark({
        kind,
        query,
        type,
        variant,
        since,
        tail,
        baseUrl,
    })
    if (!mark) return fallback
    const masked = maskMark(mark, { variant, color, size, alt: rest.alt })
    if (masked) {
        const { alt, ...attrs } = rest

        return createElement('span', {
            ...masked.attrs,
            ...attrs,
            style: { ...masked.style, ...style },
        })
    }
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
 * the soaring-symbols release this package came with (or under `baseUrl`,
 * to serve the files yourself): the `variant` file
 * (`color`, `mono` or `dark`), which you pick for the background behind it.
 * A `mono` mark with a `color` is a `<span>` painted in it instead. Renders
 * `fallback` (nothing by default) when the airline or that file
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
