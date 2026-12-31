// The pictures of the original and the result laid over each other, for
// scripts/mark-from-svg.js. "Overlay" is both in a color of their own, from
// the pixels themselves; "parts" says of each part whether and how it moved,
// from compareParts.
import { deflateSync } from 'zlib'
import { Resvg } from '@resvg/resvg-js'
import { render } from '../lint/render.js'
import { describePart } from './parts.js'
import { GRID } from './verify.js'

export const RED = '#ff4d5e'
export const BLUE = '#2f7bff'
export const BOTH = '#3f2b60'
const ORANGE = '#ffa000'
const PAPER = '#f3f3f3'
const FONT = "Arial, Helvetica, 'DejaVu Sans', sans-serif"

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1

    return n
})
const crc32 = (bytes) => {
    let crc = -1
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)

    return ~crc >>> 0
}

// RGB pixels, `width` a side, as a PNG: resvg only writes what it drew itself
// (zlib.crc32 needs a newer Node than this repository does)
function encodePng(rgb, width) {
    const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data])
        const out = Buffer.alloc(body.length + 8)
        out.writeUInt32BE(data.length)
        body.copy(out, 4)
        out.writeUInt32BE(crc32(body), body.length + 4)

        return out
    }
    const header = Buffer.alloc(13)
    header.writeUInt32BE(width)
    header.writeUInt32BE(width, 4)
    header.set([8, 2], 8) // 8 bits a channel, RGB
    const row = width * 3
    // Each row starts with its filter, 0 for none
    const rows = Buffer.alloc((row + 1) * width)
    for (let y = 0; y < width; y++)
        rows.set(rgb.subarray(y * row, (y + 1) * row), y * (row + 1) + 1)

    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', header),
        chunk('IDAT', deflateSync(rows)),
        chunk('IEND', Buffer.alloc(0)),
    ])
}

// Boxes around the pixels of `differs` (from comparePixels), [x, y, width,
// height] in viewBox units, those close to each other in one, so that a
// difference of a single pixel is still found
function boxesOf(differs, size) {
    const cell = 40
    const across = GRID / cell
    const cells = new Set()
    for (let i = 0; i < differs.length; i++)
        if (differs[i])
            cells.add(
                Math.floor(i / GRID / cell) * across +
                    Math.floor((i % GRID) / cell),
            )
    const boxes = []
    for (const start of cells) {
        cells.delete(start)
        const group = [start]
        // Grows while it is read, until no neighbor is left
        for (const at of group)
            for (const near of [...cells]) {
                const dx = Math.abs((near % across) - (at % across))
                const dy = Math.abs(
                    Math.floor(near / across) - Math.floor(at / across),
                )
                if (dx > 1 || dy > 1) continue
                cells.delete(near)
                group.push(near)
            }
        const xs = group.map((n) => n % across)
        const ys = group.map((n) => Math.floor(n / across))
        const [x, y] = [Math.min(...xs), Math.min(...ys)]
        boxes.push(
            [x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1].map(
                (n) => (n * size) / across,
            ),
        )
    }

    return boxes
}

const channels = (hex) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

// Both laid over each other as a PNG of the whole viewBox: red where only the
// original draws, blue where only the result does, dark where both do, and
// orange where they fail the check over another color
function overlay({ before, svg, differs, mono }) {
    // How much of each pixel is drawn: a mono's original has white holes
    const covers = (drawn) => {
        const { pixels } = render(drawn, GRID, mono ? '#ffffff' : undefined)

        return (i) => (mono ? 255 - pixels[i * 4] : pixels[i * 4 + 3]) / 255
    }
    const [was, now] = [before, svg].map(covers)
    const [paper, red, blue, both, orange] = [
        PAPER,
        RED,
        BLUE,
        BOTH,
        ORANGE,
    ].map(channels)
    const rgb = new Uint8Array(GRID * GRID * 3)
    for (let i = 0; i < GRID * GRID; i++) {
        const [a, b] = [was(i), now(i)]
        const shared = Math.min(a, b)
        const none = 1 - Math.max(a, b)
        const same = differs[i] && Math.abs(a - b) < 0.1 ? orange : both
        for (let c = 0; c < 3; c++)
            rgb[i * 3 + c] =
                none * paper[c] +
                (a - shared) * red[c] +
                (b - shared) * blue[c] +
                shared * same[c]
    }

    return encodePng(rgb, GRID)
}

export const pngUri = (png) =>
    `data:image/png;base64,${Buffer.from(png).toString('base64')}`

const text = (content, x, y, size, attrs) =>
    `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" ${attrs}>${content}</text>`

// How many parts get their words: more would cover the mark
const LABELS = 12

// What to draw of `mark` (from markFromSvg, with its `size`): { frame,
// boxes, parts }. `frame` is the [x, y, width, height] both pictures show,
// `boxes` markup around what fails the check, and `parts` the second picture,
// which has the boxes only when no part is off to explain them.
export function draw({ parts, differs, size }) {
    const failing = boxesOf(differs, size)
    const all = [
        ...parts.map(({ bounds: b }) => [b.x, b.y, b.right, b.bottom]),
        ...failing.map(([x, y, w, h]) => [x, y, x + w, y + h]),
    ]
    const [left, top] = [0, 1].map((i) => Math.min(...all.map((b) => b[i])))
    const [right, bottom] = [2, 3].map((i) => Math.max(...all.map((b) => b[i])))
    // A hundredth of the picture, whatever the viewBox
    const unit = Math.max(right - left, bottom - top) / 100
    const line = 2.1 * unit
    const off = parts.filter(({ status }) => status !== 'same')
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

        return `${now ? `<path fill="${status === 'recolored' ? ORANGE : '#ff8f9b'}" d="${now}"/>` : ''}${was ? `<path fill="none" stroke="#555555" stroke-width="${0.25 * unit}" stroke-dasharray="${unit}" d="${was}"/>` : ''}`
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

    const box = `<g fill="none" stroke="#111111" stroke-width="${0.3 * unit}">${failing.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${0.5 * unit}"/>`).join('')}</g>`

    return {
        frame: [
            left - room,
            top - room,
            right - left + 2 * room,
            low - top + 2 * room,
        ],
        boxes: box,
        parts: `${parts.map(shape).join('')}<g fill="none" stroke="#111111" stroke-width="${0.6 * unit}" stroke-linecap="round" stroke-linejoin="round">${off
            .filter(({ status }) => status === 'moved')
            .map(arrow)
            .join('')}</g>${labels.map(say).join('')}${off.length ? '' : box}`,
    }
}

// What the second picture shows, in a sentence
export const summary = (parts) => {
    const off = parts.filter(({ status }) => status !== 'same').length

    return off
        ? `${off} of ${parts.length} parts differ (pink), from the original (dashed)`
        : `All ${parts.length} parts match`
}

// Both pictures as one PNG, for the pull request
export function comparisonPng({ size, ...mark }) {
    const { frame, boxes, parts } = draw({ size, ...mark })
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
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total.join(' ')}">${panel(0, `${color(RED, 'Only the original')} · ${color(BLUE, 'Only the result')} · ${color(BOTH, 'Both')}`, `<image width="${size}" height="${size}" href="${pngUri(overlay(mark))}"/>${boxes}`)}${panel(1, summary(mark.parts), parts)}</svg>`,
        { background: '#ffffff', font: { loadSystemFonts: true } },
    )
        .render()
        .asPng()
}
