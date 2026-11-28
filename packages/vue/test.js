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

    it('renders the fallback slot for an unknown airline', async () => {
        assert.equal(await render({ airline: 'ZZZZ' }), '<!---->')
        assert.equal(
            await render({ airline: 'ZZZZ' }, { fallback: () => 'ZZ' }),
            '<!--[-->ZZ<!--]-->',
        )
    })
})
