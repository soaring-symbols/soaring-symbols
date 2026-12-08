// Renders AirlineLogo and AllianceLogo on the server against the
// soaring-symbols build in the repo's dist/ (`npm test` at the root builds it
// first). Node can't import a .svelte file, so the test compiles each one to
// a .test-*.js file next to mark.js first, its .svelte imports pointed at
// the compiled files.
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compile } from 'svelte/compiler'
import { createRawSnippet } from 'svelte'
import { render as renderServer } from 'svelte/server'
import { getAirline, getAllianceAssetUrl, getAssetUrl } from 'soaring-symbols'

const COMPONENTS = ['Mark', 'AirlineLogo', 'AllianceLogo', 'Fixture']
// A page using several marks at once: the legs of a connecting itinerary,
// a codeshare and an airline next to its alliance
const FIXTURE = `<script>
    import AirlineLogo from './AirlineLogo.svelte'
    import AllianceLogo from './AllianceLogo.svelte'
    let { legs, themed } = $props()
</script>
<ol>{#each legs as code (code)}<li><AirlineLogo airline={code} {...themed} /></li>{/each}</ol>
<p><AirlineLogo airline="VN" />VN 1234 operated by <AirlineLogo airline="BL" /></p>
<span><AirlineLogo airline="VN" size={32} /><AllianceLogo alliance="SkyTeam" size={32} /></span>`
const here = (file) => fileURLToPath(new URL(file, import.meta.url))
let AirlineLogo
let AllianceLogo
let Fixture

before(async () => {
    for (const name of COMPONENTS) {
        const source = here(`${name}.svelte`)
        const code = name === 'Fixture' ? FIXTURE : readFileSync(source, 'utf8')
        const { js } = compile(code, {
            filename: source,
            generate: 'server',
        })
        writeFileSync(
            here(`.test-${name}.js`),
            js.code.replace(/'\.\/(\w+)\.svelte'/g, "'./.test-$1.js'"),
        )
    }
    AirlineLogo = (await import(here('.test-AirlineLogo.js'))).default
    AllianceLogo = (await import(here('.test-AllianceLogo.js'))).default
    Fixture = (await import(here('.test-Fixture.js'))).default
})
after(() => {
    for (const name of COMPONENTS) {
        rmSync(here(`.test-${name}.js`), { force: true })
    }
})

// The markup without Svelte's hydration comments
const renderWith = (component, props) =>
    renderServer(component, { props }).body.replace(/<!--[^>]*-->/g, '')
const render = (props) => renderWith(AirlineLogo, props)

