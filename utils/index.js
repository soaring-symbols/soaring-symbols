import {
    copyFileSync,
    readFileSync,
    readdirSync,
    existsSync,
    writeFileSync,
    rmSync,
} from 'fs'
import { join } from 'path'
import slugify from 'slugify'
import { toFullHex } from '../scripts/lint/validators.js'

const toSlug = (name) => {
    return slugify(name, {
        lower: true,
        strict: true,
    })
}

// The names an airline flew under before, oldest first: the items of
// `former` that have one
const formerNames = (airline) =>
    (airline.former ?? []).flatMap(({ name }) => (name ? [name] : []))

// The other names an airline uses now (`aliases`)
const aliasNames = (airline) => (airline.aliases ?? []).map(({ name }) => name)

// The slugs of some of an airline's names, apart from its own slug
const otherSlugs = (airline, names) => [
    ...new Set(names.map(toSlug).filter((slug) => slug !== airline.slug)),
]

// The slugs an airline's former names had, apart from its current one: the
// build keeps each working
const formerSlugs = (airline) => otherSlugs(airline, formerNames(airline))

// The slugs of an airline's aliases, apart from its own: they find it too
const aliasSlugs = (airline) => otherSlugs(airline, aliasNames(airline))

// Hex colors an SVG paints with: fill, stroke and gradient stops, as
// attributes or inside style, so gradient marks are not mistaken for
// single-color ones
const PAINT_COLOR =
    /(?:fill|stroke|stop-color)\s*[:=]\s*["']?(#[0-9a-f]{3}(?:[0-9a-f]{3})?)\b/gi

const extractColorsFromSvg = (filePath) => {
    const content = readFileSync(filePath, 'utf8')

    return [
        ...new Set(
            [...content.matchAll(PAINT_COLOR)].map(([, color]) =>
                toFullHex(color),
            ),
        ),
    ]
}

// The monochrome version of a single-color SVG: its one color becomes
// currentColor, the way every hand-made -mono.svg is drawn
const toMonoSvg = (svg) =>
    svg.replace(PAINT_COLOR, (match, color) =>
        match.replace(color, 'currentColor'),
    )

// A -mono.svg painted white, for a dark background
const toWhiteSvg = (svg) => svg.replace(/currentColor/g, '#ffffff')

// Marks on dark backgrounds: a color reads on one when it reaches WCAG's 3:1
// for graphics (1.4.11) against this dark gray, close to the dark themes of
// the website, Raycast and Figma
const DARK_BACKGROUND = '#1e1e1e'
const MIN_DARK_CONTRAST = 3

const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16) / 255

        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })

    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrastRatio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)

    return (hi + 0.05) / (lo + 0.05)
}

const readsOnDark = (color) =>
    contrastRatio(color, DARK_BACKGROUND) >= MIN_DARK_CONTRAST

// What the build makes an asset's <type>-dark.svg from when the airline has
// no version of its own drawn by hand, following what brand guidelines do on
// dark backgrounds: 'color' for the color file when the airline keeps its
// colors there (`keepColor`, from branding.dark_color); 'mono' for the
// monochrome file in white, the usual case; 'color' again for a mark with no
// monochrome file yet whose colors all read on dark; or null for none
const darkSource = ({ colors, mono, keepColor = false }) => {
    if (keepColor) return 'color'
    if (mono) return 'mono'

    return colors.length && colors.every(readsOnDark) ? 'color' : null
}

// logo-stacked is the airline's vertical lockup (name under the mark), only
// when it also has the horizontal one in logo.svg
const assetTypes = ['icon', 'logo', 'logo-stacked', 'tail']

// Alliance marks live apart from the airlines' airlines/, in
// alliances/<slug>/, with the same file names and history/ folders; an
// alliance has no tail (index.js keeps its own copy of both type lists)
const AIRLINES_DIR = 'airlines'
const ALLIANCES_DIR = 'alliances'
const ALLIANCE_TYPES = ['icon', 'logo']
// Every folder of marks, for the tools that walk them all
const MARK_DIRS = [AIRLINES_DIR, ALLIANCES_DIR]

// The mark types an airline takes from the airline in `marks`: every one, or
// only those in `marks_types`; none without `marks`
const borrowedTypes = (airline) =>
    airline.marks ? (airline.marks_types ?? assetTypes) : []

// Whether an airline keeps marks of its own in airlines/<slug>/: every one
// without `marks`, the types it doesn't borrow with `marks_types`
const hasOwnMarks = (airline) => !airline.marks || Boolean(airline.marks_types)

