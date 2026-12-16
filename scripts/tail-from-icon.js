// An experiment, not a source of tails nor a way to make them: tails are
// drawn by hand in a vector editor over the source (docs/TAILS.md), never by
// this script or an AI tool on their own. It drafts a tail.svg from an
// airline's icon or logo placed on a fin, for an airline whose tail really
// is that mark on a plain fin. Where the mark goes, its size, angle and
// colors come from the airline's brand guidelines or its own images
// (docs/TAILS.md); the defaults below are only a starting point.
//
//   node scripts/tail-from-icon.js <slug> [options]
//
// The fin (templates/tail-fin.svg by default, or any SVG: every shape in it
// makes up the outline) is painted in the airline's branding.primary_color,
// and each shape of the mark is placed on it and cut to the fin's outline
// with a boolean intersection, so the file has no <clipPath> or <mask> and
// nothing drawn outside the fin. Curves stay curves.
//
// Placement, in the fin's 24×24 units:
//   --frame circle|inside|balanced|square|outer|band
//                  fits the mark (see --fit) to one of the guides: the circle
//                  (the default), its longer side as wide as the circle, for
//                  a mark that leaves its corners empty; inside, the circle
//                  again but with all of the mark's shape inside it, for one
//                  that fills them; balanced, on the circle's level line,
//                  moved sideways and scaled until the mark keeps 0.5 off
//                  both of the fin's edges, at most as large as the circle;
//                  the square, on the guides that have one;
//                  the outer circle, which meets the fin's edges; or band, the lines on the
//                  circle's top and bottom (the band guides' only frame),
//                  which fit the mark's height and let its width follow;
//                  with --fin, the fin's centroid and a size of 12 instead
//   --guide low|high|band[-large]|center|centroid|large|leading|trailing|
//           root[-large|-full]
//                  which guides: low (the default), templates/tail-fin-guide.svg,
//                  centered on 12.6,15.7 (circle 10.2 across, inside 10.2,
//                  outer 11.212, band 10.2); high,
//                  templates/tail-fin-guide-high.svg, centered on 14.4,13
//                  (circle 9, inside 9, outer 10.076, band 9); band or
//                  band-large, the bands 12 and 14 high around the fin's
//                  center of area in templates/tail-fin-guide-center.svg;
//                  center or
//                  centroid, the two centers in
//                  templates/tail-fin-guide-center.svg (the 24×24 frame's,
//                  12,12, and the fin's center of area, 13.44,13.31), with
//                  no frame: give --size; or
//                  large, templates/tail-fin-guide-large.svg, a circle 14
//                  across centered on 11.673,14.433, which the leading edge cuts;
//                  leading or trailing, templates/tail-fin-guide-tilted.svg,
//                  a square turned with that edge (leading: 8.738 on
//                  12.482,14.753, 43.36° clockwise; trailing: 8.594 on
//                  13.754,15.106, 22.71°), which sets --rotate; or root,
//                  templates/tail-fin-guide-root.svg, an upright square
//                  by the root (7.832 on 12.163,16.789); each also with
//                  -large, the square 12 a side that another edge cuts (for
//                  root, in templates/tail-fin-guide-root-large.svg); or
//                  root-full, the square 16 a side there that both edges cut
//   --at x,y       where the center of the mark (see --fit) goes, instead
//   --size n       the size of the mark (see --fit), its larger side, instead
//   --fit shape|viewbox
//                  what fills the frame: the mark's own shapes (the default:
//                  their bounding box, after --skip) or its whole viewBox,
//                  for a mark that should keep the space around it
//   --align center|left,right,top,bottom
//                  which sides of the frame a mark narrower than it keeps
//                  to, in its own turned axes: the leading guides keep it
//                  to the leading edge (left), the trailing ones to the
//                  trailing edge (right), root to the root (bottom) and
//                  root-large to the root and the trailing edge, root-full
//                  to the root; center
//                  (the default elsewhere) keeps it in the middle
//   --rotate deg   turns the mark around its center, clockwise (default 0,
//                  or the guide's turn)
//
// Other options:
//   --from icon|logo|<file.svg>   the mark to place (default icon)
//   --fin <file.svg>              another fin outline
//   --fin-color #hex              the fin's color (default the primary color)
//   --color #hex                  paint every shape of the mark in one color,
//                                 e.g. #ffffff for a white mark on the fin
//   --skip 1,3                    leave out these shapes of the mark (counted
//                                 from 1 in document order), e.g. a ring or
//                                 the background square of an icon
//   --out <file.svg>              write here instead of airlines/<slug>/tail.svg
//   --force                       overwrite an existing file
//
// It writes an unoptimized draft: open it next to a photo of the tail, adjust
// the placement, then run `npm run optimize` and
// `node scripts/lint-svg.js --fix` on it as for any SVG. The command that
// made it is printed, for the pull request's description.
import { existsSync, readFileSync, writeFileSync } from 'fs'
import paper from 'paper'
import { isFullHex } from './lint/validators.js'

