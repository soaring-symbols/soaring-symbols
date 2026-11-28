import { createElement, Fragment } from 'react'
import { DARK_MEDIA, THEME_CLASSES, markSize, resolveMark } from './mark.js'

// The markup both components render for one mark
function renderMark(
    kind,
    query,
    {
        type,
        variant,
        theme,
        since,
        size = 24,
        fallback = null,
        className,
        style,
        ...rest
    },
) {
    const mark = resolveMark({
        kind,
        query,
        type,
        variant,
        theme,
        since,
    })
    if (!mark) return fallback
    const { pixels, css } = markSize(size)
    // `which` marks the two images of theme 'class': 'light' or 'dark'
    const image = (src, which) =>
        createElement('img', {
            key: src,
            src,
            alt: mark.name,
            width: pixels,
            height: pixels,
            loading: 'lazy',
            decoding: 'async',
            ...rest,
            'data-theme': which,
            className:
                [className, THEME_CLASSES[which]].filter(Boolean).join(' ') ||
                undefined,
            style: css ? { width: css, height: css, ...style } : style,
        })
    if (!mark.darkSrc) return image(mark.src)
    if (theme === 'class') {
        return createElement(
            Fragment,
            null,
            image(mark.src, 'light'),
            image(mark.darkSrc, 'dark'),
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
 * the soaring-symbols release this package came with). `theme` handles dark backgrounds: `dark` shows the mark for
 * them when there is one, `system` a `<picture>` that switches to it under
 * `prefers-color-scheme: dark`, and `class` both files, for the page's CSS
 * to show one: each has `data-theme="light"` or `"dark"` and Tailwind's
 * `dark:hidden` or `hidden dark:block`. Renders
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