// <type>.svg, <type>-mono.svg or <type>-dark.svg for one of the types, and
// the types as prose: "icon, logo or tail"
const markFile = (types) =>
    new RegExp(`^(${types.join('|')})(-mono|-dark)?\\.svg$`)
const VARIANTS = '.svg, -mono.svg or -dark.svg'
const typeList = (types) =>
    `${types.slice(0, -1).join(', ')} or ${types.at(-1)}`

// What is wrong with the files of alliances/<slug>/ itself (history/ is
// checked by findHistoryProblems): anything but icon and logo
const findAllianceFileProblems = (slug, assetsDir = ALLIANCES_DIR) => {
    const dir = join(assetsDir, slug)
    const file = markFile(ALLIANCE_TYPES)

    return readdirSync(dir, { withFileTypes: true })
        .filter((d) => !d.name.startsWith('.') && d.name !== HISTORY_DIR)
        .filter((d) => !d.isFile() || !file.test(d.name))
        .map(
            (d) =>
                `${dir}/${d.name} is not ${typeList(ALLIANCE_TYPES)} (${VARIANTS})`,
        )
}

// One mark file in a folder of marks: <type>.svg, or with `suffix`
// <type>-mono.svg or <type>-dark.svg
const markFilePath = (assetsDir, dir, assetType, suffix = '') =>
    join(assetsDir, dir, `${assetType}${suffix}.svg`)

// Whether an SVG paints with a gradient that fades out (BBN Airlines
// Indonesia's icon). Its mono is a solid shape drawn by hand, not the same
// fade in currentColor, which draw.io's mono libraries refuse; its white
// version for dark backgrounds may fade too.
const fades = (svg) => svg.includes('stop-opacity=')

// The <type>.svg / <type>-mono.svg pairs of an airline whose color file is
// single-color: their mono file is derived from it, never drawn by hand,
// unless the color file fades and has a hand-made one
const derivedMonoPairs = (slug, assetsDir) =>
    assetTypes
        .map((assetType) => ({
            colorPath: markFilePath(assetsDir, slug, assetType),
            monoPath: markFilePath(assetsDir, slug, assetType, '-mono'),
        }))
        .filter(
            ({ colorPath, monoPath }) =>
                existsSync(colorPath) &&
                extractColorsFromSvg(colorPath).length === 1 &&
                !(
                    existsSync(monoPath) &&
                    fades(readFileSync(colorPath, 'utf8'))
                ),
        )

// Write <type>-mono.svg next to every single-color <type>.svg, so each such
// asset ships a monochrome file. Multi-color assets keep their hand-made
// -mono.svg. The build runs it on dist/airlines; the repo keeps no copies.
const writeDerivedMonos = (slug, assetsDir) => {
    for (const { colorPath, monoPath } of derivedMonoPairs(slug, assetsDir)) {
        writeFileSync(monoPath, toMonoSvg(readFileSync(colorPath, 'utf8')))
    }
}

// Delete -mono.svg files the build derives anyway, so a hand-made one for a
// single-color asset can't drift from its color file. Returns what it removed.
const removeDerivedMonos = (slug, assetsDir = AIRLINES_DIR) =>
    derivedMonoPairs(slug, assetsDir)
        .map(({ monoPath }) => monoPath)
        .filter((monoPath) => {
            if (!existsSync(monoPath)) return false
            rmSync(monoPath)

            return true
        })

// Write <type>-dark.svg, for dark backgrounds, for every asset without a
// hand-made one: the monochrome file in white, or the color file for the
// types in `keepColor` (branding.dark_color) and for marks with no monochrome
// file that read on dark (darkSource). Runs on dist after writeDerivedMonos,
// so the derived monos are there to paint; the repo keeps no copies.
const writeDerivedDarks = (slug, assetsDir, keepColor = []) => {
    for (const assetType of assetTypes) {
        const path = (suffix) =>
            markFilePath(assetsDir, slug, assetType, suffix)
        if (existsSync(path('-dark'))) continue
        const color = existsSync(path(''))
        const source = darkSource({
            colors: color ? extractColorsFromSvg(path('')) : [],
            mono: existsSync(path('-mono')),
            keepColor: keepColor.includes(assetType),
        })
        if (source === 'color') {
            copyFileSync(path(''), path('-dark'))
        } else if (source === 'mono') {
            const mono = readFileSync(path('-mono'), 'utf8')
            writeFileSync(path('-dark'), toWhiteSvg(mono))
        }
    }
}