const FIN = 'templates/tail-fin.svg'
// The guides in the templates/tail-fin-guide*.svg files,
// on FIN only: each file's shared center and the size of the mark
// that fills each frame
const GUIDES = {
    low: {
        center: [12.6, 15.7],
        circle: 10.2,
        inside: 10.2,
        balanced: 10.2,
        outer: 11.212,
        band: 10.2,
    },
    high: {
        center: [14.4, 13],
        circle: 9,
        inside: 9,
        balanced: 9,
        outer: 10.076,
        band: 9,
    },
    band: { center: [13.44, 13.31], band: 12 },
    'band-large': { center: [13.44, 13.31], band: 14 },
    center: { center: [12, 12] },
    centroid: { center: [13.44, 13.31] },
    large: { center: [11.673, 14.433], circle: 14 },
    leading: {
        center: [12.482, 14.753],
        square: 8.738,
        rotate: 43.36,
        align: ['left'],
    },
    trailing: {
        center: [13.754, 15.106],
        square: 8.594,
        rotate: 22.71,
        align: ['right'],
    },
    root: { center: [12.163, 16.789], square: 7.832, align: ['bottom'] },
    'leading-large': {
        center: [16.899, 12.451],
        square: 12,
        rotate: 43.36,
        align: ['left'],
    },
    'trailing-large': {
        center: [12.936, 12.709],
        square: 12,
        rotate: 22.71,
        align: ['right'],
    },
    'root-large': {
        center: [9.661, 14.933],
        square: 12,
        align: ['bottom', 'right'],
    },
    'root-full': { center: [13.69, 12.933], square: 16, align: ['bottom'] },
}
const SIZE = 24

const fail = (message) => {
    console.error(`❌ ${message}`)
    process.exit(1)
}

function parseArgs(argv) {
    const options = {}
    const rest = []
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]
        if (!arg.startsWith('--')) {
            rest.push(arg)
            continue
        }
        const [key, inline] = arg.slice(2).split(/=(.*)/s)
        if (key === 'force') options.force = true
        else options[key] = inline ?? argv[++i]
    }

    return { options, rest }
}

const number = (value, name) => {
    const n = Number(value)
    if (value === undefined || !Number.isFinite(n))
        fail(`--${name} needs a number, got ${value}`)

    return n
}

const hex = (value, name) => {
    if (!isFullHex(value))
        fail(`--${name} needs a six-digit lowercase hex color, got ${value}`)

    return value
}

