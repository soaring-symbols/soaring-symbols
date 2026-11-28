<!--
    The markup AirlineLogo and AllianceLogo render for one mark of an
    airline or (kind="alliance") an alliance, found by `query`; see
    AirlineLogo.svelte.
-->
<script>
    import { DARK_MEDIA, markSize, resolveMark } from './mark.js'

    let {
        kind = 'airline',
        query,
        type = 'icon',
        variant = 'color',
        dark = false,
        since,
        baseUrl,
        size = 24,
        alt,
        fallback,
        lightClass,
        darkClass,
        class: className,
        style,
        ...rest
    } = $props()

    const both = $derived(Boolean(lightClass || darkClass))
    const mark = $derived(
        resolveMark({
            kind,
            query,
            type,
            variant,
            dark,
            both,
            since,
            baseUrl,
        }),
    )
    const classOf = (extra) =>
        [className, extra].filter(Boolean).join(' ') || undefined
    const sized = $derived(markSize(size))
    const css = $derived(
        [sized.css && `width: ${sized.css}; height: ${sized.css}`, style]
            .filter(Boolean)
            .join('; ') || undefined,
    )
</script>

{#snippet image(src, extra)}
    <img
        {src}
        class={classOf(extra)}
        alt={alt ?? mark.name}
        width={sized.pixels}
        height={sized.pixels}
        loading="lazy"
        decoding="async"
        {...rest}
        style={css}
    />
{/snippet}

{#if mark?.darkSrc && both}
    {@render image(mark.src, lightClass)}
    {@render image(mark.darkSrc, darkClass)}
{:else if mark?.darkSrc}
    <picture>
        <source srcset={mark.darkSrc} media={DARK_MEDIA} />
        {@render image(mark.src)}
    </picture>
{:else if mark}
    {@render image(mark.src)}
{:else if fallback}
    {@render fallback()}
{/if}
