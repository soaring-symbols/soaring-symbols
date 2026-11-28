import { defineComponent, h } from 'vue'
import { DARK_MEDIA, resolveMark } from './mark.js'

/**
 * An airline's mark as an `<img>` linking its SVG (on jsDelivr, pinned to
 * the soaring-symbols release this package came with, unless `base-url`
 * says otherwise). With `variant="auto"`, a `<picture>` that switches to the
 * mark for dark backgrounds under `prefers-color-scheme: dark`. Renders the
 * `fallback` slot (nothing by default) when the airline or the file doesn't
 * exist. Other attributes go to the `<img>`.
 */
export const AirlineLogo = defineComponent({
    name: 'AirlineLogo',
    inheritAttrs: false,
    props: {
        airline: { type: [String, Object], required: true },
        type: { type: String, default: 'icon' },
        variant: { type: String, default: 'color' },
        since: { type: Number, default: undefined },
        baseUrl: { type: String, default: undefined },
        size: { type: [Number, String], default: 24 },
        alt: { type: String, default: undefined },
    },
    setup(props, { attrs, slots }) {
        return () => {
            const mark = resolveMark(props)
            if (!mark) return slots.fallback?.() ?? null
            const img = h('img', {
                src: mark.src,
                alt: props.alt ?? mark.name,
                width: props.size,
                height: props.size,
                loading: 'lazy',
                decoding: 'async',
                ...attrs,
            })
            if (!mark.darkSrc) return img

            return h('picture', [
                h('source', { srcset: mark.darkSrc, media: DARK_MEDIA }),
                img,
            ])
        }
    },
})
