<!--
    An airline's mark as an <img> linking its SVG (on jsDelivr, pinned to the
    soaring-symbols release this package came with, unless `baseUrl` says
    otherwise). With variant="auto", a <picture> that switches to the mark
    for dark backgrounds under prefers-color-scheme: dark; with `dark`, that
    mark whenever there is one, for a page with its own theme switch, but only
    where the server knows the theme. Where it doesn't, `lightClass` and
    `darkClass` render both files, each with its class, and the page's CSS
    shows one (`dark:hidden` and `hidden dark:block` in Tailwind). Renders the
    `fallback` snippet (nothing by default) when the airline or the file
    doesn't exist. Other props go to the <img>.
-->
<script>
    import { DARK_MEDIA, markSize, resolveMark } from './mark.js'

    let {
        airline,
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
        resolveMark({ airline, type, variant, dark, both, since, baseUrl }),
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
