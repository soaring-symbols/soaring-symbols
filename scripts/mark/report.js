// The page scripts/mark-from-svg.js writes to compare its result with the
// source by eye. The source is shown as the browser reads the file itself,
// not as resvg read it, so a file resvg gets wrong still shows here.
// Both are images, in which an SVG runs no script and loads nothing.

import { BLUE, BOTH, RED, draw, summary } from './picture.js'

const escape = (text) =>
    String(text).replace(
        /[&<>"]/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    )

const dataUri = (svg) =>
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

// An image only scales an SVG that has a viewBox
const scalable = (svg, [, , width, height]) =>
    /<svg\b[^>]*\bviewBox=/.test(svg)
        ? svg
        : svg.replace(/<svg\b/, `<svg viewBox="0 0 ${width} ${height}"`)

// `mark` is what markFromSvg returns, and `size` its viewBox. `source` is the
// file's own content, left out when the mark isn't all of it or has other
// colors: the original is then as resvg reads it.
export function reportPage({ name, source, size, ...mark }) {
    const { before, svg, viewBox, matrix, mono, checks, notes } = mark
    const { frame, boxes, parts } = draw({ size, ...mark })
    const [scale, , , , tx, ty] = matrix
    const [x, y, width, height] = viewBox
    const image = (uri, color, [left, top, w, h]) =>
        `<image href="${uri}" x="${left}" y="${top}" width="${w}" height="${h}" filter="url(#${color})"/>`
    const whole = [0, 0, size, size]
    const original = source
        ? image(dataUri(scalable(source, viewBox)), 'red', [
              x * scale + tx,
              y * scale + ty,
              width * scale,
              height * scale,
          ])
        : image(dataUri(before), 'red', whole)
    // Paints what is drawn in one color. A mono's original has white holes.
    const paint = (id, hex, holes) => {
        const [r, g, b] = [1, 3, 5].map(
            (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
        )

        return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${holes ? '-1 0 0 1 0' : '0 0 0 1 0'}"/></filter>`
    }
    const view = (content) =>
        `<svg class="view" viewBox="${frame.join(' ')}">${content}</svg>`

    return `<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(name)}: original and result</title>
<style>
body { font: 15px/1.5 system-ui, sans-serif; margin: 24px auto; padding: 0 20px; max-width: 1100px; color: #222 }
h1 { font-size: 20px; overflow-wrap: anywhere }
h2 { font-size: 17px; margin: 28px 0 8px }
.view { display: block; width: 100%; max-height: 80vh; background: #f3f3f3; border-radius: 8px; cursor: grab; touch-action: none }
.both { isolation: isolate }
.both image + image { mix-blend-mode: multiply }
nav { position: sticky; top: 0; z-index: 1; background: #fff; padding: 8px 0 }
button { font: inherit; margin-right: 4px }
ul { padding: 0; list-style: none; overflow-wrap: anywhere }
li.fail { color: #b00020; font-weight: 600 }
</style>
<h1>${escape(name)}</h1>
<ul>${checks.map(({ label, pass, detail }) => `<li${pass ? '' : ' class="fail"'}>${pass ? '✅' : '❌'} ${escape(label)}: ${escape(detail)}</li>`).join('')}${notes.map((note) => `<li>⚠️ ${escape(note)}</li>`).join('')}</ul>
<nav><button data-by="0.5">Zoom in</button><button data-by="2">Zoom out</button><button data-by="0">Whole mark</button> Drag to move, Ctrl or ⌘ and scroll to zoom: both pictures follow.</nav>
<h2>${escape(summary(mark.parts))}</h2>
${view(parts)}
<p>Green parts match. An arrow points where a part of the result has moved, and the words say how far, in units of the ${size}×${size} viewBox.</p>
<h2><span style="color:${RED}">Only the original</span> · <span style="color:${BLUE}">Only the result</span> · <span style="color:${BOTH}">Both</span></h2>
${view(`<defs>${paint('red', RED, mono)}${paint('blue', BLUE)}</defs><g class="both">${original}${image(dataUri(svg), 'blue', whole)}</g>${boxes}`)}
<p>A black box is around what fails the check.</p>
<script>
const views = [...document.querySelectorAll('.view')]
const frame = ${JSON.stringify(frame)}
let box
const show = (next) => {
  box = next
  for (const view of views) view.setAttribute('viewBox', box.join(' '))
}
// Keeps the point [x, y] where it is
const zoom = (by, x, y) => {
  const to = Math.min(Math.max((box[2] * by) / frame[2], 1e-5), 1.5) * frame[2] / box[2]
  show([x - (x - box[0]) * to, y - (y - box[1]) * to, box[2] * to, box[3] * to])
}
const at = (view, event) => new DOMPoint(event.clientX, event.clientY).matrixTransform(view.getScreenCTM().inverse())
for (const view of views) {
  let held
  view.addEventListener('wheel', (event) => {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    const { x, y } = at(view, event)
    zoom(Math.exp(event.deltaY * 0.01), x, y)
  }, { passive: false })
  view.addEventListener('pointerdown', (event) => {
    held = at(view, event)
    view.setPointerCapture(event.pointerId)
  })
  view.addEventListener('pointermove', (event) => {
    if (!held) return
    const { x, y } = at(view, event)
    show([box[0] + held.x - x, box[1] + held.y - y, box[2], box[3]])
  })
  for (const end of ['pointerup', 'pointercancel']) view.addEventListener(end, () => { held = null })
}
for (const button of document.querySelectorAll('[data-by]'))
  button.addEventListener('click', () => {
    const by = Number(button.dataset.by)
    if (by) zoom(by, box[0] + box[2] / 2, box[1] + box[3] / 2)
    else show(frame)
  })
show(frame)
</script>
</html>
`
}
