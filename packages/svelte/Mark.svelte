<!--
    The markup AirlineLogo and AllianceLogo render for one mark of an
    airline or (kind="alliance") an alliance, found by `query`; see
    AirlineLogo.svelte.
-->
<script>
    import { markSize, maskMark, resolveMark } from './mark.js'

    let {
        kind = 'airline',
        query,
        type = 'icon',
        variant = 'color',
        since,
        tail,
        baseUrl,
        size = 24,
        color,
        alt,
        fallback,
        style,
        ...rest
    } = $props()

    const mark = $derived(
        resolveMark({ kind, query, type, variant, since, tail, baseUrl }),
    )
    const masked = $derived(
        mark && maskMark(mark, { variant, color, size, alt }),
    )
    const sized = $derived(markSize(size))
    // maskMark()'s style, or the size as a CSS length, before the own style
    const css = $derived(
        [
            masked
                ? Object.entries(masked.style)
                      .map(([key, value]) => `${kebab(key)}: ${value}`)
                      .join('; ')
                : sized.css && `width: ${sized.css}; height: ${sized.css}`,
            style,
        ]
            .filter(Boolean)
            .join('; ') || undefined,
    )

    function kebab(key) {
        return key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
    }
</script>

{#if masked}
    <span
        {...masked.attrs}
        {...rest}
        style={css}
    ></span>
{:else if mark}
    <img
        src={mark.src}
        alt={alt ?? mark.name}
        width={sized.pixels}
        height={sized.pixels}
        loading="lazy"
        decoding="async"
        {...rest}
        style={css}
    />
{:else if fallback}
    {@render fallback()}
{/if}
