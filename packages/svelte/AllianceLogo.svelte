<!--
    An alliance's mark, its icon (the default) or logo, as AirlineLogo
    renders an airline's: `alliance` is its name ("Star Alliance"), slug or
    Alliance object.
-->
<script>
    import Mark from './Mark.svelte'

    let { alliance, ...props } = $props()
</script>

<Mark kind="alliance" query={alliance} {...props} />
