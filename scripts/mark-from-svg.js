// An experiment: marks are made by hand in a vector editor, and what this
// writes is compared with the original as closely as one (docs/mark-from-svg.md).
//
// Makes a mark from any SVG, such as the one on an airline's website: clips
// and masks cut into the shapes, transforms applied, one path per color,
// scaled and centered in the viewBox, then optimized and linted. The result
// is compared with the original before it is written.
//
//   npm run mark-from-svg -- <file.svg> [options]
//
//   --type=logo|icon     logo (64×64, the default) or icon (24×24), also
//                        logo-stacked and any of them with -dark or -mono.
//                        Never a tail: those are drawn by hand
//                        (docs/tails.md)
//   --size=64|24         the viewBox, instead of --type's
//   --airline=<slug>     whose mark it is: writes airlines/<slug>/<type>.svg,
//                        with the airline's name from airlines.json as its
//                        <title>
//   --title="Name"       the same by name, for an airline not in the catalog
//                        yet: its slug names the folder. With --out, only the
//                        <title>
//   --list               only list the file's shapes, with their numbers
//   --only=1-4,7         keep only these shapes, e.g. a logo's symbol
//   --skip=1,9           leave these out, e.g. a background or a ®
//   --cut=2,5            in a -mono, make these shapes holes, as white ones
//                        are unless --join names them
//   --join=3             in a -mono, fill these in, though that loses the
//                        line where they meet another color
//   --out=<file.svg>     write here instead, for an SVG that is no airline's
//   --report=<file.html> the comparison page (default in the system's
//                        temporary folder); a .png goes beside it
//   --force              replace the file in airlines/<slug>/, or --out's
//
// The original is never changed, and nothing but the comparison is written
// when a check fails. docs/mark-from-svg.md is the guide; see scripts/mark/
// for each step.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { basename, dirname, join, resolve } from 'path'
import { parseArgs } from 'util'
import { titleOf, toSlug } from '../utils/index.js'
import { fixSvg } from './lint/fix.js'
import {
    PRECISIONS,
    MAX_SAVING,
    optimizeSvg,
    savingOf,
} from './lint/optimize.js'
import {
    UnsupportedError,
    flatten,
    holesOf,
    largestShift,
    outlineStrokes,
    parse,
    placeOriginal,
    readSvg,
    selectShapes,
    shapesOf,
} from './mark/flatten.js'
import { findLostEdges, silhouette } from './mark/mono.js'
import { compareParts, describePart, differing } from './mark/parts.js'
import { comparisonPng } from './mark/picture.js'
import { reportPage } from './mark/report.js'
import { SIZE, compareColors, comparePixels } from './mark/verify.js'

