// Make a mark from any SVG, such as the one on an airline's website: clips
// and masks cut into the shapes, transforms applied, one path per color,
// scaled and centered in the viewBox, then optimized and linted. The result
// is compared with the original before it is written.
//
//   npm run mark-from-svg -- <file.svg> [options]
//
//   --type=logo|icon     logo (64×64, the default) or icon (24×24), also
//                        logo-stacked and any of them with -dark. Never a
//                        tail: those are drawn by hand (docs/TAILS.md)
//   --size=64|24         the viewBox, instead of --type's
//   --airline=<slug>     write airlines/<slug>/<type>.svg, with the airline's
//                        name from airlines.json as its <title>
//   --title="Name"       the <title>, for an airline not in the catalog yet
//                        or a file that has none
//   --list               only list the file's shapes, with their numbers
//   --only=1-4,7         keep only these shapes, e.g. a logo's symbol
//   --skip=1,9           leave these out, e.g. a background or a ®
//   --out=<file.svg>     write here (default <file>.mark.svg beside the file)
//   --report=<file.html> the comparison page (default in the system's
//                        temporary folder); a .png goes beside it
//   --force              replace the file in airlines/<slug>/, or --out's
//
// The original is never changed, and nothing but the comparison is written
// when a check fails. See scripts/mark/ for each step.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { basename, dirname, join, resolve } from 'path'
import { parseArgs } from 'util'
import { toSlug } from '../utils/index.js'
import { fixSvg } from './lint/fix.js'
import { MAX_SAVING, optimizeSvg, savingOf } from './lint/optimize.js'
import {
    UnsupportedError,
    flatten,
    outlineStrokes,
    parse,
    placeOriginal,
    readSvg,
    selectShapes,
    shapesOf,
} from './mark/flatten.js'
import { reportPage } from './mark/report.js'
import { compareColors, comparePixels, comparisonPng } from './mark/verify.js'

const TYPE = /^(logo|logo-stacked|icon)(-dark)?$/

const fail = (message) => {
    console.error(`❌ ${message}`)
    process.exit(1)
}

// "1-3,7" as a Set of 1, 2, 3 and 7
export function parseNumbers(list, count) {
    const numbers = new Set()
    for (const part of list.split(',')) {
        const match = /^\s*(\d+)(?:-(\d+))?\s*$/.exec(part)
        const from = Number(match?.[1])
        const to = Number(match?.[2] ?? from)
        if (!match || from < 1 || to < from || to > count)
            throw new UnsupportedError(
                `"${part}" is not a shape: it has ${count} (see --list)`,
            )
        for (let n = from; n <= to; n++) numbers.add(n)
    }

    return numbers
}

// Makes the mark and compares it with the original. Returns { svg, checks,
// notes, before, matrix, viewBox, pass }; throws an UnsupportedError on what
// can't be drawn as filled paths.
export function markFromSvg(source, { size = 64, title, only, skip } = {}) {
    const root = readSvg(source)
    const viewBox = (root.getAttribute('viewBox') ?? '')
        .split(/[\s,]+/)
        .map(Number)
    const count = shapesOf(root).length
    if (only || skip) {
        const kept = only && parseNumbers(only, count)
        const left = skip && parseNumbers(skip, count)
        selectShapes(root, (n) => (!kept || kept.has(n)) && !left?.has(n))
    }
    const outlined = outlineStrokes(root)
    const type = size === 64 ? 'logo' : 'icon'

    const attempt = ({ merge, precision }) => {
        const flat = flatten(outlined, { size, title, merge })
        const lint = (svg) =>
            fixSvg(svg, {
                parse,
                type,
                mono: false,
                airlineName: title,
                precision,
            })
        const optimized = optimizeSvg(flat.svg, undefined, { precision })
        const svg = lint(optimized.alike ? optimized.data : flat.svg).content
        const left = lint(svg)
        const before = placeOriginal(root, flat.matrix, size)
        const pixels = comparePixels(before, svg, size)
        const colors = compareColors(before, svg)
        const saving = savingOf(svg)
        const checks = [
            {
                label: 'Same drawing',
                pass: pixels.pass,
                detail: pixels.pass
                    ? 'every pixel matches at 1024 × 1024'
                    : `${pixels.pixels} pixels differ, within x ${pixels.box[0]}, y ${pixels.box[1]}, ${pixels.box[2]} × ${pixels.box[3]} of the viewBox`,
            },
            {
                label: 'Same colors',
                pass: colors.added.length === 0,
                detail: colors.added.length
                    ? `${colors.added.join(', ')} not in the original`
                    : 'none added',
            },
            {
                label: 'Lint',
                pass: left.errorCount === 0,
                detail: left.errorCount ? left.issues.join(' ') : 'clean',
            },
            {
                label: 'Optimized',
                pass: optimized.alike && saving <= MAX_SAVING,
                detail: optimized.alike
                    ? `${source.length} → ${svg.length} bytes, ${flat.shapes} shapes → ${flat.paths} paths`
                    : 'SVGO changes how it renders, even at four decimals',
            },
        ]
        const notes = [
            ...left.warnings,
            ...(colors.lost.length
                ? [
                      `${colors.lost.join(', ')} is in the original but not in the result: check that it was never visible.`,
                  ]
                : []),
            ...(flat.hidden
                ? [`${flat.hidden} shape(s) nothing shows of were left out.`]
                : []),
            ...(flat.background
                ? [
                      'The first shape is a rectangle behind everything: if it is only a background, leave it out with --skip (see --list).',
                  ]
                : []),
        ]

        return {
            svg,
            checks,
            notes,
            before,
            matrix: flat.matrix,
            viewBox,
            pass: checks.every((check) => check.pass),
        }
    }

    const joined = attempt({ merge: true, precision: 3 })
    if (joined.pass) return joined
    // Three decimals can open a gap between shapes that only touch, too thin
    // for optimizeSvg's own check, at 256 pixels, to see
    const finer = attempt({ merge: true, precision: 4 })
    if (finer.pass) return finer
    // A union can go wrong where shapes barely touch: keep them apart then
    const apart = attempt({ merge: false, precision: 4 })
    if (!apart.pass) return joined
    apart.notes.push(
        'Joining the shapes of one color changed the drawing, so they were kept apart: join them in your editor.',
    )

    return apart
}

