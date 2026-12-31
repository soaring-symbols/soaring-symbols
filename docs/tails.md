# Drawing a Tail

`tail.svg` is the airline's livery on the tail fin, seen from the aircraft's left side: the leading edge on the left, sweeping up and back to the right.

This page is the how-to; the rules every tail follows are summed up in "Drawing a Tail" in [`CONTRIBUTING.md`](../CONTRIBUTING.md#drawing-a-tail), and a tail design the airline flies beside its usual one goes in [Other Tails](../CONTRIBUTING.md#other-tails).

## Sources

- **Draw it by hand,** in a vector editor, over the source ([Figma](#in-figma) and [Inkscape](#in-inkscape) below): that is how a tail matches the airline, down to where the mark sits and how big it is. Don't send a tail a script or an AI tool made for you; they guess what only the source can tell. The script below is an example helper for one step of the hand drawing, never a way to make tails.
- **Only what the airline paints:** a tail shows the livery the airline flies today, as its brand guidelines or its aircraft show it: the colors, the marks, their size, place and angle, the stripes and lettering. Never a design of your own, such as the icon set on a plain fin when the airline's tail looks different; an airline whose tail you can't find a source for gets no tail yet.
- **Link the source** in the pull request: the brand guidelines' livery page, the fleet page on the airline's website, its own press or media images, or a recent photo of its aircraft (Wikimedia Commons, or a spotter site with the photo's link). The guidelines come first, but they seldom show the tail; then follow the fleet page, which shows the tails the airline flies today, drawn or photographed square to the side, often several aircraft at once, so it is the closest reference for where the mark sits and how big it is. Then the airline's other images, then a photo taken square to the aircraft's side: a photo shows one aircraft, which may wear a special livery, and one taken from below or at an angle stretches the fin and everything on it.
- **A likeness, not a measured drawing:** the shared fin is no aircraft's real fin, so a tail on it reproduces the livery rather than its exact measurements. What has to match the source: the colors, the marks themselves (the airline's own `icon.svg` or `logo.svg`, placed, not traced again), their angle, and where they sit and how big they are against the fin, such as low on the fin and close to the leading edge, about half its height. Exact positions and sizes may be a little off, from the fin's outline and the photo's angle. A better source that shows one is off is a fix like any other: a pull request linking it, released as a patch.

## The shared fin

Draw every tail on the shared fin in [`templates/tail-fin.svg`](../templates/tail-fin.svg), so tails line up in a grid whatever aircraft they came from. Its outline is the tail's outline, already filling the `viewBox`: paint it in the fin's color in the livery (often `branding.primary_color`) and put the livery on it.

## Placing the livery

### From a photo

Put the photo under the fin at about 40% opacity, scaled so its leading edge and top line up with the fin's, and place the marks over it (step by step in [Figma](#in-figma) and [Inkscape](#in-inkscape) below). Most airlines keep their mark upright on the tail; turn it only where the livery does. The photo is only a guide to trace: it never goes in the SVG.

### On a guide

Where the livery is a mark on a plain fin, place it by level and size on the guides in `templates/`, so such marks line up from tail to tail. The level sets the height the mark's middle sits at and the size how big it is. Then, unless the airline's guidelines clearly set the mark off center, move it sideways, keeping its size and height, until its nearest points are as far from both edges, measured square to each: the leading edge slopes more, so a mark centered between the edges across sits nearer it. Each level and size has a case number, in the tables under [By numbers](#by-numbers), to name it in a pull request or a review: 2a is high, circle, and for a height, give it too: 3c, 12.

The levels:

- **Low** (1), [`tail-fin-guide.svg`](../templates/tail-fin-guide.svg): the mark's middle on 12.6,15.7, the center of a circle 10.2 across and 0.5 off the fin's edges.
- **High** (2), [`tail-fin-guide-high.svg`](../templates/tail-fin-guide-high.svg): on 14.4,13, where many liveries put the mark, the center of a circle 9 across, as the fin is narrower there, and as far off the edges.
- **Frame** and **centroid** (3), [`tail-fin-guide-center.svg`](../templates/tail-fin-guide-center.svg): at the 24×24 frame's center height, 12, or the fin's center of area, 13.31, for a larger mark.
- **Root** (6 and 7), [`tail-fin-guide-root.svg`](../templates/tail-fin-guide-root.svg) and [`tail-fin-guide-root-large.svg`](../templates/tail-fin-guide-root-large.svg): the mark standing on the line 0.5 off the root, at 20.933, or as large as fits there.

The sizes:

- **Circle**, low and high: the mark's longer side as wide as the circle. Most marks leave the corners of their bounds empty and so stay inside it, 0.5 inside the fin.
- **Outer circle**, low and high: the circle around the same center that meets both edges (11.212 across low, 10.076 high), for a round mark that fills the fin's width.
- **Inside**, low and high, for a mark that fills its corners and so would run past the circle: keep its center and scale it down until all of it is inside (`--frame inside` measures this; by hand, for `r = W / H` and a circle D across, H = D / √(1 + r²) and W = r × H, as the blue square and dashed 4 : 3 rectangle show).
- **Height**, centroid and root, for a mark that keeps one height whatever its width, as AJet's and many Chinese airlines' do: scale it to the height and let its width follow its shape. Take the step nearest the height the source shows, from the [accepted sizes](#accepted-sizes), so tails line up with each other: `tail-fin-guide-center.svg` has dashed bands for 12 and 14 around the centroid level, and `tail-fin-guide-root-large.svg` lines for 12 and 16 above the root. Centroid takes up to 14, as 16 would run past the line 0.5 off the root; a mark the edges cut is cut to the fin.
- **The source's**, frame and centroid, for a larger mark whose size its own shape and the source decide: its longer side measured on the source, rounded to the nearest of the [accepted sizes](#accepted-sizes).
- **Largest**, root: the largest upright square that keeps 0.5 off the edges (7.832 a side; the rounded corner at the trailing edge holds it 0.728 off the root), or for a mark of another shape the largest rectangle of its shape, its bottom right corner on 16.018,20.774 and its top left one on the dashed green line, 0.5 off the leading edge (the green rectangle, twice as wide as high, is one). Both meet the edges, so they stay where they are.

Where the livery sets the mark against the fin's edges, a guide of its own sets its place instead of a level:

- **Large circle** (4), [`tail-fin-guide-large.svg`](../templates/tail-fin-guide-large.svg): 14 across, centered on 11.673,14.433 and meeting the root and trailing edge, for a large round mark the leading edge cuts.
- **Tilted** (5), [`tail-fin-guide-tilted.svg`](../templates/tail-fin-guide-tilted.svg): where the livery turns the mark with an edge, the largest square that keeps 0.5 off the edges while parallel to the leading edge (turned 43.36° clockwise, 8.738 a side) or to the trailing edge (22.71° clockwise, 8.594 a side), and, dashed, a large square 12 a side for each, 0.5 off the edge it follows and the root, for a mark the other edge cuts. A mark narrower than its square keeps to the edge it follows, and a round mark needs no turn.

Fit the mark's own shape to the guide, not its `viewBox`, and delete the guide before exporting. The guide is a starting point: where the source shows the mark bigger, higher, turned or running off the fin, follow the source. Keep to the guide's size and its 0.5 off the edges when the source only differs from it a little: each aircraft's fin has other proportions than the shared one, and a fleet picture or a photo is a pixel or two off at the size of a mark, so it shows where the mark sits and roughly how big it is, not a size or a margin finer than the guide's. The 0.5 holds even where the airline sets its mark a little higher, lower or further from the edges, so tails line up with each other; only where the guide's mark would look too small or sit too far from where the source shows it, consider 1 off the edges instead (for a circle, the outer circle's size less 2: 9.212 low, 8.076 high), and say so in the pull request.

![The shared fin with each guide: the low and high levels' circles, outer circles meeting the edges, and the squares and rectangles inside them; the frame and centroid levels with bands for a mark's height; the root level's line, the fin's center line, the largest square and rectangle, and lines for a large mark's height; and the large circle and tilted squares, whose place the edges set](tail-guides.svg)

### Accepted sizes

Every size comes from this list, so marks of the same kind are the same size from tail to tail. Which step a mark takes depends on the airline's tails, in its guidelines where they show them, else on its fleet page, else in photos: take the one that looks most like them on the shared fin and fits it best, usually the nearer step to the size they show. A mark the fin cuts is measured whole, before the cut, as Cathay Pacific's 16.

| Case | Sizes | Measured on |
| :--- | :--- | :--- |
| 1a, 1b | 10.2; outer circle 11.212 | The longer side |
| 1c | At most a square 7.212 | All of the shape inside the circle 10.2 |
| 2a, 2b | 9; outer circle 10.076 | The longer side |
| 2c | At most a square 6.364 | All of the shape inside the circle 9 |
| 3a, 3b | 12, 14, 16, 18 or 20 | The longer side |
| 3c | 9, 12 or 14 | The height |
| 7 | 9, 12, 14 or 16 | The height |
| 4, 5, 6 | The guide's: 14; 8.738, 8.594 or 12; 7.832 or the rectangle's formula | The guide |

### By numbers

To place a mark by numbers instead (Figma's X, Y, W and H, or Inkscape's, in the 24×24 frame):

- **Size:** `W = s` and `H = s × h / w` for a mark `w` wide and `h` high, with `s` its longer side (swap them for a tall mark); for a height, `H` is the height and `W = H × w / h`; inside the circle, `H = D / √(1 + r²)` and `W = r × H` at most, with `r = w / h` and `D` the circle's diameter.
- **Y:** `Y = cy − H / 2`, with `cy` the level's height, or `Y = 20.933 − H` on the root.
- **X:** except in 4, 5 and 6, whose edges set it, start on the fin's center line, the points as far from both edges as can be, which runs through both circles' centers: `X = cx − W / 2` with `cx = 22.841 − 0.65 × cy`. Then move the mark until its nearest points are as far from both edges: at height `y` the leading edge is at `x = 19.72 − 0.945 × y` and the trailing edge at `x = 25.302 − 0.419 × y`, and a gap measured across shrinks to 0.727 of itself square to the leading edge and 0.922 to the trailing one.

| Case | Level, size | Guide | Size | Y | Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1a | Low, circle | `tail-fin-guide.svg` | 10.2 | 15.7 − H / 2 | Aer Lingus, Aeroméxico |
| 1b | Low, outer circle | `tail-fin-guide.svg` | 11.212 | 15.7 − H / 2 | — |
| 1c | Low, inside | `tail-fin-guide.svg` | At most a square 7.212 | 15.7 − H / 2 | — |
| 2a | High, circle | `tail-fin-guide-high.svg` | 9 | 13 − H / 2 | Lufthansa, Japan Airlines, Air Algérie |
| 2b | High, outer circle | `tail-fin-guide-high.svg` | 10.076 | 13 − H / 2 | — |
| 2c | High, inside | `tail-fin-guide-high.svg` | At most a square 6.364 | 13 − H / 2 | Jin Air |
| 3a | Frame, the source's | `tail-fin-guide-center.svg` | 12 to 20, the longer side | 12 − H / 2 | EVA Air, 12; Cathay Pacific, 16 |
| 3b | Centroid, the source's | `tail-fin-guide-center.svg` | 12 to 20, the longer side | 13.31 − H / 2 | Aegean Airlines and Ethiopian Airlines, 20 |
| 3c | Centroid, height | `tail-fin-guide-center.svg` | H = 9, 12 or 14 | 13.31 − H / 2 (7.31 for 12) | Air New Zealand and Royal Air Maroc, 12; Thai Airways, 9 |
| 6a | Root, largest square | `tail-fin-guide-root.svg` | 7.832, at X 8.247 | 12.873 | — |
| 6b | Root, largest rectangle | `tail-fin-guide-root.svg` | For `r = W / H`, H = 15.233 / (r + 0.945), W = r × H (2 : 1 gives 10.347 × 5.173), at X 16.018 − W | 20.774 − H | airBaltic |
| 7 | Root, height | `tail-fin-guide-root-large.svg` | H = 9, 12, 14 or 16 | 20.933 − H (8.933 for 12) | AJet and Singapore Airlines, 12 |

The guides whose edges set the place, for a mark as wide as it is high:

| Case | Guide | File | Center | Size | X, Y | Example |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 4 | Large circle | `tail-fin-guide-large.svg` | 11.673, 14.433 | 14 | 4.673, 7.433 | Turkish Airlines |
| 5a | Leading | `tail-fin-guide-tilted.svg` | 12.482, 14.753 | 8.738 | 8.113, 10.384, then turned 43.36° clockwise | — |
| 5b | Trailing | `tail-fin-guide-tilted.svg` | 13.754, 15.106 | 8.594 | 9.457, 10.809, then turned 22.71° clockwise | — |
| 5c | Leading, large | `tail-fin-guide-tilted.svg` | 16.899, 12.451 | 12 | 10.899, 6.451, then turned 43.36° clockwise | — |
| 5d | Trailing, large | `tail-fin-guide-tilted.svg` | 12.936, 12.709 | 12 | 6.936, 6.709, then turned 22.71° clockwise | Bangkok Airways |

For 5a to 5d, place the mark upright at X, Y first, then turn it around its center: Figma and Inkscape count a turn counterclockwise, so type −43.36 or −22.71 in the rotation field.

An icon whose shape fills its `viewBox`, as icons here do, takes the same numbers for the `viewBox` itself; `tail-from-icon.js` fits the shape's own bounds either way.

### A mark that is a tail itself

A mark that is a tail itself, such as an icon drawn as the airline's fin, or a source tail whose outline differs from the shared fin, doesn't fit the guides. Icelandair's, Atlas Air's, ITA Airways' and KM Malta Airlines' tails were set this way, from the airlines' own tails. Scale it, keeping its proportions, until its fin is as tall as the shared fin, so the livery keeps its size and place against the fin's height, then set it on the shared fin and cut it to the outline:

- Its top and root on the shared fin's: `Y = 2.567` and `H = 18.866` (the shared fin's height, from y 2.567 to 21.433), so `W = 18.866 × w / h` for a fin `w` wide and `h` high.
- Sideways, the emblem as far between the leading and trailing edges as on the source. At height `y`, the shared fin's leading edge is at `x = 19.72 − 0.945 × y` and its width is `5.57 + 0.526 × y`, so a point a fraction `f` of the way across goes to `x = 19.72 − 0.945 × y + f × (5.57 + 0.526 × y)`: the middle (`f = 0.5`) is 14.3 at y 12 and 13 at y 14.

## Cutting to the fin

Whatever runs past the fin is cut off with a boolean intersection (Figma: Boolean → Intersect, then Flatten; Illustrator: Pathfinder → Intersect; Inkscape: Path → Intersection); outline strokes first. Don't leave a `<clipPath>` or `<mask>` in the file: the browser measures the artwork without the clip, so the geometry checks see it overflowing; a `-mono.svg` is one path; and design tools import clips differently. Shapes on the fin's color stay drawn over it ("Overlapping Colors" in [SVG Specifications](../CONTRIBUTING.md#2-svg-specifications)).

## In Figma

1. **A 24×24 frame:** draw a frame (`F`), set W and H to 24 in the right panel, turn **Clip content** off and remove its fill, so the export has no `<clipPath>` and no background square.
2. **The photo at the bottom:** drag the tail photo into the frame, set its opacity to 40% and lock it (`Shift`+`Cmd`+`L`).
3. **The fin above it:** drag `templates/tail-fin.svg` into the frame at X 0, Y 0 and paint it in the fin's color. Lower its opacity for a moment, unlock the photo and scale it (hold `Shift`) until its leading edge and top meet the fin's outline, then lock it again and put the fin back to 100%.
4. **The livery on top:** drag in `icon.svg` or `logo.svg`, ungroup it (`Shift`+`Cmd`+`G`), and move, scale (hold `Shift`) and turn it to cover the mark in the photo; for a mark on a plain fin, drag `templates/tail-fin-guide.svg` (or `tail-fin-guide-high.svg`, `tail-fin-guide-center.svg`, `tail-fin-guide-large.svg`, `tail-fin-guide-tilted.svg`, `tail-fin-guide-root.svg`, `tail-fin-guide-root-large.svg`) in at X 0, Y 0 and place the mark on its level first ([By numbers](#by-numbers)); switch the photo on and off to compare. Trace stripes and lettering with the pen (`P`).
5. **Cut to the fin:** for each shape that runs past the fin, duplicate the fin (`Cmd`+`D`), select the copy and the shape, choose **Intersect selection** in the toolbar's boolean menu, then **Flatten** (`Cmd`+`E`); check the result kept the shape's color, and set it if not.
6. **Export:** delete the photo, select the frame and export it as SVG from the Export section of the right panel, into `airlines/<slug>/tail.svg`.

## In Inkscape

1. **Start from the template:** open `templates/tail-fin.svg` (File → Open): it is already 24×24. Paint the fin in its color (Fill and Stroke, `Shift`+`Ctrl`+`F`).
2. **The photo at the bottom:** File → Import the tail photo, lower it to the bottom (`End`), set its opacity to 40% in Fill and Stroke, and scale it (hold `Ctrl` to keep its proportions) until its leading edge and top meet the fin's outline. Lock it in the Objects panel (Object → Layers and Objects).
3. **The livery on top:** File → Import `icon.svg` or `logo.svg`, ungroup it (`Shift`+`Ctrl`+`G`), and move, scale and turn it (click it again for the rotate handles) to cover the mark in the photo; for a mark on a plain fin, import `templates/tail-fin-guide.svg` (or `tail-fin-guide-high.svg`, `tail-fin-guide-center.svg`, `tail-fin-guide-large.svg`, `tail-fin-guide-tilted.svg`, `tail-fin-guide-root.svg`, `tail-fin-guide-root-large.svg`) at 0,0 and place the mark on its level first ([By numbers](#by-numbers)). Trace stripes and lettering with the Bézier tool (`B`).
4. **Cut to the fin:** for each shape that runs past the fin, duplicate the fin (`Ctrl`+`D`), raise the copy to the top (`Home`), select it with the shape and choose Path → Intersection (`Ctrl`+`*`); check the result kept the shape's color. Intersection takes the common area of everything selected, so cut one shape at a time.
5. **Save:** delete the photo and save as Plain SVG (File → Save a Copy) into `airlines/<slug>/tail.svg`.

## The example script (experimental)

Draw a tail by hand: in Figma, Inkscape or another vector editor, over the source, as the sections above explain. `scripts/tail-from-icon.js` is an experiment, not the way tails are made here, and neither is an AI tool drawing one on its own: both only guess what the source shows. The script can save some steps for a tail that really is the airline's icon or logo on a plain fin (Lufthansa's white crane on dark blue), placing and cutting the mark with its curves kept, but what it writes is a draft: the colors, place, size and angle still come from the source, and the draft is checked against it and finished in the editor like any tail drawn by hand. Its output also isn't optimized yet, so run `npm run optimize` and `node scripts/lint-svg.js --fix` on it before anything else.

It puts the mark on the fin, paints the fin in `branding.primary_color` (or `--fin-color`) and writes `airlines/<slug>/tail.svg` (or `--out`). By default it puts the mark's own shape (the bounds of its shapes, after `--skip`; `--fit viewbox` for its whole `viewBox`) at the low level, fitted to the circle, and moves it sideways until it is as far from both edges, as the sections above do by hand: `--level high`, `frame` (with `--size`, the source's), `centroid` or `root` for another level; `--frame outer` for the outer circle, `--frame inside` for all of the mark's shape inside the circle, `--frame height` for a mark of one height (`--height`, else 12; centroid and root only), and `--frame square` for the largest square by the root; or `--guide large`, `leading`, `trailing`, `leading-large` or `trailing-large` for a guide whose edges set the place, where a mark narrower than a tilted square keeps to the edge it follows, 0.5 off it (`--align center` keeps it in the middle, or name the sides: `left`, `right`, `top`, `bottom`). Place it elsewhere with `--at x,y` (the center of the mark, in the fin's 24×24 units, not moved sideways), `--size` (the mark's larger side, in the same units) and `--rotate` (degrees, clockwise); `--color #ffffff` paints a mark in one color, such as white on a fin of its own color, and `--skip` leaves out some of its shapes, such as a ring around it. It needs `paper` (`npm i -D paper`), stops on a mark with a gradient, clip, mask, stroke or transparency, and prints the command it ran, for the pull request. Its defaults (the low level's circle, no turn) are a starting point, never an answer.

```bash
# 2a, high, circle: the crane, in white
node scripts/tail-from-icon.js lufthansa --level high --color '#ffffff'
# 2c, high, inside: a mark that fills its corners, all of it inside the circle
node scripts/tail-from-icon.js <slug> --level high --frame inside
# 3c, 12: centroid, a large mark of one height
node scripts/tail-from-icon.js <slug> --level centroid
# 7, 16: root, without its first shape (a ring around it)
node scripts/tail-from-icon.js <slug> --level root --height 16 --skip 1
# 5d, a mark leaning with the trailing edge, large and kept to that edge
node scripts/tail-from-icon.js <slug> --guide trailing-large
# or where the source puts it: --at, --size and --rotate measured on it
node scripts/tail-from-icon.js lufthansa --at 14,12 --size 10 --color '#ffffff'
# a draft to look at first, written outside the airline's folder
node scripts/tail-from-icon.js <slug> --guide leading --out /tmp/tail-draft.svg
```

## Finishing

Figma and Inkscape, like the example script, leave editor data and long decimals behind: `npm run optimize` and `node scripts/lint-svg.js --fix` clear them and add what the file needs (`role="img"`, the `<title>`).