// The shapes an SVG draws, each a PathItem with its own fill, in document
// order. Anything the result couldn't keep without <clipPath>, <mask> or
// transparency stops the script rather than being dropped.
function shapesOf(file) {
    if (!existsSync(file)) fail(`${file} doesn't exist`)
    const svg = readFileSync(file, 'utf8')
    if (/<(clipPath|mask|linearGradient|radialGradient)\b/i.test(svg))
        fail(
            `${file} uses a clip, mask or gradient, which this script can't cut yet`,
        )
    const root = paper.project.importSVG(svg, {
        insert: false,
        expandShapes: true,
    })
    const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1].split(/[\s,]+/)
    if (!viewBox) fail(`${file} has no viewBox`)
    const shapes = root
        .getItems({ class: paper.PathItem })
        .filter((item) => !(item.parent instanceof paper.CompoundPath))
    for (const shape of shapes) {
        if (shape.strokeColor && shape.strokeWidth > 0)
            fail(`${file} has a stroke: outline it first`)
        if (shape.opacity < 1 || shape.fillColor?.alpha < 1)
            fail(`${file} has transparency, which a cut shape can't keep`)
    }

    return {
        shapes: shapes.filter((shape) => shape.fillColor),
        viewBox: viewBox.map(Number),
    }
}

const { options, rest } = parseArgs(process.argv.slice(2))
const [slug] = rest
if (!slug) {
    console.log(
        'Usage: node scripts/tail-from-icon.js <slug> [--from icon|logo|file.svg] [--frame circle|inside|balanced|square|outer|band] [--guide low|high|band[-large]|center|centroid|large|leading|trailing|root[-large|-full]] [--at x,y] [--size n] [--fit shape|viewbox] [--align center|left,right,top,bottom] [--rotate deg] [--color #hex] [--fin-color #hex] [--skip 1,2] [--fin file.svg] [--out file.svg] [--force]',
    )
    process.exit(1)
}

const airlines = JSON.parse(readFileSync('airlines.json', 'utf8'))
const airline = airlines.find((entry) => entry.slug === slug)
if (!airline) fail(`no airline with the slug ${slug} in airlines.json`)

const from = options.from ?? 'icon'
const markFile = from.endsWith('.svg') ? from : `airlines/${slug}/${from}.svg`
const finFile = options.fin ?? FIN
const finColor = options['fin-color']
    ? hex(options['fin-color'], 'fin-color')
    : airline.branding?.primary_color
if (!finColor) fail(`${slug} has no branding.primary_color: pass --fin-color`)
const color = options.color && hex(options.color, 'color')
const guideName = options.guide ?? 'low'
const guide = GUIDES[guideName]
if (!guide)
    fail(
        `--guide is one of ${Object.keys(GUIDES).join(', ')}, got ${guideName}`,
    )
// The guide's frames, which a guide of centers alone doesn't have
const frames = Object.keys(guide).filter(
    (key) => !['center', 'rotate', 'align'].includes(key),
)
const frame = options.frame ?? frames[0]
if (frames.length ? !frames.includes(frame) : options.frame)
    fail(
        frames.length
            ? `--frame for the ${guideName} guide is ${frames.join(' or ')}, got ${frame}`
            : `the ${guideName} guide has no frames: give --size instead`,
    )
const onGuides = finFile === FIN
if (onGuides && !frames.length && options.size === undefined)
    fail(`the ${guideName} guide marks a center only: give --size`)
const size =
    options.size === undefined
        ? onGuides
            ? guide[frame]
            : 12
        : number(options.size, 'size')
const fit = options.fit ?? 'shape'
if (!['shape', 'viewbox'].includes(fit))
    fail(`--fit is shape or viewbox, got ${fit}`)
// Which sides of the frame the mark keeps to, in the mark's own turned axes
const ALIGN = ['left', 'right', 'top', 'bottom']
const align =
    options.align === undefined
        ? onGuides && options.size === undefined && !options.at
            ? (guide.align ?? [])
            : []
        : options.align === 'center'
          ? []
          : options.align.split(',')
for (const side of align)
    if (!ALIGN.includes(side))
        fail(`--align is center or a list of ${ALIGN.join(', ')}, got ${side}`)
const rotate =
    options.rotate === undefined
        ? onGuides
            ? (guide.rotate ?? 0)
            : 0
        : number(options.rotate, 'rotate')
