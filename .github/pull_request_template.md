<!--
Adding or updating airlines: fill in the Sources table, one row per airline
(or per file, when its files came from different places).
Anything else (tooling, docs, data fixes): delete the Sources and Comparison sections and describe the change.
-->
<!-- markdownlint-disable-file first-line-heading -->

## Summary

Adds **Airline Name** (IATA `XX`, ICAO `XXX`, Country).

## Sources

| Airline | Files | Source | Changes |
| --- | --- | --- | --- |
| Airline Name | `logo.svg`, `icon.svg` | [airline.com: logo.svg](https://www.airline.com/assets/logo.svg) | None |

<!--
Source: the airline's own SVG, brand guideline or press kit first; Wikimedia Commons
or Wikipedia only when the airline publishes no SVG; never a third-party logo site.
Give the source file's license. CC BY: credit it in the airline's `attribution`.
CC BY-SA, GFDL, NC or ND: not accepted; draw it again from the airline's own source,
or say here that there is none.
Changes: anything you did beyond optimizing, e.g. recolored to the website's #cc0100,
icon cropped from the logo, tagline dropped, vectorized by hand from a PNG.
Name an experimental script you used, e.g. "made with mark-from-svg --only=5" or
"drafted with tail-from-icon.js" and its "Made with" command.
Older marks (history/<year>/): list them as `history/1984/logo.svg`, and link a source
for the year the mark was introduced too.
-->

## Comparison

<!--
For each mark or tail: the source beside your SVG, and the two laid over each other
(docs/mark-from-svg.md, "Comparing with the original"). mark-from-svg prints a PNG
you can use. Drag the images in here, don't commit them. Name any difference.
-->

## Checklist

- [ ] Every SVG is optimized with `npm run optimize` (not SVGO's defaults) and has `role="img"`, `xmlns` and a first-child `<title>`.
- [ ] Ran `node scripts/lint-svg.js --fix` and `npm run generate`, and committed what they changed.
- [ ] `npm test` passes.
