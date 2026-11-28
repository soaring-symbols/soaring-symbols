// Renders AirlineLogo on the server against the soaring-symbols build in
// the repo's dist/ (`npm test` at the root builds it first). Node can't
// import a .svelte file, so the test compiles it next to mark.js first.
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compile } from 'svelte/compiler'
import { createRawSnippet } from 'svelte'
import { render as renderServer } from 'svelte/server'
import { getAirline, getAssetUrl } from 'soaring-symbols'

const source = fileURLToPath(new URL('AirlineLogo.svelte', import.meta.url))
const compiled = fileURLToPath(new URL('.AirlineLogo.test.js', import.meta.url))
let AirlineLogo

before(async () => {
    const { js } = compile(readFileSync(source, 'utf8'), {
        filename: source,
        generate: 'server',
    })
    writeFileSync(compiled, js.code)
    AirlineLogo = (await import(compiled)).default
})
after(() => rmSync(compiled, { force: true }))

// The markup without Svelte's hydration comments
const render = (props) =>
    renderServer(AirlineLogo, { props }).body.replace(/<!--[^>]*-->/g, '')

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
