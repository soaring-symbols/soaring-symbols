import { createElement } from 'react'
import { DARK_MEDIA, resolveMark } from './mark.js'

/**
 * An airline's mark as an `<img>` linking its SVG (on jsDelivr, pinned to
 * the soaring-symbols release this package came with, unless `baseUrl` says
 * otherwise). With `variant="auto"`, a `<picture>` that switches to the mark
 * for dark backgrounds under `prefers-color-scheme: dark`. Renders
 * `fallback` (nothing by default) when the airline or the file doesn't exist.
 * Other props go to the `<img>`.
 */
export function AirlineLogo({
    airline,
    type,
    variant,
    since,
    baseUrl,
    size = 24,
    alt,
    fallback = null,
    ...rest
}) {
    const mark = resolveMark({ airline, type, variant, since, baseUrl })
    if (!mark) return fallback
    const img = createElement('img', {
        src: mark.src,
        alt: alt ?? mark.name,
        width: size,
        height: size,
        loading: 'lazy',
        decoding: 'async',
        ...rest,
    })
    if (!mark.darkSrc) return img

    return createElement(
        'picture',
        null,
        createElement('source', { srcSet: mark.darkSrc, media: DARK_MEDIA }),
        img,
    )
}
