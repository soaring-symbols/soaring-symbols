---
name: redraw-logo-svg
description: Experimental. Redraw a logo or an icon as a clean SVG from a raster image (PNG, JPEG, a screenshot), using the wordmark's real font when it can be named, with dark and one-color versions on request. Use when the user gives an image of a logo, or a link to one, and asks to redraw, trace, vectorize or convert it to SVG. Not for designing a new logo, and not when the owner publishes the mark as a vector.
---

# Redraw a logo as SVG

> [!WARNING]
> Experimental: made from a few airline logos so far. The result is a drawing for the user to review, not a finished mark. When a step here doesn't fit the logo at hand, say so.

This is a process, not a tool: it says what to find out, what the result has to be and what went wrong before. How to draw is up to you, for each logo.

Read the project's own instructions first (`AGENTS.md`, `CONTRIBUTING.md`): where they set a `viewBox`, a way to name or optimize files, or who may change an SVG, they win over this skill.

## Before drawing

- **Write only what was asked for,** and offer the rest (an icon, a dark or one-color version) rather than add it.
- **Look for a vector first:** the owner's website, brand guidelines or press kit, then Wikimedia Commons, with its license checked. The owner's PDFs often hold one too: look through its annual reports, front and back covers first, and older years as well. If there is one, tell the user instead of redrawing.
- **Check a vector against the image before using it,** part by part: it may be the old logo, or the same shapes in another weight. Parts can come from different files, each placed and scaled to fit the image. When the only vector of a part is bolder or thinner, keep its outlines, move them evenly until the weight fits, and say that this part is a guess.
- **Look for the largest image before drawing,** and ask the user whether they have a larger one or another layout (stacked, icon alone): one found later means fitting everything again. Look for the mark on both a light and a dark background too. An image on dark is the source of the dark version, not of the color one, which often has other colors. Never make up the colors of a version you have no source for.
- **Note the sources:** the links of the images you use, and the name of the font once you find it.

## Choose your tools

Look at the mark enlarged, part by part, then pick what suits it: circles and straight lines can be written by hand from measurements, text may come from its font, and curves need their points fitted to the image. Check what the machine and the project already have.

- **Prefer Python:** short scripts, written for the logo at hand, in a virtual environment. NumPy, SciPy, OpenCV, Pillow and fontTools cover measuring, fitting, fonts and comparing in one place. Use another tool where it does a step better or is already there, such as the project's own renderer.
- **Keep it out of the project:** the virtual environment, scripts, source image and previews stay in a temporary folder, never in the project's dependencies, and aren't committed.
- **Ask the user** before installing anything outside that folder (a system package, an app, a font), and when the choice is theirs: sources that disagree on a shape or a color, a detail too small to read, or which files they want. Offer the options with the one you'd take first. Decide the rest yourself.

| For | Python | Otherwise |
| :--- | :--- | :--- |
| Enlarging, measuring, comparing | Pillow, NumPy, OpenCV | ImageMagick |
| Fitting points to the image | SciPy (`least_squares`), or Gauss-Newton in NumPy | |
| Naming a font | fontTools and OpenCV, to compare letters with many fonts | WhatTheFont, WhatFontIs or Identifont (websites) |
| Text to outlines | fontTools | opentype.js, Inkscape's _Path → Object to Path_ |
| Joining and cutting shapes | skia-pathops | paper.js, Inkscape's _Path → Union_ and _Difference_ |
| A first draft of large, clean, flat artwork | potracer (one color), vtracer (several) | Inkscape's _Trace Bitmap_ |
| Rendering the SVG | resvg_py | `@resvg/resvg-js`, a browser |

Upload only a public image to a website, never one the user was given in private.

## Draw

- **Few points, where a designer would put them:** at the extremes of a curve and at corners, about one Bézier curve for each quarter turn. Be wary of automatic tracing: on a small image it makes stems wavy and corners round.
- **Keep what is regular regular:** upright stems, one baseline and serif height for all the letters, one shape for a letter that repeats, true circles, smooth joints. Hold these while fitting rather than correct them after.
- **Shapes that meet share their corner points,** and the lower one runs on a little under the upper. Fitted one by one and only set side by side, they end up with a gap or a step between them.
- **Bands of color that end in a tip end in the same point:** give them one shared corner, and let each curve narrow into it. Where the source ends a band along an edge instead, keep that.
- **What the lower shape has under the upper stays well inside it:** near the edge, a thin line of its color shows.
- **Measure colors on the largest flat areas.** JPEG shifts them, in thin strokes most. Codes from brand guidelines win.

### Text

Use the wordmark's font when you can name it exactly: its own outlines are cleaner than letters drawn again, which pick up extra points and uneven stems.

