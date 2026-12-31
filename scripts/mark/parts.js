// Which parts of a mark differ from the original, and how: each letter or
// shape is found again in the result, and measured against itself
import paper from 'paper/dist/paper-core.js'
import { toFullHex } from '../lint/validators.js'
import { distanceBetween, farthest, parse } from './flatten.js'

// The color a <path> is filled with, its own or its parents'. Ids change, so
// one gradient is as good as another
const fillOf = (el) => {
    const fill = el.closest('[fill]')?.getAttribute('fill') ?? '#000000'
    if (fill.startsWith('url(')) return 'gradient'

    return fill.startsWith('#') ? toFullHex(fill) : fill
}

// Every shape an SVG of filled paths draws, with the holes in it
function partsOf(svg) {
    return [...parse(svg).querySelectorAll('path')].flatMap((el) => {
        const fill = fillOf(el)
        const { children } = new paper.CompoundPath(el.getAttribute('d'))
        // The smallest first, so a hole finds the shape right around it
        const drawn = children
            .filter((c) => c.length > 1e-6)
            .sort((a, b) => Math.abs(a.area) - Math.abs(b.area))
        const holders = drawn.map((c, i) =>
            drawn
                .slice(i + 1)
                .filter(
                    (other) =>
                        other.bounds.contains(c.bounds) &&
                        other.contains(c.firstSegment.point),
                ),
        )

        return drawn.flatMap((shape, i) => {
            // Inside an odd number of others is a hole
            if (holders[i].length % 2) return []
            const holes = drawn.filter(
                (_, j) => holders[j].length % 2 && holders[j][0] === shape,
            )

            return [{ fill, shapes: [shape, ...holes], bounds: shape.bounds }]
        })
    })
}

const dataOf = ({ shapes }) => shapes.map((shape) => shape.pathData).join('')

// The parts of `before` and `after`, two SVGs of filled paths in the same
// viewBox: [{ status, by, x, y, was, now, bounds }]. `status` is
//   same     nowhere more than `limit` apart
//   moved    the same shape somewhere else, `x` to the right and `y` down
//   changed  another shape, at most `by` apart
//   recolored, missing (only in `before`) or added (only in `after`)
// `was` and `now` are path data, and `bounds` holds both.
export function compareParts(before, after, limit) {
    const [was, now] = [before, after].map(partsOf)
    const pairs = was
        .flatMap((a) =>
            now.map((b) => {
                const [p, q] = [a.bounds, b.bounds]
                const grown = Math.max(
                    Math.abs(p.width - q.width),
                    Math.abs(p.height - q.height),
                )

                return {
                    a,
                    b,
                    // One of another size is another part
                    alike: grown <= Math.max(p.width, p.height) / 4,
                    far:
                        grown +
                        p.center.getDistance(q.center) +
                        (a.fill === b.fill ? 0 : 1),
                }
            }),
        )
        .filter(({ alike }) => alike)
        .sort((one, other) => one.far - other.far)
    const found = new Map()
    const taken = new Set()
    for (const { a, b } of pairs) {
        if (found.has(a) || taken.has(b)) continue
        found.set(a, b)
        taken.add(b)
    }
    // SVGO can order the subpaths so that shapes that touch divide into other
    // parts: one whose outline the other drawing has too is where it was
    const isIn = (part, others) =>
        farthest(
            part.shapes,
            others.flatMap(({ shapes }) => shapes),
        ) <= limit
    const alone = (part, status) => ({
        status,
        [status === 'missing' ? 'was' : 'now']: dataOf(part),
        bounds: part.bounds,
    })

    return [
        ...was.map((a) => {
            const b = found.get(a)
            const by = b ? distanceBetween(a.shapes, b.shapes) : Infinity
            if (by > limit && isIn(a, now))
                return {
                    status: 'same',
                    now: dataOf(a),
                    bounds: a.bounds,
                }
            if (!b) return alone(a, 'missing')
            const { x, y } = b.bounds.center.subtract(a.bounds.center)
            const moved = b.shapes.map((shape) => {
                const back = shape.clone()
                back.translate(new paper.Point(-x, -y))

                return back
            })
            const status =
                by <= limit
                    ? a.fill === b.fill
                        ? 'same'
                        : 'recolored'
                    : distanceBetween(a.shapes, moved) <=
                        Math.max(limit, by / 10)
                      ? 'moved'
                      : 'changed'

            return {
                status,
                by,
                x,
                y,
                was: dataOf(a),
                now: dataOf(b),
                bounds: a.bounds.unite(b.bounds),
            }
        }),
        ...now
            .filter((b) => !taken.has(b) && !isIn(b, was))
            .map((b) => alone(b, 'added')),
    ]
}

const amount = (n) => String(Number(Math.abs(n).toPrecision(2)))

// How a part differs, in words: "right 0.25, down 0.1"
export function describePart({ status, by, x, y }) {
    if (status === 'changed') return `other shape, up to ${amount(by)} off`
    if (status === 'recolored') return 'other color'
    if (status !== 'moved') return status
    // A direction that hardly counts beside the other is left out
    const counts = (n) => Math.abs(n) >= by / 20

    return [
        counts(x) && `${x > 0 ? 'right' : 'left'} ${amount(x)}`,
        counts(y) && `${y > 0 ? 'down' : 'up'} ${amount(y)}`,
    ]
        .filter(Boolean)
        .join(', ')
}