const skip = new Set(
    (options.skip ?? '')
        .split(',')
        .filter(Boolean)
        .map((n) => number(n, 'skip')),
)
const out = options.out ?? `airlines/${slug}/tail.svg`
if (existsSync(out) && !options.force)
    fail(`${out} already exists: pass --force to overwrite it`)

paper.setup(new paper.Size(SIZE, SIZE))

// The fin: every shape of its file united into one outline
const finShapes = shapesOf(finFile).shapes
if (!finShapes.length) fail(`${finFile} draws nothing`)
const fin = finShapes
    .slice(1)
    .reduce((all, shape) => all.unite(shape, { insert: false }), finShapes[0])

// The centroid of the fin's outline, flattened to a polygon
function centroidOf(path) {
    const flat = path.clone({ insert: false })
    flat.flatten(0.01)
    let area = 0
    let x = 0
    let y = 0
    for (const child of flat.children ?? [flat]) {
        const points = child.segments.map((segment) => segment.point)
        points.forEach((a, i) => {
            const b = points[(i + 1) % points.length]
            const cross = a.x * b.y - b.x * a.y
            area += cross
            x += (a.x + b.x) * cross
            y += (a.y + b.y) * cross
        })
    }

    return [x / (3 * area), y / (3 * area)]
}

let at = options.at
    ? options.at.split(',').map((n) => number(n, 'at'))
    : onGuides
      ? guide.center
      : centroidOf(fin)
if (at.length !== 2) fail(`--at needs x,y, got ${options.at}`)

const mark = shapesOf(markFile)
const unknown = [...skip].filter((n) => n < 1 || n > mark.shapes.length)
if (unknown.length)
    fail(
        `--skip ${unknown} is out of range: the mark has ${mark.shapes.length} shapes`,
    )

// Each shape kept, with its parents' transforms baked in
const kept = mark.shapes
    .map((shape, i) => {
        if (skip.has(i + 1)) return null
        const own = shape.clone({ insert: false })
        own.transform(shape.parent?.globalMatrix ?? new paper.Matrix())

        return { shape, own }
    })
    .filter(Boolean)
if (!kept.length) fail('--skip leaves nothing of the mark')

// The box fitted to the frame: the kept shapes' own bounds, or the viewBox
const box =
    fit === 'shape'
        ? kept
              .map(({ own }) => own.bounds)
              .reduce((all, bounds) => all.unite(bounds))
        : new paper.Rectangle(...mark.viewBox)

// How far the kept shapes reach from the box's center, measured along their
// outlines
function reachOf(items, center) {
    let reach = 0
    for (const { own } of items)
        for (const path of own.children ?? [own]) {
            const steps = 400
            for (let i = 0; i <= steps; i++)
                reach = Math.max(
                    reach,
                    path
                        .getPointAt((path.length * i) / steps)
                        .getDistance(center),
                )
        }

    return reach
}

// The fin's leading and trailing edges on FIN, each as a point and its unit
// normal pointing into the fin
const EDGES = [
    [
        [0.113, 20.757],
        [16.683, 3.213],
    ],
    [
        [23.949, 3.233],
        [16.55, 20.91],
    ],
].map(([a, b]) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const normal = [(b[1] - a[1]) / length, (a[0] - b[0]) / length]
    const inward =
        (12 - a[0]) * normal[0] + (14 - a[1]) * normal[1] > 0 ? 1 : -1

    return { a, normal: normal.map((n) => n * inward) }
})