- **Find it:** compare the letters with the fonts on the machine and on Google Fonts, by script when there are many (the overlap of each letter at the same height), then look at specimens of the paid ones. The letters with the most character settle it: "g", "a", "e", "r", "k", "M".
- **Prove it:** set the name in the font, lay it over the image at the same size and compare every letter: shapes, weight, width. All the letters should fit at one size, on one baseline. Letters that only look alike are another font, or another cut of it. For a paid font, the seller's preview can set the name: compare every weight, as the closest one stands out clearly. This names the font; its outlines still need the font itself.
- **Set the spacing to the image's,** letter by letter: logos are often kerned by hand.
- **Altered letters:** keep the font's outlines for the rest and draw only what the owner changed.
- **Outlines only:** convert the text to paths, never `<text>` or an embedded font, and never add the font file to the project.
- **Getting the font:** use one that is installed or free to download. For a paid one, tell the user its name and ask whether they have it; never take it from an unofficial site.
- **No exact match:** draw the letters like any other shape rather than settle for a similar font, and tell the user which fonts came close and how the logo differs. The font can still guide small details, such as how its corners round.

A pixel comparison can favor letters traced from the image over the right font, as they copy its blur too. White on dark often looks thinner in a small image than it is: an even difference along every edge isn't a wrong font.

## The files

Unless the project says otherwise: the artwork fills the `viewBox` and is centered, one `<path>` per color, no `transform`, the owner's name as `<title>`. Draw every version from the same shapes, so they match.

- **Icon:** the mark alone, scaled up to fill its own `viewBox`.
- **Dark:** only where a source shows the owner's own colors on dark. An all-white version is the one-color file instead.
- **One color:** a single `currentColor` path, with shapes that touch joined into one outline. A detail that would vanish is cut through as a hole (an eye in a head); one on open background stays solid. Ask when it isn't clear.

When joining paths into one, keep the direction each runs in: a hole that runs the same way as the outline around it gets filled. Look at every hole again afterwards (the inside of an "a", an "o", an "R").

## Check

1. **Against the source:** put the drawing and the image side by side at the same size, and measure the difference rather than trust the eye. Take sizes from the curves themselves, not from their control points, which reach outside the shape and make a right one look too narrow or off center.
2. **Enlarged,** at least 20×, at every tip and wherever shapes meet, on light and on dark: gaps there don't show at normal size.
3. **Small:** the icon at 24 and 48 px. Say what gets lost, but keep the owner's shapes.
4. **With the project's own tools:** its SVG linter and optimizer, when it has them and lets you run them. Compare the shapes before and after optimizing: too few decimals move small details. If any moved, optimize again from the file before, with more decimals.

Then show the user the result and say what is a guess: details of a pixel or two in the source, measured colors, whether the text is its font or drawn.

## Commit

Only when the user asks, in the project's own format. Say in the message where the mark came from. When it is the owner's own vector, say so, never that it was redrawn, and name what you changed, e.g. "The icon and the wordmark are the airline's own shapes, from its 2024 annual report. The Arabic lettering is from the 2017 one, thinned evenly to match the current logo."

When the wordmark's font is known, name it and how the letters were made:

- **The font's own outlines:** its full name and maker, and what isn't from it, e.g. "The wordmark is set in Perpetua Regular (Monotype), converted to outlines. The head of the "g" is the airline's own drawing."
- **Drawn from the image:** the closest font and how the logo differs from it, e.g. "The wordmark is Handel Gothic, closest to Bitstream's cut, slanted and made bolder by the airline."

Say it's a match only when you compared the letters. Leave the font out when you couldn't name it.

## Example: Air Mekong

A crane and a serif wordmark, from a 500 px JPEG. One way that worked, not a recipe:

1. A Python virtual environment in a temporary folder, with NumPy, OpenCV and Pillow.
2. Pillow enlarged each part 8–10× (Lanczos), to read coordinates off it.
3. Each shape of the crane was written by hand as a path of a few lines and Bézier curves in those coordinates.
4. A short script (about 120 lines) moved the points by least squares (Gauss-Newton with damping): OpenCV drew the shape at 8× and shrank it to the image's size, and the script compared that with how much of each pixel the mark covers in the image. Coordinates written with the same number moved together, and a penalty kept smooth joints smooth.
5. The letters were first drawn the same way. Then a script compared them with every font on the machine and the serifs of Google Fonts: none fit. A specimen showed it was Perpetua, a paid font the user had. Its outlines, fitted at one size and baseline, replaced the letters, all but the head of the "g", which the airline had turned into a second crane.
6. A second script scaled the points to the `viewBox` and wrote every version from them.
7. `@resvg/resvg-js` rendered the files, and Pillow set them beside the source and enlarged the joints.

The user still found a gap and a step where the crane's beak and neck met its red head: the reason for the rule on shared corner points, and for checking joints enlarged.
