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

    it('switches to the dark file with theme="system"', async () => {
        const html = await render({ airline: 'VN', theme: 'system' })
        assert.match(html, /^<picture><source /)
        assert.ok(
            html.includes(
                `srcset="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        assert.ok(html.includes('media="(prefers-color-scheme: dark)"'))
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

    it('shows the dark file with theme="dark", else the color one', async () => {
        assert.ok(
            (await render({ airline: 'VN', theme: 'dark' })).includes(
                `src="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        // Bamboo Airways' logo has no dark file
        assert.ok(
            (
                await render({ airline: 'QH', type: 'logo', theme: 'dark' })
            ).includes(`src="${getAssetUrl('QH', 'logo')}"`),
        )
    })

    it('renders both files with theme="class"', async () => {
        const html = await render({
            airline: 'VN',
            class: 'logo',
            theme: 'class',
        })
        assert.ok(html.includes(`src="${getAssetUrl('VN', 'icon')}"`))
        assert.ok(html.includes('class="logo dark:hidden"'))
        assert.ok(
            html.includes(`src="${getAssetUrl('VN', 'icon', { dark: true })}"`),
        )
        assert.ok(html.includes('class="logo hidden dark:block"'))
        assert.equal(
            (
                await render({
                    airline: 'QH',
                    type: 'logo',
                    theme: 'class',
                })
            ).match(/<img/g).length,
            1,
        )
    })

    it('marks each image of theme="class" with data-theme', async () => {
        const html = await render({ airline: 'VN', theme: 'class' })
        assert.match(html, /<img[^>]*data-theme="light"[^>]*>/)
        assert.match(html, /<img[^>]*data-theme="dark"[^>]*>/)
        assert.ok(!html.includes('lightclass') && !html.includes('darkclass'))
    })

    it('refuses an unknown theme or variant', async () => {
        for (const props of [
            { airline: 'VN', theme: 'auto' },
            { airline: 'VN', variant: 'dark' },
        ]) {
            await assert.rejects(() => render(props), TypeError)
        }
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

    it('renders both files with theme="class"', async () => {
        const html = await renderWith(AllianceLogo, {
            alliance: 'Star Alliance',
            theme: 'class',
        })
        assert.equal(html.match(/<img/g).length, 2)
        assert.ok(
            html.includes(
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
    const themed = { theme: 'class' }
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
            getAssetUrl('VN', 'icon'),
            getAssetUrl('VN', 'icon', { dark: true }),
            getAssetUrl('AF', 'icon'),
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
