// The two pictures of the original and the result, for the page and the PNG
// of scripts/mark-from-svg.js: `overlay` lays them over each other, each in a
// color of its own, and `draw` shows how each part differs (parts.js).
import { Resvg } from '@resvg/resvg-js'
import { describePart, differing } from './parts.js'

export const RED = '#ff4d5e'
export const BLUE = '#2f7bff'
// Pale, so the other two stand out next to it
export const BOTH = '#b4b8bf'
export const PAPER = '#f3f3f3'
const FONT = "Arial, Helvetica, 'DejaVu Sans', sans-serif"

const dataUri = (svg) =>
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

// Both laid over each other, as markup for a `size`-unit viewBox: RED where
// only `original` (an SVG) draws, BLUE where only `svg` does and BOTH where
// both do. `place` is the [x, y, width, height] the original's own viewBox
// takes up there.
//
// The original is drawn into the red channel and the result into the green one,
// over black, and a filter colors each pixel by the difference of the two:
// edges that match stay free of red and blue, which two translucent layers
// would leave along them.
export function overlay({ original, place, svg, size, mono }) {
    const whole = [0, 0, size, size]
    const matrix = (rows, attrs = '') =>
        `<feColorMatrix ${attrs} values="${rows}"/>`
    const filter = (id, content) =>
        `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${content}</filter>`
    // All an image draws, in one channel. A mono's original has white holes.
    const channel = (id, rgb, holes) =>
        filter(
            id,
            matrix(
                `${rgb.map((value) => `0 0 0 0 ${value}`).join(' ')} ${holes ? '-1 0 0 1 0' : '0 0 0 1 0'}`,
            ),
        )
    // A color, as opaque as `alpha` (of the red and green channels) says
    const tint = (hex, alpha, result) =>
        matrix(
            `${[1, 3, 5].map((i) => `0 0 0 0 ${parseInt(hex.slice(i, i + 2), 16) / 255}`).join(' ')} ${alpha} 0 0 0`,
            `in="SourceGraphic" result="${result}"`,
        )
    const image = (drawn, id, [x, y, width, height]) =>
        `<image href="${dataUri(drawn)}" x="${x}" y="${y}" width="${width}" height="${height}" filter="url(#${id})" style="mix-blend-mode:screen"/>`
    const black = ([x, y, width, height]) =>
        `<rect x="${x}" y="${y}" width="${width}" height="${height}"/>`
    const compare = [
        tint(RED, '1 -1', 'original'),
        tint(BLUE, '-1 1', 'result'),
        // What the original draws, less what only it draws
        tint(BOTH, '1 0', 'all'),
        tint(BOTH, '1 -1', 'only'),
        '<feComposite in="all" in2="only" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="both"/>',
        `<feMerge>${['both', 'original', 'result'].map((layer) => `<feMergeNode in="${layer}"/>`).join('')}</feMerge>`,
    ].join('')

    return `<defs>${channel('first', [1, 0, 0], mono)}${channel('second', [0, 1, 0])}${filter('compare', compare)}</defs><g filter="url(#compare)">${black(whole)}${place ? black(place) : ''}${image(original, 'first', place ?? whole)}${image(svg, 'second', whole)}</g>`
}

const text = (content, x, y, size, attrs) =>
    `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" ${attrs}>${content}</text>`

// How many parts get their words: more would cover the mark
const LABELS = 12

