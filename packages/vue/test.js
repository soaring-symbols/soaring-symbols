// Renders AirlineLogo on the server against the soaring-symbols build in
// the repo's dist/ (`npm test` at the root builds it first)
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { getAirline, getAllianceAssetUrl, getAssetUrl } from 'soaring-symbols'
import { AirlineLogo, AllianceLogo } from '@soaring-symbols/vue'

const renderWith = (component, props, slots) =>
    renderToString(createSSRApp({ render: () => h(component, props, slots) }))
const render = (props, slots) => renderWith(AirlineLogo, props, slots)

describe('AirlineLogo (Vue)', () => {
    it('renders an img by IATA code, named after the airline', async () => {
        const html = await render({ airline: 'VN' })
        assert.match(html, /^<img /)
        assert.ok(html.includes(`src="${getAssetUrl('VN', 'icon')}"`))
        assert.ok(html.includes('alt="Vietnam Airlines"'))
        assert.ok(html.includes('width="24"'))
    })

    it('takes an Airline object, a type, a variant and a size', async () => {
        const html = await render({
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

    it('passes other attributes to the img, alt included', async () => {
        const html = await render({
            airline: 'VN',
            class: 'logo',
            alt: '',
        })
        assert.ok(html.includes(`src="${getAssetUrl('VN', 'icon')}"`))
        assert.ok(html.includes('class="logo"'))
        // Vue writes an empty alt as a bare attribute, the same in HTML
        assert.match(html, / alt(="")?[ >]/)
    })

    it('shows the dark file with variant="dark"', async () => {
        assert.ok(
            (await render({ airline: 'VN', variant: 'dark' })).includes(
                `src="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
    })

    it('falls back to the color file for a mark without a dark one', async () => {
        // Bamboo Airways' logo has no dark file
        assert.ok(
            (
                await render({ airline: 'QH', type: 'logo', variant: 'dark' })
            ).includes(`src="${getAssetUrl('QH', 'logo')}"`),
        )
    })

    it('paints a mono mark in a color as a masked span', async () => {
        const html = await render({
            airline: 'VN',
            variant: 'mono',
            color: 'currentColor',
            style: 'opacity:0.5',
        })
        assert.match(html, /^<span role="img" aria-label="Vietnam Airlines"/)
        assert.ok(html.includes(getAssetUrl('VN', 'icon', { mono: true })))
        assert.match(
            html,
            /width:24px;height:24px;background-color:currentColor;/,
        )
        assert.match(html, /;-webkit-mask:url\(/)
        assert.match(html, /;mask:url\(/)
        assert.ok(html.endsWith('opacity:0.5;"></span>'))
        assert.match(
            await render({
                airline: 'VN',
                variant: 'mono',
                color: 'red',
                alt: '',
            }),
            /^<span aria-hidden="true" style=/,
        )
    })

    it('takes a color for mono marks only', async () => {
        assert.equal(
            await render({ airline: 'VN', color: 'red' }),
            await render({ airline: 'VN' }),
        )
        assert.equal(
            await render({ airline: 'VN', variant: 'dark', color: 'red' }),
            await render({ airline: 'VN', variant: 'dark' }),
        )
        // Bamboo Airways' logo has no mono file
        assert.equal(
            await render(
                { airline: 'QH', type: 'logo', variant: 'mono', color: 'red' },
                { fallback: () => 'QH' },
            ),
            '<!--[-->QH<!--]-->',
        )
    })

    it('escapes the URL in the mask', async () => {
        const html = await render({
            airline: 'VN',
            variant: 'mono',
            color: 'red',
            baseUrl: 'https://cdn.example.com/a"b',
        })
        assert.ok(
            html.includes('url(&quot;https://cdn.example.com/a\\&quot;b/'),
        )
    })

    it('links the files under baseUrl', async () => {
        const at = { baseUrl: '/marks/' }
        assert.ok(
            (await render({ airline: 'VN', ...at })).includes(
                'src="/marks/airlines/vietnam-airlines/icon.svg"',
            ),
        )
        // The color file stands in for a missing dark one there too
        assert.ok(
            (
                await render({
                    airline: 'QH',
                    type: 'logo',
                    variant: 'dark',
                    ...at,
                })
            ).includes(`src="${getAssetUrl('QH', 'logo', at)}"`),
        )
        assert.ok(
            (
                await render({
                    airline: 'VN',
                    variant: 'mono',
                    color: 'red',
                    ...at,
                })
            ).includes(
                `url(&quot;${getAssetUrl('VN', 'icon', { ...at, mono: true })}&quot;)`,
            ),
        )
        // An empty one links them from the site's root
        assert.ok(
            (
                await renderWith(AllianceLogo, {
                    alliance: 'SkyTeam',
                    baseUrl: '',
                })
            ).includes('src="/alliances/skyteam/icon.svg"'),
        )
    })

    it('refuses an unknown variant', async () => {
        await assert.rejects(
            () => render({ airline: 'VN', variant: 'neon' }),
            TypeError,
        )
    })

    it('puts a CSS length in the style, pixels in the attributes', async () => {
        const html = await render({
            airline: 'VN',
            size: '4rem',
            style: 'opacity:0.5',
        })
        assert.ok(!html.includes('width="'))
        assert.ok(html.includes('style="width:4rem;height:4rem;opacity:0.5;"'))
        assert.ok(
            (await render({ airline: 'VN', size: '32' })).includes(
                'width="32"',
            ),
        )
    })

    it('puts a fractional size in the style, in pixels', async () => {
        for (const size of [20.5, '20.5']) {
            const html = await render({ airline: 'VN', size })
            assert.ok(!html.includes('width="'))
            assert.ok(html.includes('style="width:20.5px;height:20.5px;"'))
        }
    })

    it('takes the year of an older mark as a number or a string', async () => {
        const props = { airline: 'sun-phuquoc-airways', type: 'logo' }
        const html = await render({ ...props, since: 2025 })
        assert.ok(html.includes('/history/2025/logo.svg'))
        assert.equal(await render({ ...props, since: '2025' }), html)
    })

    it('shows one of the other tails by its slug', async () => {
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
            (await render({ airline, type: 'tail', tail: 'test' })).includes(
                `src="${getAssetUrl(airline, 'tail', options)}"`,
            ),
        )
        assert.ok(
            (
                await render({
                    airline,
                    type: 'tail',
                    tail: 'test',
                    variant: 'dark',
                })
            ).includes('/tails/test/tail-dark.svg'),
        )
    })

    it('renders the fallback slot for an unknown airline', async () => {
        assert.equal(await render({ airline: 'ZZZZ' }), '<!---->')
        assert.equal(
            await render({ airline: 'ZZZZ' }, { fallback: () => 'ZZ' }),
            '<!--[-->ZZ<!--]-->',
        )
    })
})

describe('AllianceLogo (Vue)', () => {
    it('renders the icon of an alliance by name or slug', async () => {
        const html = await renderWith(AllianceLogo, { alliance: 'SkyTeam' })
        assert.ok(
            html.includes(`src="${getAllianceAssetUrl('SkyTeam', 'icon')}"`),
        )
        assert.ok(html.includes('alt="SkyTeam"'))
        assert.equal(
            await renderWith(AllianceLogo, { alliance: 'skyteam' }),
            html,
        )
    })

    it('shows an alliance\'s dark file with variant="dark"', async () => {
        assert.ok(
            (
                await renderWith(AllianceLogo, {
                    alliance: 'Star Alliance',
                    variant: 'dark',
                })
            ).includes(
                `src="${getAllianceAssetUrl('Star Alliance', 'icon', { dark: true })}"`,
            ),
        )
    })

    it('renders the fallback slot for an alliance without the file', async () => {
        assert.equal(
            await renderWith(
                AllianceLogo,
                { alliance: 'U-FLY Alliance' },
                { fallback: () => 'U' },
            ),
            '<!--[-->U<!--]-->',
        )
    })
})

describe('several marks in one tree (Vue)', () => {
    // On a dark background, the page picks the dark files
    const themed = { variant: 'dark' }
    const srcs = (html) => [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1])
    const renderTree = (tree) => renderToString(createSSRApp({ render: tree }))

    it('renders each leg of a connecting itinerary', async () => {
        // HAN-CDG on Vietnam Airlines, then CDG-JFK on Air France
        const html = await renderTree(() =>
            h(
                'ol',
                ['VN', 'AF'].map((code) =>
                    h('li', { key: code }, [
                        h(AirlineLogo, { airline: code, ...themed }),
                    ]),
                ),
            ),
        )
        assert.deepEqual(srcs(html), [
            getAssetUrl('VN', 'icon', { dark: true }),
            getAssetUrl('AF', 'icon', { dark: true }),
        ])
    })

    it('renders a codeshare: the airline selling it, then the one flying it', async () => {
        const html = await renderTree(() =>
            h('p', [
                h(AirlineLogo, { airline: 'VN' }),
                'VN 1234 operated by ',
                h(AirlineLogo, { airline: 'BL' }),
            ]),
        )
        assert.deepEqual(srcs(html), [
            getAssetUrl('VN', 'icon'),
            getAssetUrl('BL', 'icon'),
        ])
        assert.ok(html.includes('alt="Pacific Airlines"'))
    })

    it('renders an airline and its alliance next to each other', async () => {
        const html = await renderTree(() =>
            h('span', [
                h(AirlineLogo, { airline: 'VN', size: 32 }),
                h(AllianceLogo, { alliance: 'SkyTeam', size: 32 }),
            ]),
        )
        assert.deepEqual(srcs(html), [
            getAssetUrl('VN', 'icon'),
            getAllianceAssetUrl('SkyTeam', 'icon'),
        ])
        assert.equal(html.match(/width="32"/g).length, 2)
    })
})
