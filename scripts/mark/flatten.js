// Turns any SVG into the flat, filled paths a mark is made of: what
// `scripts/mark-from-svg.js` does before SVGO and the lint rules. Clips and
// masks are cut into the shapes (a boolean intersection, where releasing one
// in an editor only uncovers what it hid), transforms and <use> are applied,
// shapes of one color are joined, and the artwork is scaled and centered in
// a square viewBox. What can't be drawn as filled paths stops it with an
// UnsupportedError rather than being dropped.
import { execFileSync } from 'child_process'
import {
    existsSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { Resvg } from '@resvg/resvg-js'
import { JSDOM } from 'jsdom'
// The core build: no canvas, no DOM, no PaperScript
import paper from 'paper/dist/paper-core.js'
import { escapeXml } from '../../utils/index.js'
import { resolveCssVars } from '../lint/css-vars.js'
import { FONT } from '../lint/render.js'
import { unprefixSvg } from '../lint/validators.js'

export class UnsupportedError extends Error {}

const XML = { contentType: 'image/svg+xml' }

export const parse = (source) => new JSDOM(source, XML).window.document

paper.setup(new paper.Size(64, 64))
paper.settings.insertItems = false

// The widest gap that is no part of a drawing, as a share of the artwork's
// longer side: 0.02 in a 64×64 viewBox
const SLIVER = 0.0003
const DEFS = 'defs, clipPath, mask, pattern'

// --- READING ---

// resvg's own reading of an SVG, written back as SVG: only <g>, <path>,
// gradients, clips and masks are left, with styles, <use>, basic shapes and
// units resolved, every fill and stop color explicit, in six-digit hex, and
// no gradient left that takes its stops from another. Returns the root
// element, its shapes numbered from 1; `numbered` keeps the numbers of a file
// this one was made from.
export function readSvg(source, { numbered = false } = {}) {
    let svg = unprefixSvg(source)
    const drawn = svg.replace(/<!--[\s\S]*?-->/g, '')
    const tag = /<(text|image)\b/i.exec(drawn)?.[1]
    if (tag)
        throw new UnsupportedError(
            tag.toLowerCase() === 'text'
                ? 'it has <text>: convert it to paths first (Inkscape: Path → Object to Path), with the right font installed'
                : 'it has an <image>: a raster image has no paths to keep',
        )
    if (/var\(/.test(svg)) {
        const root = parse(svg).documentElement
        resolveCssVars(root)
        svg = root.outerHTML
    }

    const root = parse(
        new Resvg(svg, { font: FONT }).toString(),
    ).documentElement
    shapesOf(root).forEach((el, i) => {
        if (!numbered || !numberOf(el)) el.id = `shape-${i + 1}`
    })

    return root
}

// A shape's number, counted from 1 as the file was first read: an id, which
// lasts through Inkscape, where a shape can become a group of two
export const numberOf = (el) =>
    Number(
        /^shape-(\d+)$/.exec(el.closest('[id^="shape-"]')?.id ?? '')?.[1] ?? 0,
    )

// The <path>s an SVG from readSvg draws, in document order
export const shapesOf = (root) =>
    [...root.querySelectorAll('path')].filter((el) => !el.closest(DEFS))

// Keeps only the shapes `keep(number)` is true for, counted from 1
export function selectShapes(root, keep) {
    shapesOf(root).forEach((el, i) => {
        if (!keep(i + 1)) el.remove()
    })
}

const strokeOf = (el) => {
    const stroke = el.getAttribute('stroke')

    return stroke && stroke !== 'none' ? stroke : null
}
const INKSCAPE = [
    process.env.INKSCAPE,
    '/Applications/Inkscape.app/Contents/MacOS/inkscape',
    'C:\\Program Files\\Inkscape\\bin\\inkscape.exe',
    '/usr/bin/inkscape',
    '/usr/local/bin/inkscape',
    '/opt/homebrew/bin/inkscape',
]

// Outlines the strokes with Inkscape, the one step paper.js can't do.
// Returns `root` itself when nothing has one.
export function outlineStrokes(root, inkscape = INKSCAPE) {
    if (!shapesOf(root).some(strokeOf)) return root
    const bin = inkscape.find((path) => path && existsSync(path))
    if (!bin)
        throw new UnsupportedError(
            'it has strokes, which only Inkscape can outline: install it (or set INKSCAPE to its path), or use Path → Stroke to Path in your editor first',
        )
    const dir = mkdtempSync(join(tmpdir(), 'mark-from-svg-'))
    try {
        const [input, output] = ['in.svg', 'out.svg'].map((f) => join(dir, f))
        writeFileSync(input, root.outerHTML)
        execFileSync(
            bin,
            [
                input,
                '--actions=select-all:all;object-stroke-to-path',
                '--export-plain-svg',
                `--export-filename=${output}`,
            ],
            { stdio: 'ignore', timeout: 120000 },
        )
        const outlined = readSvg(readFileSync(output, 'utf8'), {
            numbered: true,
        })
        if (shapesOf(outlined).some(strokeOf))
            throw new UnsupportedError(
                'Inkscape left a stroke it could not outline: use Path → Stroke to Path in your editor first',
            )

        return outlined
    } finally {
        rmSync(dir, { recursive: true, force: true })
    }
}

// --- CUTTING ---

const matrixOf = (el, name = 'transform') => {
    const match = /matrix\(([^)]+)\)/.exec(el.getAttribute(name) ?? '')

    return match
        ? new paper.Matrix(
              ...match[1]
                  .trim()
                  .split(/[\s,]+/)
                  .map(Number),
          )
        : new paper.Matrix()
}

const byId = (el, id) =>
    [...el.ownerDocument.querySelectorAll('[id]')].find((n) => n.id === id)

// The element a `url(#id)` attribute points at
const refOf = (el, name) => {
    const id = /url\(\s*['"]?#([^)'"]+)/.exec(el.getAttribute(name) ?? '')?.[1]

    return id ? byId(el, id) : null
}

// The matrix from an element's bounding box units (0 to 1 across what it
// draws, before its clips) to its own, for objectBoundingBox
function unitsOf(el) {
    let box = null
    const walk = (node, matrix) => {
        if (node.localName === 'path') {
            const path = new paper.CompoundPath(node.getAttribute('d') ?? '')
            path.transform(matrix)
            box = box ? box.unite(path.bounds) : path.bounds
        }
        for (const child of node.children)
            if (!child.matches(DEFS))
                walk(child, matrix.appended(matrixOf(child)))
    }
    walk(el, new paper.Matrix())
    const { x, y, width, height } = box ?? new paper.Rectangle(0, 0, 0, 0)

    return new paper.Matrix(width, 0, 0, height, x, y)
}

const inUnits = (ref, name) => ref.getAttribute(name) === 'objectBoundingBox'

const compound = (item) =>
    item instanceof paper.CompoundPath
        ? item
        : new paper.CompoundPath({ children: item.isEmpty() ? [] : [item] })

// A <path>'s shape in the root's units, its subpaths turned so that it fills
// the same under either fill rule: shapes drawn with different rules can
// then become one path
const pathOf = (el, matrix, rule) => {
    const path = new paper.CompoundPath(el.getAttribute('d') ?? '')
    path.fillRule = el.getAttribute(rule) ?? 'nonzero'
    path.transform(matrix)
    if (path.fillRule !== 'evenodd') return path
    const turned = compound(path.unite())
    turned.fillRule = 'nonzero'

    return turned
}

const overlap = (a, b) =>
    a.bounds.intersects(b.bounds) && Math.abs(a.intersect(b).area) > 1e-9

const join2 = (a, b) => {
    const apart = a.children.every((x) =>
        b.children.every((y) => !x.bounds.intersects(y.bounds)),
    )

    // Shapes apart keep their exact curves; only touching ones need a union
    return apart
        ? new paper.CompoundPath({
              children: [...a.children, ...b.children].map((c) => c.clone()),
          })
        : compound(a.unite(b))
}

const isRect = (path) =>
    path.children.length === 1 &&
    path.children[0].segments.every((s) => !s.hasHandles()) &&
    Math.abs(Math.abs(path.area) - path.bounds.area) <= path.bounds.area * 1e-6

// `path` within `region`, left untouched when a rectangle (an artboard's
// clip) already holds all of it
const cut = (path, region) => {
    if (region.isEmpty()) return new paper.CompoundPath('')
    if (isRect(region) && region.bounds.expand(1e-3).contains(path.bounds))
        return path

    return compound(path.intersect(region))
}

// Black hides and white shows; anything between fades, which no path can
const maskShows = (el) => {
    const opacity = Number(el.getAttribute('fill-opacity') ?? 1)
    const fill = el.getAttribute('fill')
    if (el.closest('mask').getAttribute('mask-type') === 'alpha') {
        if (opacity === 1 && fill.startsWith('#')) return true
    } else if (opacity === 1 && fill === '#ffffff') return true
    else if (opacity === 0 || fill === '#000000') return false
    throw new UnsupportedError(
        'it has a soft mask (a gradient, gray or see-through one), which no path can draw: redraw that part in your editor',
    )
}

// The area a <clipPath> or <mask> lets through of `user`, the element it is
// on, in the root's units
function regionOf(ref, matrix, user) {
    const isMask = ref.localName === 'mask'
    let region = new paper.CompoundPath('')
    const walk = (el, outer, cuts) => {
        checkGroup(el, 'mask')
        const m = outer.appended(matrixOf(el))
        const all = [...cuts, ...cutsOf(el, m)]
        if (el.localName !== 'path') {
            for (const child of el.children) walk(child, m, all)

            return
        }
        if (isMask && strokeOf(el))
            throw new UnsupportedError('it has a stroke inside a mask')
        if (isMask && el.getAttribute('fill') === 'none') return
        const shows = !isMask || maskShows(el)
        const rule = isMask ? 'fill-rule' : 'clip-rule'
        const path = all.reduce(cut, pathOf(el, m, rule))
        if (path.isEmpty()) return
        if (shows) region = region.isEmpty() ? path : join2(region, path)
        else if (!region.isEmpty()) region = compound(region.subtract(path))
    }
    let m = matrix.appended(matrixOf(ref))
    if (inUnits(ref, isMask ? 'maskContentUnits' : 'clipPathUnits'))
        m = m.appended(unitsOf(user))
    for (const child of ref.children) walk(child, m, [])
    if (isMask) {
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((name) =>
            Number(ref.getAttribute(name)),
        )
        if (w > 0 && h > 0) {
            const box = new paper.CompoundPath(`M${x} ${y}h${w}v${h}h${-w}z`)
            // A mask's own x, y, width and height are in these units unless
            // it says otherwise, unlike what it holds
            box.transform(
                ref.getAttribute('maskUnits') === 'userSpaceOnUse'
                    ? matrix
                    : matrix.appended(unitsOf(user)),
            )
            region = cut(region, box)
        }
    }

    // A clip or mask can itself be clipped or masked
    return cutsOf(ref, matrix, user).reduce(cut, region)
}

const cutsOf = (el, matrix, user = el) =>
    ['clip-path', 'mask']
        .map((name) => refOf(el, name))
        .filter(Boolean)
        .map((ref) => regionOf(ref, matrix, user))

// What a group may not have, as it would be lost
function checkGroup(el, where = 'mark') {
    const style = el.getAttribute('style') ?? ''
    if (el.hasAttribute('filter'))
        throw new UnsupportedError(
            'it has a filter (a shadow or a blur), which no path can draw',
        )
    if (/mix-blend-mode:\s*(?!normal)/.test(style))
        throw new UnsupportedError(
            'it has a blend mode, which a mark can’t use',
        )
    if (where === 'mask' && Number(el.getAttribute('opacity') ?? 1) < 1)
        throw new UnsupportedError('it has a see-through mask')
}

// --- PAINT ---

const COORDS = {
    linearGradient: ['x1', 'y1', 'x2', 'y2'],
    radialGradient: ['cx', 'cy', 'r', 'fx', 'fy', 'fr'],
}

// A fill with everything it needs to be written elsewhere: a solid color, or
// a gradient with the matrix from its units to the root's
function paintOf(el, matrix, opacity) {
    const fill = el.getAttribute('fill')
    const alpha = Number(el.getAttribute('fill-opacity') ?? 1) * opacity
    if (!/^url\(/.test(fill))
        return {
            key: `${fill} ${alpha}`,
            color: fill,
            colors: [fill],
            alpha,
        }
    const node = refOf(el, 'fill')
    if (!node || !COORDS[node.localName])
        throw new UnsupportedError(
            'it has a pattern fill, which a mark can’t use',
        )
    const units =
        node.getAttribute('gradientUnits') === 'userSpaceOnUse'
            ? matrix
            : matrix.appended(unitsOf(el))
    const full = units.appended(matrixOf(node, 'gradientTransform'))
    const attrs = [...COORDS[node.localName], 'spreadMethod']
        .filter((name) => node.hasAttribute(name))
        .map((name) => ` ${name}="${node.getAttribute(name)}"`)
        .join('')
    const colors = [...node.children].map((stop) =>
        stop.getAttribute('stop-color'),
    )
    const stops = [...node.children]
        .map((stop, i) => {
            const see = stop.getAttribute('stop-opacity') ?? '1'

            return `<stop offset="${stop.getAttribute('offset')}" stop-color="${colors[i]}"${see === '1' ? '' : ` stop-opacity="${see}"`}/>`
        })
        .join('')
    const body = `${node.localName} ${attrs} ${stops}`

    return {
        key: `${body} ${full.values.join()} ${alpha}`,
        gradient: { tag: node.localName, attrs, stops, matrix: full },
        colors,
        seeThrough: /stop-opacity/.test(stops),
        alpha,
    }
}

// --- FLATTENING ---

// Every shape drawn, cut to its clips and masks: [{ path, paint }] in
// drawing order, in the root's units
function collect(root) {
    const items = []
    let hidden = 0
    const walk = (el, outer, cuts, opacity) => {
        if (el.matches(DEFS)) return
        checkGroup(el)
        const matrix = outer.appended(matrixOf(el))
        const all = [...cuts, ...cutsOf(el, matrix)]
        const own = Number(el.getAttribute('opacity') ?? 1)
        if (el.localName !== 'path') {
            const start = items.length
            for (const child of el.children)
                walk(child, matrix, all, opacity * own)
            // A group fades as one: its overlaps would show through once
            // each shape fades on its own
            const drawn = items.slice(start)
            if (
                own < 1 &&
                drawn.some((a, i) =>
                    drawn.slice(i + 1).some((b) => overlap(a.path, b.path)),
                )
            )
                throw new UnsupportedError(
                    'it has a see-through group whose shapes overlap: join them in your editor first',
                )

            return
        }
        if ((el.getAttribute('fill') ?? '') === 'none') return
        const paint = paintOf(el, matrix, opacity * own)
        const path = all.reduce(cut, pathOf(el, matrix, 'fill-rule'))
        if (path.isEmpty() || paint.alpha === 0) hidden++
        else items.push({ path, paint, number: numberOf(el) })
    }
    walk(root, new paper.Matrix(), [], 1)

    return { items, hidden }
}

// Joins each shape to the last one of its paint, wherever that sits, as long
// as no other color drawn between them touches it: what covers what stays
// the same. See-through shapes join only where they don't overlap.
function mergeShapes(items) {
    const merged = []
    for (const { path, paint } of items) {
        let target = null
        for (const other of merged.toReversed()) {
            const same = other.paint.key === paint.key
            const solid = paint.alpha === 1 && !paint.seeThrough
            if (same && (solid || !overlap(other.path, path))) target = other
            if (target || overlap(other.path, path)) break
        }
        if (target) target.path = join2(target.path, path)
        else merged.push({ path, paint })
    }

    return merged
}

// The numbers of the shapes a mono has as holes: those asked for, and the
// white ones, which stand for the background showing through. A file drawn
// only in white is a mark for dark backgrounds, with nothing to cut.
export function holesOf(root, { cut, join }) {
    const paintsOf = (el) =>
        [el.getAttribute('fill'), strokeOf(el)].filter(
            (paint) => paint && paint !== 'none',
        )
    const shapes = shapesOf(root).filter((el) => paintsOf(el).length)
    const isWhite = (el) => paintsOf(el).every((paint) => paint === '#ffffff')
    const allWhite = shapes.every(isWhite)

    return new Set(
        shapes
            .filter((el) => !allWhite && isWhite(el))
            .map(numberOf)
            .filter((n) => !join.has(n))
            .concat([...cut]),
    )
}

// Two shapes drawn to touch rarely share an edge exactly, so joining them
// leaves gaps and slivers too thin to see at any size but there all the
// same: subpaths hardly wider than nothing, and a hole filled by a shape of
// its own size. `thin` is the widest one to drop.
function dropSlivers(path, thin) {
    const kept = path.children.filter(
        (c) => c.length > 0 && (2 * Math.abs(c.area)) / c.length > thin,
    )
    const near = (a, b) =>
        ['left', 'top', 'right', 'bottom'].every(
            (side) => Math.abs(a.bounds[side] - b.bounds[side]) <= thin,
        ) &&
        Math.abs(Math.abs(a.area) - Math.abs(b.area)) <=
            (thin * (a.length + b.length)) / 2
    const dropped = new Set()
    kept.forEach((a, i) => {
        if (dropped.has(a)) return
        const twin = kept
            .slice(i + 1)
            .find(
                (b) =>
                    !dropped.has(b) &&
                    a.clockwise !== b.clockwise &&
                    near(a, b),
            )
        if (twin) dropped.add(a).add(twin)
    })

    return new paper.CompoundPath({
        children: kept.filter((c) => !dropped.has(c)).map((c) => c.clone()),
    })
}

// Every shape as one, in drawing order: a hole cuts what is under it, and a
// shape over a hole fills it again. `used` lists the holes that cut
// something, `unused` those nothing was under.
function joinAll(items, holes) {
    let path = new paper.CompoundPath('')
    const used = new Set()
    for (const item of items) {
        if (!holes.has(item.number))
            path = path.isEmpty() ? item.path : join2(path, item.path)
        else if (!path.isEmpty() && overlap(path, item.path)) {
            path = compound(path.subtract(item.path))
            used.add(item.number)
        }
    }

    if (!path.isEmpty()) {
        const { width, height } = path.bounds
        path = dropSlivers(path, Math.max(width, height) * SLIVER)
    }

    return {
        path,
        used: [...holes].filter((n) => used.has(n)),
        unused: [...holes].filter((n) => !used.has(n)),
    }
}

const num = (n) => String(Number(n.toFixed(6)))

function write(items, matrix, size, title) {
    const defs = new Map()
    const paths = items.map(({ path, paint }) => {
        let fill = paint.color
        if (paint.gradient) {
            if (!defs.has(paint.key)) {
                const { tag, attrs, stops, matrix: own } = paint.gradient
                const id = `g${defs.size + 1}`
                const to = matrix.appended(own).values.map((n) => +n.toFixed(9))
                defs.set(paint.key, {
                    id,
                    markup: `<${tag} id="${id}" gradientUnits="userSpaceOnUse"${attrs} gradientTransform="matrix(${to.join(' ')})">${stops}</${tag}>`,
                })
            }
            fill = `url(#${defs.get(paint.key).id})`
        }
        const alpha =
            paint.alpha < 1 ? ` fill-opacity="${num(paint.alpha)}"` : ''
        const placed = path.clone()
        placed.transform(matrix)

        return `<path fill="${fill}"${alpha} d="${placed.getPathData(null, 6)}"/>`
    })
    const gradients = [...defs.values()].map(({ markup }) => markup).join('')

    return `<svg role="img" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg"><title>${escapeXml(title)}</title>${gradients && `<defs>${gradients}</defs>`}${paths.join('')}</svg>`
}

// Flattens what `root` (from readSvg, with outlineStrokes) draws into a
// `size`×`size` viewBox. Returns { svg, matrix, shapes, paths, hidden,
// background }: `matrix` places the original over the result, `shapes` and
// `paths` count before and after joining, `hidden` those a clip hid whole,
// and `background` says the first shape is a rectangle behind everything.
// With `holes` (from holesOf), everything is one currentColor path, and
// `used` lists the holes that cut something and `unused` the others; `solid`
// says the original draws in one color, with no gradient that fades: its mono
// is one the build makes itself (derivedMonoPairs in utils/index.js).
export function flatten(root, { size, title, merge = true, holes }) {
    const { items: drawn, hidden } = collect(root)
    const one = holes && joinAll(drawn, holes)
    const mono = { key: 'mono', color: 'currentColor', alpha: 1 }
    const items = (one ? [{ path: one.path, paint: mono }] : drawn).filter(
        ({ path }) => !path.isEmpty(),
    )
    if (!items.length) throw new UnsupportedError('it draws nothing')
    const bounds = items
        .map(({ path }) => path.bounds)
        .reduce((all, box) => all.unite(box))
    const scale = size / Math.max(bounds.width, bounds.height)
    const matrix = new paper.Matrix(
        scale,
        0,
        0,
        scale,
        size / 2 - bounds.center.x * scale,
        size / 2 - bounds.center.y * scale,
    )
    const [first] = items
    const background =
        items.length > 1 &&
        isRect(first.path) &&
        first.path.bounds.expand(bounds.width * 1e-3).contains(bounds)
    const merged = merge ? mergeShapes(items) : items

    return {
        svg: write(merged, matrix, size, title),
        matrix: matrix.values,
        shapes: drawn.length,
        paths: merged.length,
        hidden,
        background,
        used: one?.used ?? [],
        unused: one?.unused ?? [],
        solid:
            new Set(drawn.flatMap(({ paint }) => paint.colors)).size === 1 &&
            !drawn.some(({ paint }) => paint.seeThrough),
    }
}

// How far the outlines of two SVGs of filled paths are apart at most, in
// viewBox units: what rounding moved, which is too little for a picture to
// show. Measured both ways, from points all along each outline.
export function largestShift(before, after) {
    // Every subpath an SVG draws. Their bounds are read once: they rule out
    // most curves, and finding the nearest point of one is the slow part.
    const partsOf = (svg) =>
        [...parse(svg).querySelectorAll('path')]
            .flatMap(
                (el) => new paper.CompoundPath(el.getAttribute('d')).children,
            )
            .map((part) => ({
                part,
                bounds: part.bounds,
                curves: part.curves.map((curve) => ({
                    curve,
                    bounds: curve.bounds,
                })),
            }))
    const distanceTo = ({ left, top, right, bottom }, { x, y }) =>
        Math.hypot(
            Math.max(left - x, 0, x - right),
            Math.max(top - y, 0, y - bottom),
        )
    const farthest = (from, to) => {
        let most = 0
        for (const { part, bounds } of from) {
            // A point draws nothing, and SVGO drops it
            if (part.length < 1e-6) continue
            // Subpaths this one could match: those that reach it
            const near = to
                .filter((other) => other.bounds.expand(0.5).intersects(bounds))
                .flatMap(({ curves }) => curves)
            const steps = Math.min(200, Math.max(24, part.segments.length * 4))
            for (let i = 0; i < steps; i++) {
                const point = part.getPointAt((part.length * i) / steps)
                if (!point) continue
                let least = Infinity
                for (const { curve, bounds: box } of near) {
                    if (distanceTo(box, point) >= least) continue
                    least = Math.min(
                        least,
                        point.getDistance(curve.getNearestPoint(point)),
                    )
                    if (least < most) break
                }
                most = Math.max(most, least)
            }
        }

        return most
    }
    const [one, other] = [before, after].map(partsOf)

    return Math.max(farthest(one, other), farthest(other, one))
}

// The original as it was read, clips, masks and strokes included, placed
// where flatten() put the result
export const placeOriginal = (root, matrix, size) =>
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size} ${size}"><g transform="matrix(${matrix.join(' ')})">${root.innerHTML}</g></svg>`
