import {
    validateViewBox,
    validateNoTransforms,
    validateNoGradientTransforms,
    gradientWithoutTransform,
    validateNoNestedGroups,
    validateOnePathPerColor,
    validateAttributes,
} from './validators.js'
import { applyIfAlike, flattenGroups, mergePaths } from './fix-structure.js'
import { rendersAlike } from './render.js'

const SVG_NS = 'http://www.w3.org/2000/svg'

// RULE: <title> must exist, be the first child and match the airline name
// (an older mark in history/ may keep one of its former names).
// It is created in the SVG namespace: document.createElement() would give it
// no namespace, which serializes as <title xmlns="">.
export function ruleTitle({
    svgElement,
    document,
    airlineName,
    isCatalogName,
    formerNames = [],
    issues,
}) {
    let titleElement = svgElement.querySelector('title')
    if (titleElement && titleElement.namespaceURI !== SVG_NS) {
        issues.push('Accessibility: <title> must not set its own xmlns.')
        const replacement = document.createElementNS(SVG_NS, 'title')
        replacement.textContent = titleElement.textContent
        titleElement.replaceWith(replacement)
        titleElement = replacement
    }
    if (!titleElement) {
        issues.push('Accessibility: Missing <title> element.')
        titleElement = document.createElementNS(SVG_NS, 'title')
        titleElement.textContent = airlineName
        svgElement.prepend(titleElement)
    } else if (svgElement.firstElementChild !== titleElement) {
        issues.push(
            'Accessibility: <title> must be the first element inside <svg>.',
        )
        svgElement.prepend(titleElement)
    }

    // An older mark keeps the name it was used under, when that is one of
    // the airline's former names; anything else gets the current name
    const allowed = [airlineName, ...formerNames]
    if (isCatalogName && !allowed.includes(titleElement.textContent)) {
        const expected = allowed.map((name) => `"${name}"`).join(' or ')
        issues.push(
            `Accessibility: <title> should be ${expected}, not "${titleElement.textContent}".`,
        )
        titleElement.textContent = airlineName
    }
}

// RULE: viewBox must match expected size (64×64 for logos, 24×24 for icons/tails)
export function ruleViewBox({ svgElement, isIcon, issues }) {
    const { pass, expected } = validateViewBox(
        svgElement,
        isIcon ? 'icon' : 'logo',
    )
    if (!pass) {
        issues.push(`ViewBox: Should be "${expected}".`)
        svgElement.setAttribute('viewBox', expected)
    }
}

// RULE: role, viewBox, and xmlns must be present on the root <svg>, and
//       role must be "img", as the browser check requires. A missing role
//       (SVGOMG drops it) is added back, and any other one (a website's
//       role="presentation", which hides the mark from screen readers) is
//       made "img".
export function ruleRequiredAttrs({ svgElement, issues }) {
    for (const attr of ['role', 'viewBox', 'xmlns']) {
        if (!svgElement.hasAttribute(attr)) {
            issues.push(`Structure: Missing required attribute \`${attr}\`.`)
            if (attr === 'role') svgElement.setAttribute('role', 'img')
        }
    }
    const role = svgElement.getAttribute('role')
    if (role !== 'img') {
        issues.push(`Structure: role="${role}" should be role="img".`)
        svgElement.setAttribute('role', 'img')
    }
}

// RULE: No transform attributes allowed on any element
export function ruleNoTransforms({ svgElement, issues }) {
    const { pass, detail } = validateNoTransforms(svgElement)
    if (!pass) {
        issues.push(`Structure: Transform attributes found: ${detail}`)
    }
}

// RULE: No gradientTransform where the gradient's own coordinates can say the
// same: --fix writes them, when the result renders the same. A radial
// gradient squeezed into an ellipse needs its transform and passes.
export function ruleNoGradientTransforms({ svgElement, issues }) {
    const { pass, detail } = validateNoGradientTransforms(svgElement)
    if (pass) return
    const outcome = applyIfAlike(svgElement, (svg) => {
        for (const el of validateNoGradientTransforms(svg).found) {
            // Asked again: fixing one gradient may settle another
            const coords = gradientWithoutTransform(el)
            if (!coords) continue
            for (const [name, value] of Object.entries(coords))
                el.setAttribute(name, value)
            el.removeAttribute('gradientTransform')
        }
    })
    issues.push(
        `Structure: gradientTransform should be applied to the gradient's coordinates: ${detail}${outcome === 'fixed' ? '' : ' (--fix left it: the rendering changes)'}`,
    )
}

