import { defineComponent, h } from 'vue'
import { markSize, maskMark, resolveMark } from './mark.js'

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
            since: { type: Number, default: undefined },
            size: { type: [Number, String], default: 24 },
            color: { type: String, default: undefined },
            baseUrl: { type: String, default: undefined },
        },
        setup(props, { attrs, slots }) {
            return () => {
                const mark = resolveMark({
                    ...props,
                    kind,
                    query: props[query],
                })
                if (!mark) return slots.fallback?.() ?? null
                const masked = maskMark(mark, { ...props, alt: attrs.alt })
                if (masked) {
                    const { alt, ...rest } = attrs

                    return h('span', {
                        ...masked.attrs,
                        ...rest,
                        style: [masked.style, attrs.style],
                    })
                }
                const { pixels, css } = markSize(props.size)

                return h('img', {
                    src: mark.src,
                    alt: mark.name,
                    width: pixels,
                    height: pixels,
                    loading: 'lazy',
                    decoding: 'async',
                    ...attrs,
                    style: [css && { width: css, height: css }, attrs.style],
                })
            }
        },
    })

/**
 * An airline's mark as an `<img>` linking its SVG on jsDelivr, pinned to
 * the soaring-symbols release this package came with (or under `baseUrl`,
 * to serve the files yourself): the `variant` file
 * (`color`, `mono` or `dark`), which you pick for the background behind it.
 * A `mono` mark with a `color` is a `<span>` painted in it instead. Renders
 * the `fallback` slot (nothing by default) when the airline or that
 * file doesn't exist. Other attributes go to the `<img>`.
 */
export const AirlineLogo = defineMark('AirlineLogo', 'airline', 'airline')

/**
 * An alliance's mark, its icon (the default) or logo, as AirlineLogo renders
 * an airline's: `alliance` is its name ("Star Alliance"), slug or
 * `Alliance` object.
 */
export const AllianceLogo = defineMark('AllianceLogo', 'alliance', 'alliance')
