import { defineComponent, h } from 'vue'
import { DARK_MEDIA, markSize, resolveMark } from './mark.js'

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
            dark: { type: Boolean, default: false },
            since: { type: Number, default: undefined },
            baseUrl: { type: String, default: undefined },
            size: { type: [Number, String], default: 24 },
            alt: { type: String, default: undefined },
            lightClass: { type: [String, Array, Object], default: undefined },
            darkClass: { type: [String, Array, Object], default: undefined },
        },
        setup(props, { attrs, slots }) {
            return () => {
                const both = Boolean(props.lightClass || props.darkClass)
                const mark = resolveMark({
                    ...props,
                    kind,
                    query: props[query],
                    both,
                })
                if (!mark) return slots.fallback?.() ?? null
                const { pixels, css } = markSize(props.size)
                const image = (src, extraClass) =>
                    h('img', {
                        key: src,
                        src,
                        alt: props.alt ?? mark.name,
                        width: pixels,
                        height: pixels,
                        loading: 'lazy',
                        decoding: 'async',
                        ...attrs,
                        class: [attrs.class, extraClass],
                        style: [
                            css && { width: css, height: css },
                            attrs.style,
                        ],
                    })
                if (!mark.darkSrc) return image(mark.src)
                if (both) {
                    return [
                        image(mark.src, props.lightClass),
                        image(mark.darkSrc, props.darkClass),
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
 * the soaring-symbols release this package came with, unless `base-url`
 * says otherwise). With `variant="auto"`, a `<picture>` that switches to the
 * mark for dark backgrounds under `prefers-color-scheme: dark`; with `dark`,
 * that mark whenever there is one, for a page with its own theme switch, but
 * only where the server knows the theme. Where it doesn't, `light-class` and
 * `dark-class` render both files, each with its class, and the page's CSS
 * shows one (`dark:hidden` and `hidden dark:block` in Tailwind). Renders the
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
