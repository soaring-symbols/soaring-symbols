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

    it('puts a fractional size in the style, in pixels', () => {
        for (const size of [20.5, '20.5']) {
            const html = render({ airline: 'VN', size })
            assert.ok(!html.includes('width="'))
            assert.ok(html.includes('style="width:20.5px;height:20.5px"'))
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

    it('renders the fallback for an unknown airline or a missing file', () => {
        assert.equal(render({ airline: 'ZZZZ' }), '')
        assert.equal(
            render({ airline: 'VN', type: 'tail', fallback: 'VN' }),
            'VN',
        )
    })

    it('paints a mono mark in a color as a masked span', () => {
        const html = render({
            airline: 'VN',
            variant: 'mono',
            color: 'currentColor',
            style: { opacity: 0.5 },
        })
        assert.match(html, /^<span role="img" aria-label="Vietnam Airlines"/)
        assert.ok(html.includes(getAssetUrl('VN', 'icon', { mono: true })))
        assert.match(
            html,
            /width:24px;height:24px;background-color:currentColor;/,
        )
        assert.match(html, /;-webkit-mask:url\(/)
        assert.match(html, /;mask:url\(/)
        assert.ok(html.endsWith('opacity:0.5"></span>'))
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
        assert.equal(
            render({
                airline: 'QH',
                type: 'logo',
                variant: 'mono',
                color: 'red',
                fallback: 'QH',
            }),
            'QH',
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
            renderToStaticMarkup(
                createElement(AllianceLogo, {
                    alliance: 'SkyTeam',
                    baseUrl: '',
                }),
            ).includes('src="/alliances/skyteam/icon.svg"'),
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

    it('shows an alliance\'s dark file with variant="dark"', () => {
        assert.ok(
            renderAlliance({
                alliance: 'Star Alliance',
                variant: 'dark',
            }).includes(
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
    // On a dark background, the page picks the dark files
    const themed = { variant: 'dark' }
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
            getAssetUrl('VN', 'icon', { dark: true }),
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
