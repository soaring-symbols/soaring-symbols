// An experiment, not a source of tails nor a way to make them: tails are
// drawn by hand in a vector editor over the source (docs/tails.md), never by
// this script or an AI tool on their own. It drafts a tail.svg from an
// airline's icon or logo placed on a fin, for an airline whose tail really
// is that mark on a plain fin. Where the mark goes, its size, angle and
// colors come from the airline's brand guidelines or its own images
// (docs/tails.md); the defaults below are only a starting point.
// "Drafting a tail with a script" in docs/mark-from-svg.md is the guide.
//
//   node scripts/tail-from-icon.js <slug> [options]
//
// The fin (templates/tail-fin.svg by default, or any SVG: every shape in it
// makes up the outline) is painted in the airline's branding.primary_color,
// and each shape of the mark is placed on it and cut to the fin's outline
// with a boolean intersection, so the file has no <clipPath> or <mask> and
// nothing drawn outside the fin. Curves stay curves.
//
// Placement, in the fin's 24×24 units (docs/tails.md, "On a guide"): a
// level sets the height the mark's middle sits at, a frame its size, and the
// mark then moves sideways until its nearest points are as far from both
// edges, measured square to them
//   --level low|high|frame|centroid|root
//                  the level (default low): low, the circle's center in
//                  templates/tail-fin-guide.svg (12.6,15.7); high, the one
//                  in templates/tail-fin-guide-high.svg (14.4,13); frame,
//                  the 24×24 frame's center height (12), or centroid, the
//                  fin's center of area (13.31), both in
//                  templates/tail-fin-guide-center.svg; root, standing on the
//                  line 0.5 off the root (20.933), in
//                  templates/tail-fin-guide-root.svg
//   --frame circle|outer|inside|height|square
//                  the size: circle (low and high's default), the level's
//                  circle (10.2 low, 9 high), its longer side as wide, for a
//                  mark that leaves its corners empty; outer, the circle
//                  meeting the edges (11.212 low, 10.076 high), for a round
//                  mark that fills the fin's width; inside, all of the
//                  mark's shape inside that circle, for one that fills them;
//                  height (the default elsewhere; cases 3c and 7), the
//                  mark's height, its width following its shape: --height
//                  (9, 12, 14 or 16), else 12 on centroid and root; frame
//                  has none, give --size (case 3a); square, on root only, the
//                  largest upright square that keeps 0.5 off the edges
//                  (7.832 on 12.163,16.789), which sets where it goes too
//   --height n     the mark's height, for --frame height
//   --guide large|leading|trailing|leading-large|trailing-large
//                  instead of a level, a guide whose edges set the place:
//                  large, templates/tail-fin-guide-large.svg, a circle 14
//                  across on 11.673,14.433, meeting the root and trailing
//                  edge, which the leading edge cuts; leading or trailing,
//                  templates/tail-fin-guide-tilted.svg, a square turned
//                  with that edge (leading: 8.738 on 12.482,14.753, 43.36°
//                  clockwise; trailing: 8.594 on 13.754,15.106, 22.71°),
//                  which sets --rotate, and with -large, the square 12 a
//                  side that the other edge cuts
//   --at x,y       where the center of the mark (see --fit) goes, instead,
//                  without moving it sideways
//   --size n       the size of the mark (see --fit), its larger side, instead
//   --fit shape|viewbox
//                  what fills the frame: the mark's own shapes (the default:
//                  their bounding box, after --skip) or its whole viewBox,
//                  for a mark that should keep the space around it
//   --align center|left,right,top,bottom
//                  which sides of a square a mark narrower than it keeps
//                  to, in its own turned axes: the leading guides keep it
//                  to the leading edge (left), the trailing ones to the
//                  trailing edge (right) and the root square to the root
//                  (bottom); center keeps it in the middle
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
// The levels of the templates/tail-fin-guide*.svg files, on FIN only: the
// height the mark's middle sits at (with an x to start from, before it moves
// sideways), or for root the line it stands on, and the sizes of its frames
const LEVELS = {
    low: { center: [12.6, 15.7], circle: 10.2, outer: 11.212 },
    high: { center: [14.4, 13], circle: 9, outer: 10.076 },
    frame: { center: [12, 12] },
    centroid: { center: [13.44, 13.31], height: 12 },
    root: {
        // Only where it starts: standing on `bottom` and balancing set both
        center: [13.44, 14.933],
        bottom: 20.933,
        height: 12,
        square: { center: [12.163, 16.789], size: 7.832, align: ['bottom'] },
    },
}
// The guides whose edges set the place, instead of a level
const GUIDES = {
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
}
// FIN's straight edges, each from its top end to its bottom end
const EDGES = {
    leading: [
        [16.683, 3.213],
        [0.113, 20.757],
    ],
    trailing: [
        [23.949, 3.233],
        [16.55, 20.91],
    ],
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
        'Usage: node scripts/tail-from-icon.js <slug> [--from icon|logo|file.svg] [--level low|high|frame|centroid|root] [--frame circle|outer|inside|height|square] [--height n] [--guide large|leading|trailing|leading-large|trailing-large] [--at x,y] [--size n] [--fit shape|viewbox] [--align center|left,right,top,bottom] [--rotate deg] [--color #hex] [--fin-color #hex] [--skip 1,2] [--fin file.svg] [--out file.svg] [--force]',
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
const onGuides = finFile === FIN
if (options.level && options.guide)
    fail('--level and --guide are two ways to place the mark: give one')
if (!onGuides && (options.level || options.guide))
    fail('--level and --guide are for the shared fin: give --at and --size')
const FRAMES = ['circle', 'outer', 'inside', 'height', 'square']
// Where the mark goes and how big: `center` (its x only a start where it
// moves sideways), `size` and how `frame` measures it, the line it stands on
// (`bottom`), and the guide's turn and sides
let place
if (!onGuides) place = { frame: 'size', size: 12 }
else if (options.guide) {
    const guide = GUIDES[options.guide]
    if (!guide)
        fail(
            `--guide is one of ${Object.keys(GUIDES).join(', ')}, got ${options.guide}`,
        )
    const frame = guide.circle ? 'circle' : 'square'
    if (options.frame && options.frame !== frame)
        fail(`the ${options.guide} guide has one frame, its ${frame}`)
    place = { ...guide, frame, size: guide[frame] }
} else {
    const name = options.level ?? 'low'
    const level = LEVELS[name]
    if (!level)
        fail(`--level is one of ${Object.keys(LEVELS).join(', ')}, got ${name}`)
    // A level's frames are the sizes it lists (inside fits its circle), or
    // a height when it has no circle
    const sizeOf = (frame) => level[frame === 'inside' ? 'circle' : frame]
    const frames = FRAMES.filter((frame) =>
        frame === 'height' ? !level.circle : sizeOf(frame) !== undefined,
    )
    const frame = options.frame ?? frames[0]
    if (!frames.includes(frame))
        fail(
            `the ${name} level's frames are ${frames.join(', ')}, got ${frame}`,
        )
    if (options.height !== undefined && frame !== 'height')
        fail('--height is for --frame height')
    place =
        frame === 'square'
            ? { ...level.square, frame }
            : {
                  center: level.center,
                  bottom: level.bottom,
                  frame,
                  size:
                      frame === 'height'
                          ? options.height === undefined
                              ? level.height
                              : number(options.height, 'height')
                          : sizeOf(frame),
                  balance: true,
              }
    if (place.size === undefined && options.size === undefined)
        fail(
            `the ${name} level takes the source's size (3a): give --height or --size`,
        )
}
if (options.size !== undefined)
    place = { ...place, frame: 'size', size: number(options.size, 'size') }
const { size } = place
const fit = options.fit ?? 'shape'
if (!['shape', 'viewbox'].includes(fit))
    fail(`--fit is shape or viewbox, got ${fit}`)
// Which sides of the frame the mark keeps to, in the mark's own turned axes
const ALIGN = ['left', 'right', 'top', 'bottom']
const align =
    options.align === undefined
        ? options.size === undefined && !options.at
            ? (place.align ?? [])
            : []
        : options.align === 'center'
          ? []
          : options.align.split(',')
for (const side of align)
    if (!ALIGN.includes(side))
        fail(`--align is center or a list of ${ALIGN.join(', ')}, got ${side}`)
const rotate =
    options.rotate === undefined
        ? (place.rotate ?? 0)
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

const at = options.at
    ? options.at.split(',').map((n) => number(n, 'at'))
    : onGuides
      ? [...place.center]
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
const reachOf = (center) =>
    outlineOf().reduce(
        (far, point) => Math.max(far, point.getDistance(center)),
        0,
    )

// The mark, moved so the box's center lands on `at` with its larger side
// `size` long (for height, its height; inside, with its shape inside a circle
// `size` across), then turned around that point; a side in `align` slides its
// shorter side over to the frame's
const { frame } = place
const scale =
    frame === 'height'
        ? size / box.height
        : frame === 'inside'
          ? size / 2 / reachOf(box.center)
          : size / Math.max(box.width, box.height)
const slackX = (size - box.width * scale) / 2
const slackY = (size - box.height * scale) / 2
const shift = [
    (align.includes('right') ? slackX : 0) -
        (align.includes('left') ? slackX : 0),
    (align.includes('bottom') ? slackY : 0) -
        (align.includes('top') ? slackY : 0),
]
const placementAt = ([x, y]) =>
    new paper.Matrix()
        .translate(x, y)
        .rotate(rotate)
        .translate(shift[0], shift[1])
        .scale(scale)
        .translate(-box.center.x, -box.center.y)

// The kept shapes' outlines as points, placed by `matrix` if given
function outlineOf(matrix) {
    const points = []
    for (const { own } of kept) {
        let placed = own
        if (matrix) {
            placed = own.clone({ insert: false })
            placed.transform(matrix)
        }
        for (const path of placed.children ?? [placed]) {
            const steps = 400
            for (let i = 0; i <= steps; i++) {
                const point = path.getPointAt((path.length * i) / steps)
                if (point) points.push(point)
            }
        }
    }

    return points
}

if (!options.at && place.bottom !== undefined) {
    // Standing on the line: its lowest point on `bottom`
    const lowest = outlineOf(placementAt(at)).reduce(
        (low, point) => Math.max(low, point.y),
        -Infinity,
    )
    at[1] += place.bottom - lowest
}
if (!options.at && place.balance) {
    // Sideways until its nearest points are as far from both edges, measured
    // square to each: moving it by dx changes those gaps by dx times the
    // edge's slope, so one step gets there
    const points = outlineOf(placementAt(at))
    const gap = ([[ax, ay], [bx, by]], side) => {
        const length = Math.hypot(bx - ax, by - ay)
        const nearest = points.reduce(
            (near, p) =>
                Math.min(
                    near,
                    (side * ((p.x - ax) * (by - ay) - (p.y - ay) * (bx - ax))) /
                        length,
                ),
            Infinity,
        )

        return { gap: nearest, slope: Math.abs(by - ay) / length }
    }
    const leading = gap(EDGES.leading, 1)
    const trailing = gap(EDGES.trailing, -1)
    at[0] += (trailing.gap - leading.gap) / (leading.slope + trailing.slope)
}
const placement = placementAt(at)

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
    '🧪 EXPERIMENTAL: only a draft. Say in the pull request or commit message that the tail started from it, and show it beside the source.',
)
console.log(
    `   Next: compare it with a photo of the tail, then npm run optimize -- ${out} and node scripts/lint-svg.js --fix ${out}`,
)
