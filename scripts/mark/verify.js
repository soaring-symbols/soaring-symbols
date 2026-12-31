// Compares a mark made by scripts/mark-from-svg.js with the SVG it came
// from, both in the same viewBox. Stricter than rendersAlike (lint/render.js),
// which allows for a file changed only a little: every pixel counts here, at
// a larger size, and only the antialiasing along an edge may differ.
import { render } from '../lint/render.js'
import { toFullHex } from '../lint/validators.js'

// A pixel is 1/64 of a unit in a logo's viewBox, 1/170 in an icon's
export const SIZE = 4096
// How many pixels wide the grid is that says where they differ, for the
// pictures: no more than SIZE, or it has gaps
export const GRID = 1600
// Largest channel difference (0-255) of the same color drawn twice
const SAME = 6
// Largest one a seam makes: two shapes that touch let a little of what is
// behind through, which goes once they are one path
const SEAM = 72
// The same between the black shapes of a mono's original, where a gap too
// thin to see adds to it
const MONO_SEAM = 128

// How far each pixel of `a` is outside the colors `b` has in the 3×3 pixels
// around it: 0 along an edge that moved by less than a pixel, and large where
// a shape is missing, filled in or in another color. Returns the distances,
// and the pixels that have one. Past the picture's edge is `outside`, the
// background's value: a mark fills its viewBox, so its own edges are there.
// Nearly every row of two like pictures is the same, so those are skipped
// whole. Both are `width` pixels a side.
function distances(a, b, width, outside) {
    const out = new Uint8Array(width * width)
    const found = []
    const row = width * 4
    for (let y = 0; y < width; y++) {
        const start = y * row
        if (a.compare(b, start, start + row, start, start + row) === 0) continue
        for (let x = 0; x < width; x++) {
            const at = start + x * 4
            let most = 0
            for (let c = 0; c < 3; c++) {
                const value = a[at + c]
                if (Math.abs(value - b[at + c]) <= SAME) continue
                const atEdge =
                    x === 0 || y === 0 || x === width - 1 || y === width - 1
                let low = atEdge ? outside : 255
                let high = atEdge ? outside : 0
                for (let j = Math.max(0, y - 1); j <= y + 1 && j < width; j++)
                    for (
                        let i = Math.max(0, x - 1);
                        i <= x + 1 && i < width;
                        i++
                    ) {
                        const near = b[j * row + i * 4 + c]
                        if (near < low) low = near
                        if (near > high) high = near
                    }
                most = Math.max(most, low - value, value - high)
            }
            if (most <= SAME) continue
            out[y * width + x] = most
            found.push(y * width + x)
        }
    }

    return { out, found }
}

// Compares two SVGs with the same viewBox (`size` units a side), over white
// and over black so a see-through part counts too. Returns { pass, pixels,
// box, differs }: how many pixels differ, where ([x, y, width, height], in
// viewBox units), and which, 1 in a GRID×GRID array. A `mono`, whose holes
// `before` paints white, compares over white only. `resolution` is how many
// pixels wide they are drawn.
export function comparePixels(
    before,
    after,
    size,
    { mono = false, resolution: width = SIZE } = {},
) {
    const backgrounds = mono ? ['#ffffff'] : ['#ffffff', '#000000']
    const seam = mono ? MONO_SEAM : SEAM
    const wrong = new Set()
    for (const background of backgrounds) {
        const pixels = [before, after].map(
            (svg) => render(svg, width, background).pixels,
        )
        for (const [one, other] of [pixels, pixels.toReversed()]) {
            const { out, found } = distances(
                one,
                other,
                width,
                background === '#ffffff' ? 255 : 0,
            )
            for (const i of found) {
                // Faint and thin is a seam; faint and wide, another color
                const x = i % width
                const y = (i - x) / width
                const wide = () =>
                    x > 0 &&
                    y > 0 &&
                    x < width - 1 &&
                    y < width - 1 &&
                    [-1, 0, 1].every((dy) =>
                        [-1, 0, 1].every((dx) => out[i + dy * width + dx]),
                    )
                if (out[i] > seam || wide()) wrong.add(i)
            }
        }
    }
    const differs = new Uint8Array(GRID * GRID)
    let [left, top, right, bottom] = [width, width, 0, 0]
    for (const i of wrong) {
        const x = i % width
        const y = (i - x) / width
        const [column, row] = [x, y].map((n) => Math.floor((n * GRID) / width))
        differs[row * GRID + column] = 1
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x + 1)
        bottom = Math.max(bottom, y + 1)
    }
    const unit = (n) => Number(((n / width) * size).toFixed(1))

    return {
        pass: wrong.size === 0,
        pixels: wrong.size,
        differs,
        box: wrong.size
            ? [unit(left), unit(top), unit(right - left), unit(bottom - top)]
            : null,
    }
}

// The colors an SVG draws with, gradient stops included
function colorsOf(svg) {
    const drawn = svg.replace(/<(clipPath|mask)\b[\s\S]*?<\/\1>/g, '')

    return new Set(
        [
            ...drawn.matchAll(
                /(?:fill|stroke|stop-color)="(#[0-9a-f]{3,6})"/gi,
            ),
        ].map(([, color]) => toFullHex(color)),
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
