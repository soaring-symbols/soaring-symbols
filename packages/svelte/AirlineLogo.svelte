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
    import Mark from './Mark.svelte'

    let { airline, ...props } = $props()
</script>

<Mark kind="airline" query={airline} {...props} />
