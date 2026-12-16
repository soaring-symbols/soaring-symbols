# Drawing a Tail

`tail.svg` is the airline's livery on the tail fin, seen from the aircraft's left side: the leading edge on the left, sweeping up and back to the right.

This page is the how-to; the rules every tail follows are summed up in "Drawing a Tail" in [`CONTRIBUTING.md`](../CONTRIBUTING.md#drawing-a-tail), and a tail design the airline flies beside its usual one goes in [Other Tails](../CONTRIBUTING.md#other-tails).

## Sources

- **Draw it by hand,** in a vector editor, over the source ([Figma](#in-figma) and [Inkscape](#in-inkscape) below): that is how a tail matches the airline, down to where the mark sits and how big it is. Don't send a tail a script or an AI tool made for you; they guess what only the source can tell. The script below is an example helper for one step of the hand drawing, never a way to make tails.
- **Only what the airline paints:** a tail shows the livery the airline flies today, as its brand guidelines or its aircraft show it: the colors, the marks, their size, place and angle, the stripes and lettering. Never a design of your own, such as the icon set on a plain fin when the airline's tail looks different; an airline whose tail you can't find a source for gets no tail yet.
- **Link the source** in the pull request: the brand guidelines' livery page, the airline's own press or media images, or a recent photo of its aircraft (Wikimedia Commons, or a spotter site with the photo's link). Prefer the guidelines and the airline's own images, then a photo taken square to the aircraft's side: a photo shows one aircraft, which may wear a special livery, and one taken from below or at an angle stretches the fin and everything on it.
- **A likeness, not a measured drawing:** the shared fin is no aircraft's real fin, so a tail on it reproduces the livery rather than its exact measurements. What has to match the source: the colors, the marks themselves (the airline's own `icon.svg` or `logo.svg`, placed, not traced again), their angle, and where they sit and how big they are against the fin, such as low on the fin and close to the leading edge, about half its height. Exact positions and sizes may be a little off, from the fin's outline and the photo's angle. A better source that shows one is off is a fix like any other: a pull request linking it, released as a patch.

## The shared fin

Draw every tail on the shared fin in [`templates/tail-fin.svg`](../templates/tail-fin.svg), so tails line up in a grid whatever aircraft they came from. Its outline is the tail's outline, already filling the `viewBox`: paint it in the fin's color in the livery (often `branding.primary_color`) and put the livery on it. Tails drawn before the template keep their own fin until they are redrawn.

## Placing the livery

### From a photo

Put the photo under the fin at about 40% opacity, scaled so its leading edge and top line up with the fin's, and place the marks over it (step by step in [Figma](#in-figma) and [Inkscape](#in-inkscape) below). Most airlines keep their mark upright on the tail; turn it only where the livery does. The photo is only a guide to trace: it never goes in the SVG.

### On a guide

Where the livery is a mark on a plain fin, fit the mark to a guide: [`templates/tail-fin-guide.svg`](../templates/tail-fin-guide.svg) lays over the fin a circle 10.2 across, centered on 12.6,15.7 and 0.5 off the fin's edges, so such marks line up from tail to tail. Fit a mark to the circle, its longer side as wide as the circle: most marks, round or not, leave the corners of their bounds empty and so stay inside the circle, and with it 0.5 inside the fin. A mark that fills its bounds nearly to the corners would run past the circle that way, more so the wider it is: keep it centered on the same point and scale it down until all of its shape is inside the circle, its farthest point on it (`--frame inside` measures this). By hand, a mark that fills its corners outright has them on the circle: for `r = W / H` and a circle D across, H = D / √(1 + r²) and W = r × H. The blue square on each guide is one for a square mark, such as a square badge, and the dashed blue rectangle one for a mark 4 : 3; where the source shows the edges cutting such a mark's corners instead, follow the source. Inside the circle, a wide mark can sit nearer one edge than the other, as the leading edge slopes more than the trailing one: to balance it instead, keep it on the level line through the guide's center, move it sideways and scale it until it is 0.5 off both edges, on the dashed green lines, and no larger than the circle (`--frame balanced` measures this). Where the livery puts the mark higher up, as many do, [`templates/tail-fin-guide-high.svg`](../templates/tail-fin-guide-high.svg) has a smaller one, as the fin is narrower there, 9 across, centered on 14.4,13 and as far off the edges. Each also has an outer circle, in orange, around the same center and meeting the fin's edges (11.212 across low, 10.076 high), for a round mark that fills the fin's width. For a mark that keeps one height whatever its width, as AJet's and many Chinese airlines' do, both guides' dashed lines touch their circle's top and bottom (10.6 and 20.8 low, 8.5 and 17.5 high): scale the mark to fit between them, center it on the circle's center, and let its width follow its shape. [`templates/tail-fin-guide-center.svg`](../templates/tail-fin-guide-center.svg) marks only two centers, for a mark whose size its own shape decides: the 24×24 frame's, 12,12, and the fin's center of area, 13.44,13.31. Put the mark's center on one, at the size the source shows, and cut what runs past the fin. For a large mark of one height, two bands around the fin's center of area set the height, 12 or 14: they set only the mark's size, and whether the edges cut it depends on its shape and the source. For a large round mark that the leading edge cuts, [`templates/tail-fin-guide-large.svg`](../templates/tail-fin-guide-large.svg) has a circle 14 across, centered on 11.673,14.433 and meeting the fin's root and trailing edge: fit the mark to it and cut what runs past the leading edge. Where the livery turns the mark with an edge of the fin, [`templates/tail-fin-guide-tilted.svg`](../templates/tail-fin-guide-tilted.svg) has the largest square that keeps 0.5 off the edges while parallel to the leading edge (turned 43.36° clockwise, 8.738 a side) or to the trailing edge (22.71° clockwise, 8.594 a side), and, dashed, a large square 12 a side for each, 0.5 off the edge it follows and the root, for a mark the other edge cuts; a round mark needs no turn. Where it sets the mark low, by the root, [`templates/tail-fin-guide-root.svg`](../templates/tail-fin-guide-root.svg) has the largest upright square that keeps 0.5 off the edges (7.832 a side; the rounded corner at the trailing edge holds it 0.728 off the root), and for a smaller mark a line 0.5 off the root to stand it on and the fin's middle line, x = 22.51 − 0.682y, to center it on. For a mark of another shape by the root, the largest rectangle of the mark's own shape that keeps 0.5 off the edges has its bottom right corner on 16.018,20.774 and its top left one on the dashed green line, 0.5 off the leading edge (the green rectangle, twice as wide as high, is one). For a large mark by the root that the edges cut, [`templates/tail-fin-guide-root-large.svg`](../templates/tail-fin-guide-root-large.svg) has two squares 0.5 off the root: one 12 a side and 0.5 off the trailing edge, for a mark the leading edge cuts, and one 16 a side, centered on the middle line, for a mark both edges cut. The cases are numbered in the table under [By numbers](#by-numbers). Fit the mark's own shape to the guide, not its `viewBox`, and delete the guide before exporting. The guide is a starting point: where the source shows the mark bigger, higher, turned or running off the fin, follow the source. Keep to the guide's size and its 0.5 off the edges when the source only differs from it a little: each aircraft's fin has other proportions than the shared one, and a fleet picture or a photo is a pixel or two off at the size of a mark, so it shows where the mark sits and roughly how big it is, not a size or a margin finer than the guide's. The 0.5 holds even where the airline sets its mark a little higher, lower or further from the edges, so tails line up with each other; only where the guide's mark would look too small or sit too far from where the source shows it, consider 1 off the edges instead (for a circle, the outer circle's size less 2: 9.212 low, 8.076 high), and say so in the pull request.

![The shared fin with each guide, by case number: 1, tail-fin-guide.svg's circles, square and rectangle for a mark kept inside the circle, lines for a mark's height and lines 0.5 off the edges for a balanced mark low on the fin, 2, tail-fin-guide-high.svg's higher up, 3, tail-fin-guide-center.svg's two centers and bands for a large mark's height, 4, tail-fin-guide-large.svg's large circle, which the leading edge cuts, 5, tail-fin-guide-tilted.svg's squares turned with each edge, 6, tail-fin-guide-root.svg's square, line, middle line and rectangle by the root, and 7, tail-fin-guide-root-large.svg's large squares by the root, which the edges cut](tail-guides.svg)

### By numbers

To place a mark by numbers instead (Figma's X, Y, W and H, or Inkscape's, in the 24×24 frame), scale its shape so its longer side is the frame's size, then put its top left corner half its width and height before the center:

- `W = s` and `H = s × h / w` for a mark `w` wide and `h` high (swap them for a tall mark), with `s` the size in the table: a circle's diameter, a square's side.
- For a mark that keeps its height (1c, 2c, 3c, 3d), `H` is the band's and `W = H × w / h`; for one inside the circle (1d, 2d), `H = D / √(1 + r²)` and `W = r × H` at most, with `r = w / h` and `D` the circle's diameter; a balanced one (1e, 2e) is measured, best with `tail-from-icon.js --frame balanced`.
- `X = cx − W / 2` and `Y = cy − H / 2`, with `cx, cy` the guide's center.

Each guide and frame has a case number, to name it in a pull request or a review. The size and X, Y are for a mark as wide as it is high; the cases with a formula take the mark's own shape:

| Case | Guide | Fit to | Center | Size | X, Y |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1a | `tail-fin-guide.svg` | Circle, 0.5 off the edges, for a mark that leaves its corners empty | 12.6, 15.7 | 10.2 | 7.5, 10.6 |
| 1b | `tail-fin-guide.svg` | Outer circle, meeting the edges | 12.6, 15.7 | 11.212 | 6.994, 10.094 |
| 1c | `tail-fin-guide.svg` | Between the lines on the circle's top and bottom | 12.6, 15.7 | H = 10.2, W the mark's | 12.6 − W / 2, 10.6 |
| 1d | `tail-fin-guide.svg` | The mark's shape inside the circle, for a mark that fills its corners | 12.6, 15.7 | Measured; at most H = 10.2 / √(1 + r²), W = r × H (a square 7.212) | 12.6 − W / 2, 15.7 − H / 2 |
| 1e | `tail-fin-guide.svg` | Balanced: on the line y = 15.7, as far from both edges, 0.5 off them, at most the circle | Measured x, 15.7 | Measured, at most 10.2 | cx − W / 2, 15.7 − H / 2 |
| 2a | `tail-fin-guide-high.svg` | Circle, 0.5 off the edges, for a mark that leaves its corners empty | 14.4, 13 | 9 | 9.9, 8.5 |
| 2b | `tail-fin-guide-high.svg` | Outer circle, meeting the edges | 14.4, 13 | 10.076 | 9.362, 7.962 |
| 2c | `tail-fin-guide-high.svg` | Between the lines on the circle's top and bottom | 14.4, 13 | H = 9, W the mark's | 14.4 − W / 2, 8.5 |
| 2d | `tail-fin-guide-high.svg` | The mark's shape inside the circle, for a mark that fills its corners | 14.4, 13 | Measured; at most H = 9 / √(1 + r²), W = r × H (a square 6.364) | 14.4 − W / 2, 13 − H / 2 |
| 2e | `tail-fin-guide-high.svg` | Balanced: on the line y = 13, as far from both edges, 0.5 off them, at most the circle | Measured x, 13 | Measured, at most 9 | cx − W / 2, 13 − H / 2 |
| 3a | `tail-fin-guide-center.svg` | The frame's center | 12, 12 | The source's | 12 − W / 2, 12 − H / 2 |
| 3b | `tail-fin-guide-center.svg` | The fin's center of area | 13.44, 13.31 | The source's | 13.44 − W / 2, 13.31 − H / 2 |
| 3c | `tail-fin-guide-center.svg` | Band 12 high around the fin's center of area | 13.44, 13.31 | H = 12, W the mark's | 13.44 − W / 2, 7.31 |
| 3d | `tail-fin-guide-center.svg` | Band 14 high around the fin's center of area | 13.44, 13.31 | H = 14, W the mark's | 13.44 − W / 2, 6.31 |
| 4 | `tail-fin-guide-large.svg` | Circle meeting the root and trailing edge | 11.673, 14.433 | 14 | 4.673, 7.433 |
| 5a | `tail-fin-guide-tilted.svg` | Square parallel to the leading edge, 0.5 off the edges | 12.482, 14.753 | 8.738 | 8.113, 10.384, then turned 43.36° clockwise |
| 5b | `tail-fin-guide-tilted.svg` | Square parallel to the trailing edge, 0.5 off the edges | 13.754, 15.106 | 8.594 | 9.457, 10.809, then turned 22.71° clockwise |
| 5c | `tail-fin-guide-tilted.svg` | Large square parallel to the leading edge, cut by the trailing edge | 16.899, 12.451 | 12 | 10.899, 6.451, then turned 43.36° clockwise |
| 5d | `tail-fin-guide-tilted.svg` | Large square parallel to the trailing edge, cut by the leading edge | 12.936, 12.709 | 12 | 6.936, 6.709, then turned 22.71° clockwise |
| 6a | `tail-fin-guide-root.svg` | Upright square by the root, 0.5 off the edges | 12.163, 16.789 | 7.832 | 8.247, 12.873 |
| 6b | `tail-fin-guide-root.svg` | A smaller mark on the line 0.5 off the root, centered on the middle line | 22.51 − 0.682 cy, 20.933 − H / 2 | The source's | cx − W / 2, 20.933 − H |
| 6c | `tail-fin-guide-root.svg` | Rectangle of the mark's shape by the root, 0.5 off the edges; for `r = W / H` | X + W / 2, Y + H / 2 | H = 15.233 / (r + 0.945), W = r × H (2 : 1 gives 10.347 × 5.173) | 16.018 − W, 20.774 − H |
| 7a | `tail-fin-guide-root-large.svg` | Large upright square by the root, cut by the leading edge | 9.661, 14.933 | 12 | 3.661, 8.933 |
| 7b | `tail-fin-guide-root-large.svg` | Larger upright square by the root, centered on the middle line, cut by both edges | 13.69, 12.933 | 16 | 5.69, 4.933 |

For 5a to 5d, place the mark upright at X, Y first, then turn it around its center: Figma and Inkscape count a turn counterclockwise, so type −43.36 or −22.71 in the rotation field.

An icon whose shape fills its `viewBox`, as icons here do, takes the same numbers for the `viewBox` itself; `tail-from-icon.js` fits the shape's own bounds either way.

### A mark that is a tail itself

A mark that is a tail itself, such as an icon drawn as the airline's fin, or a source tail whose outline differs from the shared fin, doesn't fit the guides. Scale it, keeping its proportions, until its fin is as tall as the shared fin, so the livery keeps its size and place against the fin's height, then set it on the shared fin and cut it to the outline:

- Its top and root on the shared fin's: `Y = 2.567` and `H = 18.866` (the shared fin's height, from y 2.567 to 21.433), so `W = 18.866 × w / h` for a fin `w` wide and `h` high.
- Sideways, the emblem as far between the leading and trailing edges as on the source. At height `y`, the shared fin's leading edge is at `x = 19.72 − 0.945 × y` and its width is `5.57 + 0.526 × y`, so a point a fraction `f` of the way across goes to `x = 19.72 − 0.945 × y + f × (5.57 + 0.526 × y)`: the middle (`f = 0.5`) is 14.3 at y 12 and 13 at y 14.

## Cutting to the fin

Whatever runs past the fin is cut off with a boolean intersection (Figma: Boolean → Intersect, then Flatten; Illustrator: Pathfinder → Intersect; Inkscape: Path → Intersection); outline strokes first. Don't leave a `<clipPath>` or `<mask>` in the file: the browser measures the artwork without the clip, so the geometry checks see it overflowing; a `-mono.svg` is one path; and design tools import clips differently. Shapes on the fin's color stay drawn over it ("Overlapping Colors" in [SVG Specifications](../CONTRIBUTING.md#2-svg-specifications)).

## In Figma

1. **A 24×24 frame:** draw a frame (`F`), set W and H to 24 in the right panel, turn **Clip content** off and remove its fill, so the export has no `<clipPath>` and no background square.
2. **The photo at the bottom:** drag the tail photo into the frame, set its opacity to 40% and lock it (`Shift`+`Cmd`+`L`).
3. **The fin above it:** drag `templates/tail-fin.svg` into the frame at X 0, Y 0 and paint it in the fin's color. Lower its opacity for a moment, unlock the photo and scale it (hold `Shift`) until its leading edge and top meet the fin's outline, then lock it again and put the fin back to 100%.
4. **The livery on top:** drag in `icon.svg` or `logo.svg`, ungroup it (`Shift`+`Cmd`+`G`), and move, scale (hold `Shift`) and turn it to cover the mark in the photo; for a mark on a plain fin, drag `templates/tail-fin-guide.svg` (or `tail-fin-guide-high.svg`, `tail-fin-guide-center.svg`, `tail-fin-guide-large.svg`, `tail-fin-guide-tilted.svg`, `tail-fin-guide-root.svg`, `tail-fin-guide-root-large.svg`) in at X 0, Y 0 and fit the mark to its circle, lines or square first (the case in [By numbers](#by-numbers)); switch the photo on and off to compare. Trace stripes and lettering with the pen (`P`).
5. **Cut to the fin:** for each shape that runs past the fin, duplicate the fin (`Cmd`+`D`), select the copy and the shape, choose **Intersect selection** in the toolbar's boolean menu, then **Flatten** (`Cmd`+`E`); check the result kept the shape's color, and set it if not.
6. **Export:** delete the photo, select the frame and export it as SVG from the Export section of the right panel, into `airlines/<slug>/tail.svg`.

## In Inkscape

1. **Start from the template:** open `templates/tail-fin.svg` (File → Open): it is already 24×24. Paint the fin in its color (Fill and Stroke, `Shift`+`Ctrl`+`F`).
2. **The photo at the bottom:** File → Import the tail photo, lower it to the bottom (`End`), set its opacity to 40% in Fill and Stroke, and scale it (hold `Ctrl` to keep its proportions) until its leading edge and top meet the fin's outline. Lock it in the Objects panel (Object → Layers and Objects).
3. **The livery on top:** File → Import `icon.svg` or `logo.svg`, ungroup it (`Shift`+`Ctrl`+`G`), and move, scale and turn it (click it again for the rotate handles) to cover the mark in the photo; for a mark on a plain fin, import `templates/tail-fin-guide.svg` (or `tail-fin-guide-high.svg`, `tail-fin-guide-center.svg`, `tail-fin-guide-large.svg`, `tail-fin-guide-tilted.svg`, `tail-fin-guide-root.svg`, `tail-fin-guide-root-large.svg`) at 0,0 and fit the mark to its circle, lines or square first (the case in [By numbers](#by-numbers)). Trace stripes and lettering with the Bézier tool (`B`).
4. **Cut to the fin:** for each shape that runs past the fin, duplicate the fin (`Ctrl`+`D`), raise the copy to the top (`Home`), select it with the shape and choose Path → Intersection (`Ctrl`+`*`); check the result kept the shape's color. Intersection takes the common area of everything selected, so cut one shape at a time.
5. **Save:** delete the photo and save as Plain SVG (File → Save a Copy) into `airlines/<slug>/tail.svg`.

## The example script (experimental)

Draw a tail by hand: in Figma, Inkscape or another vector editor, over the source, as the sections above explain. `scripts/tail-from-icon.js` is an experiment, not the way tails are made here, and neither is an AI tool drawing one on its own: both only guess what the source shows. The script can save some steps for a tail that really is the airline's icon or logo on a plain fin (Lufthansa's white crane on dark blue), placing and cutting the mark with its curves kept, but what it writes is a draft: the colors, place, size and angle still come from the source, and the draft is checked against it and finished in the editor like any tail drawn by hand. Its output also isn't optimized yet, so run `npm run optimize` and `node scripts/lint-svg.js --fix` on it before anything else.

It puts the mark on the fin, paints the fin in `branding.primary_color` (or `--fin-color`) and writes `airlines/<slug>/tail.svg` (or `--out`). By default it fits the mark's own shape (the bounds of its shapes, after `--skip`; `--fit viewbox` for its whole `viewBox`) to the guide's circle (`--frame inside` for a mark's shape inside the circle, `--frame balanced` for one 0.5 off both edges, `--frame outer` for the outer circle; `--frame band` for the lines on the circle's top and bottom, which fit the mark's height; `--guide high`, `center`, `centroid`, `band` and `band-large` (case 3c and 3d), `large`, `leading`, `trailing`, `root` or their large squares, `leading-large`, `trailing-large` and `root-large`, and `root-full` for the square 16 a side, for those guides); a mark narrower than a tilted or root guide's square keeps to its side by the edge, 0.5 off it, as the livery sets such marks (`--align center` keeps it in the middle, or name the sides: `left`, `right`, `top`, `bottom`); place it elsewhere with `--at x,y` (the center of the mark, in the fin's 24×24 units), `--size` (the mark's larger side, in the same units) and `--rotate` (degrees, clockwise); `--color #ffffff` paints a mark in one color, such as white on a fin of its own color, and `--skip` leaves out some of its shapes, such as a ring around it. It needs `paper` (`npm i -D paper`), stops on a mark with a gradient, clip, mask, stroke or transparency, and prints the command it ran, for the pull request. Its defaults (the guide's circle, no turn) are a starting point, never an answer.

```bash
# the crane in case 1a, the low guide's circle, in white
node scripts/tail-from-icon.js lufthansa --color '#ffffff'
# case 2d, a mark that fills its corners, all of it inside the high guide's circle
node scripts/tail-from-icon.js <slug> --guide high --frame inside
# case 2e, the same mark balanced between the edges instead
node scripts/tail-from-icon.js <slug> --guide high --frame balanced
# case 3c, a large mark of one height, 12 high around the fin's center
node scripts/tail-from-icon.js <slug> --guide band
# case 5d, a mark leaning with the trailing edge, large and kept to that edge
node scripts/tail-from-icon.js <slug> --guide trailing-large
# case 7a, a large mark by the root, without its first shape (a ring around it)
node scripts/tail-from-icon.js <slug> --guide root-large --skip 1
# or where the source puts it: --at, --size and --rotate measured on it
node scripts/tail-from-icon.js lufthansa --at 14,12 --size 10 --color '#ffffff'
# a draft to look at first, written outside the airline's folder
node scripts/tail-from-icon.js <slug> --guide leading --out /tmp/tail-draft.svg
```

## Finishing

Figma and Inkscape, like the example script, leave editor data and long decimals behind: `npm run optimize` and `node scripts/lint-svg.js --fix` clear them and add what the file needs (`role="img"`, the `<title>`).
