// Tests for the built package in dist/. Run with `npm test` (builds first).
import { Resvg } from '@resvg/resvg-js'
import { describe, it, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { optimize } from 'svgo'
import svgoConfig from '../svgo.config.mjs'
import {
    ALLIANCE_TYPES,
    borrowedEra,
    darkSource,
    findDarkProblems,
    findHistoryProblems,
    getAirlineAssets,
    getAirlineHistory,
    getAssetDirs,
    findTailFolderProblems,
    isHistoryDir,
    removeDerivedMonos,
    toSlug,
    writeDerivedMonos,
} from '../utils/index.js'
import {
    normalizeAlliances,
    normalizeCatalog,
    publishCatalog,
} from '../utils/catalog.js'
import {
    findDarkColorWarnings,
    findMissingSince,
    validateAirlines,
    validateAlliances,
} from '../utils/schema.js'
import { findAirportProblems, normalizeAirports } from '../utils/airports.js'
import { selectSvgs } from './lint/changed.js'
import {
    finishNotes,
    frontmatterField,
    groupCommits,
    airlineLines,
    notesProblem,
    releaseTitle,
    renderNotes,
    REPO_URL,
    RELEASES_DIR,
    splitNotesFile,
} from './release-notes.js'
import {
    LINE_DOCS,
    releaseLine,
    releaseRanges,
    setLine,
    staleLines,
} from './release-line.js'
import {
    FRAMEWORK_PACKAGES,
    checkPackageVersion,
    coreDependency,
    isStaleBeta,
    nextFix,
    staleTags,
} from './packages.js'
import { EXCLUDE_FILES } from './lint/exclude.js'
import { BROWSER_CHECKS, DOM_RULES, STRING_RULES } from './lint/rules.js'
import { ruleFillPlacement } from './lint/rule-styling.js'
import { ruleOptimize } from './lint/rule-optimize.js'
import { bboxChanges, optimizeSvg, precisionArg } from './lint/optimize.js'
import { measureBBox, rendersAlike } from './lint/render.js'
import { toCubicPath } from './lint/cubic-path.js'
import { markFromSvg, parseNumbers } from './mark-from-svg.js'
import {
    UnsupportedError,
    largestShift,
    outlineStrokes,
    readSvg,
} from './mark/flatten.js'
import { compareParts, describePart, differing } from './mark/parts.js'
import { comparisonPng } from './mark/picture.js'
import { compareColors, comparePixels } from './mark/verify.js'
import {
    ruleNoGradientTransforms,
    ruleNoNestedGroups,
    ruleOnePathPerColor,
    ruleTitle,
} from './lint/rule-structure.js'
import {
    allianceOf,
    businessModelOf,
    carriedOn,
    extractInfobox,
    firstYear,
    formerNames,
    infoboxParams,
    linkTargets,
    listItems,
    namedDates,
    openingSentence,
} from './sync/wikipedia.js'

const require = createRequire(import.meta.url)

// Run from outside the repo, like a consumer would, so cwd-relative paths fail
process.chdir(tmpdir())

const cjs = require('../dist/index.cjs')
const esm = await import('../dist/index.js')

for (const [format, api] of [
    ['ESM', esm],
    ['CJS', cjs],
]) {
    const {
        listAirlines,
        getAirline,
        findAirlines,
        getAssetPath,
        getAssetUrl,
        listAlliances,
        getAlliance,
        getAllianceAssetPath,
        getAllianceAssetUrl,
    } = api

    describe(`${format} build`, () => {
        it('exports exactly the public API', () => {
            const names = Object.keys(api)
                .filter((key) => key !== 'default' && key !== 'module.exports')
                .sort()
            assert.deepEqual(names, [
                'findAirlines',
                'getAirline',
                'getAlliance',
                'getAllianceAssetPath',
                'getAllianceAssetUrl',
                'getAssetPath',
                'getAssetUrl',
                'listAirlines',
                'listAlliances',
            ])
        })

        describe('listAirlines', () => {
            let airlines
            before(() => (airlines = listAirlines()))

            it('returns every airline, sorted by name', () => {
                assert.ok(airlines.length > 0)
                const names = airlines.map((a) => a.name.toLowerCase())
                assert.deepEqual(names, [...names].sort())
            })

            it('returns a fresh array each call', () => {
                airlines.pop()
                assert.equal(listAirlines().length, airlines.length + 1)
            })

            it('returns frozen airline objects', () => {
                const vna = airlines.find((a) => a.iata === 'VN')
                assert.ok(Object.isFrozen(vna))
                assert.ok(Object.isFrozen(vna.assets.logo.colors))
                assert.throws(() => {
                    vna.name = 'changed'
                }, TypeError)
            })

            it('gives each airline a slug and assets, and no branding.colors', () => {
                for (const a of airlines) {
                    assert.match(a.slug, /^[a-z0-9-]+$/, a.name)
                    assert.equal(typeof a.assets, 'object', a.name)
                    assert.equal(a.branding?.colors, undefined, a.name)
                }
            })
        })

        describe('findAirlines', () => {
            const slugs = (code, options) =>
                findAirlines(code, options).map((a) => a.slug)

            it('lists every holder, getAirline() first', () => {
                for (const a of listAirlines()) {
                    for (const code of [a.iata, a.icao].filter(Boolean)) {
                        const found = findAirlines(code)
                        assert.ok(found.includes(a), `${a.name} by ${code}`)
                        assert.equal(found[0], getAirline(code), code)
                    }
                }
            })

            it('puts active holders before defunct ones', () => {
                assert.deepEqual(slugs('SL'), ['thai-lion-air', 'sas-connect'])
                assert.deepEqual(slugs('AS'), [
                    'alaska-airlines',
                    'hawaiian-airlines',
                ])
                assert.deepEqual(slugs(' bl '), [
                    'pacific-airlines',
                    'jetstar-pacific',
                ])
                assert.deepEqual(slugs('HVN'), ['vietnam-airlines'])
            })

            it('adds former holders only when asked', () => {
                assert.deepEqual(slugs('HA'), [])
                assert.deepEqual(slugs('HA', { former: true }), [
                    'hawaiian-airlines',
                ])
                // A current holder is not listed twice
                assert.deepEqual(slugs('AS', { former: true }), slugs('AS'))
            })

            it('returns a fresh empty array for anything else', () => {
                for (const query of ['XX', 'SL*', 'vietnam-airlines', '', 42]) {
                    assert.deepEqual(findAirlines(query), [], String(query))
                }
                const list = findAirlines('SL')
                list.pop()
                assert.equal(findAirlines('SL').length, 2)
            })
        })

        describe('getAirline', () => {
            it('finds a subsidiary as an airline of its own', () => {
                assert.equal(getAirline('FD')?.name, 'Thai AirAsia')
                assert.equal(
                    getAssetPath('FD', 'logo'),
                    'soaring-symbols/airlines/thai-airasia/logo.svg',
                )
            })

            it('finds an airline without an IATA code by its other keys', () => {
                const vietstar = getAirline('VSM')
                assert.equal(vietstar?.name, 'Vietstar Airlines')
                assert.ok(!('iata' in vietstar))
                assert.equal(getAirline('vietstar-airlines'), vietstar)
                assert.equal(getAirline('undefined'), undefined)
            })

            it('ignores case and surrounding whitespace', () => {
                for (const query of ['vn', 'hvn', '  VIETNAM AIRLINES ']) {
                    assert.equal(getAirline(query)?.slug, 'vietnam-airlines')
                }
            })

            it('finds every airline by each of its keys', () => {
                for (const a of listAirlines()) {
                    for (const key of [a.slug, a.name]) {
                        assert.equal(getAirline(key), a, `${a.name} by ${key}`)
                    }
                    // A defunct airline's code may have been reassigned, and
                    // then finds the active airline that holds it now; a
                    // brand flying under its parent's codes finds the parent,
                    // and an IATA controlled duplicate the unstarred holder
                    for (const field of ['iata', 'icao']) {
                        if (!a[field]) continue
                        const found = getAirline(a[field])
                        const label = `${a.name} by ${a[field]}`
                        if (found === a) continue
                        assert.equal(found[field], a[field], label)
                        assert.ok(!found.defunct, label)
                        assert.ok(
                            a.defunct ||
                                a.parent === found.slug ||
                                (field === 'iata' &&
                                    a.iata_duplicate &&
                                    !found.iata_duplicate),
                            label,
                        )
                    }
                }
            })

            it('finds a renamed airline by its former slug and name', () => {
                const trinity = api.getAirline('trinity-airways')
                assert.deepEqual(
                    trinity.former.map((f) => f.slug),
                    ['hansung-airlines', 'tway-air'],
                )
                // Removed in 0.4: `former` holds them
                assert.equal(trinity.previous_names, undefined)
                assert.equal(trinity.previous_slugs, undefined)
                assert.equal(api.getAirline('tway-air'), trinity)
                assert.equal(api.getAirline("T'way Air"), trinity)
                assert.equal(api.getAirline('TW'), trinity)
                assert.equal(
                    api.getAssetPath('tway-air', 'logo'),
                    'soaring-symbols/airlines/trinity-airways/logo.svg',
                )
                // Its T'way Air logo is in its history, under the new slug
                assert.equal(
                    api.getAssetPath('tway-air', 'logo', { since: 2010 }),
                    'soaring-symbols/airlines/trinity-airways/history/2010/logo.svg',
                )
            })

            it('finds an airline by its aliases and their slugs', () => {
                const connect = api.getAirline('sas-connect')
                assert.deepEqual(connect.aliases, [
                    {
                        name: 'Scandinavian Airlines Connect',
                        slug: 'scandinavian-airlines-connect',
                    },
                ])
                assert.equal(
                    api.getAirline('Scandinavian Airlines Connect'),
                    connect,
                )
                assert.equal(
                    api.getAirline('scandinavian-airlines-connect'),
                    connect,
                )
                assert.equal(
                    api.getAssetPath('scandinavian-airlines-connect', 'logo'),
                    'soaring-symbols/airlines/sas-connect/logo.svg',
                )
                // SWISS was its name in releases before it took its full one:
                // the old slug keeps finding it and its files
                const swiss = api.getAirline('swiss-international-air-lines')
                assert.deepEqual(swiss.aliases, [
                    { name: 'SWISS', slug: 'swiss' },
                ])
                assert.equal(api.getAirline('SWISS'), swiss)
                assert.equal(api.getAirline('swiss'), swiss)
                assert.equal(
                    api.getAssetPath('swiss', 'logo'),
                    'soaring-symbols/airlines/swiss-international-air-lines/logo.svg',
                )
            })

            it('finds an airline by its former codes when no airline has them now', () => {
                const serbia = getAirline('air-serbia')
                assert.equal(getAirline('JAT'), serbia)
                assert.equal(getAirline('jat'), serbia)
                // Every former code finds an airline that has it now, or
                // else the airline that had it
                for (const a of listAirlines()) {
                    for (const item of a.former ?? []) {
                        for (const field of ['iata', 'icao']) {
                            const code = item[field]
                            if (!code) continue
                            const holder = listAirlines().find(
                                (b) => b[field] === code,
                            )
                            const found = getAirline(code)
                            const label = `${a.name} by former ${code}`
                            if (holder) assert.equal(found[field], code, label)
                            else assert.equal(found, a, label)
                        }
                    }
                }
            })

            it('finds the holder without iata_duplicate by a shared IATA code', () => {
                const thai = getAirline('thai-lion-air')
                const sas = getAirline('sas-connect')
                assert.equal(sas.iata, thai.iata)
                assert.equal(sas.iata_duplicate, true)
                assert.equal(getAirline(thai.iata), thai)
                assert.equal(getAirline(sas.icao), sas)
                // IATA's own notation finds the starred holder
                assert.equal(getAirline(`${sas.iata}*`), sas)
                assert.equal(getAirline(' sl* '), sas)
                // and only a starred one
                assert.equal(getAirline('VN*'), undefined)
            })

            it('finds the parent by a code a brand flies under', () => {
                const hawaiian = getAirline('hawaiian-airlines')
                const alaska = getAirline('alaska-airlines')
                assert.equal(hawaiian.parent, alaska.slug)
                assert.equal(hawaiian.iata, alaska.iata)
                assert.equal(getAirline(hawaiian.iata), alaska)
                assert.equal(getAirline(hawaiian.icao), alaska)
                // Its own former codes still find it
                assert.equal(getAirline('HA'), hawaiian)
                assert.equal(getAirline('HAL'), hawaiian)
            })

            it('returns undefined for unknown or empty queries', () => {
                for (const query of ['ZZZZ', '', '   ', undefined, null, 42]) {
                    assert.equal(getAirline(query), undefined, String(query))
                }
            })
        })

        describe('getAssetUrl', () => {
            const { version } = JSON.parse(
                readFileSync(
                    fileURLToPath(new URL('../package.json', import.meta.url)),
                    'utf8',
                ),
            )
            const cdn = `https://cdn.jsdelivr.net/npm/soaring-symbols@${version}/dist`

            it('links the file on jsDelivr, pinned to this release', () => {
                assert.equal(
                    getAssetUrl('VN', 'logo'),
                    `${cdn}/airlines/vietnam-airlines/logo.svg`,
                )
                assert.equal(
                    getAssetUrl('VN', 'icon', { dark: true }),
                    `${cdn}/airlines/vietnam-airlines/icon-dark.svg`,
                )
            })

            it('links it under another base URL', () => {
                assert.equal(
                    getAssetUrl('VN', 'logo', {
                        mono: true,
                        baseUrl: '/static/soaring-symbols/',
                    }),
                    '/static/soaring-symbols/airlines/vietnam-airlines/logo-mono.svg',
                )
            })

            it('returns undefined where getAssetPath() does', () => {
                assert.equal(getAssetUrl('VN', 'tail'), undefined)
                assert.equal(getAssetUrl('ZZZZ', 'logo'), undefined)
            })

            it('links an alliance file', () => {
                assert.equal(
                    getAllianceAssetUrl('Star Alliance', 'logo'),
                    getAllianceAssetPath('Star Alliance', 'logo')?.replace(
                        'soaring-symbols/',
                        `${cdn}/`,
                    ),
                )
            })
        })

        describe('getAssetPath', () => {
            it('returns the package path of a color asset', () => {
                assert.equal(
                    getAssetPath('VN', 'logo'),
                    'soaring-symbols/airlines/vietnam-airlines/logo.svg',
                )
            })

            it('returns the mono variant when asked', () => {
                assert.equal(
                    getAssetPath('VN', 'logo', { mono: true }),
                    'soaring-symbols/airlines/vietnam-airlines/logo-mono.svg',
                )
            })

            it('returns the dark variant when asked', () => {
                assert.equal(
                    getAssetPath('VN', 'logo', { dark: true }),
                    'soaring-symbols/airlines/vietnam-airlines/logo-dark.svg',
                )
                // Bamboo Airways' logo neither reads on dark nor has a mono
                assert.equal(
                    getAssetPath('QH', 'logo', { dark: true }),
                    undefined,
                )
            })

            it('refuses mono and dark together', () => {
                assert.throws(
                    () =>
                        getAssetPath('VN', 'logo', { mono: true, dark: true }),
                    TypeError,
                )
            })

            it('returns a stacked logo only where there is one', () => {
                assert.equal(
                    getAssetPath('VN', 'logo-stacked', { dark: true }),
                    'soaring-symbols/airlines/vietnam-airlines/logo-stacked-dark.svg',
                )
                // Bamboo Airways has only its horizontal logo
                assert.equal(getAssetPath('QH', 'logo-stacked'), undefined)
                assert.ok(getAssetPath('QH', 'logo'))
                // An alliance has none
                assert.throws(
                    () => getAllianceAssetPath('star-alliance', 'logo-stacked'),
                    TypeError,
                )
            })

            it('accepts an airline object', () => {
                assert.equal(
                    getAssetPath(getAirline('VN'), 'icon'),
                    getAssetPath('VN', 'icon'),
                )
            })

            it('returns undefined when the file does not exist', () => {
                // Aer Lingus' logo is multi-color without a hand-made mono file
                assert.equal(
                    getAssetPath('EI', 'logo', { mono: true }),
                    undefined,
                )
                // An icon shipped only as a mono file has no color path
                const monoOnly = {
                    ...getAirline('QF'),
                    assets: {
                        icon: {
                            color: false,
                            mono: true,
                            dark: true,
                            colors: [],
                        },
                    },
                }
                assert.equal(getAssetPath(monoOnly, 'icon'), undefined)
                assert.ok(getAssetPath(monoOnly, 'icon', { mono: true }))
            })

            it('returns an older mark from the history with since', () => {
                const airline = {
                    ...getAirline('VN'),
                    history: [
                        {
                            since: 1989,
                            assets: {
                                logo: {
                                    color: true,
                                    mono: false,
                                    colors: ['#00579c', '#d99e09'],
                                },
                            },
                        },
                    ],
                }
                assert.equal(
                    getAssetPath(airline, 'logo', { since: 1989 }),
                    'soaring-symbols/airlines/vietnam-airlines/history/1989/logo.svg',
                )
                assert.equal(
                    getAssetPath(airline, 'logo', { since: 1989, mono: true }),
                    undefined,
                )
                assert.equal(
                    getAssetPath(airline, 'icon', { since: 1989 }),
                    undefined,
                )
                assert.equal(
                    getAssetPath(airline, 'logo', { since: 2002 }),
                    undefined,
                )
                assert.equal(
                    getAssetPath('VN', 'logo', { since: 1989 }),
                    undefined,
                )
            })

            it('returns one of the other tails with tail', () => {
                const airline = {
                    ...getAirline('VN'),
                    tails: [
                        {
                            name: 'Dots',
                            slug: 'dots',
                            assets: {
                                tail: {
                                    color: true,
                                    mono: false,
                                    dark: true,
                                    colors: ['#00579c', '#d99e09'],
                                },
                            },
                        },
                    ],
                }
                assert.equal(
                    getAssetPath(airline, 'tail', { tail: 'dots' }),
                    'soaring-symbols/airlines/vietnam-airlines/tails/dots/tail.svg',
                )
                assert.equal(
                    getAssetPath(airline, 'tail', { tail: 'dots', dark: true }),
                    'soaring-symbols/airlines/vietnam-airlines/tails/dots/tail-dark.svg',
                )
                assert.equal(
                    getAssetPath(airline, 'tail', { tail: 'dots', mono: true }),
                    undefined,
                )
                assert.equal(
                    getAssetPath(airline, 'tail', { tail: 'prism' }),
                    undefined,
                )
                assert.equal(
                    getAssetUrl(airline, 'tail', {
                        tail: 'dots',
                        baseUrl: 'https://example.com/ss/',
                    }),
                    'https://example.com/ss/airlines/vietnam-airlines/tails/dots/tail.svg',
                )
                assert.throws(
                    () => getAssetPath(airline, 'logo', { tail: 'dots' }),
                    TypeError,
                )
                assert.throws(
                    () =>
                        getAssetPath(airline, 'tail', {
                            tail: 'dots',
                            since: 1989,
                        }),
                    TypeError,
                )
            })

            it('returns undefined for an unknown airline', () => {
                assert.equal(getAssetPath('ZZZZ', 'logo'), undefined)
            })

            it('throws on an unknown asset type', () => {
                assert.throws(() => getAssetPath('VN', 'banner'), TypeError)
            })

            it('returns a resolvable SVG for every listed asset', () => {
                for (const a of listAirlines()) {
                    const marks = [
                        { assets: a.assets },
                        ...(a.history ?? []),
                        ...(a.tails ?? []).map(({ slug, assets }) => ({
                            tail: slug,
                            assets,
                        })),
                    ]
                    for (const { since, tail, assets } of marks) {
                        for (const [type, info] of Object.entries(assets)) {
                            for (const mono of [false, true]) {
                                const path = getAssetPath(a, type, {
                                    mono,
                                    since,
                                    tail,
                                })
                                const listed = mono ? info.mono : info.color
                                assert.equal(
                                    Boolean(path),
                                    listed,
                                    `${a.slug} ${type}`,
                                )
                                if (!path) continue
                                const svg = readFileSync(
                                    require.resolve(path),
                                    'utf8',
                                )
                                assert.match(svg, /^<svg[\s>]/, path)
                            }
                        }
                    }
                }
            })
        })

        describe('alliances', () => {
            it('lists every alliance airlines name, sorted by name', () => {
                const names = listAlliances().map((a) => a.name)
                assert.deepEqual(
                    names,
                    [...names].sort((a, b) =>
                        a.toLowerCase().localeCompare(b.toLowerCase()),
                    ),
                )
                for (const a of listAirlines()) {
                    for (const { alliance } of [
                        a,
                        ...(a.alliance_history ?? []),
                    ]) {
                        if (alliance) assert.ok(getAlliance(alliance), a.name)
                    }
                }
            })

            it('returns frozen alliances with their assets', () => {
                for (const a of listAlliances()) {
                    assert.ok(Object.isFrozen(a), a.name)
                    assert.equal(typeof a.assets, 'object', a.name)
                }
            })

            it('finds an alliance by name or slug, case-insensitive', () => {
                const star = getAlliance('Star Alliance')
                assert.equal(star.slug, 'star-alliance')
                assert.equal(getAlliance(' star-alliance '), star)
                assert.equal(getAlliance('STAR ALLIANCE'), star)
                assert.equal(getAlliance('SkyTeam').slug, 'skyteam')
                assert.equal(getAlliance('Unknown'), undefined)
                assert.equal(getAlliance(''), undefined)
            })

            it('returns the package path of an alliance file', () => {
                const alliance = {
                    slug: 'star-alliance',
                    assets: {
                        logo: { color: true, mono: true, colors: ['#000000'] },
                    },
                    history: [
                        {
                            since: 1997,
                            assets: {
                                logo: {
                                    color: true,
                                    mono: false,
                                    colors: ['#000000', '#ffffff'],
                                },
                            },
                        },
                    ],
                }
                assert.equal(
                    getAllianceAssetPath(alliance, 'logo'),
                    'soaring-symbols/alliances/star-alliance/logo.svg',
                )
                assert.equal(
                    getAllianceAssetPath(alliance, 'logo', { mono: true }),
                    'soaring-symbols/alliances/star-alliance/logo-mono.svg',
                )
                assert.equal(
                    getAllianceAssetPath(alliance, 'logo', { since: 1997 }),
                    'soaring-symbols/alliances/star-alliance/history/1997/logo.svg',
                )
                assert.equal(getAllianceAssetPath(alliance, 'icon'), undefined)
                assert.equal(getAllianceAssetPath('Unknown', 'logo'), undefined)
                assert.throws(
                    () => getAllianceAssetPath(alliance, 'tail'),
                    TypeError,
                )
            })

            it('points at files the package ships', () => {
                for (const a of listAlliances()) {
                    for (const type of Object.keys(a.assets)) {
                        for (const mono of [false, true]) {
                            const path = getAllianceAssetPath(a, type, { mono })
                            if (path) {
                                assert.ok(
                                    existsSync(require.resolve(path)),
                                    path,
                                )
                            }
                        }
                    }
                }
            })
        })
    })
}

describe('airlines.json schema', () => {
    it('ships a catalog that matches airlines.schema.json', () => {
        const shipped = JSON.parse(
            readFileSync(new URL('../dist/airlines.json', import.meta.url)),
        )
        assert.deepEqual(validateAirlines(shipped, { published: true }), [])
    })

    it('keeps a slug but no assets or history in the repo copy', () => {
        const source = JSON.parse(
            readFileSync(new URL('../airlines.json', import.meta.url)),
        )
        assert.deepEqual(validateAirlines(source), [])
        for (const a of source) {
            assert.match(a.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, a.name)
            assert.equal(a.assets, undefined, a.name)
            assert.equal(a.history, undefined, a.name)
        }
    })

    it('checks branding.dark_color against the marks', () => {
        const shipped = JSON.parse(
            readFileSync(new URL('../dist/airlines.json', import.meta.url)),
        )
        const withEntry = (slug, patch) =>
            shipped.map((a) => (a.slug === slug ? patch(a) : a))
        const keep = (types) => (a) => ({
            ...a,
            branding: { ...a.branding, dark_color: types },
        })
        // TAROM's navy hardly reads on dark: a warning for review, since
        // what the airline does wins, not a problem
        const tarom = withEntry('tarom', keep(['logo']))
        assert.deepEqual(validateAirlines(tarom, { published: true }), [])
        assert.deepEqual(
            findDarkColorWarnings(tarom.filter((a) => a.slug === 'tarom')),
            [
                "TAROM: branding.dark_color keeps the logo in color, but #003366 is under 3:1 on #1e1e1e; check it against the airline's own use",
            ],
        )
        // Marks without branding.since: named when others borrow them
        assert.deepEqual(
            findMissingSince([
                { name: 'A', slug: 'a', branding: {} },
                { name: 'B', slug: 'b', branding: { since: 2020 } },
                { name: 'C', slug: 'c', marks: 'a' },
                { name: 'D', slug: 'd', marks: 'b' },
                { name: 'E', slug: 'e' },
                { name: 'F', slug: 'f', marks: 'a', marks_types: ['icon'] },
            ]),
            [
                'No branding.since on marks other airlines borrow: A; add the year their current marks came in',
                '2 more airline(s) have no branding.since; add it when you know the year',
            ],
        )
        // Vietnam Airlines has no tail
        assert.deepEqual(
            validateAirlines(withEntry('vietnam-airlines', keep(['tail'])), {
                published: true,
            }),
            [
                'Vietnam Airlines: branding.dark_color lists tail, which has no tail.svg',
            ],
        )
        const borrower = shipped.find((a) => a.marks && !a.marks_types)
        assert.deepEqual(
            validateAirlines(withEntry(borrower.slug, keep(['icon'])), {
                published: true,
            }),
            [
                `${borrower.name}: shares its icon with "${borrower.marks}", so set branding.dark_color there`,
            ],
        )
        // With marks_types, only the shared types follow the other airline
        const partial = shipped.find((a) => a.marks_types?.includes('icon'))
        assert.deepEqual(
            validateAirlines(withEntry(partial.slug, keep(['icon'])), {
                published: true,
            }),
            [
                `${partial.name}: shares its icon with "${partial.marks}", so set branding.dark_color there`,
            ],
        )
        assert.deepEqual(
            validateAirlines(withEntry(partial.slug, keep(['logo'])), {
                published: true,
            }),
            [],
        )
        // Not in the repo copy's schema as anything but a list of types
        assert.notDeepEqual(
            validateAirlines(
                JSON.parse(
                    readFileSync(new URL('../airlines.json', import.meta.url)),
                ).map((a) =>
                    a.slug === 'tarom'
                        ? {
                              ...a,
                              branding: { ...a.branding, dark_color: ['wing'] },
                          }
                        : a,
                ),
            ),
            [],
        )
    })

    it('requires logo beside logo-stacked', () => {
        const shipped = JSON.parse(
            readFileSync(new URL('../dist/airlines.json', import.meta.url)),
        )
        const vn = shipped.find((a) => a.slug === 'vietnam-airlines')
        const { logo, ...others } = vn.assets
        const patch = (assets, history) =>
            shipped.map((a) => (a === vn ? { ...a, assets, history } : a))
        assert.deepEqual(
            validateAirlines(patch({ ...vn.assets, 'logo-stacked': logo }), {
                published: true,
            }),
            [],
        )
        assert.deepEqual(
            validateAirlines(
                patch({ ...others, 'logo-stacked': logo }, [
                    {
                        since: 2002,
                        name: 'Vietnam Airlines',
                        until: 2015,
                        assets: { 'logo-stacked': logo },
                    },
                ]),
                { published: true },
            ),
            [
                'Vietnam Airlines: assets has logo-stacked but no logo; an airline with only a vertical lockup keeps it in logo.svg',
                'Vietnam Airlines: history/2002 has logo-stacked but no logo; an airline with only a vertical lockup keeps it in logo.svg',
            ],
        )
    })

    it('requires assets in the published catalog', () => {
        const source = JSON.parse(
            readFileSync(new URL('../airlines.json', import.meta.url)),
        )
        assert.notDeepEqual(validateAirlines(source, { published: true }), [])
    })

    it('rejects a missing, hand-picked or duplicate slug', () => {
        const source = JSON.parse(
            readFileSync(new URL('../airlines.json', import.meta.url)),
        )
        // Two airlines no other one points at, so renaming them breaks no
        // parent, marks or successor
        const referenced = new Set(
            source.flatMap((a) => [a.parent, a.marks, a.successor]),
        )
        const [first, second] = source.filter((a) => !referenced.has(a.slug))
        const rest = source.filter((a) => a !== first && a !== second)
        const { slug, ...unslugged } = first
        assert.notDeepEqual(validateAirlines([unslugged, second, ...rest]), [])
        assert.deepEqual(
            validateAirlines([
                { ...first, slug: `${slug}-x` },
                second,
                ...rest,
            ]),
            [`${first.name}: slug must be "${slug}", not "${slug}-x"`],
        )
        // Two airlines with the same name can't both get its slug
        assert.deepEqual(
            validateAirlines([
                first,
                { ...second, name: first.name, slug },
                ...rest,
            ]),
            [
                `slug "${slug}" is used by more than one airline: ${first.name}, ${first.name}`,
            ],
        )
    })
})

describe('alliances.json schema', () => {
    const read = (file) =>
        JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url)))

    it('ships a catalog that matches alliances.schema.json', () => {
        const shipped = read('dist/alliances.json')
        assert.deepEqual(validateAlliances(shipped, { published: true }), [])
        for (const a of shipped) {
            assert.deepEqual(
                a.assets,
                getAirlineAssets(
                    a.slug,
                    fileURLToPath(
                        new URL('../dist/alliances/', import.meta.url),
                    ),
                ),
                a.slug,
            )
        }
    })

    it('keeps the repo copy tidy, without assets', () => {
        const source = read('alliances.json')
        assert.deepEqual(validateAlliances(source), [])
        assert.deepEqual(normalizeAlliances(source), source)
        assert.notDeepEqual(validateAlliances(source, { published: true }), [])
    })

    it('needs a primary color once an alliance has SVGs', () => {
        const [first, ...rest] = read('dist/alliances.json')
        const icon = {
            color: true,
            mono: true,
            dark: true,
            colors: ['#1a3576'],
        }
        const { branding, ...uncolored } = first
        assert.deepEqual(
            validateAlliances([{ ...uncolored, assets: {} }, ...rest], {
                published: true,
            }).filter((problem) => problem.startsWith(`${first.name}:`)),
            [],
        )
        assert.deepEqual(
            validateAlliances([{ ...uncolored, assets: { icon } }, ...rest], {
                published: true,
            }).filter((problem) => problem.startsWith(`${first.name}:`)),
            [
                `${first.name}: has SVGs in alliances/${first.slug}/, so it needs branding.primary_color`,
            ],
        )
    })

    it('needs one entry per alliance airlines can name', () => {
        const [first, ...rest] = read('alliances.json')
        assert.deepEqual(validateAlliances(rest), [
            `alliances.json has no entry for ${first.name}`,
        ])
        assert.deepEqual(validateAlliances([first, first, ...rest]), [
            `alliances.json lists ${first.name} more than once`,
        ])
        assert.notDeepEqual(
            validateAlliances([{ name: 'Unknown', slug: 'unknown' }, ...rest]),
            [],
        )
        assert.deepEqual(
            validateAlliances([{ ...first, slug: 'x' }, ...rest]),
            [`${first.name}: slug must be "${first.slug}", not "x"`],
        )
    })
})

