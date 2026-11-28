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

    it('switches to the dark file with variant="auto"', () => {
        const html = render({ airline: 'VN', variant: 'auto' })
        assert.match(html, /^<picture><source /)
        assert.ok(
            html.includes(
                `srcset="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        assert.ok(html.includes('media="(prefers-color-scheme: dark)"'))
    })

    it('links under baseUrl and passes other props to the img', () => {
        const html = render({ airline: 'VN', baseUrl: '/ss', class: 'logo' })
        assert.ok(html.includes('src="/ss/airlines/vietnam-airlines/icon.svg"'))
        assert.ok(html.includes('class="logo"'))
    })

    it('shows the dark file with dark, else the one variant names', () => {
        assert.ok(
            render({ airline: 'VN', dark: true }).includes(
                `src="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        assert.match(
            render({ airline: 'VN', variant: 'auto', dark: true }),
            /^<img /,
        )
        assert.ok(
            render({ airline: 'QH', type: 'logo', dark: true }).includes(
                `src="${getAssetUrl('QH', 'logo')}"`,
            ),
        )
    })

    it('renders both files with lightClass and darkClass', () => {
        const html = render({
            airline: 'VN',
            class: 'logo',
            lightClass: 'dark:hidden',
            darkClass: 'hidden dark:block',
        })
        assert.ok(html.includes(`src="${getAssetUrl('VN', 'icon')}"`))
        assert.ok(html.includes('class="logo dark:hidden"'))
        assert.ok(
            html.includes(`src="${getAssetUrl('VN', 'icon', { dark: true })}"`),
        )
        assert.ok(html.includes('class="logo hidden dark:block"'))
        assert.equal(
            render({
                airline: 'QH',
                type: 'logo',
                lightClass: 'dark:hidden',
            }).match(/<img/g).length,
            1,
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

    it('renders both files with lightClass and darkClass', () => {
        const html = renderWith(AllianceLogo, {
            alliance: 'Star Alliance',
            lightClass: 'dark:hidden',
            darkClass: 'hidden dark:block',
        })
        assert.equal(html.match(/<img/g).length, 2)
        assert.ok(
            html.includes(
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
            themed: {
                lightClass: 'dark:hidden',
                darkClass: 'hidden dark:block',
            },
        })
        assert.deepEqual(srcs(html), [
            getAssetUrl('VN', 'icon'),
            getAssetUrl('VN', 'icon', { dark: true }),
            getAssetUrl('AF', 'icon'),
            getAssetUrl('AF', 'icon', { dark: true }),
            getAssetUrl('VN', 'icon'),
            getAssetUrl('BL', 'icon'),
            getAssetUrl('VN', 'icon'),
            getAllianceAssetUrl('SkyTeam', 'icon'),
        ])
        assert.ok(html.includes('alt="Pacific Airlines"'))
    })
})
