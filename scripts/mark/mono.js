// The one-color version of a mark (`scripts/mark-from-svg.js --type=…-mono`):
// every shape joined into one, except those cut out as holes. Joining loses
// the line between two colors that meet, so those are found first, and a
// person decides which shape becomes a hole.
import { Resvg } from '@resvg/resvg-js'
import { numberOf, placeOriginal, shapesOf } from './flatten.js'

const SIZE = 512
// Pixels two colors may share at that size before it counts as a detail:
// corners that touch, not an edge
const EDGE = 8

// Repaints a copy of `root`, each shape in the color `paint(element, index)`
// gives, solid, with its clips and masks kept
function repaint(root, paint) {
    const copy = root.cloneNode(true)
    shapesOf(copy).forEach((el, i) => {
        const color = paint(el, i)
        for (const name of ['fill', 'stroke']) {
            const value = el.getAttribute(name)
            // No fill is black, no stroke is none
            if (value !== 'none' && (value || name === 'fill'))
                el.setAttribute(name, color)
            const opacity = `${name}-opacity`
            if (Number(el.getAttribute(opacity) ?? 1) > 0)
                el.removeAttribute(opacity)
        }
    })
    for (const el of copy.querySelectorAll('[opacity]'))
        if (!el.closest('defs, clipPath, mask')) el.removeAttribute('opacity')

    return copy
}

// The original as the mono should show it: black, and white where a hole is
export const silhouette = (root, holes, matrix, size) =>
    placeOriginal(
        repaint(root, (el) =>
            holes.has(numberOf(el)) ? '#ffffff' : '#000000',
        ),
        matrix,
        size,
    )

// The pairs of shapes in different colors that meet where both can be seen,
// so joining them would lose the line between them: [{ over, under, length }]
// by shape number, longest first. `root` has its strokes outlined.
export function findLostEdges(root, matrix, size, holes) {
    const shapes = shapesOf(root)
    const fills = shapes.map((el) => el.getAttribute('fill') ?? '#000000')
    // Each shape in a color of its own, without antialiasing, so every pixel
    // says which shape is on top there
    const idOf = (i) => (i + 1) * 1021
    const painted = placeOriginal(
        repaint(root, (_, i) => `#${idOf(i).toString(16).padStart(6, '0')}`),
        matrix,
        size,
    ).replace('<svg ', '<svg shape-rendering="crispEdges" ')
    const { pixels, width, height } = new Resvg(painted, {
        font: { loadSystemFonts: false },
        fitTo: { mode: 'width', value: SIZE },
    }).render()
    const at = new Int32Array(width * height).fill(-1)
    for (let i = 0; i < at.length; i++) {
        const [r, g, b, a] = pixels.subarray(i * 4, i * 4 + 4)
        const id = (r << 16) | (g << 8) | b
        if (a === 255 && id % 1021 === 0) at[i] = id / 1021 - 1
    }
    const lengths = new Map()
    const meet = (a, b) => {
        if (a < 0 || b < 0 || a === b || fills[a] === fills[b]) return
        const [under, over] = [Math.min(a, b), Math.max(a, b)]
        const numbers = [over, under].map((i) => numberOf(shapes[i]))
        if (numbers.some((n) => holes.has(n))) return
        const key = numbers.join()
        lengths.set(key, (lengths.get(key) ?? 0) + 1)
    }
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const i = y * width + x
            if (x + 1 < width) meet(at[i], at[i + 1])
            if (y + 1 < height) meet(at[i], at[i + width])
        }

    return [...lengths]
        .filter(([, length]) => length > EDGE)
        .sort((a, b) => b[1] - a[1])
        .map(([key, length]) => {
            const [over, under] = key.split(',').map(Number)

            return { over, under, length }
        })
}