// For balanced: the mark's scale and the x of its box's center on the
// line y = at[1] that keep it as far from both edges, 0.5 off them, and no
// larger than `limit` on its longer side
function balance(items, center, limit) {
    const points = []
    for (const { own } of items)
        for (const path of own.children ?? [own])
            for (let i = 0; i <= 200; i++) {
                const point = path.getPointAt((path.length * i) / 200)
                points.push([point.x - center.x, point.y - center.y])
            }
    const gaps = (k, x) =>
        EDGES.map(({ a, normal }) =>
            Math.min(
                ...points.map(
                    ([u, v]) =>
                        (x + u * k - a[0]) * normal[0] +
                        (at[1] + v * k - a[1]) * normal[1],
                ),
            ),
        )
    const level = (k) => {
        let [low, high] = [0, SIZE]
        for (let i = 0; i < 40; i++) {
            const mid = (low + high) / 2
            const [leading, trailing] = gaps(k, mid)
            if (leading < trailing) low = mid
            else high = mid
        }

        return (low + high) / 2
    }
    let [low, high] = [0, limit]
    for (let i = 0; i < 40; i++) {
        const k = (low + high) / 2
        if (gaps(k, level(k))[0] >= 0.5) low = k
        else high = k
    }

    return { scale: low, x: level(low) }
}

const balanced =
    frame === 'balanced'
        ? balance(kept, box.center, size / Math.max(box.width, box.height))
        : null
if (balanced) at = [balanced.x, at[1]]

// The mark, moved so the box's center lands on `at` with its larger side
// `size` long (for a band, its height; inside, with its shape inside a circle
// `size` across), then turned around that point; a side in `align` slides its
// shorter side over to the frame's
const scale = balanced
    ? balanced.scale
    : frame === 'band'
      ? size / box.height
      : frame === 'inside'
        ? size / 2 / reachOf(kept, box.center)
        : size / Math.max(box.width, box.height)
const slackX = (size - box.width * scale) / 2
const slackY = (size - box.height * scale) / 2
const shift = [
    (align.includes('right') ? slackX : 0) -
        (align.includes('left') ? slackX : 0),
    (align.includes('bottom') ? slackY : 0) -
        (align.includes('top') ? slackY : 0),
]
const placement = new paper.Matrix()
    .translate(at[0], at[1])
    .rotate(rotate)
    .translate(shift[0], shift[1])
    .scale(scale)
    .translate(-box.center.x, -box.center.y)

const pathOf = (fill, d) => `<path fill="${fill}" d="${d}"/>`
const paths = [pathOf(finColor, fin.pathData)]
let cut = 0
kept.forEach(({ shape, own }) => {
    const placed = own.clone({ insert: false })
    placed.transform(placement)
    const inside = placed.intersect(fin, { insert: false })
    if (!inside.pathData) return
    // Whatever lies outside the fin is what the cut took off
    if (Math.abs(placed.subtract(fin, { insert: false }).area) > 1e-4) cut++
    paths.push(
        pathOf(
            color ?? shape.fillColor.toCSS(true).toLowerCase(),
            inside.pathData,
        ),
    )
})

const svg = `<svg role="img" viewBox="0 0 ${SIZE} ${SIZE}" xmlns="http://www.w3.org/2000/svg"><title>${airline.name}</title>${paths.join('')}</svg>\n`
writeFileSync(out, svg)

const command = [
    'node scripts/tail-from-icon.js',
    slug,
    from !== 'icon' && `--from ${from}`,
    options.fin && `--fin ${finFile}`,
    `--at ${at.map((n) => +n.toFixed(3)).join(',')}`,
    `--size ${+(Math.max(box.width, box.height) * scale).toFixed(3)}`,
    fit !== 'shape' && `--fit ${fit}`,
    align.length && `--align ${align.join(',')}`,
    rotate && `--rotate ${rotate}`,
    options['fin-color'] && `--fin-color ${finColor}`,
    color && `--color ${color}`,
    skip.size && `--skip ${[...skip].join(',')}`,
]
    .filter(Boolean)
    .join(' ')
console.log(
    `✅ Wrote ${out}: ${paths.length - 1} shapes of ${markFile} on the fin, ${cut} of them cut to its outline.`,
)
console.log(`   Made with: ${command}`)
console.log(
    `   Next: compare it with a photo of the tail, then npm run optimize -- ${out} and node scripts/lint-svg.js --fix ${out}`,
)
