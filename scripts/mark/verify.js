// Compares a mark made by scripts/mark-from-svg.js with the SVG it came
// from, both in the same viewBox. Stricter than rendersAlike (lint/render.js),
// which allows for a file changed only a little: every pixel counts here, at
// a larger size, and only the antialiasing along an edge may differ.
import { Resvg } from '@resvg/resvg-js'
import { toFullHex } from '../lint/validators.js'

const SIZE = 1024
const FONT = { loadSystemFonts: false }
// Largest channel difference (0-255) of the same color drawn twice
const SAME = 6
// Largest one a seam makes: two shapes that touch let a little of what is
// behind through, which goes once they are one path
const SEAM = 72
// The same between the black shapes of a mono's original, where a gap too
// thin to see adds to it
const MONO_SEAM = 128

const render = (svg, background, size = SIZE) =>
    new Resvg(svg, {
        background,
        font: FONT,
        fitTo: { mode: 'width', value: size },
    }).render()

// How far each pixel of `a` is outside the colors `b` has in the 3×3 pixels
// around it: 0 along an edge that moved by less than a pixel, and large where
// a shape is missing, filled in or in another color
function distances(a, b, width, height) {
    const out = new Uint8Array(width * height)
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4
            let most = 0
            for (let c = 0; c < 3; c++) {
                const value = a[at + c]
                if (Math.abs(value - b[at + c]) <= SAME) continue
                let low = 255
                let high = 0
                for (let j = Math.max(0, y - 1); j <= y + 1 && j < height; j++)
                    for (
                        let i = Math.max(0, x - 1);
                        i <= x + 1 && i < width;
                        i++
                    ) {
                        const near = b[(j * width + i) * 4 + c]
                        if (near < low) low = near
                        if (near > high) high = near
                    }
                most = Math.max(most, low - value, value - high)
            }
            out[y * width + x] = most > SAME ? most : 0
        }
    }

    return out
}

// Compares two SVGs with the same viewBox (`size` units a side), over white
// and over black so a see-through part counts too. Returns { pass, pixels,
// box }: how many pixels differ, and where ([x, y, width, height], in
// viewBox units). A `mono`, whose holes `before` paints white, compares over
// white only.
export function comparePixels(before, after, size, { mono = false } = {}) {
    const backgrounds = mono ? ['#ffffff'] : ['#ffffff', '#000000']
    const seam = mono ? MONO_SEAM : SEAM
    const wrong = new Uint8Array(SIZE * SIZE)
    for (const background of backgrounds) {
        const [a, b] = [before, after].map((svg) => render(svg, background))
        const { width, height } = a
        const pixels = [a.pixels, b.pixels]
        for (const [one, other] of [pixels, pixels.toReversed()]) {
            const off = distances(one, other, width, height)
            for (let i = 0; i < off.length; i++) {
                if (!off[i]) continue
                // Faint and thin is a seam; faint and wide, another color
                const x = i % width
                const y = (i - x) / width
                const wide = () =>
                    x > 0 &&
                    y > 0 &&
                    x < width - 1 &&
                    y < height - 1 &&
                    [-1, 0, 1].every((dy) =>
                        [-1, 0, 1].every((dx) => off[i + dy * width + dx]),
                    )
                if (off[i] > seam || wide()) wrong[i] = 1
            }
        }
    }
    let count = 0
    let [left, top, right, bottom] = [SIZE, SIZE, 0, 0]
    wrong.forEach((bad, i) => {
        if (!bad) return
        count++
        const x = i % SIZE
        const y = (i - x) / SIZE
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x + 1)
        bottom = Math.max(bottom, y + 1)
    })
    const unit = (n) => Number(((n / SIZE) * size).toFixed(1))

    return {
        pass: count === 0,
        pixels: count,
        box: count
            ? [unit(left), unit(top), unit(right - left), unit(bottom - top)]
            : null,
    }
}

// The colors an SVG draws with, gradient stops included
export function colorsOf(svg) {
    const drawn = svg.replace(/<(clipPath|mask)\b[\s\S]*?<\/\1>/g, '')

    return new Set(
        [
            ...drawn.matchAll(
                /(?:fill|stroke|stop-color)="(#[0-9a-f]{3,6})"/gi,
            ),
        ].map(([, color]) => toFullHex(color).toLowerCase()),
    )
}

// Colors only one of the two has. The original's may include one that is
// never seen (hidden by a clip), so `lost` is for a person to judge while
// `added` is always wrong.
export function compareColors(before, after) {
    const [was, now] = [before, after].map(colorsOf)

    return {
        lost: [...was].filter((color) => !now.has(color)),
        added: [...now].filter((color) => !was.has(color)),
    }
}

// The original, the result and what differs, side by side as a PNG
export function comparisonPng(before, after) {
    const width = 700
    const png = (svg) =>
        `data:image/png;base64,${render(svg, undefined, width).asPng().toString('base64')}`
    // Read once: resvg copies the whole image on every read of `pixels`
    const [a, b] = [before, after].map(
        (svg) => render(svg, '#ffffff', width).pixels,
    )
    // Differences as red squares: resvg has no difference blend
    const marks = []
    const step = 4
    for (let y = 0; y < width; y += step)
        for (let x = 0; x < width; x += step) {
            let most = 0
            for (let j = y; j < Math.min(y + step, width); j++)
                for (let i = x; i < Math.min(x + step, width); i++)
                    for (let c = 0; c < 3; c++) {
                        const at = (j * width + i) * 4 + c
                        most = Math.max(most, Math.abs(a[at] - b[at]))
                    }
            if (most > SEAM) marks.push(`M${x} ${y}h${step}v${step}h-${step}z`)
        }
    const panel = (i, content) =>
        `<g transform="translate(${i * (width + 20)} 0)"><path fill="#dddddd" d="M0 0h${width}v${width}H0z"/>${content}</g>`
    const image = (svg) =>
        `<image width="${width}" height="${width}" href="${png(svg)}"/>`
    const total = width * 3 + 40

    return render(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${width}">${panel(0, image(before))}${panel(1, image(after))}${panel(2, `<g opacity="0.3">${image(after)}</g><path fill="#ff0000" d="${marks.join('') || 'M0 0'}"/>`)}</svg>`,
        '#ffffff',
        total,
    ).asPng()
}
