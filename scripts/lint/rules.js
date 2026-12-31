// The rules lint-svg.js runs, in order, and the browser check each one
// shares with runSvgValidations (svg-validator.js). scripts/test.js fails
// when a rule has no browser check or a browser check no rule, so a new
// rule must be listed here, in BROWSER_CHECKS too.

import {
    ruleTitle,
    ruleViewBox,
    ruleRequiredAttrs,
    ruleNoTransforms,
    ruleNoGradientTransforms,
    ruleOnePathPerColor,
    ruleNoNestedGroups,
    ruleAttributes,
} from './rule-structure.js'
import { ruleNoScripts } from './rule-security.js'
import {
    ruleNoDimensions,
    ruleNoEditorData,
    ruleNumberFormat,
    ruleDecimals,
    ruleNoProlog,
} from './rule-format.js'
import {
    ruleHexColors,
    ruleFillPlacement,
    ruleNoStrokes,
    ruleFillRules,
    ruleNoStyles,
    rulePathAttrOrder,
    ruleSvgAttrOrder,
} from './rule-styling.js'

// DOM rules run against the parsed SVG element (may mutate DOM to fix issues).
// Each rule: (ctx) => void, pushing strings to ctx.issues
export const DOM_RULES = [
    ruleTitle,
    ruleViewBox,
    ruleRequiredAttrs,
    ruleNoScripts,
    ruleNoStyles,
    ruleNoTransforms,
    ruleNoGradientTransforms,
    // Before flattening: a leftover id, class or stroke="none" on a group
    // would keep it from being flattened until --fix runs again
    ruleNoStrokes,
    ruleAttributes,
    // Flattening before merging, so paths from different groups can meet
    ruleNoNestedGroups,
    ruleOnePathPerColor,
    ruleHexColors,
    ruleFillPlacement,
    ruleFillRules,
    ruleNoDimensions,
    ruleNoEditorData,
    ruleNumberFormat,
    ruleDecimals,
]

// String rules run against the serialized SVG string (regex-based fixes).
// Each rule: (svgString, ctx) => { content, changed, message? }
export const STRING_RULES = [ruleNoProlog, rulePathAttrOrder, ruleSvgAttrOrder]

// Rule -> the labels of its browser checks, and `warning` for the rules that
// push to ctx.warnings (never fail --check)
export const BROWSER_CHECKS = new Map([
    [ruleTitle, { labels: ['Required attributes', 'Title first'] }],
    [ruleViewBox, { labels: ['Required attributes'] }],
    [ruleRequiredAttrs, { labels: ['Required attributes'] }],
    [ruleNoScripts, { labels: ['No embedded scripts'] }],
    [ruleNoStyles, { labels: ['No styles'] }],
    [ruleNoTransforms, { labels: ['No transforms'] }],
    [ruleNoGradientTransforms, { labels: ['No gradient transforms'] }],
    [ruleOnePathPerColor, { labels: ['One path per color'], warning: true }],
    [ruleNoNestedGroups, { labels: ['No nested groups'], warning: true }],
    [ruleHexColors, { labels: ['Hex colors'] }],
    [ruleFillPlacement, { labels: ['Fill placement'] }],
    [ruleNoStrokes, { labels: ['No strokes'] }],
    [ruleFillRules, { labels: ['Fill rules'] }],
    [ruleAttributes, { labels: ['Known attributes'] }],
    [ruleNoDimensions, { labels: ['No width or height'] }],
    [ruleNoEditorData, { labels: ['No editor data'] }],
    [ruleNumberFormat, { labels: ['Number format'] }],
    [ruleDecimals, { labels: ['Decimals'], warning: true }],
    [ruleNoProlog, { labels: ['Starts with <svg>'] }],
    [rulePathAttrOrder, { labels: ['Attribute order'] }],
    [ruleSvgAttrOrder, { labels: ['Attribute order'] }],
])