describe('airports.json (hub coordinates)', () => {
    const read = (file) =>
        JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url)))

    it('ships coordinates for every hub, and only for hubs', () => {
        const catalog = read('dist/airlines.json')
        const shipped = read('dist/airports.json')
        assert.deepEqual(findAirportProblems(shipped, catalog), [])
        assert.deepEqual(
            Object.keys(shipped),
            [...new Set(catalog.flatMap((a) => a.hubs ?? []))].sort(),
        )
    })

    it('reports a hub without coordinates and a malformed entry', () => {
        const airlines = [
            { name: 'Example Air', hubs: ['HAN', 'SGN'] },
            { name: 'Other Air', hubs: ['SGN'] },
        ]
        assert.deepEqual(
            findAirportProblems(
                { HAN: { lat: 21.22, lon: 105.81 }, SGN: { lat: 95, lon: 0 } },
                airlines,
            ),
            ['SGN needs a lat between -90 and 90'],
        )
        assert.deepEqual(
            findAirportProblems({ HAN: { lat: 21.22, lon: 105.81 } }, airlines),
            [
                'SGN is a hub of Example Air, Other Air but has no coordinates; run npm run sync:data -- --write or add it by hand',
            ],
        )
    })

    it('sorts the file and drops airports no airline lists', () => {
        const tidy = normalizeAirports(
            {
                SGN: { lon: 106.65, lat: 10.82 },
                DAD: { lat: 16.04, lon: 108.2 },
                HAN: { lat: 21.22, lon: 105.81 },
            },
            [{ name: 'Example Air', hubs: ['SGN', 'HAN'] }],
        )
        assert.deepEqual(Object.keys(tidy), ['HAN', 'SGN'])
        assert.deepEqual(Object.keys(tidy.SGN), ['lat', 'lon'])
    })
})

describe('renames and mergers (successor)', () => {
    const entry = (name, fields = {}) => ({
        name,
        slug: toSlug(name),
        iata: 'BL',
        icao: 'PIC',
        country: 'VN',
        website: 'https://www.pacificairlines.com',
        branding: { primary_color: '#0b2a63' },
        ...fields,
    })
    const renamed = (name, successor, ceased) =>
        entry(name, { defunct: true, ceased, successor })

    it('accepts a defunct airline whose successor shares its codes', () => {
        assert.deepEqual(
            validateAirlines([
                renamed('Jetstar Pacific', 'pacific-airlines', 2020),
                entry('Pacific Airlines'),
            ]),
            [],
        )
    })

    it('allows a successor only on a defunct airline', () => {
        assert.notDeepEqual(
            validateAirlines([
                entry('Jetstar Pacific', { successor: 'pacific-airlines' }),
                entry('Pacific Airlines', { iata: 'XX', icao: 'XXX' }),
            ]),
            [],
        )
    })

    it('rejects a successor that is missing, itself or a loop', () => {
        assert.deepEqual(
            validateAirlines([renamed('Jetstar Pacific', 'nowhere', 2020)]),
            ['Jetstar Pacific: successor "nowhere" is not another airline'],
        )
        assert.deepEqual(
            validateAirlines([
                renamed('Jetstar Pacific', 'jetstar-pacific', 2020),
            ]),
            [
                'Jetstar Pacific: successor "jetstar-pacific" is not another airline',
            ],
        )
        assert.deepEqual(
            validateAirlines([
                renamed('Old Air', 'new-air', 2010),
                renamed('New Air', 'old-air', 2020),
            ]),
            [
                'Old Air: successor "new-air" leads back to it',
                'New Air: successor "old-air" leads back to it',
            ],
        )
    })

    const noAssets = join(tmpdir(), 'soaring-symbols-no-assets')
    const formerly = (name, former) => entry(name, { former })

    it('keeps former names apart from every other airline', () => {
        const binter = formerly('Binter', [
            { name: 'Binter Canarias', until: 2018 },
        ])
        assert.deepEqual(validateAirlines([binter]), [])
        // Its former slug is another airline's slug
        assert.deepEqual(
            validateAirlines([
                binter,
                entry('Binter Canarias', { iata: 'XX', icao: 'XXX' }),
            ]),
            [
                'slug "binter-canarias" is used by more than one airline: Binter, Binter Canarias',
            ],
        )
        // A former name with the same slug adds no alias
        const tway = formerly("T'way Air", [{ name: 'Tway Air', until: 2010 }])
        assert.deepEqual(validateAirlines([tway]), [])
        const [published] = publishCatalog([tway], noAssets)
        assert.equal(published.former[0].slug, undefined)
    })

    it('rejects former items that are current, unordered or empty', () => {
        assert.deepEqual(
            validateAirlines([
                formerly('Binter', [
                    { name: 'Binter', iata: 'BL', until: 2018 },
                ]),
            ]),
            [
                'Binter: former lists its current name',
                'Binter: former lists its current iata',
            ],
        )
        assert.deepEqual(
            validateAirlines([
                formerly('Air Serbia', [
                    { name: 'Jat Airways', until: 2013 },
                    { name: 'Yugoslav Airlines', until: 2003 },
                ]),
            ]),
            ['Air Serbia: former must be oldest first (2003 comes after 2013)'],
        )
        // Each item needs a name or a code, and the year it ended
        for (const item of [{ until: 2013 }, { name: 'Jat Airways' }]) {
            assert.notDeepEqual(
                validateAirlines([formerly('Air Serbia', [item])]),
                [],
                JSON.stringify(item),
            )
        }
    })

    const aka = (name, aliases, fields) =>
        entry(name, {
            aliases: aliases.map((alias) => ({ name: alias })),
            ...fields,
        })

    it('keeps aliases apart from every other airline', () => {
        const swiss = aka('Swiss International Air Lines', ['SWISS'])
        assert.deepEqual(validateAirlines([swiss]), [])
        // Its alias's slug is another airline's slug
        assert.deepEqual(
            validateAirlines([
                swiss,
                entry('Swiss', { iata: 'XX', icao: 'XXX' }),
            ]),
            [
                'slug "swiss" is used by more than one airline: Swiss International Air Lines, Swiss',
            ],
        )
    })

    it('rejects aliases that are its name, a former name or repeated', () => {
        assert.deepEqual(
            validateAirlines([
                aka('Swiss International Air Lines', [
                    'swiss international air lines',
                    'SWISS',
                    'Swiss',
                ]),
            ]),
            [
                'Swiss International Air Lines: aliases lists its own name',
                'Swiss International Air Lines: aliases lists "Swiss" twice',
            ],
        )
        assert.deepEqual(
            validateAirlines([
                aka('Air Serbia', ['Jat Airways'], {
                    former: [{ name: 'Jat Airways', until: 2013 }],
                }),
            ]),
            [
                'Air Serbia: "Jat Airways" is in both aliases and former; a name it stopped using goes in former only',
            ],
        )
        // Each alias needs a name, and nothing else
        for (const aliases of [[], [{}], [{ name: 'SWISS', until: 2026 }]]) {
            assert.notDeepEqual(
                validateAirlines([
                    entry('Swiss International Air Lines', { aliases }),
                ]),
                [],
                JSON.stringify(aliases),
            )
        }
    })

    it('publishes the slugs of aliases', () => {
        const [thai] = publishCatalog(
            [aka('Thai Airways International', ['THAI', 'Thai Airways'])],
            noAssets,
        )
        assert.deepEqual(thai.aliases, [
            { name: 'THAI', slug: 'thai' },
            { name: 'Thai Airways', slug: 'thai-airways' },
        ])
        assert.deepEqual(validateAirlines([thai], { published: true }), [])
        // The repo copy keeps none of them, and the field comes after slug
        const [source] = normalizeCatalog([thai])
        assert.deepEqual(source.aliases, [
            { name: 'THAI' },
            { name: 'Thai Airways' },
        ])
        assert.deepEqual(Object.keys(source).slice(0, 3), [
            'name',
            'slug',
            'aliases',
        ])
        // An alias with the airline's own slug adds none
        const [klm] = publishCatalog([aka('K.L.M.', ['KLM'])], noAssets)
        assert.deepEqual(klm.aliases, [{ name: 'KLM' }])
    })

    it('checks alliance_history is oldest first and joined before it was left', () => {
        const sas = (history) =>
            entry('Scandinavian Airlines', {
                alliance: 'SkyTeam',
                alliance_history: history,
            })
        assert.deepEqual(
            validateAirlines([
                sas([{ alliance: 'Star Alliance', since: 1997, until: 2024 }]),
            ]),
            [],
        )
        assert.deepEqual(
            validateAirlines([
                sas([
                    { alliance: 'oneworld', since: 2025, until: 2024 },
                    { alliance: 'Star Alliance', until: 2010 },
                ]),
            ]),
            [
                'Scandinavian Airlines: alliance_history has oneworld joined in 2025, after it left in 2024',
                'Scandinavian Airlines: alliance_history must be oldest first (2010 comes after 2024)',
            ],
        )
        // Each item needs a known alliance and the year it ended
        for (const item of [
            { alliance: 'Star Alliance' },
            { alliance: 'Skyteam', until: 2018 },
        ]) {
            assert.notDeepEqual(
                validateAirlines([sas([item])]),
                [],
                JSON.stringify(item),
            )
        }
    })

    it('checks a joint flag carrier lists its own country among several', () => {
        const sas = (fields) =>
            entry('Scandinavian Airlines', { country: 'SE', ...fields })
        assert.deepEqual(
            validateAirlines([
                sas({
                    flag_carrier: true,
                    flag_carrier_countries: ['DK', 'NO', 'SE'],
                }),
            ]),
            [],
        )
        assert.deepEqual(
            validateAirlines([
                sas({
                    flag_carrier: true,
                    flag_carrier_countries: ['DK', 'NO'],
                }),
            ]),
            [
                'Scandinavian Airlines: flag_carrier_countries must include its country (SE)',
            ],
        )
        // Needs flag_carrier: true, two or more distinct codes, and one
        // country in `country`
        for (const fields of [
            { flag_carrier_countries: ['DK', 'NO', 'SE'] },
            { flag_carrier: false, flag_carrier_countries: ['DK', 'SE'] },
            { flag_carrier: true, flag_carrier_countries: ['SE'] },
            { flag_carrier: true, flag_carrier_countries: ['SE', 'SE'] },
            { flag_carrier: true, flag_carrier_countries: ['DK', 'se'] },
            { country: 'DK,NO,SE', flag_carrier: true },
        ]) {
            assert.notDeepEqual(
                validateAirlines([sas(fields)]),
                [],
                JSON.stringify(fields),
            )
        }
    })

    it('takes a business model only for a passenger airline', () => {
        const airline = (fields) => entry('Scoot', fields)
        assert.deepEqual(
            validateAirlines([airline({ business_model: 'low-cost' })]),
            [],
        )
        for (const fields of [
            { business_model: 'lcc' },
            { business_model: 'low-cost', cargo: true },
        ]) {
            assert.notDeepEqual(
                validateAirlines([airline(fields)]),
                [],
                JSON.stringify(fields),
            )
        }
    })

    it('takes cargo only as true', () => {
        const cargolux = (cargo) => entry('Cargolux', { cargo })
        assert.deepEqual(validateAirlines([cargolux(true)]), [])
        assert.notDeepEqual(validateAirlines([cargolux(false)]), [])
    })

    it('publishes the slugs of former names', () => {
        const [serbia] = publishCatalog(
            [
                formerly('Air Serbia', [
                    { name: 'Jat Airways', icao: 'JAT', until: 2013 },
                    { callsign: 'SERBIA', until: 2014 },
                ]),
            ],
            noAssets,
        )
        assert.deepEqual(serbia.former, [
            {
                name: 'Jat Airways',
                slug: 'jat-airways',
                icao: 'JAT',
                until: 2013,
            },
            { callsign: 'SERBIA', until: 2014 },
        ])
        assert.deepEqual(validateAirlines([serbia], { published: true }), [])
        // The repo copy keeps none of them
        const [source] = normalizeCatalog([serbia])
        assert.equal(source.former[0].slug, undefined)
    })

    it('drops flags that are false, the same as leaving them out', () => {
        const [airline] = normalizeCatalog([
            entry('Delta Air Lines', { flag_carrier: false, defunct: false }),
        ])
        assert.ok(!('flag_carrier' in airline))
        assert.ok(!('defunct' in airline))
        const [flag] = normalizeCatalog([
            entry('Vietnam Airlines', { flag_carrier: true }),
        ])
        assert.equal(flag.flag_carrier, true)
    })

    it('rejects previous_names, removed in 0.4', () => {
        const [airline] = normalizeCatalog([
            formerly('Air Serbia', [{ name: 'Jat Airways', until: 2013 }]),
        ])
        assert.match(
            validateAirlines([
                { ...airline, previous_names: ['Jat Airways'] },
            ]).join('\n'),
            /previous_names/,
        )
    })

    it('takes marks_types only with marks, and only types the other airline has', () => {
        const owner = entry('Cargolux', { iata: 'CV', icao: 'CLX' })
        const italia = (fields) =>
            entry('Cargolux Italia', {
                iata: 'C8',
                icao: 'ICV',
                marks: 'cargolux',
                marks_types: ['icon'],
                ...fields,
            })
        assert.deepEqual(validateAirlines([owner, italia()]), [])
        // A sister airline may share all of an airline that takes only some
        // types from another (LATAM Cargo Brasil, from LATAM Cargo Chile),
        // but not of one that takes them all, and no longer chain
        const sister = (marks, name = 'Cargolux Sister') =>
            entry(name, { iata: 'C9', icao: 'ICX', marks })
        assert.deepEqual(
            validateAirlines([owner, italia(), sister('cargolux-italia')]),
            [],
        )
        const whole = entry('Cargolux Italia', {
            iata: 'C8',
            icao: 'ICV',
            marks: 'cargolux',
        })
        assert.match(
            validateAirlines([owner, whole, sister('cargolux-italia')]).join(
                '\n',
            ),
            /uses the marks of "cargolux"/,
        )
        assert.match(
            validateAirlines([
                owner,
                italia(),
                sister('cargolux-italia'),
                entry('Cargolux Third', {
                    iata: 'C7',
                    icao: 'ICY',
                    marks: 'cargolux-sister',
                }),
            ]).join('\n'),
            /Cargolux Third: marks "cargolux-sister" uses the marks of "cargolux-italia"/,
        )
        assert.notDeepEqual(
            validateAirlines([owner, italia({ marks: undefined })]),
            [],
        )
        assert.notDeepEqual(
            validateAirlines([owner, italia({ marks_types: [] })]),
            [],
        )
        // The published copy knows which marks the other airline has
        const withAssets = (a, assets) => ({ ...a, assets })
        const color = { color: true, mono: true, dark: true, colors: [] }
        assert.deepEqual(
            validateAirlines(
                [
                    withAssets(owner, { icon: color, logo: color }),
                    withAssets(italia({ marks_types: ['icon', 'tail'] }), {
                        icon: color,
                        logo: color,
                    }),
                ],
                { published: true },
            ),
            [
                'Cargolux Italia: marks_types takes tail from "cargolux", which has no tail.svg',
            ],
        )
    })

    it('lets a brand share codes with its parent only', () => {
        const alaska = entry('Alaska Airlines', { iata: 'AS', icao: 'ASA' })
        const hawaiian = entry('Hawaiian Airlines', {
            iata: 'AS',
            icao: 'ASA',
            parent: 'alaska-airlines',
        })
        assert.deepEqual(validateAirlines([alaska, hawaiian]), [])
        const { parent, ...unrelated } = hawaiian
        assert.deepEqual(validateAirlines([alaska, unrelated]), [
            'IATA AS is used by more than one active airline: Alaska Airlines, Hawaiian Airlines',
            'ICAO ASA is used by more than one active airline: Alaska Airlines, Hawaiian Airlines',
        ])
    })

    it("fills in a cargo brand's codes and country from its parent", () => {
        const qatar = entry('Qatar Airways', {
            iata: 'QR',
            icao: 'QTR',
            callsign: 'QATARI',
            country: 'QA',
        })
        const { iata, icao, country, ...brand } = entry('Qatar Airways Cargo', {
            cargo: true,
            parent: 'qatar-airways',
        })
        assert.deepEqual(validateAirlines([qatar, brand]), [])
        const [, published] = publishCatalog([qatar, brand], noAssets)
        for (const field of ['iata', 'icao', 'callsign', 'country']) {
            assert.equal(published[field], qatar[field], field)
        }
        // The repo copy leaves out what only repeats the parent's
        const [, tidied] = normalizeCatalog([qatar, published])
        for (const field of ['iata', 'icao', 'callsign', 'country']) {
            assert.equal(field in tidied, false, field)
        }
        // Hubs are the parent's, and a code of its own needs an ICAO one
        assert.deepEqual(
            validateAirlines([
                qatar,
                { ...brand, country: 'QA', hubs: ['DOH'] },
            ]),
            ['country', 'hubs'].map(
                (field) =>
                    `Qatar Airways Cargo: has ${field} but no icao, so it is a cargo brand under its parent's codes; leave ${field} out, or add its own icao`,
            ),
        )
        // Only a cargo brand with a parent may leave them out
        for (const field of ['cargo', 'parent']) {
            const { [field]: _, ...airline } = brand
            assert.deepEqual(validateAirlines([qatar, airline]), [
                "Qatar Airways Cargo: (entry) must have required property 'icao'",
                "Qatar Airways Cargo: (entry) must have required property 'country'",
            ])
        }
        // A cargo airline with codes of its own keeps all it has
        const italia = entry('Cargolux Italia', {
            iata: 'C8',
            icao: 'ICV',
            country: 'QA',
            cargo: true,
            parent: 'qatar-airways',
            hubs: ['MXP'],
        })
        assert.deepEqual(validateAirlines([italia, qatar]), [])
        assert.deepEqual(normalizeCatalog([italia])[0], italia)
        assert.equal(normalizeCatalog([italia, qatar])[0].country, 'QA')
    })

    it('lets IATA controlled duplicates share a code', () => {
        const thai = entry('Thai Lion Air', { iata: 'SL', icao: 'TLM' })
        const sas = entry('SAS Connect', {
            iata: 'SL',
            icao: 'SZS',
            iata_duplicate: true,
        })
        assert.deepEqual(validateAirlines([sas, thai]), [])
        // Only for IATA, and only while one holder has no asterisk
        const { iata_duplicate, ...unmarked } = sas
        assert.deepEqual(validateAirlines([unmarked, thai]), [
            'IATA SL is used by more than one active airline: SAS Connect, Thai Lion Air',
        ])
        assert.deepEqual(validateAirlines([sas, { ...thai, icao: 'SZS' }]), [
            'ICAO SZS is used by more than one active airline: SAS Connect, Thai Lion Air',
        ])
    })

    it('lets airlines have no IATA code, but always an ICAO one', () => {
        const withoutIata = (name, icao) => {
            const { iata, ...airline } = entry(name, { icao })

            return airline
        }
        const vietstar = withoutIata('Vietstar Airlines', 'VSM')
        const leone = withoutIata('Air Sierra Leone', 'SXE')
        // Two without a code don't share one
        assert.deepEqual(validateAirlines([leone, vietstar]), [])
        assert.equal(
            validateAirlines([{ ...vietstar, iata_duplicate: true }]).length,
            1,
        )
        const { icao, ...uncoded } = vietstar
        assert.equal(validateAirlines([uncoded]).length, 1)
    })

    it('publishes predecessors on the successor, earliest to cease first', () => {
        const catalog = publishCatalog(
            [
                renamed('B Air', 'c-air', 2020),
                renamed('A Air', 'c-air', 2010),
                renamed('Old C Air', 'b-air', 2015),
                entry('C Air'),
            ],
            // No SVGs needed: a missing folder reads as no assets
            join(tmpdir(), 'soaring-symbols-no-assets'),
        )
        const bySlug = (slug) => catalog.find((a) => a.slug === slug)
        assert.deepEqual(bySlug('c-air').predecessors, ['a-air', 'b-air'])
        assert.deepEqual(bySlug('b-air').predecessors, ['old-c-air'])
        assert.equal(bySlug('a-air').predecessors, undefined)
        // Generated, so the repo copy never keeps it
        assert.equal(
            normalizeCatalog(catalog).find((a) => a.slug === 'c-air')
                .predecessors,
            undefined,
        )
    })
})

