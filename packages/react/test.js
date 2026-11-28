// Renders AirlineLogo on the server against the soaring-symbols build in
// the repo's dist/ (`npm test` at the root builds it first)
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { getAirline, getAllianceAssetUrl, getAssetUrl } from 'soaring-symbols'
import { AirlineLogo, AllianceLogo } from '@soaring-symbols/react'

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

    it('switches to the dark file with theme="system"', () => {
        const html = render({ airline: 'VN', theme: 'system' })
        assert.match(html, /^<picture><source /)
        assert.ok(
            html.includes(
                `srcSet="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        assert.ok(html.includes('media="(prefers-color-scheme: dark)"'))
    })

    it('stays a plain img with theme="system" when there is no dark file', () => {
        // Bamboo Airways' logo neither reads on dark nor has a mono
        assert.match(
            render({ airline: 'QH', type: 'logo', theme: 'system' }),
            /^<img /,
        )
    })

    it('passes other props to the img, alt included', () => {
        const html = render({
            airline: 'VN',
            className: 'logo',
            alt: '',
        })
        assert.ok(html.includes(`src="${getAssetUrl('VN', 'icon')}"`))
        assert.ok(html.includes('class="logo"'))
        assert.ok(html.includes('alt=""'))
    })

    it('shows the dark file with theme="dark", else the color one', () => {
        assert.ok(
            render({ airline: 'VN', theme: 'dark' }).includes(
                `src="${getAssetUrl('VN', 'icon', { dark: true })}"`,
            ),
        )
        // Bamboo Airways' logo has no dark file
        assert.ok(
            render({ airline: 'QH', type: 'logo', theme: 'dark' }).includes(
                `src="${getAssetUrl('QH', 'logo')}"`,
            ),
        )
    })

    it('renders both files with theme="class"', () => {
        const html = render({
            airline: 'VN',
            className: 'logo',
            theme: 'class',
        })
        assert.equal(
            html,
            `<img src="${getAssetUrl('VN', 'icon')}" alt="Vietnam Airlines" width="24" height="24" loading="lazy" decoding="async" data-theme="light" class="logo dark:hidden"/>` +
                `<img src="${getAssetUrl('VN', 'icon', { dark: true })}" alt="Vietnam Airlines" width="24" height="24" loading="lazy" decoding="async" data-theme="dark" class="logo hidden dark:block"/>`,
        )
        // One image, without its class, when there is no dark file
        assert.equal(
            render({
                airline: 'QH',
                type: 'logo',
                theme: 'class',
            }).match(/<img/g).length,
            1,
        )
    })

    it('marks each image of theme="class" with data-theme', () => {
        const html = render({ airline: 'VN', theme: 'class' })
        assert.match(html, /<img[^>]*data-theme="light"[^>]*>/)
        assert.match(html, /<img[^>]*data-theme="dark"[^>]*>/)
        assert.ok(!html.includes('lightclass') && !html.includes('darkclass'))
    })

    it('refuses an unknown theme or variant', () => {
        for (const props of [
            { airline: 'VN', theme: 'auto' },
            { airline: 'VN', variant: 'dark' },
        ]) {
            assert.throws(() => render(props), TypeError)
        }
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

describe('AllianceLogo (React)', () => {
    const renderAlliance = (props) =>
        renderToStaticMarkup(createElement(AllianceLogo, props))

    it('renders the icon of an alliance by name or slug', () => {
        const html = renderAlliance({ alliance: 'SkyTeam' })
        assert.ok(
            html.includes(`src="${getAllianceAssetUrl('SkyTeam', 'icon')}"`),
        )
        assert.ok(html.includes('alt="SkyTeam"'))
        assert.equal(renderAlliance({ alliance: 'skyteam' }), html)
    })

    it('renders both files with theme="class"', () => {
        const html = renderAlliance({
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

    it('renders the fallback for an alliance without the file', () => {
        assert.equal(
            renderAlliance({ alliance: 'U-FLY Alliance', fallback: 'U' }),
            'U',
        )
        assert.equal(renderAlliance({ alliance: 'Nowhere' }), '')
    })

    it('refuses a type alliances have none of', () => {
        assert.throws(
            () => renderAlliance({ alliance: 'SkyTeam', type: 'tail' }),
            TypeError,
        )
    })
})

describe('several marks in one tree (React)', () => {
    const themed = { theme: 'class' }
    const srcs = (html) => [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1])

    it('renders each leg of a connecting itinerary', () => {
        // HAN-CDG on Vietnam Airlines, then CDG-JFK on Air France
        const html = renderToStaticMarkup(
            createElement(
                'ol',
                null,
                ['VN', 'AF'].map((code) =>
                    createElement(
                        'li',
                        { key: code },
                        createElement(AirlineLogo, {
                            airline: code,
                            ...themed,
                        }),
                    ),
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

    it('renders a codeshare: the airline selling it, then the one flying it', () => {
        const html = renderToStaticMarkup(
            createElement(
                'p',
                null,
                createElement(AirlineLogo, { airline: 'VN' }),
                'VN 1234 operated by ',
                createElement(AirlineLogo, { airline: 'BL' }),
            ),
        )
        assert.deepEqual(srcs(html), [
            getAssetUrl('VN', 'icon'),
            getAssetUrl('BL', 'icon'),
        ])
        assert.ok(html.includes('alt="Pacific Airlines"'))
    })

    it('renders an airline and its alliance next to each other', () => {
        const html = renderToStaticMarkup(
            createElement(
                'span',
                null,
                createElement(AirlineLogo, { airline: 'VN', size: 32 }),
                createElement(AllianceLogo, { alliance: 'SkyTeam', size: 32 }),
            ),
        )
        assert.deepEqual(srcs(html), [
            getAssetUrl('VN', 'icon'),
            getAllianceAssetUrl('SkyTeam', 'icon'),
        ])
        assert.equal(html.match(/width="32"/g).length, 2)
    })

    it('renders the same airline twice alike', () => {
        const one = render({ airline: 'VN', ...themed })
        const html = renderToStaticMarkup(
            createElement(
                'div',
                null,
                createElement(AirlineLogo, { airline: 'VN', ...themed }),
                createElement(AirlineLogo, { airline: 'HVN', ...themed }),
            ),
        )
        assert.equal(html, `<div>${one}${one}</div>`)
    })
})
