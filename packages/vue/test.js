// Renders AirlineLogo on the server against the soaring-symbols build in
// the repo's dist/ (`npm test` at the root builds it first)
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { getAirline, getAssetUrl } from 'soaring-symbols'
import { AirlineLogo } from '@soaring-symbols/vue'

const render = (props, slots) =>
    renderToString(createSSRApp({ render: () => h(AirlineLogo, props, slots) }))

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

    it('switches to the dark file with variant="auto"', async () => {
        const html = await render({ airline: 'VN', variant: 'auto' })
        assert.match(html, /^<picture><source /)
        assert.ok(
            html.includes(
                `srcset="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        assert.ok(html.includes('media="(prefers-color-scheme: dark)"'))
    })

    it('links under baseUrl and passes other attributes to the img', async () => {
        const html = await render({
            airline: 'VN',
            baseUrl: '/ss',
            class: 'logo',
        })
        assert.ok(html.includes('src="/ss/airlines/vietnam-airlines/icon.svg"'))
        assert.ok(html.includes('class="logo"'))
    })

    it('shows the dark file with dark, else the one variant names', async () => {
        assert.ok(
            (await render({ airline: 'VN', dark: true })).includes(
                `src="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        assert.match(
            await render({ airline: 'VN', variant: 'auto', dark: true }),
            /^<img /,
        )
        assert.ok(
            (
                await render({ airline: 'QH', type: 'logo', dark: true })
            ).includes(`src="${getAssetUrl('QH', 'logo')}"`),
        )
    })

    it('renders both files with light-class and dark-class', async () => {
        const html = await render({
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
            (
                await render({
                    airline: 'QH',
                    type: 'logo',
                    lightClass: 'dark:hidden',
                })
            ).match(/<img/g).length,
            1,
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

    it('renders the fallback slot for an unknown airline', async () => {
        assert.equal(await render({ airline: 'ZZZZ' }), '<!---->')
        assert.equal(
            await render({ airline: 'ZZZZ' }, { fallback: () => 'ZZ' }),
            '<!--[-->ZZ<!--]-->',
        )
    })
})