describe('airlines.json assets metadata', () => {
    const assetsDir = new URL('../dist/airlines/', import.meta.url)

    it('matches the files in dist/airlines', () => {
        for (const a of cjs.listAirlines()) {
            assert.deepEqual(
                a.assets,
                getAirlineAssets(a.slug, fileURLToPath(assetsDir)),
                a.slug,
            )
        }
    })

    it('ships a mono file for every single-color asset', () => {
        for (const a of cjs.listAirlines()) {
            for (const [type, info] of Object.entries(a.assets)) {
                if (info.colors.length === 1) {
                    assert.ok(info.mono, `${a.slug} ${type}-mono.svg`)
                }
            }
        }
    })

    it('ships the -dark.svg the metadata names, from the right file', () => {
        const repo = new URL('../airlines/', import.meta.url)
        const own = cjs.listAirlines().filter((a) => !a.marks || a.marks_types)
        for (const a of own) {
            for (const [type, info] of Object.entries(a.assets)) {
                // A type shared through marks_types ships the other airline's
                if (a.marks_types?.includes(type)) continue
                const file = (name) => new URL(`${a.slug}/${name}`, assetsDir)
                const dark = file(`${type}-dark.svg`)
                assert.equal(existsSync(dark), info.dark, `${a.slug} ${type}`)
                if (!info.dark) continue
                // An airline's own version ships as it is
                if (existsSync(new URL(`${a.slug}/${type}-dark.svg`, repo))) {
                    continue
                }
                const svg = readFileSync(dark, 'utf8')
                const source = darkSource({
                    ...info,
                    keepColor: Boolean(a.branding?.dark_color?.includes(type)),
                })
                if (source === 'color') {
                    assert.equal(
                        svg,
                        readFileSync(file(`${type}.svg`), 'utf8'),
                        `${a.slug} ${type}`,
                    )
                } else {
                    assert.equal(source, 'mono', `${a.slug} ${type}`)
                    assert.doesNotMatch(svg, /currentColor/, a.slug)
                    assert.match(svg, /#ffffff/, `${a.slug} ${type}`)
                }
            }
        }
    })

    it('paints the mono white on dark unless the airline keeps its colors', () => {
        const pick = (colors, mono = false, keepColor = false) =>
            darkSource({ colors, mono, keepColor })
        // The mono in white, as brand guidelines do, even when the colors
        // would read on dark
        assert.equal(pick(['#ffc80b'], true), 'mono')
        assert.equal(pick(['#003366'], true), 'mono')
        // branding.dark_color keeps the color file
        assert.equal(pick(['#ffc80b'], true, true), 'color')
        // Without a mono, the color file only when every color reads on
        // dark: yellow does, navy does not
        assert.equal(pick(['#ffc80b', '#f1c931']), 'color')
        assert.equal(pick(['#0066b3', '#ffc80b']), null)
    })

    it('keeps the icons of Air Canada and Sun PhuQuoc Airways in color', () => {
        for (const code of ['AC', '9G']) {
            const airline = cjs.getAirline(code)
            assert.equal(
                readFileSync(
                    new URL(`${airline.slug}/icon-dark.svg`, assetsDir),
                    'utf8',
                ),
                readFileSync(
                    new URL(`${airline.slug}/icon.svg`, assetsDir),
                    'utf8',
                ),
                code,
            )
        }
    })

    it('writes every color as six-digit lowercase hex', () => {
        const FULL_HEX = /^#[0-9a-f]{6}$/
        for (const a of cjs.listAirlines()) {
            const colors = [
                a.branding?.primary_color,
                ...Object.values(a.assets).flatMap((info) => info.colors),
            ].filter(Boolean)
            for (const color of colors) {
                assert.match(color, FULL_HEX, `${a.slug} ${color}`)
            }
        }
    })

    it('publishes shared marks under the borrowing airline, with its title', () => {
        const borrowers = cjs.listAirlines().filter((a) => a.marks)
        assert.ok(borrowers.length > 0)
        assert.ok(borrowers.some((a) => a.marks_types))
        for (const a of borrowers) {
            const owner = cjs.getAirline(a.marks)
            // All of its marks, or only those in marks_types beside its own
            const shared = a.marks_types ?? Object.keys(owner.assets)
            for (const type of shared) {
                assert.deepEqual(a.assets[type], owner.assets[type], a.slug)
            }
            assert.equal(
                Object.keys(a.assets).some((type) => !shared.includes(type)),
                Boolean(a.marks_types),
                a.slug,
            )
            for (const type of Object.keys(a.assets)) {
                const svg = readFileSync(
                    new URL(`${a.slug}/${type}.svg`, assetsDir),
                    'utf8',
                ).replace(/&amp;/g, '&')
                assert.match(
                    svg,
                    new RegExp(`<title>${a.name}</title>`),
                    a.slug,
                )
            }
        }
    })

    it('publishes the current files of an airline at its published alias and former slugs', () => {
        const slugsOf = (a) =>
            [...(a.aliases ?? []), ...(a.former ?? [])].flatMap(({ slug }) =>
                slug ? [slug] : [],
            )
        const renamed = cjs.listAirlines().filter((a) => slugsOf(a).length)
        assert.ok(renamed.length > 0)
        const published = new Set(
            JSON.parse(
                readFileSync(
                    new URL('../published-slugs.json', import.meta.url),
                ),
            ),
        )
        const filesIn = (slug) =>
            readdirSync(new URL(`${slug}/`, assetsDir), { withFileTypes: true })
                .filter((entry) => entry.isFile())
                .map((entry) => entry.name)
                .sort()
        for (const a of renamed) {
            for (const slug of slugsOf(a)) {
                // A former name that was never a slug in a release has no
                // links to keep, so no copy (Air Pacific for Fiji Airways)
                if (!published.has(slug)) {
                    assert.ok(!existsSync(new URL(slug, assetsDir)), slug)
                    continue
                }
                // The current files only, never history/
                assert.deepEqual(filesIn(slug), filesIn(a.slug), slug)
                assert.ok(
                    !existsSync(new URL(`${slug}/history`, assetsDir)),
                    slug,
                )
            }
        }
    })

    it('has an airline for every asset directory', () => {
        const slugs = new Set(
            cjs
                .listAirlines()
                .flatMap((a) => [
                    a.slug,
                    ...(a.aliases ?? []).map(({ slug }) => slug),
                    ...(a.former ?? []).map(({ slug }) => slug),
                ]),
        )
        const dirs = readdirSync(assetsDir, { withFileTypes: true })
        assert.ok(
            dirs.every((d) => d.isDirectory()),
            'only directories',
        )
        for (const { name: dir } of dirs) {
            assert.ok(slugs.has(dir), `airlines/${dir} has no airline`)
        }
    })
})

describe('asset history (airlines/<slug>/history/<year>/)', () => {
    const svg = (color) =>
        `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 64 64"><title>Korean Air</title><path fill="${color}" d="M0 0h64v64H0z"/></svg>`
    let assetsDir
    const write = (file, content = svg('#051766')) => {
        mkdirSync(join(assetsDir, file, '..'), { recursive: true })
        writeFileSync(join(assetsDir, file), content)
    }
    const source = JSON.parse(
        readFileSync(new URL('../airlines.json', import.meta.url)),
    )
    const koreanAir = source.find((a) => a.slug === 'korean-air')

    before(() => {
        assetsDir = mkdtempSync(join(tmpdir(), 'history-'))
        write('korean-air/logo.svg')
        write('korean-air/history/2002/logo.svg', svg('#00256c'))
        write('korean-air/history/1984/logo.svg', svg('#c60c30'))
        write('korean-air/history/1984/icon.svg', svg('#c60c30'))
    })
    after(() => rmSync(assetsDir, { recursive: true, force: true }))

    it('lists the history folders oldest first, after the current one', () => {
        assert.deepEqual(getAssetDirs('korean-air', assetsDir), [
            'korean-air',
            join('korean-air', 'history', '1984'),
            join('korean-air', 'history', '2002'),
        ])
        assert.deepEqual(getAssetDirs('vietnam-airlines', assetsDir), [
            'vietnam-airlines',
        ])
    })

    it('describes each older mark like the current assets', () => {
        assert.deepEqual(getAirlineHistory('korean-air', assetsDir), [
            {
                since: 1984,
                name: 'Korean Air',
                assets: {
                    icon: {
                        color: true,
                        mono: true,
                        dark: true,
                        colors: ['#c60c30'],
                    },
                    logo: {
                        color: true,
                        mono: true,
                        dark: true,
                        colors: ['#c60c30'],
                    },
                },
            },
            {
                since: 2002,
                name: 'Korean Air',
                assets: {
                    logo: {
                        color: true,
                        mono: true,
                        dark: true,
                        colors: ['#00256c'],
                    },
                },
            },
        ])
        assert.deepEqual(findHistoryProblems('korean-air', assetsDir), [])
    })

    it('publishes history only for airlines that have it', () => {
        const borrower = source.find((a) => a.marks)
        const catalog = publishCatalog(
            [
                koreanAir,
                borrower,
                source.find((a) => a.slug === borrower.marks),
            ],
            assetsDir,
        )
        const published = catalog.find((a) => a.slug === 'korean-air')
        assert.deepEqual(
            published.history.map(({ since, until, name }) => [
                since,
                until,
                name,
            ]),
            [
                [1984, 2002, 'Korean Air'],
                [2002, koreanAir.branding.since, 'Korean Air'],
            ],
        )
        // Older marks need the year the current ones came in, after the last
        const errorsWith = (branding) =>
            validateAirlines(
                publishCatalog([{ ...koreanAir, branding }], assetsDir),
                { published: true },
            )
        assert.deepEqual(errorsWith({ primary_color: '#051766' }), [
            'Korean Air: has older marks, so branding.since needs the year its current marks came in',
        ])
        assert.deepEqual(
            errorsWith({ primary_color: '#051766', since: 2002 }),
            [
                'Korean Air: branding.since (2002) must come after its last older mark (2002)',
            ],
        )
    })

    it('lends a defunct airline the marks it flew with', () => {
        const lender = {
            ...koreanAir,
            branding: { primary_color: '#051766', since: 2010 },
        }
        const borrower = (ceased) => ({
            name: `Korean Air ${ceased ?? 'Now'}`,
            slug: `korean-air-${ceased ?? 'now'}`,
            iata: 'ZZ',
            icao: 'ZZZ',
            country: 'KR',
            website: 'https://www.koreanair.com',
            parent: 'korean-air',
            marks: 'korean-air',
            ...(ceased && { defunct: true, ceased }),
            branding: { primary_color: '#051766' },
        })
        const [published] = publishCatalog([lender], assetsDir)
        // The year of the older mark it borrows; undefined for the current
        // marks, null when there is none
        const eraFor = (ceased, from = published) => {
            const era = borrowedEra(borrower(ceased), from)

            return era && era.since
        }
        assert.equal(eraFor(), undefined)
        assert.equal(eraFor(2010), undefined)
        assert.equal(eraFor(2005), 2002)
        assert.equal(eraFor(2001), 1984)
        assert.equal(eraFor(1984), 1984)
        // Older than any mark it has: validation stops on it
        assert.equal(eraFor(1980), null)
        // Without branding.since nothing says the current marks are newer
        assert.equal(
            eraFor(1990, {
                ...published,
                branding: { primary_color: '#051766' },
            }),
            undefined,
        )

        const catalog = publishCatalog(
            [lender, borrower(1990), borrower(2005), borrower()],
            assetsDir,
        )
        const colorsOf = (slug) => {
            const { assets } = catalog.find((a) => a.slug === slug)

            return Object.fromEntries(
                Object.entries(assets).map(([type, { colors }]) => [
                    type,
                    colors,
                ]),
            )
        }
        assert.deepEqual(colorsOf('korean-air-1990'), {
            icon: ['#c60c30'],
            logo: ['#c60c30'],
        })
        assert.deepEqual(colorsOf('korean-air-2005'), { logo: ['#00256c'] })
        assert.deepEqual(colorsOf('korean-air-now'), { logo: ['#051766'] })
        assert.equal(
            catalog.find((a) => a.slug === 'korean-air-1990').history,
            undefined,
        )
        assert.deepEqual(
            validateAirlines(
                publishCatalog([lender, borrower(1980)], assetsDir),
                { published: true },
            ),
            [
                "Korean Air 1980: ceased in 1980, before Korean Air's current marks (2010); add the marks it flew with to airlines/korean-air/history/<year>/, or leave it out until they come",
            ],
        )
    })

    it('reports malformed history folders', () => {
        const dir = mkdtempSync(join(tmpdir(), 'history-bad-'))
        const put = (file) => {
            mkdirSync(join(dir, file, '..'), { recursive: true })
            writeFileSync(join(dir, file), svg('#000000'))
        }
        put('x/history/logo.svg')
        put('x/history/old/logo.svg')
        put('x/history/2999/logo.svg')
        put('x/history/1990/logo-2.svg')
        put('x/history/1995/logo-mono.svg')
        const problems = findHistoryProblems('x', dir)
        rmSync(dir, { recursive: true, force: true })
        const has = (text) =>
            assert.ok(
                problems.some((p) => p.includes(text)),
                `${text} in ${problems.join('; ')}`,
            )
        has('history/logo.svg must be in a year folder')
        has('history/old/ must be named after the year')
        has('history/2999/ must be named after the year')
        has('history/1990/logo-2.svg is not icon, logo, logo-stacked or tail')
        has('history/1990/ has no icon.svg')
        has('history/1995/ has no icon.svg')
        assert.equal(problems.length, 6)
    })

    it('allows no tail in an alliance’s history', () => {
        const dir = mkdtempSync(join(tmpdir(), 'history-alliance-'))
        mkdirSync(join(dir, 'x/history/2000'), { recursive: true })
        writeFileSync(join(dir, 'x/history/2000/tail.svg'), svg('#000000'))
        const problems = findHistoryProblems('x', dir, ALLIANCE_TYPES)
        rmSync(dir, { recursive: true, force: true })
        assert.deepEqual(problems, [
            `${dir}/x/history/2000/tail.svg is not icon or logo (.svg, -mono.svg or -dark.svg)`,
            `${dir}/x/history/2000/ has no icon.svg or logo.svg`,
        ])
    })
})

describe('other tails (airlines/<slug>/tails/<tail slug>/)', () => {
    const svg = (color) =>
        `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 24 24"><title>JetBlue</title><path fill="${color}" d="M0 0h24v24H0z"/></svg>`
    const jetblue = {
        name: 'JetBlue',
        slug: 'jetblue',
        iata: 'B6',
        icao: 'JBU',
        country: 'US',
        website: 'https://www.jetblue.com',
        branding: {
            primary_color: '#003876',
            since: 2023,
            dark_color: ['tail'],
        },
        tails: [{ name: 'Dots' }, { name: 'Prism' }],
    }
    let assetsDir
    const write = (file, content = svg('#003876')) => {
        mkdirSync(join(assetsDir, file, '..'), { recursive: true })
        writeFileSync(join(assetsDir, file), content)
    }

    before(() => {
        assetsDir = mkdtempSync(join(tmpdir(), 'tails-'))
        write('jetblue/tail.svg')
        write('jetblue/history/2000/tail.svg')
        write('jetblue/tails/prism/tail.svg', svg('#0033a0'))
        write('jetblue/tails/dots/tail.svg')
    })
    after(() => rmSync(assetsDir, { recursive: true, force: true }))

    it('lists their folders after the history, sorted', () => {
        assert.deepEqual(getAssetDirs('jetblue', assetsDir), [
            'jetblue',
            join('jetblue', 'history', '2000'),
            join('jetblue', 'tails', 'dots'),
            join('jetblue', 'tails', 'prism'),
        ])
        assert.deepEqual(getAssetDirs('jetblue', assetsDir).map(isHistoryDir), [
            false,
            true,
            false,
            false,
        ])
        assert.deepEqual(findTailFolderProblems(jetblue, assetsDir), [])
    })

    it('publishes each in the order of tails, with its slug and assets', () => {
        const [published] = publishCatalog([jetblue], assetsDir)
        const tail = (color) => ({
            tail: { color: true, mono: true, dark: true, colors: [color] },
        })
        assert.deepEqual(published.tails, [
            { name: 'Dots', slug: 'dots', assets: tail('#003876') },
            { name: 'Prism', slug: 'prism', assets: tail('#0033a0') },
        ])
        assert.deepEqual(Object.keys(published).slice(-3), [
            'tails',
            'assets',
            'history',
        ])
        assert.deepEqual(validateAirlines([published], { published: true }), [])
        // The repo keeps only the names
        assert.deepEqual(normalizeCatalog([published])[0].tails, jetblue.tails)
    })

    it('reports names and folders that don’t match', () => {
        const problems = findTailFolderProblems(
            { ...jetblue, tails: [{ name: 'Dots' }, { name: 'Bricks' }] },
            assetsDir,
        )
        assert.deepEqual(problems, [
            `${assetsDir}/jetblue/tails/bricks/ is missing: tails lists it, so it needs its tail.svg there`,
            `${assetsDir}/jetblue/tails/prism/ matches no name in JetBlue's tails; its folder is the slugified name`,
        ])
        // A listed tail without its files fails the published check too
        const [published] = publishCatalog(
            [{ ...jetblue, tails: [{ name: 'Bricks' }] }],
            assetsDir,
        )
        assert.deepEqual(validateAirlines([published], { published: true }), [
            'JetBlue: tails/bricks/ has no tail.svg for "Bricks"',
        ])
    })

    it('reports files out of place in tails/', () => {
        const dir = mkdtempSync(join(tmpdir(), 'tails-bad-'))
        const put = (file) => {
            mkdirSync(join(dir, file, '..'), { recursive: true })
            writeFileSync(join(dir, file), svg('#000000'))
        }
        put('x/tails/dots.svg')
        put('x/tails/dots/logo.svg')
        const problems = findTailFolderProblems(
            { name: 'X', slug: 'x', tails: [{ name: 'Dots' }] },
            dir,
        )
        rmSync(dir, { recursive: true, force: true })
        assert.deepEqual(problems, [
            `${dir}/x/tails/dots.svg must be in a folder named after the tail, e.g. ${dir}/x/tails/<tail slug>/tail.svg`,
            `${dir}/x/tails/dots/logo.svg is not tail.svg, tail-mono.svg or tail-dark.svg`,
            `${dir}/x/tails/dots/ has no tail.svg`,
            `${dir}/x/ has other tails but no tail.svg: the airline's usual tail goes there`,
        ])
    })

    it('rejects a name twice and tails on a borrowed tail', () => {
        const { tails, ...lender } = jetblue
        assert.deepEqual(
            validateAirlines([
                { ...jetblue, tails: [{ name: 'Dots' }, { name: 'dots' }] },
            ]),
            ['JetBlue: tails lists "dots" twice (slug dots)'],
        )
        assert.deepEqual(
            validateAirlines([
                {
                    ...jetblue,
                    marks: 'jetblue-x',
                    marks_types: ['tail'],
                },
                {
                    ...lender,
                    name: 'JetBlue X',
                    slug: 'jetblue-x',
                    iata: 'B7',
                    icao: 'JBX',
                },
            ]).filter((p) => p.includes('tails')),
            [
                'JetBlue: takes its tail from "jetblue-x", so it has no tails of its own; list them on "jetblue-x"',
            ],
        )
    })
})

describe('attribution (marks made from CC BY files)', () => {
    const credit = (author, file = 'Example_Air_logo.svg') => ({
        source: `https://commons.wikimedia.org/wiki/File:${file}`,
        author,
        license: 'CC BY 4.0',
        changes: 'Recolored to #0055a4',
    })
    // The credit of the older mark from 2000
    const older = credit('Ann Poe', 'Example_Air_logo_2000.svg')
    const lender = {
        name: 'Example Air',
        slug: 'example-air',
        iata: 'EX',
        icao: 'EXA',
        country: 'VN',
        website: 'https://www.example.com',
        branding: { primary_color: '#0055a4', since: 2010 },
        attribution: [
            credit('Jane Doe'),
            credit('John Roe', 'Example_Air_icon.svg'),
            { since: 2000, ...older },
        ],
    }
    const borrower = (fields = {}) => ({
        name: 'Example Air Cargo',
        slug: 'example-air-cargo',
        iata: 'EY',
        icao: 'EYC',
        country: 'VN',
        website: 'https://www.example.com',
        parent: 'example-air',
        marks: 'example-air',
        branding: { primary_color: '#0055a4' },
        ...fields,
    })
    let assetsDir
    const write = (file) => {
        mkdirSync(join(assetsDir, file, '..'), { recursive: true })
        writeFileSync(
            join(assetsDir, file),
            '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 64 64"><title>Example Air</title><path fill="#0055a4" d="M0 0h64v64H0z"/></svg>',
        )
    }

    before(() => {
        assetsDir = mkdtempSync(join(tmpdir(), 'attribution-'))
        write('example-air/logo.svg')
        write('example-air/history/2000/logo.svg')
    })
    after(() => rmSync(assetsDir, { recursive: true, force: true }))

    it('publishes the current marks’ credit, and an older mark’s in its history', () => {
        const [published] = publishCatalog([lender], assetsDir)
        assert.deepEqual(published.attribution, lender.attribution.slice(0, 2))
        assert.deepEqual(published.history[0].attribution, [older])
        assert.deepEqual(Object.keys(published).slice(-3), [
            'attribution',
            'assets',
            'history',
        ])
        assert.deepEqual(Object.keys(published.history[0]), [
            'since',
            'until',
            'name',
            'attribution',
            'assets',
        ])
        assert.deepEqual(validateAirlines([lender]), [])
        assert.deepEqual(validateAirlines([published], { published: true }), [])
        // The repo keeps every item in `attribution`, an older mark's with
        // its year
        assert.deepEqual(
            normalizeCatalog([published])[0].attribution,
            lender.attribution,
        )
        // Only an older mark's credit: none for the current marks
        const [onlyOlder] = publishCatalog(
            [{ ...lender, attribution: [{ since: 2000, ...older }] }],
            assetsDir,
        )
        assert.equal(onlyOlder.attribution, undefined)
        assert.deepEqual(onlyOlder.history[0].attribution, [older])
    })

    it('gives an airline with marks the credit of the marks it takes', () => {
        const current = lender.attribution.slice(0, 2)
        const [, cargo] = publishCatalog([lender, borrower()], assetsDir)
        assert.deepEqual(cargo.attribution, current)
        // Ceased before the lender's current marks: the older one's
        const [, ceased] = publishCatalog(
            [lender, borrower({ defunct: true, ceased: 2005 })],
            assetsDir,
        )
        assert.deepEqual(ceased.attribution, [older])
        // Its own first, each source once
        const own = credit('Ann Poe', 'Example_Air_Cargo_logo.svg')
        const [, partly] = publishCatalog(
            [
                lender,
                borrower({
                    marks_types: ['icon'],
                    attribution: [own, credit('Jane Doe')],
                }),
            ],
            assetsDir,
        )
        assert.deepEqual(partly.attribution, [own, ...current])
        assert.deepEqual(
            validateAirlines(publishCatalog([lender, borrower()], assetsDir), {
                published: true,
            }),
            [],
        )
    })

    it('rejects bad items, a source twice, borrowed marks and unknown years', () => {
        const withCredit = (...attribution) => [{ ...lender, attribution }]
        assert.equal(
            validateAirlines(
                withCredit({ ...credit('Jane Doe'), license: 'CC BY-SA 4.0' }),
            ).length,
            1,
        )
        assert.equal(
            validateAirlines(withCredit({ ...credit('Jane Doe'), files: [] }))
                .length,
            1,
        )
        assert.deepEqual(
            validateAirlines(
                withCredit(credit('Jane Doe'), credit('John Roe')),
            ),
            [
                'Example Air: attribution lists https://commons.wikimedia.org/wiki/File:Example_Air_logo.svg twice',
            ],
        )
        // The same source for an older mark and the current one is fine
        assert.deepEqual(
            validateAirlines(
                withCredit(credit('Jane Doe'), {
                    since: 2000,
                    ...credit('Jane Doe'),
                }),
            ),
            [],
        )
        assert.deepEqual(
            validateAirlines([
                lender,
                borrower({ attribution: [credit('Jane Doe')] }),
            ]),
            [
                'Example Air Cargo: takes its marks from "example-air", so its attribution goes there',
            ],
        )
        const [published] = publishCatalog(
            withCredit({ since: 1990, ...older }),
            assetsDir,
        )
        assert.deepEqual(validateAirlines([published], { published: true }), [
            'Example Air: attribution names 1990, but there is no older mark in history/1990/',
        ])
    })
})

describe('hand-made -dark.svg files', () => {
    let assetsDir
    const svg = (viewBox, ...fills) =>
        `<svg role="img" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg"><title>X</title>${fills
            .map((f) => `<path fill="${f}" d="M0 0h1v1H0z"/>`)
            .join('')}</svg>`
    const write = (name, content) =>
        writeFileSync(join(assetsDir, 'x', name), content)

    before(() => {
        assetsDir = mkdtempSync(join(tmpdir(), 'dark-'))
        mkdirSync(join(assetsDir, 'x'))
    })
    after(() => rmSync(assetsDir, { recursive: true, force: true }))

    it('accepts an airline’s own version beside its color file', () => {
        write('logo.svg', svg('0 0 64 64', '#073590', '#f1c931'))
        write('logo-dark.svg', svg('0 0 64 64', '#ffffff', '#f1c931'))
        assert.deepEqual(findDarkProblems('x', assetsDir), {
            problems: [],
            warnings: [],
        })
    })

    it('accepts one color other than white', () => {
        write('icon.svg', svg('0 0 24 24', '#0032a0'))
        write('icon-dark.svg', svg('0 0 24 24', '#a4dbe8'))
        assert.deepEqual(findDarkProblems('x', assetsDir), {
            problems: [],
            warnings: [],
        })
    })

    it('accepts an all-white one that fades', () => {
        write('icon.svg', svg('0 0 24 24', '#4da7d0'))
        write(
            'icon-dark.svg',
            svg('0 0 24 24', '#ffffff').replace(
                '</svg>',
                '<defs><linearGradient id="a"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient></defs></svg>',
            ),
        )
        assert.deepEqual(findDarkProblems('x', assetsDir), {
            problems: [],
            warnings: [],
        })
    })

    it('refuses one where branding.dark_color keeps the color file', () => {
        const { problems } = findDarkProblems('x', assetsDir, ['logo'])
        assert.deepEqual(problems, [
            `${join(assetsDir, 'x', 'logo-dark.svg')} is there, but branding.dark_color keeps the logo in color; keep one`,
        ])
    })

    it('reports a copy, all white, another viewBox or no color file', () => {
        write('logo.svg', svg('0 0 64 64', '#073590', '#f1c931'))
        write('logo-dark.svg', svg('0 0 64 64', '#073590', '#f1c931'))
        write('icon.svg', svg('0 0 24 24', '#073590', '#f1c931'))
        write('icon-dark.svg', svg('0 0 64 64', '#ffffff'))
        write('tail-dark.svg', svg('0 0 24 24', '#ffffff', '#f1c931'))
        const { problems, warnings } = findDarkProblems('x', assetsDir)
        const dark = (type) => join(assetsDir, 'x', `${type}-dark.svg`)
        assert.deepEqual(problems, [
            `${dark('icon')} has viewBox "0 0 64 64", icon.svg "0 0 24 24"`,
            `${dark('icon')} is all white: draw it as icon-mono.svg in currentColor, the build makes the white -dark.svg from it`,
            `${dark('logo')} is the same as logo.svg; leave it out, and list logo in branding.dark_color to keep the color file on dark`,
            `${dark('tail')} has no tail.svg beside it`,
        ])
        // The copy keeps its navy, which hardly reads on dark
        assert.equal(warnings.length, 1)
        assert.match(warnings[0], /#073590 under 3:1/)
    })
})

describe('derived mono files', () => {
    let assetsDir
    const path = (name) => join(assetsDir, 'x', name)
    const svg = (paint) =>
        `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title>${paint}</svg>`
    const solid = svg('<path fill="#4da7d0" d="M0 0h1v1H0z"/>')
    const faded = svg(
        '<path fill="url(#a)" d="M0 0h1v1H0z"/><defs><linearGradient id="a"><stop stop-color="#4da7d0"/><stop offset="1" stop-color="#4da7d0" stop-opacity="0"/></linearGradient></defs>',
    )
    const drawn = svg('<path fill="currentColor" d="M0 0h2v2H0z"/>')

    beforeEach(() => {
        assetsDir = mkdtempSync(join(tmpdir(), 'mono-'))
        mkdirSync(join(assetsDir, 'x'))
        writeFileSync(path('icon-mono.svg'), drawn)
    })
    afterEach(() => rmSync(assetsDir, { recursive: true, force: true }))

    it('replaces a hand-made one of a single-color mark', () => {
        writeFileSync(path('icon.svg'), solid)
        assert.deepEqual(removeDerivedMonos('x', assetsDir), [
            path('icon-mono.svg'),
        ])
        writeDerivedMonos('x', assetsDir)
        assert.equal(
            readFileSync(path('icon-mono.svg'), 'utf8'),
            solid.replace('#4da7d0', 'currentColor'),
        )
    })

    it('keeps the hand-made one of a mark that fades', () => {
        writeFileSync(path('icon.svg'), faded)
        assert.deepEqual(removeDerivedMonos('x', assetsDir), [])
        writeDerivedMonos('x', assetsDir)
        assert.equal(readFileSync(path('icon-mono.svg'), 'utf8'), drawn)
    })
})

describe('stacked logos (logo-stacked.svg)', () => {
    let assetsDir
    const svg = (...fills) =>
        `<svg role="img" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><title>X</title>${fills
            .map((f) => `<path fill="${f}" d="M0 0h1v1H0z"/>`)
            .join('')}</svg>`

    before(() => {
        assetsDir = mkdtempSync(join(tmpdir(), 'stacked-'))
        mkdirSync(join(assetsDir, 'x/history/2000'), { recursive: true })
        writeFileSync(join(assetsDir, 'x/logo.svg'), svg('#073590'))
        writeFileSync(
            join(assetsDir, 'x/logo-stacked.svg'),
            svg('#073590', '#f1c931'),
        )
        writeFileSync(
            join(assetsDir, 'x/history/2000/logo-stacked.svg'),
            svg('#073590'),
        )
        writeFileSync(
            join(assetsDir, 'x/history/2000/logo.svg'),
            svg('#073590'),
        )
    })
    after(() => rmSync(assetsDir, { recursive: true, force: true }))

    it('is an asset type of its own', () => {
        assert.deepEqual(getAirlineAssets('x', assetsDir)['logo-stacked'], {
            color: true,
            mono: false,
            dark: false,
            colors: ['#073590', '#f1c931'],
        })
    })

    it('belongs in a history folder', () => {
        assert.deepEqual(findHistoryProblems('x', assetsDir), [])
    })
})

describe('package exports', () => {
    it('ships declarations for both import and require', () => {
        for (const entry of [
            'soaring-symbols',
            'soaring-symbols/svg-validator',
        ]) {
            const base = require.resolve(entry).replace(/\.c?js$/, '')
            assert.ok(existsSync(`${base}.d.ts`), `${entry} .d.ts`)
            assert.ok(existsSync(`${base}.d.cts`), `${entry} .d.cts`)
        }
    })

    it('types the alliance names, business models and asset types the schema allows', () => {
        const types = readFileSync(
            new URL('../index.d.ts', import.meta.url),
            'utf8',
        )
        const { $defs } = JSON.parse(
            readFileSync(new URL('../airlines.schema.json', import.meta.url)),
        )
        // The string literals of one exported union type
        const union = (name) => {
            const match = types.match(
                new RegExp(`export type ${name} =([^]*?)(?:\\n\\n|$)`),
            )
            assert.ok(match, `index.d.ts exports ${name}`)

            return [...match[1].matchAll(/'([^']+)'/g)].map(([, v]) => v)
        }

        assert.deepEqual(union('AllianceName'), $defs.alliance.enum)
        assert.deepEqual(union('BusinessModel'), $defs.businessModel.enum)
        assert.deepEqual(
            union('AssetType'),
            Object.keys($defs.assets.properties),
        )
    })

    it('ships the browser fixer as ESM with its declarations', () => {
        const base = require
            .resolve('soaring-symbols/package.json')
            .replace(/package\.json$/, 'dist/svg-fixer')
        assert.ok(existsSync(`${base}.js`))
        assert.ok(existsSync(`${base}.d.ts`))
    })
})

describe('wikipedia infobox parsing (sync-data)', () => {
    const page = `Intro {{Short description|Airline}}
{{Infobox airline
| airline = Example Air
| IATA = EX (formerly EY)
| ICAO = EXA; EXB<ref>{{cite web |url=https://x.test |title=Codes}}</ref>
| callsign = EXAMPLE{{efn|Its regional arm uses EXPRESS.}}
| hubs = {{ubl|class=nowrap
| [[Noi Bai International Airport|Hanoi]]
| [[Tan Son Nhat International Airport]]}}
| ceased = {{end date|2020|03|05}}<!-- administration -->
}}
'''Example Air''' is an airline.`

    const params = infoboxParams(extractInfobox(page))

    it('reads top-level infobox parameters', () => {
        assert.deepEqual(Object.keys(params), [
            'airline',
            'iata',
            'icao',
            'callsign',
            'hubs',
            'ceased',
        ])
    })

    it('drops references, footnotes and comments from values', () => {
        assert.deepEqual(listItems(params.iata), ['EX'])
        assert.deepEqual(listItems(params.icao), ['EXA', 'EXB'])
        assert.deepEqual(listItems(params.callsign), ['EXAMPLE'])
    })

    it('keeps the items of list templates', () => {
        assert.deepEqual(listItems(params.hubs), [
            'Hanoi',
            'Tan Son Nhat International Airport',
        ])
        assert.deepEqual(linkTargets(params.hubs), [
            'Noi Bai International Airport',
            'Tan Son Nhat International Airport',
        ])
    })

    it('reads the year out of a date template', () => {
        assert.equal(firstYear(params.ceased), 2020)
        assert.equal(firstYear(''), undefined)
    })

    it("picks the infobox of the name asked for on a renamed airline's page", () => {
        const renamed = `{{Infobox airline
| airline = Pacific Airlines
| callsign = PACIFIC
}}
=== Jetstar Pacific ===
{{Infobox airline
| airline = Jetstar Pacific Airlines
| callsign = PACIFIC EXPRESS
| ceased = {{end date|2020|07|29|df=yes}}<br />{{small|(rebranded to ''Pacific Airlines'')}}
}}`
        const callsignOf = (name) =>
            infoboxParams(extractInfobox(renamed, name)).callsign
        assert.equal(callsignOf('Pacific Airlines'), 'PACIFIC')
        assert.equal(callsignOf('Jetstar Pacific'), 'PACIFIC EXPRESS')
        assert.equal(callsignOf('Someone Else'), 'PACIFIC')
        assert.equal(callsignOf(), 'PACIFIC')

        const { ceased } = infoboxParams(
            extractInfobox(renamed, 'Jetstar Pacific'),
        )
        assert.equal(firstYear(ceased), 2020)
        assert.equal(carriedOn(ceased), 'rebranded to Pacific Airlines')
        assert.equal(carriedOn(params.ceased), undefined)
    })

    it('reads the alliance an airline is a member of', () => {
        const names = ['oneworld', 'SkyTeam', 'Star Alliance']
        assert.equal(allianceOf('[[SkyTeam]]', names), 'SkyTeam')
        assert.equal(allianceOf('[[SkyTeam]] (affiliate)', names), undefined)
        assert.equal(
            allianceOf('[[Star Alliance]] (connecting partner)', names),
            undefined,
        )
        assert.equal(
            allianceOf('[[Oneworld]] (affiliate; 2007–2020)', names),
            undefined,
        )
        assert.equal(allianceOf('', names), undefined)
    })

    it('reads the names an airline flew under from its founding dates', () => {
        const founded =
            "{{start date and age|1968}} (as ''[[Sahakol Air]]'')<ref>x</ref>"
        assert.deepEqual(namedDates(founded), [
            { year: 1968, name: 'Sahakol Air' },
        ])
        assert.deepEqual(namedDates('1956'), [])

        // A later name ends the one before it; the current name is left out
        assert.deepEqual(
            formerNames(
                {
                    founded,
                    commenced:
                        "{{ubl|{{start date|1968}} (as ''Sahakol Air'')|{{start date|1989}} (as Bangkok Airways)}}",
                },
                'Bangkok Airways',
            ),
            [{ name: 'Sahakol Air', until: 1989 }],
        )
        // The latest name is the current one, however it is spelled
        assert.deepEqual(
            formerNames(
                {
                    founded: '1998 (as LAN Perú)',
                    commenced: '2016 (as LATAM Perú)',
                },
                'LATAM Airlines Perú',
            ),
            [{ name: 'LAN Perú', until: 2016 }],
        )
        // Nothing after it: only the year it started
        assert.deepEqual(
            formerNames({ founded: '1932 (as Tata Airlines)' }, 'Air India'),
            [{ name: 'Tata Airlines', since: 1932 }],
        )
        assert.deepEqual(formerNames({}, 'Example Air'), [])
    })

    it('reads the opening sentence of a page', () => {
        assert.equal(openingSentence(page), 'Intro Example Air is an airline.')
        assert.equal(
            openingSentence(`[[File:A320.jpg|thumb|A [[low-cost carrier|low-cost]] jet]]
'''Viva''' (Aeroenlaces Nacionales, S.A. de C.V.) is a [[Mexico|Mexican]] low-cost airline. It flies to [[Cancún]].
== History ==
Text.`),
            'Viva (Aeroenlaces Nacionales, S.A. de C.V.) is a Mexican low-cost airline.',
        )
    })

    it('reads the business model the opening sentence names', () => {
        const lead = (sentence) => `{{Infobox airline}}\n'''X''' ${sentence}`
        for (const [sentence, model] of [
            ['is an American ultra-low-cost airline.', 'ultra-low-cost'],
            ['is an Indian low-cost airline.', 'low-cost'],
            ['is a Taiwanese full service carrier.', 'full-service'],
            ['is a Russian leisure airline.', 'leisure'],
            ['is a British scheduled and charter airline.', 'leisure'],
            ['is a Dutch charter airline.', 'charter'],
            // A flag carrier names no model
            ['is the flag carrier of Vietnam.', undefined],
            // Later sentences don't count: it names no model
            ['is an airline. It owns a low-cost subsidiary.', undefined],
        ]) {
            assert.equal(businessModelOf(lead(sentence)), model, sentence)
        }
        assert.equal(
            businessModelOf(lead('is the low-cost flag carrier of X.')),
            'low-cost',
        )
        assert.equal(businessModelOf(''), undefined)
    })

    it('returns nothing for a page without an airline infobox', () => {
        assert.equal(extractInfobox('No infobox here'), '')
        assert.deepEqual(infoboxParams(''), {})
    })
})

describe('lint file selection (lint-svg --changed)', () => {
    // Paths and git refs are read from the repo, like lint-svg.js does
    const outside = process.cwd()
    before(() => process.chdir(fileURLToPath(new URL('..', import.meta.url))))
    after(() => process.chdir(outside))

    it('keeps listed SVGs that exist, normalized and deduplicated', () => {
        const { listed, files } = selectSvgs([
            '--fix',
            './airlines/iberia/icon.svg',
            'airlines/iberia/icon.svg',
            'airlines/iberia/missing.svg',
            'README.md',
        ])
        assert.equal(listed, true)
        assert.deepEqual(files, ['airlines/iberia/icon.svg'])
    })

    it('reads --base as the ref, not as a file', () => {
        const { base, listed } = selectSvgs(['--changed', '--base', 'HEAD'])
        assert.equal(base, 'HEAD')
        assert.equal(listed, false)
    })
})

describe('release line links (release-line.js)', () => {
    const { version } = JSON.parse(
        readFileSync(new URL('../package.json', import.meta.url)),
    )

    it('keeps the docs on the current release line', () => {
        for (const file of LINE_DOCS) {
            const text = readFileSync(
                new URL(`../${file}`, import.meta.url),
                'utf8',
            )
            assert.deepEqual(
                staleLines(text, releaseLine(version)),
                [],
                `${file} links another line than @${releaseLine(version)}; npm run release moves them on a minor release`,
            )
        }
    })

    it('names the ranges a release moves, for the CDN purge', () => {
        assert.deepEqual(releaseRanges('1.0.2'), ['1.0', '1'])
    })

    it('moves line links but leaves exact releases alone', () => {
        assert.equal(releaseLine('0.5.2'), '0.5')
        const text =
            'soaring-symbols@0.4/dist/index.js, soaring-symbols@0.2.4/dist/x.svg, soaring-symbols@0.4, @soaring-symbols/drawio@0.3/dist/icons.xml, @soaring-symbols/drawio@0.4.1/dist/icons.xml'
        assert.deepEqual(staleLines(text, '0.5'), ['0.4', '0.3'])
        assert.equal(
            setLine(text, '0.5'),
            'soaring-symbols@0.5/dist/index.js, soaring-symbols@0.2.4/dist/x.svg, soaring-symbols@0.5, @soaring-symbols/drawio@0.5/dist/icons.xml, @soaring-symbols/drawio@0.4.1/dist/icons.xml',
        )
    })
})

describe('release notes (release-notes.js)', () => {
    const commit = (subject, files = ['scripts/build.js'], body = '') => ({
        subject,
        body,
        files,
    })

    it('groups commits by type and leaves out the rest', () => {
        const groups = groupCommits([
            commit('feat!: replace getAssets with getAssetPath (#44)'),
            commit('feat: add Juneyao Air (#20) and its tail (#21)', [
                'airlines.json',
                'airlines/juneyao-air/logo.svg',
            ]),
            commit('fix: drop the hubs', ['airlines.json', 'airports.json']),
            commit('chore(data): sync airline data from wikipedia (#45)', [
                'airlines.json',
            ]),
            commit('feat(lint): add a no-strokes rule'),
            commit('fix(svgo): keep black fills when optimizing'),
            commit(
                'refactor: drop the old field',
                ['index.js'],
                'BREAKING CHANGE: gone',
            ),
            commit('docs: tidy the roadmap', ['README.md']),
            commit('chore(release): v0.3.3', ['package.json']),
            commit('ci: run on tags'),
            commit('not a conventional commit'),
        ])
        assert.deepEqual(groups, {
            breaking: [
                'Replace getAssets with getAssetPath (#44)',
                'Drop the old field',
            ],
            airlines: [
                'Add Juneyao Air and its tail',
                'Drop the hubs',
                'Sync airline data from wikipedia',
            ],
            features: ['Add a no-strokes rule'],
            fixes: ['Keep black fills when optimizing'],
        })
    })

    it('gives each airline added its codes and a line of its own', () => {
        const airlines = [
            { name: 'Air Busan', iata: 'BX', icao: 'ABL' },
            { name: 'Air Seoul', iata: 'RS', icao: 'ASV' },
            {
                name: 'Swiss International Air Lines',
                aliases: [{ name: 'SWISS' }],
                iata: 'LX',
                icao: 'SWR',
            },
        ]
        assert.deepEqual(
            groupCommits(
                [
                    commit('feat: add Air Busan, SWISS and Air Seoul', [
                        'airlines.json',
                    ]),
                    commit('feat: add Air Busan (BX, ABL)', ['airlines.json']),
                    commit(
                        "feat: add Air Busan and Air Seoul, with Asiana's marks",
                        ['airlines.json'],
                    ),
                    commit("feat: add Air Busan's stacked logo", [
                        'airlines/air-busan/logo-stacked.svg',
                    ]),
                ],
                { airlines },
            ).airlines,
            [
                'Add Air Busan (BX, ABL)',
                'Add SWISS (LX, SWR)',
                'Add Air Seoul (RS, ASV)',
                'Add Air Busan (BX, ABL)',
                "Add Air Busan (BX, ABL) and Air Seoul (RS, ASV), with Asiana's marks",
                "Add Air Busan's stacked logo",
            ],
        )
        assert.deepEqual(airlineLines('Refine Air Busan', airlines), [
            'Refine Air Busan',
        ])
    })

    it('renders the non-empty sections and a compare link', () => {
        const notes = renderNotes(
            groupCommits([commit('feat: add SpiceJet', ['airlines.json'])]),
            { from: 'v0.3.0', version: '0.3.1' },
        )
        assert.equal(
            notes,
            `### Airlines\n\n- Add SpiceJet\n\n**Full Changelog**: <${REPO_URL}/compare/v0.3.0...v0.3.1>\n`,
        )
    })

    it('lists features before airlines, as the releases do', () => {
        const notes = renderNotes(
            groupCommits([
                commit('fix: keep black fills'),
                commit('feat: add SpiceJet', ['airlines.json']),
                commit('feat(lint): add a no-strokes rule'),
            ]),
            { from: 'v0.3.0', version: '0.3.1' },
        )
        assert.deepEqual(notes.match(/^### .+$/gm), [
            '### Features',
            '### Airlines',
            '### Fixes',
        ])
    })

    it('says so when nothing user-facing changed', () => {
        const notes = renderNotes(groupCommits([commit('docs: fix a typo')]), {
            version: '1.0.0',
        })
        assert.match(notes, /^Maintenance release/)
        assert.match(notes, /\/commits\/v1\.0\.0>\n$/)
    })

    it('takes hand-written notes only with their summary first', () => {
        const draft = (body) => `---\nauthors:\n  - anhthang\n---\n\n${body}`
        assert.equal(
            notesProblem(draft('Two new airlines.\n\n### Airlines\n')),
            undefined,
        )
        // A title is optional, and so is the frontmatter
        assert.equal(notesProblem('Two new airlines.\n'), undefined)
        assert.match(notesProblem(draft(' \n')), /empty/)
        assert.match(
            notesProblem(draft('### Airlines\n\n- Add SpiceJet\n')),
            /summary/,
        )
        assert.match(notesProblem(draft('- Add SpiceJet\n')), /summary/)
        assert.match(
            notesProblem(draft('One airline.\n\n**Full Changelog**: <x>\n')),
            /compare link/,
        )
    })

    it('dates and credits the released notes and adds the compare link', () => {
        const notes = 'One airline.\n\n### Airlines\n\n- Add SpiceJet\n\n'
        const options = {
            from: 'v0.3.0',
            version: '0.3.1',
            date: '2026-12-07',
            author: 'someone',
        }
        const compare = `**Full Changelog**: <${REPO_URL}/compare/v0.3.0...v0.3.1>\n`
        assert.equal(
            finishNotes(`---\ntitle: 'Clear Skies'\n---\n\n${notes}`, options),
            `---\ntitle: "Clear Skies"\ndate: 2026-12-07\nauthors:\n  - someone\n---\n\n${notes.trim()}\n\n${compare}`,
        )
        // The draft's own authors, co-authors included, stay as written
        const authors =
            'authors:\n  - anhthang\n  - name: Claude\n    icon: simple-icons:claude'
        assert.ok(
            finishNotes(
                `---\ntitle: Clear Skies\n${authors}\n---\n\n${notes}`,
                options,
            ).includes(`date: 2026-12-07\n${authors}\n---\n`),
        )
        // Without a title, the release is known by its version alone
        assert.ok(
            finishNotes(notes, options).startsWith(
                '---\ndate: 2026-12-07\nauthors:\n  - someone\n---\n\nOne airline.',
            ),
        )
    })

    it('titles a GitHub release with its version and name', () => {
        assert.equal(
            releaseTitle('0.7.0', 'Clear Skies'),
            'v0.7.0 - Clear Skies',
        )
        assert.equal(releaseTitle('0.6.3'), 'v0.6.3')
    })

    it('keeps the notes of every release in its file, dated, summary first', () => {
        const dir = new URL(`../${RELEASES_DIR}/`, import.meta.url)
        const files = readdirSync(dir).filter((file) =>
            /^v\d+\.\d+\.\d+\.md$/.test(file),
        )
        assert.ok(files.length > 0)
        for (const file of files) {
            const version = file.slice(1, -3)
            const { frontmatter, body } = splitNotesFile(
                readFileSync(new URL(file, dir), 'utf8'),
            )
            assert.match(
                frontmatterField(frontmatter, 'date') ?? '',
                /^\d{4}-\d{2}-\d{2}$/,
                `${file}: date`,
            )
            assert.match(frontmatter, /^authors:\n {2}- /m, `${file}: authors`)
            const [notes, compare] = body.split('\n\n**Full Changelog**: ')
            assert.ok(
                compare?.endsWith(`v${version}>\n`),
                `${file}: compare link`,
            )
            assert.equal(notesProblem(notes), undefined, file)
        }
    })
})

describe('svg-validator', () => {
    // One parser for every file: a JSDOM window per SVG is slow
    const parser = new new JSDOM('').window.DOMParser()
    const parse = (source) =>
        parser.parseFromString(source, 'image/svg+xml').documentElement
    const svg = parse(
        readFileSync(
            require.resolve('soaring-symbols/airlines/vietnam-airlines/logo.svg'),
            'utf8',
        ),
    )

    it('is self-contained in both module formats', async () => {
        const {
            runSvgValidations: validateCJS,
        } = require('../dist/svg-validator.cjs')
        const { runSvgValidations: validateESM } =
            await import('../dist/svg-validator.js')
        for (const validate of [validateCJS, validateESM]) {
            assert.ok(validate(svg, 'logo').some((check) => check.pass))
        }
    })

    const assetsDir = fileURLToPath(new URL('../airlines', import.meta.url))

    // lint-svg.js --check passes in CI, so every SVG it lints must pass the
    // same error-level checks in the browser
    it('agrees with lint-svg.js on every asset', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const failures = []
        const dirs = readdirSync(assetsDir, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name)
        for (const dir of dirs) {
            for (const file of readdirSync(`${assetsDir}/${dir}`)) {
                const path = `${assetsDir}/${dir}/${file}`
                if (!file.endsWith('.svg')) continue
                if (EXCLUDE_FILES.includes(`airlines/${dir}/${file}`)) continue
                const source = readFileSync(path, 'utf8')
                const type = /icon|tail/.test(file) ? 'icon' : 'logo'
                const checks = runSvgValidations(parse(source), type, null, {
                    fileName: file,
                    source,
                })
                for (const check of checks) {
                    if (check.level === 'error' && !check.pass) {
                        failures.push(
                            `${dir}/${file}: ${check.label} (${check.detail})`,
                        )
                    }
                }
            }
        }
        assert.deepEqual(failures, [])
    })

    it('reports what lint-svg.js would', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const source =
            '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" role="img"><!-- c --><path d="M0.5 1.1234567" fill="#F60"/><title>X</title><g><g><path fill="red" style="opacity:.5" d="M1 1"/></g></g></svg>'
        const failing = runSvgValidations(parse(source), 'logo', null, {
            fileName: 'logo.svg',
            source,
        })
            .filter((check) => !check.pass)
            .map((check) => `${check.group}/${check.label}/${check.level}`)
        assert.deepEqual(failing, [
            'Structure/Title first/error',
            'Structure/No nested groups/warning',
            'Format/No width or height/error',
            'Format/No editor data/error',
            'Format/Number format/error',
            'Format/Starts with <svg>/error',
            'Format/Attribute order/error',
            'Style/No styles/error',
            'Style/Hex colors/error',
        ])
    })

    it('warns about five decimals, the most older releases wrote', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const decimals = (d) =>
            runSvgValidations(
                parse(
                    `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title><path d="${d}"/></svg>`,
                ),
                'icon',
            ).find((check) => check.label === 'Decimals')
        assert.equal(decimals('M1.1234 2').pass, true)
        // Six or more are Number format's error, not this warning
        assert.equal(decimals('M1.123456 2').pass, true)
        const five = decimals('M1.1234 2.12345')
        assert.equal(five.pass, false)
        assert.equal(five.level, 'warning')
        assert.equal(five.fixable, false)
        assert.match(five.detail, /"\.12345"/)
    })

    it('asks for one path per color, merging neighbours only', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const onePath = (body) =>
            runSvgValidations(
                parse(
                    `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title>${body}</svg>`,
                ),
                'icon',
            ).find((check) => check.label === 'One path per color').pass
        const a = '<path fill="#ff0000" d="M1 1"/>'
        const b = '<path fill="#0000ff" d="M2 2"/>'
        assert.equal(onePath(a + b), true)
        // Merging the two reds would draw one of them over the blue
        assert.equal(onePath(a + b + a), true)
        assert.equal(onePath(a + a + b), false)
        // A single-color SVG, its fill on the root
        assert.equal(onePath('<path d="M1 1"/><circle r="1"/>'), false)
        // Same color, different clip: they can't share a path
        assert.equal(
            onePath(`${a}<path fill="#ff0000" clip-path="url(#c)" d="M2 2"/>`),
            true,
        )
    })

    it('reports every stroke, painting or not', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const noStrokes = (body) =>
            runSvgValidations(
                parse(
                    `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title>${body}</svg>`,
                ),
                'icon',
            ).find((check) => check.label === 'No strokes').pass
        assert.equal(noStrokes('<path d="M1 1"/>'), true)
        for (const body of [
            '<path stroke="#000000" d="M1 1"/>',
            '<path style="stroke:#000000" d="M1 1"/>',
            '<path stroke="none" d="M1 1"/>',
            '<path stroke="transparent" d="M1 1"/>',
            '<path stroke-width=".6" d="M1 1"/>',
            '<path style="display:inline;stroke-width:.6" d="M1 1"/>',
        ]) {
            assert.equal(noStrokes(body), false, body)
        }
    })

    it('reports only the fill and clip rules that change nothing', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const fillRules = (body, rootAttrs = '') =>
            runSvgValidations(
                parse(
                    `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"${rootAttrs}><title>X</title>${body}</svg>`,
                ),
                'icon',
            ).find((check) => check.label === 'Fill rules').pass
        for (const body of [
            '<path fill-rule="evenodd" d="M1 1"/>',
            // Overrides its group's evenodd
            '<g fill-rule="evenodd"><path fill-rule="nonzero" d="M1 1"/></g>',
            // Inherited by the <clipPath>'s shapes
            '<g clip-rule="evenodd"><clipPath id="c"><path d="M1 1"/></clipPath></g>',
            '<clipPath id="c"><path clip-rule="evenodd" d="M1 1"/></clipPath>',
        ]) {
            assert.equal(fillRules(body), true, body)
        }
        for (const body of [
            '<path fill-rule="nonzero" d="M1 1"/>',
            '<path fill-rule="inherit" d="M1 1"/>',
            '<g fill-rule="evenodd"><path fill-rule="evenodd" d="M1 1"/></g>',
            '<path fill-rule="evenodd" clip-rule="evenodd" d="M1 1"/>',
            '<clipPath id="c"><path clip-rule="nonzero" d="M1 1"/></clipPath>',
        ]) {
            assert.equal(fillRules(body), false, body)
        }
        assert.equal(
            fillRules('<path d="M1 1"/>', ' clip-rule="evenodd"'),
            false,
        )
    })

    it('allows only the attributes and elements a mark needs', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const XLINK = ' xmlns:xlink="http://www.w3.org/1999/xlink"'
        const known = (body, rootAttrs = '') => {
            const xlink = body.includes('xlink:') ? XLINK : ''
            const check = runSvgValidations(
                parse(
                    `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"${xlink}${rootAttrs}><title>X</title>${body}</svg>`,
                ),
                'icon',
            ).find((c) => c.label === 'Known attributes')

            return check.pass ? 'pass' : check.fixable ? 'fixable' : 'error'
        }
        for (const body of [
            '<path fill="#ff0000" fill-rule="evenodd" opacity=".25" d="M1 1"/>',
            '<defs><linearGradient id="a" x1="0" x2="1" gradientTransform="scale(2)"><stop offset="0" stop-color="#ff0000"/></linearGradient></defs><path fill="url(#a)" d="M1 1"/>',
            '<defs><linearGradient id="a"/><linearGradient id="b" href="#a"/></defs><path fill="url(#b)" d="M1 1"/>',
            '<circle cx="1" cy="1" r="1"/>',
            // Left to the checks that report them
            '<path style="fill:red" transform="scale(2)" stroke="#000000" d="M1 1"/>',
        ]) {
            assert.equal(known(body), 'pass', body)
        }
        for (const [body, rootAttrs] of [
            ['<path class="a" d="M1 1"/>'],
            ['<path id="unused" d="M1 1"/>'],
            ['<desc>Made in X</desc><path d="M1 1"/>'],
            ['<path d="M1 1"/>', ' data-name="Layer 1"'],
            ['<path d="M1 1"/>', ' xml:space="preserve" baseProfile="tiny"'],
            ['<path d="M1 1"/>', ' shape-rendering="geometricPrecision"'],
            ['<path d="M1 1"/>', XLINK],
            [
                '<defs><linearGradient id="a"/><linearGradient id="b" xlink:href="#a"/></defs><path fill="url(#b)" d="M1 1"/>',
            ],
        ]) {
            assert.equal(known(body, rootAttrs), 'fixable', body + rootAttrs)
        }
        // Unknown: --fix removes them where the SVG renders the same
        for (const [body, rootAttrs] of [
            ['<path display="none" d="M1 1"/>'],
            ['<path onclick="x()" d="M1 1"/>'],
            ['<image href="a.png"/>'],
            ['<path d="M1 1"/>', ' shape-rendering="crispEdges"'],
        ]) {
            assert.equal(known(body, rootAttrs), 'fixable', body + rootAttrs)
        }
    })

    // Every lint rule has a browser check and every browser check (geometry
    // aside, which the CLI doesn't check yet) a rule, at the same level
    it('has a browser check for every lint rule', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const source = readFileSync(
            require.resolve('soaring-symbols/airlines/vietnam-airlines/logo.svg'),
            'utf8',
        )
        const checks = runSvgValidations(parse(source), 'logo', null, {
            fileName: 'logo.svg',
            source,
        })
        const levels = new Map(checks.map((c) => [c.label, c.level]))
        const claimed = new Set()

        for (const rule of [...DOM_RULES, ...STRING_RULES]) {
            const entry = BROWSER_CHECKS.get(rule)
            assert.ok(entry, `${rule.name} has no entry in BROWSER_CHECKS`)
            for (const label of entry.labels) {
                assert.ok(levels.has(label), `no browser check "${label}"`)
                const level = entry.warning ? 'warning' : 'error'
                assert.equal(levels.get(label), level, `level of "${label}"`)
                claimed.add(label)
            }
        }
        const unclaimed = checks
            .filter((c) => c.group !== 'Geometry' && !claimed.has(c.label))
            .map((c) => c.label)
        assert.deepEqual(unclaimed, [], 'browser checks with no lint rule')
    })

    it('grades geometry as exact, a warning or an error', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const grade = (bbox) =>
            Object.fromEntries(
                runSvgValidations(svg, 'icon', bbox)
                    .filter((c) => c.group === 'Geometry')
                    .map((c) => [c.label, c.pass ? 'pass' : c.level]),
            )
        // Off by less than 0.0005: exact
        assert.deepEqual(
            grade({ x: 0.0002, y: 2, width: 23.9996, height: 20 }),
            {
                'Fills viewBox': 'pass',
                'Fits viewBox': 'pass',
                Centered: 'pass',
            },
        )
        // Off by 0.001 (12.001): a warning, not exact
        assert.deepEqual(grade({ x: 0.002, y: 2, width: 24, height: 20 }), {
            'Fills viewBox': 'pass',
            'Fits viewBox': 'warning',
            Centered: 'warning',
        })
        // Off by exactly 0.0005, as float32 boxes measure it on either side
        // (TAROM's logo: 0.0005007 in resvg, 0.0004997 in Chrome): exact in
        // both, so the CLI and the website agree
        for (const height of [20.0010014, 20.0009994])
            assert.equal(
                grade({ x: 0, y: 2, width: 24, height }).Centered,
                'pass',
            )
        // Just past it: a warning
        assert.equal(
            grade({ x: 0, y: 2, width: 24, height: 20.0012 }).Centered,
            'warning',
        )
        // Within each tolerance but not exact (0.003 past the right edge)
        assert.deepEqual(
            grade({ x: 0.027, y: 1.507, width: 23.976, height: 21.016 }),
            {
                'Fills viewBox': 'warning',
                'Fits viewBox': 'warning',
                Centered: 'warning',
            },
        )
        assert.deepEqual(grade({ x: -0.3, y: 2, width: 24.3, height: 20 }), {
            'Fills viewBox': 'pass',
            'Fits viewBox': 'warning',
            Centered: 'warning',
        })
        // Beyond the tolerances
        assert.deepEqual(grade({ x: 2, y: 2, width: 20, height: 20 }), {
            'Fills viewBox': 'error',
            'Fits viewBox': 'error',
            Centered: 'error',
        })
        assert.deepEqual(grade({ x: 0, y: 4, width: 24, height: 10 }), {
            'Fills viewBox': 'pass',
            'Fits viewBox': 'pass',
            Centered: 'error',
        })
    })

    it('counts a gradient as a color in fill placement (#53)', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const fill = (root, body) =>
            runSvgValidations(
                parse(
                    `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"${root}><title>X</title>${body}</svg>`,
                ),
                'icon',
            ).find((check) => check.label === 'Fill placement').pass
        const gradient = '<path fill="url(#a)" d="M1 1"/>'
        assert.equal(
            fill('', `${gradient}<path fill="#111111" d="M2 2"/>`),
            true,
        )
        assert.equal(fill(' fill="currentColor"', gradient + gradient), true)
        assert.equal(
            fill(' fill="#111111"', `${gradient}<path d="M2 2"/>`),
            false,
        )
    })

    it('lets an older mark keep a former name as its title', () => {
        const titleOf = (title, formerNames) => {
            const svgElement = parse(
                `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><title>${title}</title><path d="M0 0h64v64H0z"/></svg>`,
            )
            const issues = []
            ruleTitle({
                svgElement,
                document: svgElement.ownerDocument,
                airlineName: 'Trinity Airways',
                isCatalogName: true,
                formerNames,
                issues,
            })

            return [
                svgElement.querySelector('title').textContent,
                issues.length,
            ]
        }
        // In history/, a previous name stays
        assert.deepEqual(
            titleOf("T'way Air", ['Hansung Airlines', "T'way Air"]),
            ["T'way Air", 0],
        )
        // Anything else, or a current mark, gets the current name
        assert.deepEqual(titleOf('Tway', ["T'way Air"]), ['Trinity Airways', 1])
        assert.deepEqual(titleOf("T'way Air", []), ['Trinity Airways', 1])
    })

    it('writes <title> without an empty xmlns', () => {
        for (const title of ['', '<title xmlns="">Old Name</title>']) {
            const svg = parse(
                `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${title}<path d="M1 1"/></svg>`,
            )
            const issues = []
            ruleTitle({
                svgElement: svg,
                document: svg.ownerDocument,
                airlineName: 'Korean Air',
                isCatalogName: true,
                issues,
            })
            assert.ok(issues.length > 0, title)
            assert.match(
                svg.outerHTML,
                /<svg [^>]*><title>Korean Air<\/title><path/,
            )
        }
    })

    it('moves the root fill onto the shapes that use it', () => {
        const svg = parse(
            '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#111111"><title>X</title><path fill="url(#a)" d="M1 1"/><path d="M2 2"/></svg>',
        )
        const issues = []
        ruleFillPlacement({ isMono: false, svgElement: svg, issues })
        assert.equal(issues.length, 1)
        assert.equal(svg.getAttribute('fill'), null)
        assert.deepEqual(
            [...svg.querySelectorAll('path')].map((p) =>
                p.getAttribute('fill'),
            ),
            ['url(#a)', '#111111'],
        )
    })

    const fixStructure = (body, { mergePaths = true } = {}) => {
        const svg = parse(
            `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#111111"><title>X</title>${body}</svg>`,
        )
        const ctx = { svgElement: svg, mergePaths, issues: [], warnings: [] }
        ruleNoNestedGroups(ctx)
        ruleOnePathPerColor(ctx)

        return { ...ctx, paths: [...svg.querySelectorAll('path')] }
    }

    it('flattens nested groups and merges single-color paths', () => {
        const { issues, warnings, paths } = fixStructure(
            '<g fill-rule="evenodd"><g fill="#111111"><path d="m2 2h8v8h-8z"/></g><path d="m12 12 8 0 0 8-8 0z"/></g>',
        )
        assert.equal(issues.length, 2)
        assert.deepEqual(warnings, [])
        assert.equal(paths.length, 1)
        // The second path's relative moveto and implicit lineto survive
        assert.equal(
            paths[0].getAttribute('d'),
            'm2 2h8v8h-8zM12 12l8 0 0 8-8 0z',
        )
    })

    it('merges paths only with --merge-paths', () => {
        const { issues, warnings, paths } = fixStructure(
            '<path d="M2 2h8v8H2z"/><path d="M12 12h8v8h-8z"/>',
            { mergePaths: false },
        )
        // Still a warning, so --check passes, with a hint at the flag
        assert.deepEqual(issues, [])
        assert.equal(warnings.length, 1)
        assert.match(warnings[0], /--merge-paths/)
        assert.equal(paths.length, 2)
    })

    it('merges runs of one color in a multi-color svg', () => {
        const { issues, warnings, paths } = fixStructure(
            '<path fill="#ff0000" d="M2 2h4v4H2z"/><path fill="#ff0000" d="M8 2h4v4H8z"/><path fill="#0000ff" d="M2 8h4v4H2z"/><path fill="#0000ff" d="M8 8h4v4H8z"/>',
        )
        assert.equal(issues.length, 1)
        assert.deepEqual(warnings, [])
        assert.deepEqual(
            paths.map((p) => [p.getAttribute('fill'), p.getAttribute('d')]),
            [
                ['#ff0000', 'M2 2h4v4H2zM8 2h4v4H8z'],
                ['#0000ff', 'M2 8h4v4H2zM8 8h4v4H8z'],
            ],
        )
    })

    it('keeps apart shapes of one color with another color between them', () => {
        // Merging the two red squares would draw one of them under the blue
        const { issues, warnings, paths } = fixStructure(
            '<path fill="#ff0000" d="M2 2h4v4H2z"/><path fill="#0000ff" d="M4 4h4v4H4z"/><path fill="#ff0000" d="M6 6h4v4H6z"/>',
        )
        assert.deepEqual(issues, [])
        assert.deepEqual(warnings, [])
        assert.equal(paths.length, 3)
    })

    it('merges a shape that inherits the color it sets on another', () => {
        // The root fill is #111111, so both squares draw in it
        const { issues, paths } = fixStructure(
            '<path d="M2 2h4v4H2z"/><path fill="#111111" d="M8 8h4v4H8z"/><path fill="#ff0000" d="M14 14h4v4h-4z"/>',
        )
        assert.equal(issues.length, 1)
        assert.equal(paths.length, 2)
        assert.equal(paths[1].getAttribute('fill'), '#ff0000')
    })

    it('leaves paths whose merge would leave a hole', () => {
        // Opposite winding: as one path the inner square is cut out
        const { issues, warnings, paths } = fixStructure(
            '<path d="M2 2h16v16H2z"/><path d="M6 6v8h8V6z"/>',
        )
        assert.deepEqual(issues, [])
        assert.equal(warnings.length, 1)
        assert.equal(paths.length, 2)
    })

    it('applies gradientTransform to the coordinates of a gradient', () => {
        const STOPS =
            '<stop stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>'
        const run = (gradients) => {
            const svgElement = parse(
                `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title><path fill="url(#a)" d="M0 0h24v12H0z"/><defs>${gradients}</defs></svg>`,
            )
            const before = svgElement.outerHTML
            const issues = []
            ruleNoGradientTransforms({ svgElement, issues })

            return { before, after: svgElement.outerHTML, issues }
        }
        // Far stricter than rendersAlike, which lets edges differ
        const largestDifference = (before, after) => {
            const [a, b] = [before, after].map(
                (svg) => new Resvg(svg).render().pixels,
            )

            return a.reduce((max, v, i) => Math.max(max, Math.abs(v - b[i])), 0)
        }
        const user = 'gradientUnits="userSpaceOnUse"'
        const line = `${user} x1="1" y1="2" x2="9" y2="5"`
        for (const gradients of [
            `<linearGradient id="a" ${line} gradientTransform="translate(2 1)scale(1.5)">${STOPS}</linearGradient>`,
            `<linearGradient id="a" ${line} gradientTransform="rotate(30 4 4) scale(2 -1)">${STOPS}</linearGradient>`,
            // Stretched and skewed: the ends alone would tilt the colors
            `<linearGradient id="a" ${line} gradientTransform="matrix(2 .5 -1 1.2 3 1)">${STOPS}</linearGradient>`,
            `<linearGradient id="a" ${line} gradientTransform="skewX(40)">${STOPS}</linearGradient>`,
            `<linearGradient id="a" gradientTransform="rotate(35)">${STOPS}</linearGradient>`,
            `<linearGradient id="a" ${user} x1="10%" x2="50%" gradientTransform="scale(1.5)">${STOPS}</linearGradient>`,
            `<radialGradient id="a" ${user} cx="4" cy="3" r="5" fx="5" gradientTransform="rotate(20)scale(-1.5 1.5)translate(-9 0)">${STOPS}</radialGradient>`,
            // Stops, or everything, taken from another gradient
            `<linearGradient id="b">${STOPS}</linearGradient><linearGradient id="a" href="#b" ${line} gradientTransform="scale(2)"/>`,
            `<linearGradient id="b" ${line} gradientTransform="scale(2)">${STOPS}</linearGradient><linearGradient id="a" href="#b"/>`,
        ]) {
            const { before, after, issues } = run(gradients)
            assert.equal(issues.length, 1, gradients)
            assert.doesNotMatch(after, /gradientTransform/, gradients)
            assert.ok(largestDifference(before, after) <= 3, gradients)
        }
        for (const gradients of [
            // An ellipse, which only a transform can draw
            `<radialGradient id="a" ${user} cx="4" cy="3" r="5" gradientTransform="scale(2 1)">${STOPS}</radialGradient>`,
            // Taken in part by another gradient, which would change
            `<linearGradient id="b" ${line} gradientTransform="scale(2)">${STOPS}</linearGradient><linearGradient id="a" href="#b" x2="4"/>`,
            `<linearGradient id="a" ${line}>${STOPS}</linearGradient>`,
        ]) {
            const { before, after, issues } = run(gradients)
            assert.deepEqual(issues, [], gradients)
            assert.equal(after, before)
        }
    })

    it('applies gradientTransform when optimizing, as --fix does', () => {
        const optimizeGradient = (gradient) =>
            optimizeSvg(
                `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title><path fill="url(#a)" d="M0 0h24v24H0z"/><defs><linearGradient id="b"><stop stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient>${gradient}</defs></svg>`,
            )
        const linear = optimizeGradient(
            '<linearGradient id="a" href="#b" gradientUnits="userSpaceOnUse" x1="1" y1="2" x2="9" y2="5" gradientTransform="translate(2 1)scale(1.5)"/>',
        )
        assert.ok(linear.alike)
        assert.doesNotMatch(linear.data, /gradientTransform/)
        for (const coord of ['x1="3.5"', 'y1="4"', 'x2="15.5"', 'y2="8.5"'])
            assert.ok(linear.data.includes(coord), coord)

        const ellipse = optimizeGradient(
            '<radialGradient id="a" href="#b" gradientUnits="userSpaceOnUse" cx="4" cy="9" r="5" gradientTransform="scale(2 1)"/>',
        )
        assert.ok(ellipse.alike)
        assert.match(ellipse.data, /gradientTransform="(scale|matrix)\(/)
    })

    it('runs SVGO on what only SVGO fixes, keeping the rendering', () => {
        const optimizeLint = (source) => {
            const ctx = { issues: [], warnings: [] }
            const content = ruleOptimize(source, parse(source), ctx)

            return { content, ...ctx }
        }
        const clean =
            '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#ff0000"><title>X</title><path d="M0 0h24v24H0z"/></svg>'
        assert.equal(optimizeLint(clean).content, clean)

        const { content, issues, warnings } = optimizeLint(
            '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title><metadata>x</metadata><style>.a{fill:red}</style><g transform="translate(0 2)"><path class="a" d="M0 0h24.1234567v20H-0z"/></g></svg>',
        )
        assert.equal(issues.length, 1)
        assert.deepEqual(warnings, [])
        assert.doesNotMatch(content, /metadata|style|transform|\.1234567|-0/)
    })

    it('optimizes at three decimals unless the shapes would move', () => {
        const optimizeAsset = (file) =>
            optimizeSvg(
                readFileSync(
                    new URL(`../airlines/${file}`, import.meta.url),
                    'utf8',
                ),
            )
        const vietnam = optimizeAsset('vietnam-airlines/logo.svg')
        assert.equal(vietnam.precision, 3)
        assert.ok(vietnam.alike)
        assert.doesNotMatch(vietnam.data, /\.\d{4}/)

        // Small circles drawn as arcs shift at three decimals
        const brussels = optimizeAsset('brussels-airlines/icon.svg')
        assert.ok(brussels.precision > 3, `${brussels.precision} decimals`)
        assert.ok(brussels.alike)
    })

    it('takes --precision and lists the bounding box values that moved', () => {
        const source = `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#123456"><title>X</title><path d="M0 2.0006123 L24 2.0006123 L12.0000123 21.9996123 Z"/></svg>`
        assert.equal(precisionArg([]), 3)
        assert.equal(precisionArg(['--fix', '--precision=4']), 4)
        assert.throws(() => precisionArg(['--precision=5']), /--precision/)
        assert.throws(() => precisionArg(['--precision=7']), /--precision/)

        // At three decimals the top edge rounds from 2.0006 to 2
        const three = optimizeSvg(source)
        assert.equal(three.precision, 3)
        assert.deepEqual(bboxChanges(source, three.data), [
            'y 2.001 → 2.000',
            'height 19.999 → 20.000',
        ])
        // At four it stays where it was
        const four = optimizeSvg(source, undefined, { precision: 4 })
        assert.equal(four.precision, 4)
        assert.deepEqual(bboxChanges(source, four.data), [])
    })

    it('keeps the artwork on the edges of the viewBox it filled', () => {
        const read = (file) =>
            readFileSync(
                new URL(`../airlines/${file}`, import.meta.url),
                'utf8',
            )
        const edges = (svg) => {
            const { x, y, width, height } = measureBBox(svg)

            return [x, y, x + width, y + height]
        }
        // Rounding the original at three decimals moves an edge off the
        // viewBox (Saudia) or by 0.019 (Philippine Airlines)
        for (const file of [
            'saudia/icon.svg',
            'philippine-airlines/logo.svg',
            'bamboo-airways/logo.svg',
            // Fills 64 at three decimals (-0.0002 to 64.0002), not 63.998
            'virgin-australia/logo-mono.svg',
        ]) {
            const source = read(file)
            const result = optimizeSvg(source)
            assert.ok(result.alike, file)
            const size = file.includes('/logo') ? 64 : 24
            const before = edges(source)
            edges(result.data).forEach((edge, i) => {
                const viewBox = i < 2 ? 0 : size
                if (Math.abs(before[i] - viewBox) < 0.0005) {
                    assert.ok(
                        Math.abs(edge - viewBox) < 0.0005,
                        `${file}: edge ${i} left the viewBox (${edge})`,
                    )
                }
                assert.ok(
                    Math.abs(edge - before[i]) < 0.01,
                    `${file}: edge ${i} moved from ${before[i]} to ${edge}`,
                )
            })
            // Optimizing the result again changes nothing
            assert.equal(optimizeSvg(result.data).data, result.data, file)
        }
    })

    it('measures quadratic curves as the browser does', () => {
        // resvg puts this icon's right edge, a quadratic curve, at 24.0075;
        // getBBox() and the same curve as a cubic put it at 24
        const source = readFileSync(
            new URL(
                '../airlines/aerolineas-argentinas/icon.svg',
                import.meta.url,
            ),
            'utf8',
        )
        const { x, width } = measureBBox(source)
        assert.ok(Math.abs(x + width - 24) < 0.0001, `right edge ${x + width}`)

        // Written in cubics, every path draws the same shapes: a parse error
        // would leave whole areas, not antialiased edges, apart
        const svg = (d) =>
            `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`
        for (const d of [
            'M2 12q5-10 10 0t10 0z',
            'M2 2Q12 22 22 2T22 22H2z',
            'm2 12c0-5 4-9 9-9s9 4 9 9-4 9-9 9q-5 0-9-9z',
            'M4 4a8 8 0 01.5.5q8 8 15 15V4z',
        ]) {
            assert.ok(rendersAlike(svg(d), svg(toCubicPath(d))), d)
            assert.doesNotMatch(toCubicPath(d), /[QqTtSs]/, d)
        }
    })

    it('keeps the artwork on the center it sat on', () => {
        // Three decimals leave each of these 0.0005-0.0014 off center
        // (31.999 instead of 32); four keep them on it. A miss of exactly
        // 0.0005, which reads as equal at three decimals, still takes four
        // (Singapore Airlines, Nordwind's icon: 12 → 11.9995)
        for (const file of [
            'aeromexico/logo.svg',
            'korean-air/history/1984/logo.svg',
            'singapore-airlines/logo.svg',
        ]) {
            const source = readFileSync(
                new URL(`../airlines/${file}`, import.meta.url),
                'utf8',
            )
            const result = optimizeSvg(source)
            assert.ok(result.alike, file)
            assert.ok(result.precision > 3, `${file}: ${result.precision}`)
            const { x, y, width, height } = measureBBox(result.data)
            for (const center of [x + width / 2, y + height / 2]) {
                assert.ok(
                    Math.abs(center - 32) < 0.0005,
                    `${file}: center at ${center}`,
                )
            }
            // Optimizing the result again changes nothing
            assert.equal(optimizeSvg(result.data).data, result.data, file)
        }
    })

    it('keeps black in a multi-color svg, however it is written', () => {
        const svg = (black, extra = '') =>
            `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title>${extra}<path fill="#ff0000" d="M0 0h10v10H0z"/><path ${black} d="M12 12h10v10H12z"/></svg>`
        for (const [black, extra] of [
            ['fill="#000"'],
            ['fill="black"'],
            ['style="fill:#000000"'],
            ['style="fill:black"'],
            ['class="k"', '<style>.k{fill:#000}</style>'],
        ]) {
            const out = optimize(svg(black, extra), svgoConfig).data
            assert.match(
                out,
                /<path fill="#000000" d="M12 12h10v10H12z"\/>/,
                black,
            )
        }
    })

    it('keeps a style="" color over a <style> rule, as CSS does', () => {
        const out = optimize(
            '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>X</title><style>.a{fill:#fff}</style><path class="a" style="fill:#e71e93" d="M0 0h10v10H0z"/></svg>',
            svgoConfig,
        ).data
        assert.match(out, /<path fill="#e71e93" d="M0 0h10v10H0z"\/>/)
    })

    it('expects currentColor in a -mono.svg', async () => {
        const { runSvgValidations } = await import('../dist/svg-validator.js')
        const svg = parse(
            '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#111111"><title>X</title><path d="M1 1"/></svg>',
        )
        const fill = (fileName) =>
            runSvgValidations(svg, 'icon', null, { fileName }).find(
                (check) => check.label === 'Fill placement',
            ).pass
        assert.equal(fill('icon.svg'), true)
        assert.equal(fill('icon-mono.svg'), false)
    })
})

