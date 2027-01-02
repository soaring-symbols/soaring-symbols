// The two pictures of the original and the result, for the page and the PNG
// of scripts/mark-from-svg.js: `overlay` lays them over each other, each in a
// color of its own, and `draw` shows how each part differs (parts.js).
import { Resvg } from '@resvg/resvg-js'
import { describePart, differing } from './parts.js'

export const RED = '#ff4d5e'
export const BLUE = '#2f7bff'
// The two multiplied, as `overlay` draws them
export const BOTH = '#2f255e'
export const PAPER = '#f3f3f3'
const FONT = "Arial, Helvetica, 'DejaVu Sans', sans-serif"

const dataUri = (svg) =>
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

// Both laid over each other, as markup for a `size`-unit viewBox: `original`
// (an SVG) in red and `svg` in blue, dark where both draw. `place` is the
// [x, y, width, height] the original's own viewBox takes up there.
export function overlay({ original, place, svg, size, mono }) {
    const whole = [0, 0, size, size]
    // Paints all an image draws in one color. A mono's original has white
    // holes.
    const paint = (id, hex, holes) => {
        const [r, g, b] = [1, 3, 5].map(
            (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
        )

        return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${holes ? '-1 0 0 1 0' : '0 0 0 1 0'}"/></filter>`
    }
    const image = (drawn, color, [x, y, width, height]) =>
        `<image href="${dataUri(drawn)}" x="${x}" y="${y}" width="${width}" height="${height}" filter="url(#${color})"/>`

    return `<defs>${paint('red', RED, mono)}${paint('blue', BLUE)}</defs><g style="isolation:isolate">${image(original, 'red', place ?? whole)}<g style="mix-blend-mode:multiply">${image(svg, 'blue', whole)}</g></g>`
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