// RULE (warning): groups may share attributes such as fill or clip-path,
// but shouldn't be nested. --fix flattens them when the result renders the
// same (fix-structure.js), and leaves the warning otherwise.
export function ruleNoNestedGroups({ svgElement, issues, warnings }) {
    if (validateNoNestedGroups(svgElement).pass) return
    const outcome = applyIfAlike(svgElement, flattenGroups)
    if (outcome === 'fixed') issues.push('Structure: Nested groups flattened.')
    const { pass, detail } = validateNoNestedGroups(svgElement)
    if (!pass) {
        warnings.push(
            `Structure: Groups should not be nested, ${detail}${outcome === 'renders differently' ? ' (--fix left them: flattening changes the rendering)' : ''}.`,
        )
    }
}

// RULE (warning): each color should be drawn in one <path>, so a
// single-color SVG has one shape and a multi-color one a shape per color
// (where shapes of the same color are drawn one after another). Merging is
// experimental: only `--fix --merge-paths` joins neighbouring <path>s of the
// same color, in single- and multi-color SVGs alike, when the result renders
// the same (fix-structure.js), and the result still needs a look. Without
// the flag the warning says whether it would.
export function ruleOnePathPerColor({
    svgElement,
    mergePaths: merge,
    issues,
    warnings,
}) {
    let result = validateOnePathPerColor(svgElement)
    if (result.pass) return
    let outcome = applyIfAlike(svgElement, mergePaths, { apply: merge })
    if (merge && outcome === 'fixed') {
        const { count } = result
        result = validateOnePathPerColor(svgElement)
        issues.push(
            `Structure: Merged ${count} shapes into ${result.count} (experimental, check the result).`,
        )
        if (result.pass) return
        outcome = 'unchanged'
    }
    const hint = {
        fixed: ' (`--fix --merge-paths` can merge them, experimental: check the result)',
        'renders differently':
            ' (merging changes the rendering, e.g. a hole where shapes overlap)',
        unchanged: '',
    }[outcome]
    const { count, merges, colors } = result
    warnings.push(
        colors === 1
            ? `Structure: Single-color SVG should use one <path>, found ${count} shapes${hint}.`
            : `Structure: ${merges} shape${merges === 1 ? '' : 's'} share${merges === 1 ? 's' : ''} a color with the shape before; merge each run into one <path>${hint}.`,
    )
}

// RULE: only the elements and attributes a mark needs (validateAttributes).
//       Those that change nothing drawn are removed: editor and export
//       leftovers (data-*, baseProfile, xml:space, a class with no <style>,
//       an id nothing refers to, <desc>) and rendering hints; xlink:href
//       becomes href and xmlns:xlink goes. Any other attribute or element is
//       removed too when the SVG renders the same without it, one at a time;
//       one that changes the drawing stays, for the editor to decide.
export function ruleAttributes({ svgElement, issues }) {
    const { dead, deadElements, unknown, unknownElements } =
        validateAttributes(svgElement)
    const tag = (el) => `<${el.localName}>`
    for (const { el, name, value, rename } of dead) {
        if (rename) {
            issues.push(
                `Structure: ${name} on ${tag(el)} should be written ${rename}.`,
            )
            el.setAttribute(rename, value)
        } else {
            issues.push(
                `Structure: ${name}="${value}" on ${tag(el)} changes nothing and should be removed.`,
            )
        }
        el.removeAttribute(name)
    }
    for (const el of deadElements) {
        issues.push(`Structure: ${tag(el)} should be removed.`)
        el.remove()
    }
    // Applies `change` to the element's copy in a copy of the SVG, and to
    // the element itself when the copy renders the same
    const removeIfAlike = (el, change) => {
        const copy = svgElement.cloneNode(true)
        const index = [svgElement, ...svgElement.querySelectorAll('*')].indexOf(
            el,
        )
        change([copy, ...copy.querySelectorAll('*')][index])
        if (!rendersAlike(svgElement.outerHTML, copy.outerHTML)) return false
        change(el)

        return true
    }
    for (const { el, name, value } of unknown) {
        const removed = removeIfAlike(el, (target) =>
            target.removeAttribute(name),
        )
        issues.push(
            removed
                ? `Structure: Unexpected ${name}="${value}" on ${tag(el)} changes nothing and should be removed.`
                : `Structure: Unexpected ${name}="${value}" on ${tag(el)} changes the rendering, so --fix left it: redraw it without.`,
        )
    }
    for (const el of unknownElements) {
        const removed = removeIfAlike(el, (target) => target.remove())
        issues.push(
            removed
                ? `Structure: Unexpected element ${tag(el)} draws nothing and should be removed.`
                : `Structure: Unexpected element ${tag(el)} changes the rendering, so --fix left it: draw it as a <path>.`,
        )
    }
}
