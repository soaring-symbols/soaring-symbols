// Renders AirlineLogo on the server against the soaring-symbols build in
// the repo's dist/ (`npm test` at the root builds it first)
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { getAirline, getAssetUrl } from 'soaring-symbols'
import { AirlineLogo } from '@soaring-symbols/react'

const render = (props) =>
    renderToStaticMarkup(createElement(AirlineLogo, props))

describe('AirlineLogo (React)', () => {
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
                `srcSet="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        assert.ok(html.includes('media="(prefers-color-scheme: dark)"'))
    })

    it('stays a plain img with variant="auto" when there is no dark file', () => {
        // Bamboo Airways' logo neither reads on dark nor has a mono
        assert.match(
            render({ airline: 'QH', type: 'logo', variant: 'auto' }),
            /^<img /,
        )
    })

    it('links under baseUrl and passes other props to the img', () => {
        const html = render({
            airline: 'VN',
            baseUrl: '/ss',
            className: 'logo',
            alt: '',
        })
        assert.ok(html.includes('src="/ss/airlines/vietnam-airlines/icon.svg"'))
        assert.ok(html.includes('class="logo"'))
        assert.ok(html.includes('alt=""'))
    })

    it('shows the dark file with dark, else the one variant names', () => {
        assert.ok(
            render({ airline: 'VN', dark: true }).includes(
                `src="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        // dark wins over auto: no <picture> left to switch
        assert.match(
            render({ airline: 'VN', variant: 'auto', dark: true }),
            /^<img /,
        )
        // Bamboo Airways' logo has no dark file
        assert.ok(
            render({ airline: 'QH', type: 'logo', dark: true }).includes(
                `src="${getAssetUrl('QH', 'logo')}"`,
            ),
        )
    })

    it('renders both files with lightClass and darkClass', () => {
        const html = render({
            airline: 'VN',
            className: 'logo',
            lightClass: 'dark:hidden',
            darkClass: 'hidden dark:block',
        })
        assert.equal(
            html,
            `<img src="${getAssetUrl('VN', 'icon')}" alt="Vietnam Airlines" width="24" height="24" loading="lazy" decoding="async" class="logo dark:hidden"/>` +
                `<img src="${getAssetUrl('VN', 'icon', { dark: true })}" alt="Vietnam Airlines" width="24" height="24" loading="lazy" decoding="async" class="logo hidden dark:block"/>`,
        )
        // One image, without lightClass, when there is no dark file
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
            style: { opacity: 0.5 },
        })
        assert.ok(!html.includes('width="'))
        assert.ok(html.includes('style="width:4rem;height:4rem;opacity:0.5"'))
        assert.ok(render({ airline: 'VN', size: '32' }).includes('width="32"'))
    })

    it('renders the fallback for an unknown airline or a missing file', () => {
        assert.equal(render({ airline: 'ZZZZ' }), '')
        assert.equal(
            render({ airline: 'VN', type: 'tail', fallback: 'VN' }),
            'VN',
        )
    })

    it('refuses an unknown variant', () => {
        assert.throws(
            () => render({ airline: 'VN', variant: 'neon' }),
            TypeError,
        )
    })
})
