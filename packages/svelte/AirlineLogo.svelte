<!--
    An airline's mark as an <img> linking its SVG on jsDelivr, pinned to the
    soaring-symbols release this package came with (or under `baseUrl`, to
    serve the files yourself): the `variant` file
    (`color`, `mono` or `dark`), which you pick for the background behind it.
    A `mono` mark with a `color` is a <span> painted in it instead. Renders the `fallback` snippet (nothing by default) when the airline or
    that file doesn't exist. Other props go to the <img>.
-->
<script>
    import Mark from './Mark.svelte'

    let { airline, ...props } = $props()
</script>

<Mark kind="airline" query={airline} {...props} />