describe('svg-fixer', () => {
    // The browser build runs here on jsdom's DOMParser and resvg-wasm, and
    // must fix a file exactly as lint-svg.js does with jsdom and resvg-js
    const { window } = new JSDOM('')
    const parse = (source) =>
        new window.DOMParser().parseFromString(source, 'image/svg+xml')
    let browser
    let cli
    let validate

    before(async () => {
        globalThis.DOMParser = window.DOMParser
        browser = await import('../dist/svg-fixer.js')
        cli = await import('./lint/fix.js')
        ;({ runSvgValidations: validate } =
            await import('../dist/svg-validator.js'))
        await browser.initSvgFixer(
            readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')),
        )
    })
    after(() => {
        delete globalThis.DOMParser
    })

    const both = (source, options) => [
        browser.fixSvg(source, options),
        cli.fixSvg(source, { ...options, parse }),
    ]

    const NS = 'xmlns="http://www.w3.org/2000/svg"'
    const BROKEN = [
        [
            'a prolog, width and height, no title, editor data, rgb()',
            `<?xml version="1.0"?><svg ${NS} xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="24" height="24" viewBox="0 0 24 24" inkscape:version="1.3"><path fill="rgb(255,0,0)" d="M0 0h24v24H0z"/></svg>`,
            { type: 'icon', airlineName: 'Test Air' },
        ],
        [
            'the SVG namespace bound to svg:, as Inkscape saves it',
            `<svg ${NS} xmlns:svg="http://www.w3.org/2000/svg" role="img" viewBox="0 0 24 24" fill="#123456"><title>Test Air</title><path d="M0 0h24v24H0z"/></svg>`,
            { type: 'icon' },
        ],
        [
            'elements written with an svg: prefix',
            `<svg:svg xmlns:svg="http://www.w3.org/2000/svg" role="img" viewBox="0 0 24 24" fill="#123456"><svg:title>Test Air</svg:title><svg:path d="M0 0h24v24H0z"/></svg:svg>`,
            { type: 'icon' },
        ],
        [
            'a <style> and a transform',
            `<svg role="img" viewBox="0 0 64 64" ${NS}><title>Test Air</title><style>.a{fill:#123456}</style><g transform="translate(0 2)"><path class="a" d="M0 0h64v60H0z"/></g></svg>`,
            { type: 'logo' },
        ],
        [
            'a <style> class shared by several paths, as design tools export',
            `<svg viewBox="0 0 64 64" ${NS}><title>Test Air</title><style>.cls-1{fill:rgb(195,11,18)}</style><g transform="translate(0 2)"><path class="cls-1" d="M0 0h32v60H0z"/><path class="cls-1" d="M32 0h32v60H32z"/></g></svg>`,
            { type: 'logo' },
        ],
        [
            'a style="" fill over a <style> class with another, as Inkscape saves it',
            `<svg ${NS} xmlns:svg="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 23.999999 23.999999" width="24" height="24" inkscape:version="1.4"><defs><style>.cls-1{fill:#fff;}</style></defs><path class="cls-1" d="M0 0h24.1234567v24H0z" style="fill:#e71e93;fill-opacity:1;stroke-width:0.069124"/></svg>`,
            { type: 'icon', airlineName: 'Test Air' },
        ],
        [
            'nested groups, long decimals and paths to merge',
            `<svg role="img" viewBox="0 0 24 24" ${NS}><title>Test Air</title><g fill="#ff0000"><g><path d="M0 0h12.123456v24H0z"/><path d="M12.123456 0H24v24H12.123456z"/></g></g></svg>`,
            { type: 'icon', mergePaths: true },
        ],
        [
            // An id or class on a group kept it from being flattened, so
            // only a second --fix did
            'nested groups with an id, a class or data-*, as design tools export',
            `<svg role="img" viewBox="0 0 24 24" ${NS}><title>Test Air</title><g id="Layer_1"><g id="mark" class="a"><path fill="#ff0000" d="M0 0h12v24H0z"/></g><g data-name="text"><path fill="#0000ff" d="M12 0h12v24H12z"/></g></g></svg>`,
            { type: 'icon' },
        ],
        [
            'nested groups with stroke attributes that paint nothing',
            `<svg role="img" viewBox="0 0 24 24" ${NS}><title>Test Air</title><g><g stroke="none" stroke-width="1" fill="#ff0000"><path d="M0 0h12v24H0z"/></g><path fill="#0000ff" d="M12 0h12v24H12z"/></g></svg>`,
            { type: 'icon' },
        ],
        [
            'a title out of place, with another name',
            `<svg role="img" viewBox="0 0 24 24" ${NS} fill="#123456"><path d="M0 0h24v24H0z"/><title>Old Name</title></svg>`,
            { type: 'icon', airlineName: 'Test Air', isCatalogName: true },
        ],
        [
            'a color file in currentColor, given its color',
            `<svg role="img" viewBox="0 0 64 64" ${NS} fill="currentColor"><title>Test Air</title><path fill="currentColor" d="M0 0h32v64H0z"/><path d="M32 0h32v64H32z"/></svg>`,
            { type: 'logo', fileName: 'logo.svg', fillColor: '#C30B12' },
        ],
        [
            'a -mono.svg in currentcolor, spelled in lowercase',
            `<svg role="img" viewBox="0 0 24 24" ${NS} fill="currentcolor"><title>Test Air</title><path d="M0 0h24v24H0z"/></svg>`,
            { type: 'icon', fileName: 'icon-mono.svg' },
        ],
        [
            'a root fill in uppercase hex',
            `<svg role="img" viewBox="0 0 24 24" ${NS} fill="#C30B12"><title>Test Air</title><path d="M0 0h24v24H0z"/></svg>`,
            { type: 'icon', fileName: 'icon.svg' },
        ],
        [
            'a -mono.svg with its own color',
            `<svg role="img" viewBox="0 0 24 24" ${NS}><title>Test Air</title><path fill="#000000" d="M0 0h24v24H0z"/></svg>`,
            { type: 'icon', fileName: 'icon-mono.svg' },
        ],
        [
            'a redundant fill-rule and a clip-rule with no <clipPath>',
            `<svg role="img" viewBox="0 0 24 24" ${NS} fill="#123456" fill-rule="evenodd" clip-rule="evenodd"><title>Test Air</title><path fill-rule="evenodd" d="M0 0h24v24H0zm6 6v12h12V6z"/><path fill-rule="nonzero" d="M8 8h8v8H8z"/></svg>`,
            { type: 'icon' },
        ],
        [
            'export leftovers and xlink:href',
            `<svg role="img" viewBox="0 0 24 24" ${NS} xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" data-name="Layer 1"><title>Test Air</title><desc>Made in X</desc><defs><linearGradient id="a" x2="1"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient><linearGradient id="b" xlink:href="#a"/></defs><path id="unused" class="cls-1" aria-hidden="true" fill="url(#b)" d="M0 0h24v24H0z"/><foo/></svg>`,
            { type: 'icon' },
        ],
        [
            'a fill from a CSS variable the file never defines, given its color',
            `<svg role="img" viewBox="0 0 24 24" ${NS}><title>Test Air</title><path fill="var(--color-icon-brand-green)" d="M0 0h24v24H0z"/></svg>`,
            { type: 'icon', fileName: 'icon.svg', fillColor: '#00a651' },
        ],
        [
            'CSS variables from a <style>, a style="" and a fallback',
            `<svg role="img" viewBox="0 0 24 24" ${NS} style="--red: #C30B12"><title>Test Air</title><style>:root{--blue:#0080be}.a{fill:var(--blue)}</style><path class="a" d="M0 0h8v24H0z"/><path fill="var(--red)" d="M8 0h8v24H8z"/><path fill="var(--green, #00a651)" d="M16 0h8v24h-8z"/></svg>`,
            { type: 'icon' },
        ],
        [
            'a CSS variable the file never defines, beside another color',
            `<svg role="img" viewBox="0 0 24 24" ${NS}><title>Test Air</title><path fill="var(--brand)" d="M0 0h12v24H0z"/><path fill="#ff0000" d="M12 0h12v24H12z"/></svg>`,
            { type: 'icon' },
        ],
        [
            'role="presentation", as a website marks a decorative image',
            `<svg role="presentation" viewBox="0 0 24 24" ${NS} fill="#123456"><title>Test Air</title><path d="M0 0h24v24H0z"/></svg>`,
            { type: 'icon' },
        ],
        [
            // SVGO rounds the viewBox to 64, which optimizeSvg once took for
            // an icon's and refused, so only a second --fix optimized it
            'a viewBox a hair off 64 and editor data, as Inkscape saves it',
            `<svg viewBox="0 0 63.999999 64" ${NS} xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" inkscape:version="1.4"><title>Test Air</title><path fill="#123456" d="M0 26.123456H64V37.876544H0Z"/></svg>`,
            { type: 'logo' },
        ],
        [
            'long decimals, kept at four',
            `<svg role="img" viewBox="0 0 24 24" ${NS} fill="#123456"><title>Test Air</title><path d="M0 2.0006123 L24 2.0006123 L12.0000123 21.9996123 Z"/></svg>`,
            { type: 'icon', precision: 4 },
        ],
    ]

    it('keeps a style="" color over a <style> rule that differs', () => {
        const label =
            'a style="" fill over a <style> class with another, as Inkscape saves it'
        const [name, source, options] = BROKEN.find(([n]) => n === label)
        const { content } = both(source, options)[0]
        assert.match(content, /<svg [^>]*fill="#e71e93"/, name)
        assert.doesNotMatch(content, /#ffffff|style/, name)
    })

    it('writes CSS variables as the values they draw with', () => {
        const fix = (index) => both(BROKEN[index][1], BROKEN[index][2])[0]
        const at = (label) => BROKEN.findIndex(([name]) => name === label)
        // Defined nowhere, alone: dropped, then filled with fillColor
        const alone = fix(
            at(
                'a fill from a CSS variable the file never defines, given its color',
            ),
        )
        assert.match(alone.content, /<svg [^>]*fill="#00a651"/)
        assert.doesNotMatch(alone.content, /var\(/)
        // From the file: a <style>, a style="" and a fallback
        const defined = fix(
            at('CSS variables from a <style>, a style="" and a fallback'),
        )
        for (const color of ['#0080be', '#c30b12', '#00a651']) {
            assert.ok(defined.content.includes(color), color)
        }
        assert.doesNotMatch(defined.content, /var\(|--|style/)
        // Defined nowhere, beside another color: drawn black, as before
        const beside = fix(
            at('a CSS variable the file never defines, beside another color'),
        )
        assert.match(beside.content, /fill="#000000"/)
        assert.match(beside.content, /fill="#ff0000"/)
    })

    it('writes no fewer decimals than its precision', () => {
        const source = BROKEN.at(-1)[1]
        const decimals = (svg) =>
            Math.max(...(svg.match(/\.\d+/g) ?? []).map((n) => n.length - 1))
        for (const [precision, expected] of [
            [undefined, 0],
            [4, 4],
        ]) {
            const [fromBrowser, fromCli] = both(source, {
                type: 'icon',
                precision,
            })
            assert.deepEqual(fromBrowser, fromCli)
            assert.equal(
                Math.max(decimals(fromBrowser.content), 0),
                expected,
                `precision ${precision}`,
            )
        }
    })

    for (const [name, source, options] of BROKEN) {
        it(`fixes ${name} as lint-svg.js --fix does`, () => {
            const [fromBrowser, fromCli] = both(source, options)
            assert.equal(fromBrowser.fixed, true)
            assert.deepEqual(fromBrowser, fromCli)
            // What --fix leaves is clean, to the fixer and to the validator
            const again = browser.fixSvg(fromBrowser.content, options)
            assert.equal(again.fixed, false, again.issues.join('; '))
            const failing = validate(
                parse(fromBrowser.content).documentElement,
                options.type,
                null,
                {
                    fileName: options.fileName ?? '',
                    source: fromBrowser.content,
                },
            ).filter(
                (check) =>
                    check.level === 'error' &&
                    !check.pass &&
                    check.group !== 'Geometry',
            )
            assert.deepEqual(failing, [])
        })
    }

    it('reports a color file drawn in currentColor, which it cannot fix', () => {
        const source = `<svg role="img" viewBox="0 0 64 64" ${NS} fill="currentColor"><title>Test Air</title><path d="M0 0h64v64H0z"/></svg>`
        const [fromBrowser, fromCli] = both(source, {
            type: 'logo',
            fileName: 'logo.svg',
        })
        assert.deepEqual(fromBrowser, fromCli)
        assert.equal(fromBrowser.fixed, false)
        assert.match(fromBrowser.issues.join(), /needs its own hex color/)
        const fill = (fileName) =>
            validate(parse(source).documentElement, 'logo', null, {
                fileName,
                source,
            }).find((check) => check.label === 'Fill placement')
        assert.equal(fill('logo.svg').pass, false)
        assert.match(fill('logo.svg').detail, /no color of its own/)
        // The same drawing is right as the monochrome version, told by its
        // name or by the mono option, and the check says it has no color
        assert.equal(fill('logo-mono.svg').pass, true)
        assert.equal(fill('logo.svg').fixable, 'fillColor')
        const asMono = validate(parse(source).documentElement, 'logo', null, {
            fileName: 'logo.svg',
            mono: true,
            source,
        }).find((check) => check.label === 'Fill placement')
        assert.equal(asMono.pass, true)
        assert.equal(
            browser.fixSvg(source, { fileName: 'logo.svg', mono: true })
                .errorCount,
            0,
        )
    })

    it('removes an unknown attribute only where the SVG renders the same', () => {
        const fix = (body) =>
            cli.fixSvg(
                `<svg role="img" viewBox="0 0 24 24" ${NS} fill="#123456"><title>Test Air</title>${body}</svg>`,
                { type: 'icon', parse },
            ).content
        // Draws nothing different: removed
        assert.ok(
            !fix('<path aria-hidden="true" d="M0 0h24v24H0z"/>').includes(
                'aria-hidden',
            ),
        )
        // Hides the shape: kept for the editor
        assert.ok(
            fix('<path visibility="hidden" d="M0 0h24v24H0z"/>').includes(
                'visibility',
            ),
        )
    })

    it('fixes every failing check it marks fixable', () => {
        const checks = (svgText, options) =>
            validate(parse(svgText).documentElement, options.type, null, {
                fileName: options.fileName ?? '',
                source: svgText,
            })
        for (const [name, source, options] of BROKEN) {
            const given = (fixable) =>
                fixable === true || options[fixable] !== undefined
            const expected = checks(source, options)
                .filter((check) => !check.pass && given(check.fixable))
                .map((check) => check.label)
            const after = checks(
                browser.fixSvg(source, options).content,
                options,
            )
            const left = after
                .filter(
                    (check) => expected.includes(check.label) && !check.pass,
                )
                .map((check) => check.label)
            assert.deepEqual(left, [], name)
        }
        // Geometry is never fixed: measured on a box that misses the edges
        const geometry = validate(
            parse(
                `<svg role="img" viewBox="0 0 24 24" ${NS}><title>X</title></svg>`,
            ).documentElement,
            'icon',
            { x: 2, y: 2, width: 4, height: 4 },
        ).filter((check) => check.group === 'Geometry')
        assert.ok(geometry.some((check) => !check.pass))
        assert.ok(geometry.every((check) => check.fixable === false))
    })

    it('leaves every asset as lint-svg.js does', () => {
        const assetsDir = fileURLToPath(new URL('../airlines', import.meta.url))
        const differences = []
        const dirs = readdirSync(assetsDir, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name)
        for (const dir of dirs) {
            for (const folder of getAssetDirs(dir, assetsDir)) {
                for (const file of readdirSync(`${assetsDir}/${folder}`)) {
                    if (!file.endsWith('.svg')) continue
                    const path = `airlines/${folder}/${file}`
                    if (EXCLUDE_FILES.includes(path)) continue
                    const source = readFileSync(
                        `${assetsDir}/${folder}/${file}`,
                        'utf8',
                    )
                    const [fromBrowser, fromCli] = both(source, {
                        fileName: file,
                        type: /icon|tail/.test(file) ? 'icon' : 'logo',
                    })
                    try {
                        assert.deepEqual(fromBrowser, fromCli)
                    } catch {
                        differences.push(path)
                    }
                }
            }
        }
        assert.deepEqual(differences, [])
    })
})

describe('mark-from-svg', () => {
    const svg = (content, attrs = 'viewBox="0 0 200 100"') =>
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attrs}>${content}</svg>`
    const make = (content, options) =>
        // Smaller than the script's own size, for speed; the test that runs
        // the script compares at that
        markFromSvg(svg(content), {
            title: 'Example Air',
            resolution: 1024,
            ...options,
        })
    const passes = (mark) =>
        assert.ok(mark.pass, JSON.stringify([mark.checks, mark.notes]))
    const small = { resolution: 1024 }
    const pathCount = (mark) => mark.svg.match(/<path/g).length

    it('scales and centers the artwork in the viewBox', () => {
        for (const size of [64, 24]) {
            const mark = make('<path fill="#ff0000" d="M30 20h80v40H30z"/>', {
                size,
            })
            passes(mark)
            const box = measureBBox(mark.svg)
            assert.equal(box.width, size)
            assert.equal(box.height, size / 2)
            assert.equal(box.y, size / 4)
            assert.match(
                mark.svg,
                new RegExp(
                    `role="img" viewBox="0 0 ${size} ${size}".*?<title>Example Air</title>`,
                ),
            )
        }
    })

    it('cuts clips and masks into the shapes', () => {
        const wedge = 'M10 10h100L60 90z'
        const plain = make(`<path fill="#ff0000" d="${wedge}"/>`)
        const cuts = {
            clip: `<clipPath id="a"><path d="${wedge}"/></clipPath><g clip-path="url(#a)"><path fill="#ff0000" d="M0 0h200v100H0z"/></g>`,
            mask: `<mask id="a" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="100"><path fill="#fff" d="${wedge}"/></mask><path mask="url(#a)" fill="#ff0000" d="M0 0h200v100H0z"/>`,
            // Without maskUnits, the mask's own box follows each shape's
            shared: `<defs><path id="p" d="${wedge}"/></defs><mask id="a" fill="white"><use xlink:href="#p"/></mask><path mask="url(#a)" fill="#ff0000" d="M0 0h60v100H0z"/><path mask="url(#a)" fill="#ff0000" d="M60 0h140v100H60z"/>`,
        }
        for (const [name, content] of Object.entries(cuts)) {
            const mark = make(content)
            passes(mark)
            assert.doesNotMatch(mark.svg, /clipPath|mask/, name)
            assert.ok(comparePixels(plain.svg, mark.svg, 64, small).pass, name)
        }
    })

    it('cuts what is black in a mask out again', () => {
        const mark = make(
            '<mask id="a" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="100"><path fill="#fff" d="M0 0h100v100H0z"/><path fill="#000" d="M40 40h20v20H40z"/></mask><path mask="url(#a)" fill="#ff0000" d="M0 0h200v100H0z"/>',
        )
        passes(mark)
        const hole =
            '<path fill="#ff0000" fill-rule="evenodd" d="M0 0h100v100H0zM40 40h20v20H40z"/>'
        assert.ok(comparePixels(make(hole).svg, mark.svg, 64, small).pass)
    })

    it('joins shapes of one color and keeps their holes', () => {
        const ring = (x) =>
            `<path fill="#112233" fill-rule="evenodd" d="M${x} 10h40v40h-40zM${x + 10} 20h20v20h-20z"/>`
        // Overlapping, apart, and with another color drawn in between
        const mark = make(
            `${ring(10)}<path fill="#ff0000" d="M150 60h20v20h-20z"/>${ring(30)}${ring(100)}`,
        )
        passes(mark)
        assert.equal(pathCount(mark), 2)
    })

    it('never moves a shape past another color it touches', () => {
        const mark = make(
            '<path fill="#112233" d="M0 0h100v100H0z"/><path fill="#ff0000" d="M20 20h60v60H20z"/><path fill="#112233" d="M40 40h20v20H40z"/>',
        )
        passes(mark)
        assert.equal(pathCount(mark), 3)
    })

    it('keeps gradients in place', () => {
        const stops =
            '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>'
        for (const gradient of [
            `<linearGradient id="g">${stops}</linearGradient>`,
            `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="1" gradientTransform="matrix(80 0 0 80 20 0)">${stops}</linearGradient>`,
            `<radialGradient id="g">${stops}</radialGradient>`,
        ]) {
            const mark = make(
                `${gradient}<g transform="translate(10 5) scale(1.5)"><path fill="url(#g)" d="M10 10h80v40H10z"/></g>`,
            )
            passes(mark)
            assert.match(mark.svg, /Gradient/)
        }
    })

    it('keeps only the shapes asked for', () => {
        const content =
            '<path fill="#ffffff" d="M0 0h200v100H0z"/><path fill="#ff0000" d="M10 10h50v50H10z"/><path fill="#0000ff" d="M100 10h50v50h-50z"/>'
        assert.ok(make(content).notes.some((note) => /--skip/.test(note)))
        const skipped = make(content, { skip: '1' })
        passes(skipped)
        assert.equal(pathCount(skipped), 2)
        const only = make(content, { only: '2' })
        passes(only)
        assert.match(only.svg, /fill="#ff0000"/)
        assert.doesNotMatch(only.svg, /#0000ff|#ffffff/)

        assert.deepEqual([...parseNumbers('1-3,7', 9)], [1, 2, 3, 7])
        for (const list of ['0', '10', '3-1', 'a', ''])
            assert.throws(() => parseNumbers(list, 9), UnsupportedError, list)
    })

    it('stops on what filled paths cannot draw', () => {
        const shape = 'fill="#ff0000" d="M0 0h50v50H0z"'
        for (const [content, message] of [
            ['<text x="0" y="20">Air</text>', /<text>/],
            ['<image href="a.png" width="9" height="9"/>', /<image>/],
            [
                `<mask id="a"><path fill="#808080" d="M0 0h50v50H0z"/></mask><path mask="url(#a)" ${shape}/>`,
                /soft mask/,
            ],
            [
                `<filter id="f"><feGaussianBlur stdDeviation="2"/></filter><path filter="url(#f)" ${shape}/>`,
                /filter/,
            ],
            [
                `<g opacity=".5"><path ${shape}/><path fill="#0000ff" d="M20 20h50v50H20z"/></g>`,
                /see-through group/,
            ],
            ['<path fill="none" d="M0 0h9v9z"/>', /draws nothing/],
        ])
            assert.throws(
                () => make(content),
                (error) =>
                    error instanceof UnsupportedError &&
                    message.test(error.message),
                content,
            )
        // Without Inkscape, a stroke stops it too
        const stroked = readSvg(
            svg('<path fill="none" stroke="#ff0000" d="M0 0h50v50"/>'),
        )
        assert.throws(() => outlineStrokes(stroked, []), /Inkscape/)
    })

    it('measures how far an outline moved', () => {
        const at = (x) =>
            svg(`<path d="M${x} 0h20v20h-20z"/><path d="M40 0h9v9h-9z"/>`)
        assert.ok(largestShift(at(0), at(0)) < 1e-9)
        assert.ok(Math.abs(largestShift(at(0), at(0.01)) - 0.01) < 1e-6)
        // A shape only one of them has is as far off as can be
        const one = svg('<path d="M0 0h20v20H0z"/>')
        assert.equal(largestShift(at(0), one), Infinity)
        assert.equal(largestShift(one, at(0)), Infinity)
        // Except a point, which draws nothing
        const point = svg('<path d="M0 0h20v20H0zM50 50h0z"/>')
        assert.ok(largestShift(point, one) < 1e-9)
        // Kept within 0.002 units, with four decimals where three move more:
        // SVGO draws this dot as arcs
        const mark = make(
            '<path fill="#0000ff" d="M0 0h100v9H0zM0 91h100v9H0z"/><path fill="#ff0000" d="M50 45C52.8 45 55 47.2 55 50S52.8 55 50 55 45 52.8 45 50 47.2 45 50 45z"/>',
        )
        passes(mark)
        assert.ok(mark.shift <= 0.002, String(mark.shift))
        assert.equal(mark.precision, 4)
        assert.match(mark.checks.at(-1).detail, /4 decimals, as 3 moved/)
        // Three are kept where they are enough, as `npm run optimize` does
        assert.equal(
            make('<path fill="#ff0000" d="M0 0h64v64H0z"/>').precision,
            3,
        )
    })

    it('writes into the airline’s folder unless told otherwise', () => {
        const script = fileURLToPath(
            new URL('./mark-from-svg.js', import.meta.url),
        )
        const dir = mkdtempSync(join(tmpdir(), 'mark-from-svg-test-'))
        try {
            const file = join(dir, 'source.svg')
            const source = svg(
                '<path fill="#ff0000" d="M0 0h40v40H0z"/><path fill="#0000ff" d="M60 0h40v40H60z"/>',
            )
            writeFileSync(file, source)
            writeFileSync(
                join(dir, 'airlines.json'),
                JSON.stringify([{ name: 'Known Air', slug: 'known-air' }]),
            )
            const run = (...args) => {
                const { status, stderr } = spawnSync(
                    process.execPath,
                    [script, file, `--report=${join(dir, 'r.html')}`, ...args],
                    { cwd: dir, encoding: 'utf8' },
                )

                return { status, stderr }
            }
            const has = (path) => existsSync(join(dir, path))

            assert.match(run().stderr, /whose mark is it/)
            assert.match(run('--airline=new-air').stderr, /--title/)
            assert.equal(run('--title=New Air').status, 0)
            assert.ok(has('airlines/new-air/logo.svg'))
            assert.match(run('--title=New Air').stderr, /--force/)
            assert.equal(run('--title=New Air', '--force').status, 0)
            assert.equal(
                run('--airline=known-air', '--type=icon-mono').status,
                0,
            )
            assert.match(
                readFileSync(
                    join(dir, 'airlines/known-air/icon-mono.svg'),
                    'utf8',
                ),
                /<title>Known Air<\/title>/,
            )
            assert.equal(run(`--out=${join(dir, 'any.svg')}`).status, 0)
            assert.ok(has('any.svg'))
            assert.match(run(`--out=${file}`).stderr, /never overwritten/)
            assert.equal(readFileSync(file, 'utf8'), source)
        } finally {
            rmSync(dir, { recursive: true, force: true })
        }
    })

    it('says how each part differs from the original', () => {
        const drawn = (content) =>
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content}</svg>`
        // A square with a hole
        const part = (x, y, fill = '#003399', height = 10) =>
            `<path fill="${fill}" d="M${x} ${y}h10v${height}h-10zM${x + 2} ${y + 2}v3h3v-3z"/>`
        const before = [part(0, 0), part(20, 0), part(40, 0), part(0, 20)]
        const compare = (...after) =>
            differing(
                compareParts(
                    drawn(before.join('')),
                    drawn(after.join('')),
                    0.002,
                ),
            ).map(describePart)
        assert.deepEqual(compare(...before), [])
        assert.deepEqual(
            compare(
                part(0, 0),
                part(20.25, 0.1),
                part(40, 0, '#ff0000'),
                part(0, 20, '#003399', 10.5),
            ),
            [
                'right 0.25, down 0.1',
                'other color',
                'other shape, up to 0.5 off',
            ],
        )
        assert.deepEqual(compare(...before.slice(1)), ['missing'])
        assert.deepEqual(compare(...before, part(40, 40)), ['added'])
        // Two that touch, drawn as one path around both
        const pair = (d) => drawn(`<path d="${d}"/>`)
        assert.deepEqual(
            compareParts(
                pair('M0 0h20v20H0zM20 5h9v9h-9z'),
                pair('M0 0h20v5h9v9h-9v6H0zM20 5v9'),
                0.002,
            ).filter(({ status }) => status === 'missing'),
            [],
        )
    })

    describe('for a mono', () => {
        const mono = (content, options) =>
            make(content, { mono: true, ...options })
        const failing = (mark) =>
            mark.checks.filter(({ pass }) => !pass).map(({ label }) => label)
        // Whether the result is `d`, drawn with evenodd holes
        const draws = (mark, d) =>
            comparePixels(
                make(`<path fill="#000000" fill-rule="evenodd" d="${d}"/>`).svg,
                mark.svg,
                64,
                { mono: true, resolution: 1024 },
            ).pass

        it('numbers shapes by their order, whatever ids the file has', () => {
            const shape = (id, x, fill) =>
                `<path id="shape-${id}" fill="${fill}" d="M${x} 0h10v10h-10z"/>`
            const { notes } = mono(
                `<path id="shape-9" d="M0 0h40v40H0z"/>${shape(1, 5, '#ff0000')}${shape(2, 25, '#ff0000')}`,
                { cut: '2-3' },
            )
            assert.ok(notes.some((note) => note.includes('2, 3 are holes')))
        })

        it('knows which monos the build makes itself', () => {
            const solid = (content) => mono(content).solid
            const square = (paint) => `<path ${paint} d="M0 0h20v20H0z"/>`
            const gradient = (to) =>
                `<defs><linearGradient id="g"><stop stop-color="#ff0000"/><stop offset="1" ${to}/></linearGradient></defs>${square('fill="url(#g)"')}`
            assert.equal(solid(square('fill="#ff0000"')), true)
            assert.equal(
                solid(
                    `${square('fill="#ff0000"')}<path fill="#ff0000" fill-opacity=".5" d="M30 0h10v20H30z"/>`,
                ),
                true,
            )
            assert.equal(solid(gradient('stop-color="#0000ff"')), false)
            assert.equal(
                solid(gradient('stop-color="#ff0000" stop-opacity="0"')),
                false,
            )
        })

        it('joins every color into one currentColor path', () => {
            const mark = mono(
                '<path fill="#ff0000" d="M0 0h40v40H0z"/><path fill="#0000ff" d="M60 0h40v40H60z"/>',
            )
            passes(mark)
            assert.equal(pathCount(mark), 1)
            assert.match(mark.svg, /<svg[^>]* fill="currentColor"/)
            assert.doesNotMatch(mark.svg, /#[0-9a-f]{6}/)
            assert.equal(mark.solid, false)
            assert.equal(
                mono('<path fill="#ff0000" d="M0 0h40v40H0z"/>').solid,
                true,
            )
        })

        it('makes white shapes holes, unless told to fill them in', () => {
            const content =
                '<path fill="#ff0000" d="M0 0h90v90H0z"/><path fill="#ffffff" d="M30 30h30v30H30z"/>'
            const hole = mono(content)
            passes(hole)
            assert.ok(draws(hole, 'M0 0h90v90H0zM30 30h30v30H30z'))
            const filled = mono(content, { join: '2' })
            passes(filled)
            assert.ok(draws(filled, 'M0 0h90v90H0z'))
            // All white is a mark for dark backgrounds, not a hole
            const white = mono(content.replace('#ff0000', '#ffffff'))
            passes(white)
            assert.ok(draws(white, 'M0 0h90v90H0z'))
        })

        it('stops where two colors meet, until told what to do', () => {
            const over =
                '<path fill="#ff0000" d="M0 0h90v90H0z"/><path fill="#0000ff" d="M30 30h30v30H30z"/>'
            const beside =
                '<path fill="#ff0000" d="M0 0h45v90H0z"/><path fill="#0000ff" d="M45 0h45v90H45z"/>'
            for (const content of [over, beside]) {
                const mark = mono(content)
                assert.deepEqual(failing(mark), ['Details kept'])
                assert.match(
                    mark.checks.find(({ pass }) => !pass).detail,
                    /shape 2 meets 1/,
                )
                const filled = mono(content, { join: '2' })
                passes(filled)
                assert.ok(draws(filled, 'M0 0h90v90H0z'))
            }
            const cutOut = mono(over, { cut: '2' })
            passes(cutOut)
            assert.ok(draws(cutOut, 'M0 0h90v90H0zM30 30h30v30H30z'))
        })

        it('leaves no hairline where joined shapes only touch', () => {
            const mark = mono(
                '<path fill="#ff0000" fill-rule="evenodd" d="M0 0h90v90H0zM30 30h30v30H30z"/><path fill="#0000ff" d="M30.005 30.005h29.99v29.99h-29.99z"/>',
                { join: '2' },
            )
            passes(mark)
            assert.equal(
                mark.svg.match(/ d="([^"]*)"/)[1].match(/m/gi).length,
                1,
            )
        })
    })

    // resvg aborts the whole process on some filters over such a mark
    it('draws the comparison of a long, low mark', () => {
        const path = 'M0 28.5h64v7H0z'
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${path}"/></svg>`
        const bounds = {
            x: 0,
            y: 28.5,
            right: 64,
            bottom: 35.5,
            center: { x: 32, y: 32 },
        }
        const png = comparisonPng({
            before: svg,
            svg,
            size: 64,
            boxes: [],
            parts: [{ status: 'same', bounds, now: path }],
        })

        assert.equal(png.subarray(1, 4).toString(), 'PNG')
    })

    it('tells a changed drawing from its antialiasing', () => {
        const square = (attrs) =>
            svg(
                `<path fill="#ff0000" ${attrs}/><path fill="#112233" d="M40 40h20v20H40z"/>`,
                'viewBox="0 0 64 64"',
            )
        const before = square('d="M2 2h40v40H2z"')
        const same = (after) => comparePixels(before, after, 64, small).pass
        assert.ok(same(before))
        assert.ok(same(square('d="M2.01 2h40v40h-40z"')))
        // Another color, slightly; a hole; a hairline; a lost shape
        assert.ok(!same(before.replace('#ff0000', '#ee0000')))
        assert.ok(
            !same(square('fill-rule="evenodd" d="M2 2h40v40H2zM9 9h1v1H9z"')),
        )
        assert.ok(
            !same(square('fill-rule="evenodd" d="M2 2h40v40H2zM9 9h.1v20H9z"')),
        )
        assert.ok(!same(before.replace(/<path fill="#112233"[^>]*>/, '')))
        // Along the picture's own edge too, where a mark's edges are
        const filling = (bottom) =>
            svg(
                `<path fill="#ff0000" d="M0 0h64v${bottom}H0z"/>`,
                'viewBox="0 0 64 64"',
            )
        const atEdge = (after) =>
            comparePixels(filling(63.969), filling(after), 64, small).pass
        assert.ok(atEdge(63.994))
        assert.ok(!atEdge(63.8))
        // White is lost on white, but not on black
        const white = before.replace('#112233', '#ffffff')
        assert.ok(
            !comparePixels(
                white,
                white.replace(/<path fill="#ffffff"[^>]*>/, ''),
                64,
                small,
            ).pass,
        )
        assert.deepEqual(
            compareColors(before, before.replace('#ff0000', '#fe0000')),
            { lost: ['#ff0000'], added: ['#fe0000'] },
        )
    })
})