// Describe which files an airline publishes for each asset type:
// { logo: { color: true, mono: false, dark: true, colors: ['#d99e09'] } }
// `colors` comes from the color file and is empty when there is none. A
// single-color asset always has `mono`, since the build derives that file,
// and `dark` is true whenever the build ships a -dark.svg (darkSource, with
// `keepColor` the types of branding.dark_color).
// Repo tooling only: the published library reads this from airlines.json.
const getAirlineAssets = (slug, assetsDir = AIRLINES_DIR, keepColor = []) => {
    const airlineDir = join(assetsDir, slug)

    const assets = {}
    assetTypes.forEach((assetType) => {
        const colorPath = join(airlineDir, `${assetType}.svg`)
        const color = existsSync(colorPath)
        const colors = color ? extractColorsFromSvg(colorPath) : []
        const mono =
            colors.length === 1 ||
            existsSync(join(airlineDir, `${assetType}-mono.svg`))

        if (!color && !mono) return

        // A hand-made one, or one the build makes
        const dark =
            existsSync(markFilePath(assetsDir, slug, assetType, '-dark')) ||
            darkSource({
                colors,
                mono,
                keepColor: keepColor.includes(assetType),
            }) !== null

        assets[assetType] = { color, mono, dark, colors }
    })

    return assets
}

const viewBoxOf = (svg) => svg.match(/viewBox="([^"]*)"/)?.[1]

// What is wrong with the hand-made <type>-dark.svg files in an airline's or
// alliance's folder (one of getAssetDirs): one without its color file, with
// another viewBox, a copy of the color file, all white, which the build makes
// from the monochrome file (unless it fades: a white gradient the airline draws
// for dark backgrounds, as BBN Airlines Indonesia does), or a type branding.dark_color (`keepColor`) keeps
// in color. One color other than white is the airline's own (Canaryfly's light
// blue). `warnings` lists colors that hardly read on dark.
const findDarkProblems = (dir, assetsDir = AIRLINES_DIR, keepColor = []) => {
    const problems = []
    const warnings = []
    for (const assetType of assetTypes) {
        const path = (suffix) => markFilePath(assetsDir, dir, assetType, suffix)
        const where = path('-dark')
        if (!existsSync(where)) continue
        if (keepColor.includes(assetType)) {
            problems.push(
                `${where} is there, but branding.dark_color keeps the ${assetType} in color; keep one`,
            )
        }
        if (!existsSync(path(''))) {
            problems.push(`${where} has no ${assetType}.svg beside it`)
            continue
        }
        const dark = readFileSync(where, 'utf8')
        const color = readFileSync(path(''), 'utf8')
        const colors = extractColorsFromSvg(where)
        if (viewBoxOf(dark) !== viewBoxOf(color)) {
            problems.push(
                `${where} has viewBox "${viewBoxOf(dark)}", ${assetType}.svg "${viewBoxOf(color)}"`,
            )
        }
        if (dark === color) {
            problems.push(
                `${where} is the same as ${assetType}.svg; leave it out, and list ${assetType} in branding.dark_color to keep the color file on dark`,
            )
        } else if (colors.every((c) => c === '#ffffff') && !fades(dark)) {
            problems.push(
                `${where} is all white: draw it as ${assetType}-mono.svg in currentColor, the build makes the white -dark.svg from it`,
            )
        }
        const faint = colors.filter((c) => !readsOnDark(c))
        if (faint.length) {
            warnings.push(
                `${where}: ${faint.join(', ')} under ${MIN_DARK_CONTRAST}:1 on ${DARK_BACKGROUND}; check it against the airline's own version`,
            )
        }
    }

    return { problems, warnings }
}

// Older marks live in airlines/<slug>/history/<year>/, one folder per year a
// mark was introduced, with the same file names as the current ones. The
// current files stay in airlines/<slug>/, so nothing that links them changes.
const HISTORY_DIR = 'history'

// The asset folders of an airline relative to `assetsDir`: its own, then one
// per history year, oldest first. writeDerivedMonos and removeDerivedMonos run
// on each.
const getHistoryYears = (slug, assetsDir = AIRLINES_DIR) => {
    const historyDir = join(assetsDir, slug, HISTORY_DIR)
    if (!existsSync(historyDir)) return []

    return (
        readdirSync(historyDir, { withFileTypes: true })
            // Anything else is reported by findHistoryProblems
            .filter((d) => d.isDirectory() && /^\d{4}$/.test(d.name))
            .map((d) => d.name)
            .sort()
    )
}

