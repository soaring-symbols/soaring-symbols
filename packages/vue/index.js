import { defineComponent, h } from 'vue'
import { DARK_MEDIA, THEME_CLASSES, markSize, resolveMark } from './mark.js'

// A component rendering one mark of an airline or an alliance, found by its
// `query` prop (`airline` or `alliance`)
const defineMark = (name, kind, query) =>
    defineComponent({
        name,
        inheritAttrs: false,
        props: {
            [query]: { type: [String, Object], required: true },
            type: { type: String, default: 'icon' },
            variant: { type: String, default: 'color' },
            theme: { type: String, default: 'light' },
            since: { type: Number, default: undefined },
            size: { type: [Number, String], default: 24 },
        },
        setup(props, { attrs, slots }) {
            return () => {
                const mark = resolveMark({
                    ...props,
                    kind,
                    query: props[query],
                })
                if (!mark) return slots.fallback?.() ?? null
                const { pixels, css } = markSize(props.size)
                // `which` marks the two images of theme 'class'
                const image = (src, which) =>
                    h('img', {
                        key: src,
                        src,
                        alt: mark.name,
                        width: pixels,
                        height: pixels,
                        loading: 'lazy',
                        decoding: 'async',
                        ...attrs,
                        'data-theme': which,
                        class: [attrs.class, THEME_CLASSES[which]],
                        style: [
                            css && { width: css, height: css },
                            attrs.style,
                        ],
                    })
                if (!mark.darkSrc) return image(mark.src)
                if (props.theme === 'class') {
                    return [
                        image(mark.src, 'light'),
                        image(mark.darkSrc, 'dark'),
                    ]
                }

                return h('picture', [
                    h('source', { srcset: mark.darkSrc, media: DARK_MEDIA }),
                    image(mark.src),
                ])
            }
        },
    })

/**
 * An airline's mark as an `<img>` linking its SVG (on jsDelivr, pinned to
 * the soaring-symbols release this package came with). `theme` handles dark backgrounds: `dark` shows the mark
 * for them when there is one, `system` a `<picture>` that switches to it
 * under `prefers-color-scheme: dark`, and `class` both files, for the page's
 * CSS to show one: each has `data-theme="light"` or `"dark"` and Tailwind's
 * `dark:hidden` or `hidden dark:block`. Renders the
 * `fallback` slot (nothing by default) when the airline or the file doesn't
 * exist. Other attributes go to the `<img>`.
 */
export const AirlineLogo = defineMark('AirlineLogo', 'airline', 'airline')

/**
 * An alliance's mark, its icon (the default) or logo, as AirlineLogo renders
 * an airline's: `alliance` is its name ("Star Alliance"), slug or
 * `Alliance` object.
 */
export const AllianceLogo = defineMark('AllianceLogo', 'alliance', 'alliance')