describe('packages', () => {
    const packagesDir = fileURLToPath(new URL('../packages', import.meta.url))
    const names = FRAMEWORK_PACKAGES.map((dir) => dir.split('/')[1])
    const root = JSON.parse(
        readFileSync(
            fileURLToPath(new URL('../package.json', import.meta.url)),
        ),
    )

    it('share one copy of mark.js', () => {
        const [first, ...rest] = names.map((name) =>
            readFileSync(join(packagesDir, name, 'mark.js'), 'utf8'),
        )
        for (const [i, copy] of rest.entries()) {
            assert.equal(copy, first, `packages/${names[i + 1]}/mark.js`)
        }
    })

    it('carry the version of soaring-symbols or a beta, and take its later patches', () => {
        for (const name of names) {
            const pkg = JSON.parse(
                readFileSync(join(packagesDir, name, 'package.json')),
            )
            assert.deepEqual(
                checkPackageVersion(
                    {
                        version: pkg.version,
                        dependency: pkg.dependencies['soaring-symbols'],
                    },
                    root.version,
                ),
                [],
                name,
            )
        }
    })

    it('keep the draw.io libraries on the release they build from', () => {
        const dir = 'packages/drawio'
        const pkg = JSON.parse(
            readFileSync(join(packagesDir, 'drawio/package.json')),
        )
        const { field, range } = coreDependency(dir, root.version)
        assert.equal(pkg.version, root.version, dir)
        assert.equal(pkg[field]['soaring-symbols'], range, dir)
    })

    it('name the release each package goes out with', () => {
        assert.deepEqual(coreDependency('packages/drawio', '1.0.1'), {
            field: 'devDependencies',
            range: '1.0.1',
        })
        assert.deepEqual(coreDependency('packages/vue', '1.0.1'), {
            field: 'dependencies',
            range: '~1.0.1',
        })
        assert.ok(FRAMEWORK_PACKAGES.includes('packages/vue'))
        assert.ok(!FRAMEWORK_PACKAGES.includes('packages/drawio'))
    })

    it('drop a beta dist-tag in the release that overtakes it', () => {
        const stale = (beta) => staleTags('1.0.1', { latest: '1.0.0', beta })
        assert.deepEqual(stale('1.0.1-beta.2'), ['beta'])
        // Not a later one, and nothing without one
        assert.deepEqual(stale('1.0.2-beta.0'), [])
        assert.deepEqual(stale(undefined), [])
        assert.deepEqual(staleTags('1.0.1'), [])
    })

    it('find a beta dist-tag a release has overtaken', () => {
        // A fix's beta of the release, or an earlier version
        assert.equal(isStaleBeta('1.0.1-beta.0', '1.1.0'), true)
        assert.equal(isStaleBeta('1.0.1-beta.2', '1.0.1'), true)
        assert.equal(isStaleBeta('1.0.0', '1.0.1'), true)
        // A beta of a later version, or a later minor or major
        assert.equal(isStaleBeta('1.0.2-beta.0', '1.0.1'), false)
        assert.equal(isStaleBeta('1.1.0-beta.0', '1.0.9'), false)
        assert.equal(isStaleBeta('2.0.0-beta.0', '1.0.9'), false)
        // Numbers compare as numbers, not text
        assert.equal(isStaleBeta('1.0.9-beta.0', '1.0.10'), true)
    })

    it('version a fix as a beta of the next patch', () => {
        // After 1.0.0 and before 1.0.1, whatever came before
        assert.equal(
            nextFix('1.0.0', ['0.6.6-beta.0', '1.0.0']),
            '1.0.1-beta.0',
        )
        assert.equal(
            nextFix('1.0.0', ['1.0.0', '1.0.1-beta.0']),
            '1.0.1-beta.1',
        )
        assert.equal(nextFix('1.0.9', ['1.0.9']), '1.0.10-beta.0')
    })

    it('check a version and its dependency against soaring-symbols', () => {
        const check = (version, dependency, core) =>
            checkPackageVersion({ version, dependency }, core)
        // A release, then fixes after it
        assert.deepEqual(check('1.0.0', '~1.0.0', '1.0.0'), [])
        assert.deepEqual(check('1.0.1-beta.0', '~1.0.0', '1.0.0'), [])
        assert.deepEqual(check('1.0.1-beta.3', '~1.0.0', '1.0.0'), [])
        // Left behind by a release, or ahead of it
        assert.ok(check('1.0.1-beta.0', '~1.0.1', '1.0.1').length)
        assert.ok(check('1.0.0', '~1.0.0', '1.0.1').length)
        assert.ok(check('1.0.2', '~1.0.2', '1.0.1').length)
        assert.ok(check('1.0.1-rc.0', '~1.0.0', '1.0.0').length)
        assert.ok(check('1.0.1-beta.0', '~1.0.1', '1.0.0').length)
        assert.ok(check('1.0.0', '^1.0.0', '1.0.0').length)
    })
})