describe('AirlineLogo (Svelte)', () => {
    it('renders an img by IATA code, named after the airline', () => {
        const html = render({ airline: 'VN' })
        assert.match(html, /^<img /)
        assert.ok(html.includes(`src="${getAssetUrl('VN', 'icon')}"`))
        assert.ok(html.includes('alt="Vietnam Airlines"'))
        assert.ok(html.includes('width="24"'))
    })

    it('takes an Airline object, a type, a variant and a size', () => {
        const html = render({
            airline: getAirline('vietnam-airlines'),
            type: 'logo',
            variant: 'mono',
            size: 48,
        })
        assert.ok(
            html.includes(`src="${getAssetUrl('VN', 'logo', { mono: true })}"`),
        )
        assert.ok(html.includes('height="48"'))
    })

    it('passes other props to the img, alt included', () => {
        const html = render({ airline: 'VN', class: 'logo', alt: '' })
        assert.ok(html.includes(`src="${getAssetUrl('VN', 'icon')}"`))
        assert.ok(html.includes('class="logo"'))
        assert.ok(html.includes('alt=""'))
    })

    it('shows the dark file with variant="dark"', () => {
        assert.ok(
            render({ airline: 'VN', variant: 'dark' }).includes(
                `src="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
    })

    it('falls back to the color file for a mark without a dark one', () => {
        // Bamboo Airways' logo has no dark file
        assert.ok(
            render({ airline: 'QH', type: 'logo', variant: 'dark' }).includes(
                `src="${getAssetUrl('QH', 'logo')}"`,
            ),
        )
    })

    it('paints a mono mark in a color as a masked span', () => {
        const html = render({
            airline: 'VN',
            variant: 'mono',
            color: 'currentColor',
            style: 'opacity: 0.5',
        })
        assert.match(html, /^<span role="img" aria-label="Vietnam Airlines"/)
        assert.ok(html.includes(getAssetUrl('VN', 'icon', { mono: true })))
        assert.match(
            html,
            /width: 24px; height: 24px; background-color: currentColor;/,
        )
        assert.match(html, /; -webkit-mask: url\(/)
        assert.match(html, /; mask: url\(/)
        assert.ok(html.endsWith('opacity: 0.5"></span>'))
        assert.match(
            render({ airline: 'VN', variant: 'mono', color: 'red', alt: '' }),
            /^<span aria-hidden="true" style=/,
        )
    })

    it('takes a color for mono marks only', () => {
        assert.equal(
            render({ airline: 'VN', color: 'red' }),
            render({ airline: 'VN' }),
        )
        assert.equal(
            render({ airline: 'VN', variant: 'dark', color: 'red' }),
            render({ airline: 'VN', variant: 'dark' }),
        )
        // Bamboo Airways' logo has no mono file
        const fallback = createRawSnippet(() => ({
            render: () => '<span>QH</span>',
        }))
        assert.equal(
            render({
                airline: 'QH',
                type: 'logo',
                variant: 'mono',
                color: 'red',
                fallback,
            }).trim(),
            '<span>QH</span>',
        )
    })

    it('escapes the URL in the mask', () => {
        const html = render({
            airline: 'VN',
            variant: 'mono',
            color: 'red',
            baseUrl: 'https://cdn.example.com/a"b',
        })
        assert.ok(
            html.includes('url(&quot;https://cdn.example.com/a\\&quot;b/'),
        )
    })

    it('links the files under baseUrl', () => {
        const at = { baseUrl: '/marks/' }
        assert.ok(
            render({ airline: 'VN', ...at }).includes(
                'src="/marks/airlines/vietnam-airlines/icon.svg"',
            ),
        )
        // The color file stands in for a missing dark one there too
        assert.ok(
            render({
                airline: 'QH',
                type: 'logo',
                variant: 'dark',
                ...at,
            }).includes(`src="${getAssetUrl('QH', 'logo', at)}"`),
        )
        assert.ok(
            render({
                airline: 'VN',
                variant: 'mono',
                color: 'red',
                ...at,
            }).includes(
                `url(&quot;${getAssetUrl('VN', 'icon', { ...at, mono: true })}&quot;)`,
            ),
        )
        // An empty one links them from the site's root
        assert.ok(
            renderWith(AllianceLogo, {
                alliance: 'SkyTeam',
                baseUrl: '',
            }).includes('src="/alliances/skyteam/icon.svg"'),
        )
    })

    it('refuses an unknown variant', () => {
        assert.throws(
            () => render({ airline: 'VN', variant: 'neon' }),
            TypeError,
        )
    })

    it('puts a CSS length in the style, pixels in the attributes', () => {
        const html = render({
            airline: 'VN',
            size: '4rem',
            style: 'opacity: 0.5',
        })
        assert.ok(!html.includes('width="'))
        assert.ok(
            html.includes('style="width: 4rem; height: 4rem; opacity: 0.5"'),
        )
        assert.ok(render({ airline: 'VN', size: '32' }).includes('width="32"'))
    })

    it('puts a fractional size in the style, in pixels', () => {
        for (const size of [20.5, '20.5']) {
            const html = render({ airline: 'VN', size })
            assert.ok(!html.includes('width="'))
            assert.ok(html.includes('style="width: 20.5px; height: 20.5px"'))
        }
    })

    it('takes the year of an older mark as a number or a string', () => {
        const props = { airline: 'sun-phuquoc-airways', type: 'logo' }
        const html = render({ ...props, since: 2025 })
        assert.ok(html.includes('/history/2025/logo.svg'))
        assert.equal(render({ ...props, since: '2025' }), html)
    })

    it('shows one of the other tails by its slug', () => {
        // No airline has other tails yet: one made up on TAROM's files
        const tarom = getAirline('tarom')
        const airline = {
            ...tarom,
            tails: [
                {
                    name: 'Test',
                    slug: 'test',
                    assets: { tail: tarom.assets.tail },
                },
            ],
        }
        const options = { tail: 'test' }
        assert.ok(
            render({ airline, type: 'tail', tail: 'test' }).includes(
                `src="${getAssetUrl(airline, 'tail', options)}"`,
            ),
        )
        assert.ok(
            render({
                airline,
                type: 'tail',
                tail: 'test',
                variant: 'dark',
            }).includes('/tails/test/tail-dark.svg'),
        )
    })

    it('renders the fallback snippet for an unknown airline', () => {
        assert.equal(render({ airline: 'ZZZZ' }).trim(), '')
        const fallback = createRawSnippet(() => ({
            render: () => '<span>ZZ</span>',
        }))
        assert.equal(
            render({ airline: 'ZZZZ', fallback }).trim(),
            '<span>ZZ</span>',
        )
    })
})

describe('AllianceLogo (Svelte)', () => {
    it('renders the icon of an alliance by name or slug', () => {
        const html = renderWith(AllianceLogo, { alliance: 'SkyTeam' })
        assert.ok(
            html.includes(`src="${getAllianceAssetUrl('SkyTeam', 'icon')}"`),
        )
        assert.ok(html.includes('alt="SkyTeam"'))
        assert.equal(renderWith(AllianceLogo, { alliance: 'skyteam' }), html)
    })

    it('shows an alliance\'s dark file with variant="dark"', () => {
        assert.ok(
            renderWith(AllianceLogo, {
                alliance: 'Star Alliance',
                variant: 'dark',
            }).includes(
                `src="${getAllianceAssetUrl('Star Alliance', 'icon', { dark: true })}"`,
            ),
        )
    })

    it('renders the fallback for an alliance without the file', () => {
        const fallback = createRawSnippet(() => ({
            render: () => '<span>U</span>',
        }))
        assert.equal(
            renderWith(AllianceLogo, {
                alliance: 'U-FLY Alliance',
                fallback,
            }).trim(),
            '<span>U</span>',
        )
        assert.equal(
            renderWith(AllianceLogo, { alliance: 'Nowhere' }).trim(),
            '',
        )
    })
})

describe('several marks in one tree (Svelte)', () => {
    const srcs = (html) => [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1])

    it('renders legs, a codeshare and an airline with its alliance in order', () => {
        const html = renderWith(Fixture, {
            // HAN-CDG on Vietnam Airlines, then CDG-JFK on Air France
            legs: ['VN', 'AF'],
            // On a dark background, the page picks the dark files
            themed: { variant: 'dark' },
        })
        assert.deepEqual(srcs(html), [
            getAssetUrl('VN', 'icon', { dark: true }),
            getAssetUrl('AF', 'icon', { dark: true }),
            getAssetUrl('VN', 'icon'),
            getAssetUrl('BL', 'icon'),
            getAssetUrl('VN', 'icon'),
            getAllianceAssetUrl('SkyTeam', 'icon'),
        ])
        assert.ok(html.includes('alt="Pacific Airlines"'))
    })
})
