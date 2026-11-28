<!--
    An airline's mark as an <img> linking its SVG (on jsDelivr, pinned to the
    soaring-symbols release this package came with, unless `baseUrl` says
    otherwise). With variant="auto", a <picture> that switches to the mark
    for dark backgrounds under prefers-color-scheme: dark. Renders the
    `fallback` snippet (nothing by default) when the airline or the file
    doesn't exist. Other props go to the <img>.
-->
<script>
    import { DARK_MEDIA, resolveMark } from './mark.js'

    let {
        airline,
        type = 'icon',
        variant = 'color',
        since,
        baseUrl,
        size = 24,
        alt,
        fallback,
        ...rest
    } = $props()

    const mark = $derived(
        resolveMark({ airline, type, variant, since, baseUrl }),
    )
</script>

{#snippet image(src)}
    <img
        {src}
        alt={alt ?? mark.name}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        {...rest}
    />
{/snippet}

{#if mark?.darkSrc}
    <picture>
        <source srcset={mark.darkSrc} media={DARK_MEDIA} />
        {@render image(mark.src)}
    </picture>
{:else if mark}
    {@render image(mark.src)}
{:else if fallback}
    {@render fallback()}
{/if}