// An airline that flies several tail designs at once (Frontier's animals,
// JetBlue's patterns) keeps its usual one in tail.svg and each other one in
// airlines/<slug>/tails/<tail slug>/, with the same file names as tail.svg
// (tail-mono.svg, tail-dark.svg). Each folder is named after the slug of
// a name in the airline's `tails`; alliances have none.
const TAILS_DIR = 'tails'

// The folders in <slug>/tails/, sorted; anything else in there is reported
// by findTailFolderProblems
const getTailSlugs = (slug, assetsDir = AIRLINES_DIR) => {
    const tailsDir = join(assetsDir, slug, TAILS_DIR)
    if (!existsSync(tailsDir)) return []

    return readdirSync(tailsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
        .map((d) => d.name)
        .sort()
}

// The folder of one of an airline's other tails, relative to `assetsDir`
const tailDir = (slug, tail) => join(slug, TAILS_DIR, tail)

// Every folder of marks an airline or alliance has, relative to `assetsDir`:
// its own, one per history year (oldest first), then one per other tail.
// The linter, the derived monos and darks, and the checks of -dark.svg files
// run on each.
const getAssetDirs = (slug, assetsDir = AIRLINES_DIR) => [
    slug,
    ...getHistoryYears(slug, assetsDir).map((year) =>
        join(slug, HISTORY_DIR, year),
    ),
    ...getTailSlugs(slug, assetsDir).map((tail) => tailDir(slug, tail)),
]

// Whether one of getAssetDirs holds older marks
const isHistoryDir = (dir) => dir.split(/[\\/]/)[1] === HISTORY_DIR

// The types whose color file stands for the dark one in `dir`, one of
// getAssetDirs of `entry`: branding.dark_color is about the current marks,
// which an airline's other tails are too, never the older ones
const keepColorIn = (entry, dir) =>
    isHistoryDir(dir) ? [] : (entry.branding?.dark_color ?? [])

// The marks an airline used before its current ones, oldest first:
// [{ since: 1984, assets: { logo: { color, mono, colors } } }]. Each entry
// was used from `since` until the next one's `since`, the last one until the
// current marks.
const getAirlineHistory = (slug, assetsDir = AIRLINES_DIR) =>
    getHistoryYears(slug, assetsDir).map((year) => ({
        since: Number(year),
        name: getMarkName(join(assetsDir, slug, HISTORY_DIR, year)),
        assets: getAirlineAssets(join(slug, HISTORY_DIR, year), assetsDir),
    }))

// The older mark, from the published `history` of the airline in `marks`
// (`lender`), that a defunct airline borrowing its marks flew with: the last
// one introduced by the year it ceased, when that was before the lender's
// current marks (`branding.since`). Undefined for the current marks, null
// when the lender has no mark that old (validateAirlines reports it). Only a
// lender with marks of its own lends older ones; one that itself borrows
// lends its current files.
const borrowedEra = ({ ceased }, lender) => {
    const since = lender.branding?.since
    if (!ceased || !since || ceased >= since || lender.marks) return undefined

    return (
        (lender.history ?? []).findLast((mark) => mark.since <= ceased) ?? null
    )
}

const escapeXml = (text) =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// The text of an SVG's <title>, undefined without one
const titleOf = (svg) =>
    svg
        .match(/<title\b[^>]*>([^<]*)<\/title>/)?.[1]
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')

// The airline name on a set of marks: the <title> of its first SVG, which
// for an older mark may be a name the airline flew under before
const getMarkName = (dir) => {
    const file = readdirSync(dir)
        .filter((f) => f.endsWith('.svg'))
        .sort()[0]

    return file ? titleOf(readFileSync(join(dir, file), 'utf8')) : undefined
}

// What is wrong with an airline's history folders, as readable messages:
// a folder that isn't a year up to this one, a file other than the asset
// files, an empty folder, or a history/ folder holding files itself.
// `types` are the marks the folder may hold: an alliance's have no tail.
const findHistoryProblems = (
    slug,
    assetsDir = AIRLINES_DIR,
    types = assetTypes,
) => {
    const historyDir = join(assetsDir, slug, HISTORY_DIR)
    if (!existsSync(historyDir)) return []
    const thisYear = new Date().getFullYear()
    const file = markFile(types)
    const colorFile = new RegExp(`^(${types.join('|')})\\.svg$`)

    return readdirSync(historyDir, { withFileTypes: true })
        .filter((d) => !d.name.startsWith('.'))
        .flatMap((d) => {
            const where = `${historyDir}/${d.name}`
            if (!d.isDirectory()) {
                return [
                    `${where} must be in a year folder, e.g. ${historyDir}/1984/`,
                ]
            }
            const year = Number(d.name)
            if (!/^\d{4}$/.test(d.name) || year < 1900 || year > thisYear) {
                return [
                    `${where}/ must be named after the year the mark was introduced, e.g. 1984`,
                ]
            }
            const files = readdirSync(join(historyDir, d.name)).filter(
                (f) => !f.startsWith('.'),
            )
            const wrong = files
                .filter((f) => !file.test(f))
                .map(
                    (f) =>
                        `${where}/${f} is not ${typeList(types)} (${VARIANTS})`,
                )
            const hasColor = files.some((f) => colorFile.test(f))

            return hasColor
                ? wrong
                : [
                      ...wrong,
                      `${where}/ has no ${typeList(types.map((t) => `${t}.svg`))}`,
                  ]
        })
}

// What is wrong with an airline's tails/ folder, as readable messages: a
// file in tails/ itself, a folder no name in `tails` slugifies to (or a
// name with no folder), a folder with a file other than tail.svg,
// tail-mono.svg and tail-dark.svg or without tail.svg, and other tails
// beside no tail.svg of the airline's own
const findTailFolderProblems = (airline, assetsDir = AIRLINES_DIR) => {
    const { slug } = airline
    const tailsDir = join(assetsDir, slug, TAILS_DIR)
    const listed = (airline.tails ?? []).map(({ name }) => toSlug(name))
    const file = markFile(['tail'])
    const folders = getTailSlugs(slug, assetsDir)
    const loose = existsSync(tailsDir)
        ? readdirSync(tailsDir, { withFileTypes: true }).filter(
              (d) => !d.isDirectory() && !d.name.startsWith('.'),
          )
        : []

    return [
        ...loose.map(
            (d) =>
                `${tailsDir}/${d.name} must be in a folder named after the tail, e.g. ${tailsDir}/<tail slug>/tail.svg`,
        ),
        ...listed
            .filter((tail) => !folders.includes(tail))
            .map(
                (tail) =>
                    `${tailsDir}/${tail}/ is missing: tails lists it, so it needs its tail.svg there`,
            ),
        ...folders.flatMap((tail) => {
            const where = `${tailsDir}/${tail}`
            if (!listed.includes(tail)) {
                return [
                    `${where}/ matches no name in ${airline.name}'s tails; its folder is the slugified name`,
                ]
            }
            const files = readdirSync(join(tailsDir, tail)).filter(
                (f) => !f.startsWith('.'),
            )

            return [
                ...files
                    .filter((f) => !file.test(f))
                    .map(
                        (f) =>
                            `${where}/${f} is not tail.svg, tail-mono.svg or tail-dark.svg`,
                    ),
                ...(files.includes('tail.svg')
                    ? []
                    : [`${where}/ has no tail.svg`]),
            ]
        }),
        ...(folders.length && !existsSync(markFilePath(assetsDir, slug, 'tail'))
            ? [
                  `${join(assetsDir, slug)}/ has other tails but no tail.svg: the airline's usual tail goes there`,
              ]
            : []),
    ]
}

// The other tails an airline flies, in the order of its `tails`, as the
// build publishes them: [{ name, slug, assets: { tail: { color, ... } } }],
// with branding.dark_color applying to them as to its tail.svg
const getAirlineTails = (airline, assetsDir = AIRLINES_DIR) =>
    (airline.tails ?? []).map(({ name }) => {
        const slug = toSlug(name)
        const dir = tailDir(airline.slug, slug)

        return {
            name,
            slug,
            assets: getAirlineAssets(dir, assetsDir, keepColorIn(airline, dir)),
        }
    })

export {
    isHistoryDir,
    keepColorIn,
    findTailFolderProblems,
    getAirlineTails,
    borrowedTypes,
    hasOwnMarks,
    markFile,
    ALLIANCE_TYPES,
    ALLIANCES_DIR,
    AIRLINES_DIR,
    MARK_DIRS,
    findAllianceFileProblems,
    HISTORY_DIR,
    getAssetDirs,
    getAirlineHistory,
    borrowedEra,
    findHistoryProblems,
    assetTypes,
    toSlug,
    formerNames,
    formerSlugs,
    aliasNames,
    aliasSlugs,
    escapeXml,
    titleOf,
    toFullHex,
    toWhiteSvg,
    getAirlineAssets,
    writeDerivedMonos,
    removeDerivedMonos,
    writeDerivedDarks,
    findDarkProblems,
    darkSource,
    readsOnDark,
    DARK_BACKGROUND,
    MIN_DARK_CONTRAST,
}
