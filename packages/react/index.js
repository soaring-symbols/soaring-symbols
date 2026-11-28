import { createElement, Fragment } from 'react'
import { DARK_MEDIA, markSize, resolveMark } from './mark.js'

// The markup both components render for one mark
function renderMark(
    kind,
    query,
    {
        type,
        variant,
        dark,
        since,
        baseUrl,
        size = 24,
        alt,
        fallback = null,
        lightClass,
        darkClass,
        className,
        style,
        ...rest
    },
) {
    const both = Boolean(lightClass || darkClass)
    const mark = resolveMark({
        kind,
        query,
        type,
        variant,
        dark,
        both,
        since,
        baseUrl,
    })
    if (!mark) return fallback
    const { pixels, css } = markSize(size)
    const image = (src, extraClass) =>
        createElement('img', {
            key: src,
            src,
            alt: alt ?? mark.name,
            width: pixels,
            height: pixels,
            loading: 'lazy',
            decoding: 'async',
            ...rest,
            className:
                [className, extraClass].filter(Boolean).join(' ') || undefined,
            style: css ? { width: css, height: css, ...style } : style,
        })
    if (!mark.darkSrc) return image(mark.src)
    if (both) {
        return createElement(
            Fragment,
            null,
            image(mark.src, lightClass),
            image(mark.darkSrc, darkClass),
        )
    }

    return createElement(
        'picture',
        null,
        createElement('source', { srcSet: mark.darkSrc, media: DARK_MEDIA }),
        image(mark.src),
    )
}

/**
 * An airline's mark as an `<img>` linking its SVG (on jsDelivr, pinned to
 * the soaring-symbols release this package came with, unless `baseUrl` says
 * otherwise). With `variant="auto"`, a `<picture>` that switches to the mark
 * for dark backgrounds under `prefers-color-scheme: dark`; with `dark`, that
 * mark whenever there is one, for a page with its own theme switch, but only
 * where the server knows the theme. Where it doesn't, `lightClass` and
 * `darkClass` render both files, each with its class, and the page's CSS
 * shows one (`dark:hidden` and `hidden dark:block` in Tailwind). Renders
 * `fallback` (nothing by default) when the airline or the file doesn't exist.
 * Other props go to the `<img>`.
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
