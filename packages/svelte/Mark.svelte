<!--
    The markup AirlineLogo and AllianceLogo render for one mark of an
    airline or (kind="alliance") an alliance, found by `query`; see
    AirlineLogo.svelte.
-->
<script>
    import { DARK_MEDIA, THEME_CLASSES, markSize, resolveMark } from './mark.js'

    let {
        kind = 'airline',
        query,
        type = 'icon',
        variant = 'color',
        theme = 'light',
        since,
        size = 24,
        fallback,
        class: className,
        style,
        ...rest
    } = $props()

    const mark = $derived(
        resolveMark({
            kind,
            query,
            type,
            variant,
            theme,
            since,
        }),
    )
    // `which` marks the two images of theme 'class': 'light' or 'dark'
    const classOf = (which) =>
        [className, THEME_CLASSES[which]].filter(Boolean).join(' ') ||
        undefined
    const sized = $derived(markSize(size))
    const css = $derived(
        [sized.css && `width: ${sized.css}; height: ${sized.css}`, style]
            .filter(Boolean)
            .join('; ') || undefined,
    )
</script>

{#snippet image(src, which)}
    <img
        {src}
        class={classOf(which)}
        data-theme={which}
        alt={mark.name}
        width={sized.pixels}
        height={sized.pixels}
        loading="lazy"
        decoding="async"
        {...rest}
        style={css}
    />
{/snippet}

{#if mark?.darkSrc && theme === 'class'}
    {@render image(mark.src, 'light')}
    {@render image(mark.darkSrc, 'dark')}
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
