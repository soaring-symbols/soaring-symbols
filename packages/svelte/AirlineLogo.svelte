<!--
    An airline's mark as an <img> linking its SVG (on jsDelivr, pinned to the
    soaring-symbols release this package came with). `theme` handles dark backgrounds: `dark` shows the mark for
    them when there is one, `system` a <picture> that switches to it under
    prefers-color-scheme: dark, and `class` both files, for the page's CSS to
    show one: each has data-theme="light" or "dark" and Tailwind's
    `dark:hidden` or `hidden dark:block`. Renders the
    `fallback` snippet (nothing by default) when the airline or the file
    doesn't exist. Other props go to the <img>.
-->
<script>
    import Mark from './Mark.svelte'

    let { airline, ...props } = $props()
</script>

<Mark kind="airline" query={airline} {...props} />