// What to draw of a mark's `parts` (from compareParts) and `boxes` (from
// comparePixels): { frame, failing, parts }. `frame` is the [x, y, width,
// height] both pictures show, `failing` the boxes, and `parts` the second
// picture, which has the boxes only when no part is off to explain them.
export function draw({ parts, boxes }) {
    const all = [
        ...parts.map(({ bounds: b }) => [b.x, b.y, b.right, b.bottom]),
        ...boxes.map(([x, y, w, h]) => [x, y, x + w, y + h]),
    ]
    const [left, top] = [0, 1].map((i) => Math.min(...all.map((b) => b[i])))
    const [right, bottom] = [2, 3].map((i) => Math.max(...all.map((b) => b[i])))
    // A hundredth of the picture, whatever the viewBox
    const unit = Math.max(right - left, bottom - top) / 100
    const line = 2.1 * unit
    const off = differing(parts)
    const labels = []
    // Those furthest off first; a part missing or added is off altogether
    for (const part of off
        .toSorted((a, b) => (b.by ?? Infinity) - (a.by ?? Infinity) || 0)
        .slice(0, LABELS)) {
        const words = describePart(part)
        const half = (words.length * line * 0.52) / 2
        const x = Math.min(
            Math.max(part.bounds.center.x, left + half),
            Math.max(right - half, left + half),
        )
        let y = part.bounds.bottom + line * 1.1
        while (
            labels.some(
                (other) =>
                    Math.abs(other.x - x) < other.half + half &&
                    Math.abs(other.y - y) < line * 1.1,
            )
        )
            y += line * 0.3
        labels.push({ x, y, half, words })
    }
    const arrow = ({ x, y, bounds }) => {
        const length = Math.hypot(x, y)
        const [dx, dy] = [x / length, y / length]
        const to = (along, across) =>
            `${bounds.center.x + (dx * along - dy * across) * unit} ${bounds.center.y + (dy * along + dx * across) * unit}`

        return `<path d="M${to(-3, 0)}L${to(3, 0)}M${to(1.2, -1.5)}L${to(3, 0)}L${to(1.2, 1.5)}"/>`
    }
    const shape = ({ status, was, now }) => {
        if (status === 'same') return `<path fill="#9fd3ae" d="${now}"/>`

        return `${now ? `<path fill="${status === 'recolored' ? '#ffa000' : '#ff8f9b'}" d="${now}"/>` : ''}${was ? `<path fill="none" stroke="#555555" stroke-width="${0.25 * unit}" stroke-dasharray="${unit}" d="${was}"/>` : ''}`
    }
    const say = ({ x, y, words }) => {
        const attrs = 'text-anchor="middle" font-weight="700"'

        // Legible over the mark too
        return (
            text(
                words,
                x,
                y,
                line,
                `${attrs} fill="none" stroke="#ffffff" stroke-width="${0.9 * unit}" stroke-linejoin="round"`,
            ) + text(words, x, y, line, `${attrs} fill="#a30019"`)
        )
    }
    const low = Math.max(bottom, ...labels.map(({ y }) => y + line * 0.4))
    const room = 3 * unit
    const failing = `<g fill="none" stroke="#111111" stroke-width="${0.3 * unit}">${boxes.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${0.5 * unit}"/>`).join('')}</g>`

    return {
        frame: [
            left - room,
            top - room,
            right - left + 2 * room,
            low - top + 2 * room,
        ],
        failing,
        parts: `${parts.map(shape).join('')}<g fill="none" stroke="#111111" stroke-width="${0.6 * unit}" stroke-linecap="round" stroke-linejoin="round">${off
            .filter(({ status }) => status === 'moved')
            .map(arrow)
            .join(
                '',
            )}</g>${labels.map(say).join('')}${off.length ? '' : failing}`,
    }
}

// What the second picture shows, in a sentence
export const summary = (parts) => {
    const off = differing(parts).length

    return off
        ? `${off} of ${parts.length} parts differ (pink), from the original (dashed)`
        : `All ${parts.length} parts match`
}

// Both pictures as one PNG, for the pull request
export function comparisonPng(mark) {
    const { frame, failing, parts } = draw(mark)
    const [x, y, width, height] = frame
    const wide = width > height * 1.3
    const side = 1400
    const tall = Math.round((side * height) / width)
    const head = 90
    const gap = 30
    const panel = (i, words, content) => {
        const [left, top] = wide
            ? [0, i * (tall + head + gap)]
            : [i * (side + gap), 0]

        return `${text(words, left + 20, top + 60, 34, 'font-weight="700" fill="#222222"')}<svg x="${left}" y="${top + head}" width="${side}" height="${tall}" viewBox="${frame.join(' ')}"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${PAPER}"/>${content}</svg>`
    }
    const color = (fill, words) => `<tspan fill="${fill}">${words}</tspan>`
    const total = wide
        ? [side, 2 * (tall + head) + gap]
        : [2 * side + gap, tall + head]

    return new Resvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total.join(' ')}">${panel(0, `${color(RED, 'Only the original')} · ${color(BLUE, 'Only the result')} · ${color(BOTH, 'Both')}`, overlay({ ...mark, original: mark.before }) + failing)}${panel(1, summary(mark.parts), parts)}</svg>`,
        { background: '#ffffff', font: { loadSystemFonts: true } },
    )
        .render()
        .asPng()
}
