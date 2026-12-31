// The page scripts/mark-from-svg.js writes to compare its result with the
// source by eye. The source is shown as the browser reads the file itself,
// not as resvg read it, so a file resvg gets wrong still shows here.
// Both are <img>s, in which an SVG runs no script and loads nothing.

const escape = (text) =>
    String(text).replace(
        /[&<>"]/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    )

const dataUri = (svg) =>
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

// An <img> only scales an SVG that has a viewBox
const scalable = (svg, [, , width, height]) =>
    /<svg\b[^>]*\bviewBox=/.test(svg)
        ? svg
        : svg.replace(/<svg\b/, `<svg viewBox="0 0 ${width} ${height}"`)

// `source` is the file's own content and `viewBox` its [x, y, width, height],
// `matrix` where the result has it, `checks` [{ label, pass, detail }] and
// `notes` lines of text. A mono also has its `silhouette`, the original in
// black as resvg reads it, for the difference.
export function reportPage({
    name,
    source,
    viewBox,
    matrix,
    result,
    size,
    checks,
    notes,
    silhouette,
}) {
    const [scale, , , , tx, ty] = matrix
    const [x, y, width, height] = viewBox
    const percent = (n) => `${((n / size) * 100).toFixed(4)}%`
    const before = `<img alt="Original" src="${dataUri(scalable(source, viewBox))}" style="left:${percent(x * scale + tx)};top:${percent(y * scale + ty)};width:${percent(width * scale)};height:${percent(height * scale)}">`
    const fill = (alt, svg) =>
        `<img alt="${alt}" src="${dataUri(svg)}" style="inset:0;width:100%;height:100%">`
    const after = fill('Result', result)
    // An <img> draws currentColor in black, which a dark page would hide
    const onDark = fill('Result', result.replace(/currentColor/g, '#ffffff'))
    const compared = silhouette ? fill('Original in black', silhouette) : before
    const panel = (title, content, kind = '') =>
        `<figure><div class="box ${kind}">${content}</div><figcaption>${title}</figcaption></figure>`

    return `<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(name)}: original and result</title>
<style>
body { font: 15px/1.5 system-ui, sans-serif; margin: 24px; color: #222; background: #f4f4f4 }
h1 { font-size: 20px }
main { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; max-width: 1400px }
figure { margin: 0 }
.box { position: relative; aspect-ratio: 1; overflow: hidden; background: #fff; outline: 1px solid #ccc }
.box.dark { background: #15181d }
.box.difference { background: #000; isolation: isolate; filter: brightness(4) }
.box img { position: absolute; max-width: none }
.difference .layer { position: absolute; inset: 0; background: #fff; overflow: hidden }
.difference .layer + .layer { mix-blend-mode: difference }
.slide .layer { position: absolute; inset: 0; background: #fff; overflow: hidden }
.slide .layer + .layer { clip-path: inset(0 0 0 var(--at, 50%)); border-left: 0 }
.slide::after { content: ''; position: absolute; top: 0; bottom: 0; left: var(--at, 50%); width: 1px; background: #e0004d }
input { width: 100% }
li.fail { color: #b00020; font-weight: 600 }
</style>
<h1>${escape(name)}</h1>
<ul>${checks.map(({ label, pass, detail }) => `<li class="${pass ? 'pass' : 'fail'}">${pass ? '✅' : '❌'} ${escape(label)}: ${escape(detail)}</li>`).join('')}${notes.map((note) => `<li>⚠️ ${escape(note)}</li>`).join('')}</ul>
<main>
${panel('Original', before)}
${panel('Result', after)}
${panel('Original on dark', before, 'dark')}
${panel('Result on dark', onDark, 'dark')}
<figure><div class="box slide" id="slide"><div class="layer">${before}</div><div class="layer">${after}</div></div><figcaption>Original on the left of the line, result on the right<input type="range" min="0" max="100" value="50" aria-label="Where the result starts" oninput="document.getElementById('slide').style.setProperty('--at', this.value + '%')"></figcaption></figure>
${panel('Difference: black where they match (thin lines along edges are antialiasing)', `<div class="layer">${compared}</div><div class="layer">${after}</div>`, 'difference')}
</main>
</html>
`
}