// How far optimizing may move an outline, in viewBox units, before four
// decimals are used rather than three: a third of a pixel in an icon drawn
// 4096 pixels wide
const MAX_SHIFT = 0.002
const TYPE = /^(logo|logo-stacked|icon)(-dark|-mono)?$/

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
// notes, before, flat, boxes, matrix, viewBox, size, mono, edges, solid,
// shift, precision, pass }, `flat` being the mark before it was optimized;
// throws an UnsupportedError on what can't be drawn as filled paths. `mono`
// makes the one-color version, with the shapes in `cut` as holes and those in
// `join` filled in, and `resolution` is how many pixels wide it compares them.
export function markFromSvg(
    source,
    {
        size = 64,
        title,
        only,
        skip,
        mono = false,
        cut,
        join: fill,
        resolution = SIZE,
    } = {},
) {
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
    const numbers = (list) => (list ? parseNumbers(list, count) : new Set())
    const joined = numbers(fill)
    const holes = mono
        ? holesOf(root, { cut: numbers(cut), join: joined })
        : undefined
    const type = size === 64 ? 'logo' : 'icon'

    const attempt = ({ merge, precision }) => {
        const flat = flatten(outlined, { size, title, merge, holes })
        const lint = (svg) =>
            fixSvg(svg, {
                parse,
                type,
                mono,
                airlineName: title,
                precision,
            })
        const optimized = optimizeSvg(flat.svg, undefined, { precision })
        const svg = lint(optimized.alike ? optimized.data : flat.svg).content
        const left = lint(svg)
        const before = mono
            ? silhouette(root, holes, flat.matrix, size)
            : placeOriginal(root, flat.matrix, size)
        const pixels = comparePixels(before, svg, size, {
            mono,
            resolution,
        })
        const colors = mono
            ? { lost: [], added: [] }
            : compareColors(before, svg)
        const edges = mono
            ? findLostEdges(outlined, flat.matrix, size, holes).filter(
                  ({ over, under }) => !joined.has(over) && !joined.has(under),
              )
            : []
        const saving = savingOf(svg)
        const shift = largestShift(flat.svg, svg)
        const checks = [
            {
                label: 'Same drawing',
                pass: pixels.pass,
                detail: pixels.pass
                    ? `every pixel matches at ${resolution} × ${resolution}, and optimizing moved no outline by more than ${shift.toFixed(5)} of ${size} units`
                    : `${pixels.pixels} pixels differ, within x ${pixels.box[0]}, y ${pixels.box[1]}, ${pixels.box[2]} × ${pixels.box[3]} of the viewBox`,
            },
            mono
                ? {
                      label: 'Details kept',
                      pass: edges.length === 0,
                      detail: edges.length
                          ? `${edges
                                .slice(0, 8)
                                .map(
                                    ({ over, under }) =>
                                        `shape ${over} meets ${under}`,
                                )
                                .join(
                                    ', ',
                                )}${edges.length > 8 ? ` and ${edges.length - 8} more pairs` : ''} in another color, and one color loses the line between them. Make one of each pair a hole with --cut, or fill it in with --join (see --list)`
                          : 'no two colors left to tell apart meet',
                  }
                : {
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
                    ? `${source.length} → ${svg.length} bytes, ${flat.shapes} shapes → ${flat.paths} paths, ${optimized.precision} decimals`
                    : `SVGO changes how it renders, even at ${PRECISIONS.at(-1)} decimals`,
            },
        ]
        const notes = [
            ...left.warnings,
            shift > MAX_SHIFT &&
                `SVGO moved an outline by ${shift.toFixed(5)} units, as it draws some curves as arcs: compare it closely.`,
            colors.lost.length > 0 &&
                `${colors.lost.join(', ')} is in the original but not in the result: check that it was never visible.`,
            flat.hidden > 0 &&
                `${flat.hidden} shape(s) nothing shows of were left out.`,
            flat.used.length > 0 &&
                `Shape(s) ${flat.used.join(', ')} are holes, white ones included: --join fills one in.`,
            flat.unused.length > 0 &&
                `Nothing is under shape(s) ${flat.unused.join(', ')}, so they were left out: --join keeps them.`,
            mono &&
                flat.solid &&
                'The original has one color, so the build makes this file from it: add only the color version.',
            flat.background &&
                'The first shape is a rectangle behind everything: if it is only a background, leave it out with --skip (see --list).',
        ].filter(Boolean)

        return {
            svg,
            checks,
            notes,
            before,
            matrix: flat.matrix,
            viewBox,
            edges,
            mono,
            size,
            flat: flat.svg,
            boxes: pixels.boxes,
            solid: flat.solid,
            shift,
            precision: optimized.precision,
            pass: checks.every((check) => check.pass),
        }
    }

    // The fewest decimals first, as optimizeSvg tries them
    const [fewest, most] = [PRECISIONS[0], PRECISIONS.at(-1)]
    const first = attempt({ merge: true, precision: fewest })
    if (first.pass && first.shift <= MAX_SHIFT) return first
    // No number of decimals keeps a line between two colors
    if (first.edges.length) return first
    // Three decimals can move an outline, or open a gap between shapes that
    // only touch, too little for optimizeSvg's own check, at 256 pixels, to
    // see. It may have gone to four itself.
    if (first.precision < most) {
        const finer = attempt({ merge: true, precision: most })
        if (finer.pass && (!first.pass || finer.shift < first.shift)) {
            finer.checks.at(-1).detail += first.pass
                ? `, as ${first.precision} moved an outline by ${first.shift.toFixed(5)} units (over ${MAX_SHIFT})`
                : `, as ${first.precision} changed the drawing`

            return finer
        }
    }
    if (first.pass || mono) return first
    // A union can go wrong where shapes barely touch: keep them apart then
    const apart = attempt({ merge: false, precision: most })
    if (!apart.pass) return first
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
                cut: string,
                join: string,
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
            'Usage: npm run mark-from-svg -- <file.svg> [--type=logo|icon|logo-stacked|…-dark|…-mono] [--size=64|24] (--airline=<slug> | --title="Airline Name" | --out=file.svg) [--list] [--only=1-4] [--skip=1] [--cut=2] [--join=3] [--report=file.html] [--force]',
        )
    const [file] = positionals
    if (!existsSync(file)) fail(`${file} doesn't exist`)

    const type = values.type ?? (values.size === '24' ? 'icon' : 'logo')
    if (type.startsWith('tail'))
        fail('tails are drawn by hand, never generated: see docs/tails.md')
    if (!TYPE.test(type))
        fail(
            `--type is logo, logo-stacked or icon, or one with -dark or -mono: ${type}`,
        )
    const mono = type.endsWith('-mono')
    if (!mono && (values.cut || values.join))
        fail('--cut and --join are for a -mono: use --skip to leave shapes out')
    const typeSize = type.startsWith('icon') ? 24 : 64
    const size = values.size === undefined ? typeSize : Number(values.size)
    if (![24, 64].includes(size)) fail(`--size is 64 or 24, got ${values.size}`)
    const inCatalog = values.out === undefined
    if (inCatalog && size !== typeSize)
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

        let { title, out } = values
        if (inCatalog || values.airline) {
            const slug = values.airline ?? (title && toSlug(title))
            if (!slug)
                fail(
                    'whose mark is it? Give --airline=<slug>, or --title="Airline Name" for one not in airlines.json yet, to write into airlines/<slug>/, or any other place with --out',
                )
            const airline = JSON.parse(
                readFileSync('airlines.json', 'utf8'),
            ).find((entry) => entry.slug === slug)
            title = airline?.name ?? title
            if (!title)
                fail(
                    `${slug} is not in airlines.json yet: give the airline's name with --title`,
                )
            if (toSlug(title) !== slug)
                fail(`the slug of "${title}" is ${toSlug(title)}, not ${slug}`)
            out ??= `airlines/${slug}/${type}.svg`
        }
        title ??= titleOf(source)?.trim() || name
        if (resolve(out) === resolve(file))
            fail('the original is never overwritten: give another --out')
        if (existsSync(out) && !values.force)
            fail(`${out} exists: add --force to replace it`)

        const mark = markFromSvg(source, {
            size,
            title,
            only: values.only,
            skip: values.skip,
            mono,
            cut: values.cut,
            join: values.join,
        })
        if (mono && mark.solid && inCatalog)
            fail(
                `it has one color, so the build makes ${type}.svg itself: add only the color version`,
            )
        mark.parts = compareParts(mark.flat, mark.svg, MAX_SHIFT)
        const report = values.report
            ? resolve(values.report)
            : join(tmpdir(), 'mark-from-svg', `${name}-${type}.html`)
        const png = `${report.replace(/\.html$/, '')}.png`
        mkdirSync(dirname(report), { recursive: true })
        writeFileSync(
            report,
            reportPage(mark, {
                name: `${basename(file)} → ${type}`,
                source: mono || values.only || values.skip ? undefined : source,
            }),
        )
        writeFileSync(png, comparisonPng(mark))

        for (const { label, pass, detail } of mark.checks)
            console.log(`${pass ? '✅' : '❌'} ${label}: ${detail}`)
        for (const note of mark.notes) console.log(`⚠️  ${note}`)
        const off = differing(mark.parts)
        for (const part of off.slice(0, 8)) {
            const { x, y } = part.bounds.center
            console.log(
                `↔️  The part at ${x.toFixed(1)}, ${y.toFixed(1)}: ${describePart(part)}`,
            )
        }
        if (off.length > 8) console.log(`↔️  And ${off.length - 8} more`)
        console.log(`\n🔍 Compare: ${report}\n            ${png}`)
        if (!mark.pass)
            fail(`${out} was not written: the result fails a check above`)
        mkdirSync(dirname(out), { recursive: true })
        writeFileSync(out, mark.svg)
        console.log(`✅ ${out}`)
        console.log(
            '🧪 EXPERIMENTAL: compare it yourself, then say in the pull request or commit message that mark-from-svg made it, and add the PNG to the pull request.',
        )
    } catch (error) {
        if (!(error instanceof UnsupportedError)) throw error
        fail(`${file}: ${error.message}`)
    }
}

if (import.meta.main ?? process.argv[1]?.endsWith('mark-from-svg.js')) main()