function main() {
    const string = { type: 'string' }
    const flag = { type: 'boolean' }
    let args
    try {
        args = parseArgs({
            allowPositionals: true,
            options: {
                type: string,
                size: string,
                airline: string,
                title: string,
                only: string,
                skip: string,
                out: string,
                report: string,
                list: flag,
                force: flag,
            },
        })
    } catch (error) {
        fail(error.message)
    }
    const { values, positionals } = args
    if (positionals.length !== 1)
        fail(
            'Usage: npm run mark-from-svg -- <file.svg> [--type=logo|icon|logo-stacked|…-dark] [--size=64|24] [--airline=<slug>] [--title="Name"] [--list] [--only=1-4] [--skip=1] [--out=file.svg] [--report=file.html] [--force]',
        )
    const [file] = positionals
    if (!existsSync(file)) fail(`${file} doesn't exist`)

    const type = values.type ?? (values.size === '24' ? 'icon' : 'logo')
    if (type.startsWith('tail'))
        fail('tails are drawn by hand, never generated: see docs/TAILS.md')
    if (!TYPE.test(type))
        fail(`--type is logo, logo-stacked or icon, or one with -dark: ${type}`)
    const typeSize = type.startsWith('icon') ? 24 : 64
    const size = values.size === undefined ? typeSize : Number(values.size)
    if (![24, 64].includes(size)) fail(`--size is 64 or 24, got ${values.size}`)
    if (values.airline && size !== typeSize)
        fail(`${type}.svg has a ${typeSize}×${typeSize} viewBox`)

    const source = readFileSync(file, 'utf8')
    const name = basename(file).replace(/\.svg$/i, '')
    try {
        if (values.list) {
            shapesOf(readSvg(source)).forEach((el, i) => {
                const d = el.getAttribute('d')
                const paint = ['fill', 'stroke']
                    .map((key) => [key, el.getAttribute(key)])
                    .filter(([, value]) => value && value !== 'none')
                    .map(([key, value]) => `${key} ${value}`)
                    .join(', ')
                console.log(
                    `${String(i + 1).padStart(3)}  ${paint}  ${d.slice(0, 40)}${d.length > 40 ? '…' : ''}`,
                )
            })

            return
        }

        let title = values.title
        let out = values.out ?? join(dirname(file), `${name}.mark.svg`)
        if (values.airline) {
            const slug = values.airline
            const airline = JSON.parse(
                readFileSync('airlines.json', 'utf8'),
            ).find((entry) => entry.slug === slug)
            title = airline?.name ?? title
            if (!title)
                fail(
                    `${slug} is not in airlines.json yet: give the airline's name with --title`,
                )
            if (!airline && toSlug(title) !== slug)
                fail(`the slug of "${title}" is ${toSlug(title)}, not ${slug}`)
            out = values.out ?? `airlines/${slug}/${type}.svg`
        }
        title ??=
            /<title\b[^>]*>([^<]*)<\/title>/.exec(source)?.[1].trim() || name
        if (resolve(out) === resolve(file))
            fail('the original is never overwritten: give another --out')
        if ((values.airline || values.out) && existsSync(out) && !values.force)
            fail(`${out} exists: add --force to replace it`)

        const mark = markFromSvg(source, {
            size,
            title,
            only: values.only,
            skip: values.skip,
        })
        const report = values.report
            ? resolve(values.report)
            : join(tmpdir(), 'mark-from-svg', `${name}-${type}.html`)
        const png = `${report.replace(/\.html$/, '')}.png`
        mkdirSync(dirname(report), { recursive: true })
        writeFileSync(
            report,
            reportPage({
                ...mark,
                name: `${basename(file)} → ${type}`,
                source,
                result: mark.svg,
                size,
            }),
        )
        writeFileSync(png, comparisonPng(mark.before, mark.svg))

        for (const { label, pass, detail } of mark.checks)
            console.log(`${pass ? '✅' : '❌'} ${label}: ${detail}`)
        for (const note of mark.notes) console.log(`⚠️  ${note}`)
        console.log(`\n🔍 Compare: ${report}\n            ${png}`)
        if (!mark.pass)
            fail(`${out} was not written: the result fails a check above`)
        mkdirSync(dirname(out), { recursive: true })
        writeFileSync(out, mark.svg)
        console.log(`✅ ${out}`)
    } catch (error) {
        if (!(error instanceof UnsupportedError)) throw error
        fail(`${file}: ${error.message}`)
    }
}

if (import.meta.main ?? process.argv[1]?.endsWith('mark-from-svg.js')) main()
