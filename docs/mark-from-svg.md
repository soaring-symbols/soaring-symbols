# Making a Mark from an SVG

An airline's own SVG, such as the logo on its website, rarely follows the [SVG Specifications](../CONTRIBUTING.md#2-svg-specifications). Make a mark from it [by hand](#by-hand) in a vector editor, and compare it with the original.

Two scripts can automate part of the work. Both are experiments: [one makes a logo or an icon](#with-a-script-experimental), the other [drafts a tail](#drafting-a-tail-with-a-script-experimental).

A logo you only have as an image has to be redrawn first ([Redrawing a Logo from an Image](../CONTRIBUTING.md#redrawing-a-logo-from-an-image)).

## By hand

These are only the basics. Every file is different: which of them it needs, in what order, and what else, depends on what is in it. The [SVG Specifications](../CONTRIBUTING.md#2-svg-specifications) say what the result has to be; this is where to find each step in an editor.

| The file has | Inkscape | Figma |
| :--- | :--- | :--- |
| Text | _Path → Object to Path_ | _Flatten_ |
| Strokes | _Path → Stroke to Path_ | _Outline stroke_ |
| A clip or a mask: release it, then cut each shape with a copy of it, as releasing alone only uncovers what it hid | _Path → Intersection_ | _Intersect selection_, then _Flatten_ |
| Several shapes of one color, with no other color between them | _Path → Union_ | _Union selection_, then _Flatten_ |

Then scale and center the artwork in the `viewBox`, save it, and run `npm run optimize -- airlines/example-air/logo.svg` and `node scripts/lint-svg.js --fix airlines/example-air/logo.svg`.

Anything else is decided case by case: a gradient, a shadow, a shape hidden under another, a detail too fine for an icon. Look at how the airline itself draws the mark in that size or color, and say in the pull request what you did.

### Comparing with the original

Put the original over your mark at the same size and place, and set its blend mode to **Difference** (Inkscape: _Fill and Stroke → Blend mode_; Figma: the layer's blend mode). Where the two are the same it turns black, and anything else shows: a moved edge as a thin line, a lost shape or another color as a whole area. Hide any background first, zoom in on small details and where shapes meet, and compare the colors' hex values too.

To compare with the script as well, let it write its own version outside `airlines/` with `--out`, and lay that over yours the same way.

## With a script (experimental)

> [!IMPORTANT]
> This script is an experiment. Use it to save some steps, or to check your own work against, and look at its result as closely as at one you drew. [Say so in the pull request](#in-the-pull-request) when you used it.

`npm run mark-from-svg` cuts clips and masks into the shapes, joins the shapes of one color, scales and centers the artwork, optimizes and lints it, and compares the result with the original. It is for logos and icons, never for tails.

### Before you start

- Run `npm ci` in the repository, and run the commands below from its root.
- Install [Inkscape](https://inkscape.org) if the file has strokes: the script runs it to outline them. Set `INKSCAPE` to its path when it isn't found.
- Get the best source: the airline's brand guidelines or press kit, then its website. Note the link, which the pull request needs.

### Step by step

#### 1. List the shapes

```bash
npm run mark-from-svg -- ~/Downloads/example-air-logo.svg --list
```

```text
  1  fill #35b0e6  M 118.27901 14.1295 L 127.13 14.1295 L 1…
  2  fill #35b0e6  M 107.39 13.5923 C 110.019 13.5923 112.1…
  3  fill #ff0000  M 107.39 10.315 C 110.234 10.315 112.539…
```

Shapes are numbered from 1 in the order the file draws them, so a later one lies on top. The numbers are always those of the original file, and `--only`, `--skip`, `--cut` and `--join` all take them, as a list with ranges: `1-4,7`.

#### 2. Make the logo

```bash
npm run mark-from-svg -- ~/Downloads/example-air-logo.svg --title="Example Air"
```

This writes `airlines/example-air/logo.svg`; the file you give it is never changed. For an airline already in `airlines.json`, `--airline=example-air` does instead of `--title`.

When the file holds more than the mark, leave the rest out: `--skip=1` for a background, a ® or a tagline.

#### 3. Make the icon

From the airline's own icon, such as its favicon, or from the symbol in its logo:

```bash
npm run mark-from-svg -- ~/Downloads/example-air-favicon.svg --type=icon --airline=example-air
npm run mark-from-svg -- ~/Downloads/example-air-logo.svg --type=icon --airline=example-air --only=5
```

#### 4. Make the one-color versions

Only a mark of several colors needs a `-mono.svg`; the build makes the others, and the script stops to say so. When the airline publishes its own one-color version, use that file as the source.

```bash
npm run mark-from-svg -- ~/Downloads/example-air-logo.svg --type=logo-mono --airline=example-air
```

Give it the same `--only` or `--skip` as the color version. [One-color versions](#one-color-versions) explains what to do when it stops.

#### 5. Make the version for dark backgrounds

Only for an airline that recolors its mark on dark backgrounds, in part or whole. Vietnam Airlines keeps its lotus gold and turns the lettering from blue to white. When it keeps its colors instead, list the type in `branding.dark_color`; when it shows the mark all in white, make a `-mono` ([Dark Background Assets](../CONTRIBUTING.md#1-folder--file-naming) has the rules).

Give the script the airline's own dark version. It often comes on a colored background, which `--list` shows and `--skip` leaves out:

```bash
npm run mark-from-svg -- ~/Downloads/example-air-logo-dark.svg --type=logo-dark --airline=example-air --skip=1
```

White shapes stay white here; only a `-mono` has them cut out as holes.

When the airline shows its dark version only in an image or on its website, the script can't make it: it never changes a color. Make it by hand from the color mark:

1. Check that the shapes and their layout are the same in both. If they aren't, the dark version is another drawing, to be [redrawn from the image](../CONTRIBUTING.md#redrawing-a-logo-from-an-image).
2. Save a copy of `logo.svg` as `logo-dark.svg`, and change only the colors the airline changes, to the ones it uses.
3. Run `npm run optimize -- airlines/example-air/logo-dark.svg`, `node scripts/lint-svg.js --fix airlines/example-air/logo-dark.svg` and `npm run generate`, which checks it against the color file.
4. Link the image in the pull request, and say so when its background is the brand's own color rather than a dark one.

Without a source that shows the airline's dark version, leave it out.

#### 6. Look at the comparison

Each run ends with the path of a page and a PNG for the pull request. Both compare the two in the same two ways:

- **Part by part:** each letter or shape that matches is green. One that differs is pink, over the original's dashed outline, with an arrow the way it moved and the distance in `viewBox` units (`right 0.25, down 0.1`), or what else is wrong: `other shape`, `other color`, `missing` or `added`. The terminal lists them too.
- **Laid over each other:** red is only in the original, blue only in the result, and pale gray in both. A black box is around each difference that fails the check, however small.

On the page, both pictures zoom and move together. Its original is the file as your browser reads it, unless it is a `-mono` or you left shapes out: open it even when every check passes.

They are kept out of the repository, in a `mark-from-svg` folder in the system's temporary one: `$TMPDIR` on macOS, `/tmp` on Linux (or `$TMPDIR`, when set) and `%TEMP%` on Windows, usually `C:\Users\<you>\AppData\Local\Temp`. The system may empty it, and the next run on a file of the same name and type replaces them: keep the PNG elsewhere, or choose the place with `--report`.

### What the checks mean

```text
✅ Same drawing: every pixel matches at 4096 × 4096, and optimizing moved no outline by more than 0.00019 of 64 units
✅ Same colors: none added
✅ Lint: clean
✅ Optimized: 1987 → 1470 bytes, 6 shapes → 2 paths, 4 decimals
```

| Check | Passes when |
| :--- | :--- |
| Same drawing | The result looks like the original at 4096 × 4096, apart from the antialiasing of edges and the faint seams between shapes that touch |
| Same colors | No color was added (a color version) |
| Details kept | No two colors meet that would lose the line between them (a `-mono`) |
| Lint | `lint-svg.js` finds no errors |
| Optimized | SVGO keeps the drawing, and could not make the file more than 10% smaller |

When one fails, the mark isn't written. A ⚠️ line doesn't stop it, but look at what it names.

**Decimals:** like `npm run optimize`, it writes three, and four only where three would change the drawing or take it off the `viewBox`'s edges or center. It also takes four when three moves an outline by more than 0.002 units, and says so. `npm run optimize` doesn't measure that and may go back to three, so don't run it on the result, which is optimized already; if you do, add `--precision=4`.

### One-color versions

A `-mono` is every shape joined into one path in `currentColor`, with the white ones cut out as holes. That is all most marks need. Where two other colors meet, one color would lose the line between them, so the script stops and names the shapes:

```text
❌ Details kept: shape 2 meets 1 in another color, and one color loses the line between them. Make one of each pair a hole with --cut, or fill it in with --join (see --list)
```

- `--cut=2` makes shape 2 a hole: for a detail lying on a larger shape.
- `--join=2` fills it in with the rest: for a detail one color can do without. It also fills in a white shape that belongs to the mark rather than the background.
- Two shapes side by side need a gap between them, which neither gives: draw it in an editor, or find the airline's own version.

Which is right depends on the mark, so compare with how the airline prints it in one color.

### When it stops

| It says | What to do |
| :--- | :--- |
| `airlines/…/logo.svg exists` | Add `--force` if you mean to replace it |
| It has text | Convert it to paths in an editor with the right font installed (Inkscape: _Path → Object to Path_) |
| It has an image | Find a vector source, or redraw it |
| It has strokes | Install Inkscape, or outline them in an editor (_Path → Stroke to Path_) |
| It has a soft mask, a filter, a blend mode or a pattern | Redraw that part in an editor: filled paths can't draw it |
| It has a see-through group whose shapes overlap | Join those shapes in an editor first |
| "Same drawing" fails | Look at the boxes in the PNG, and make the mark in an editor |
| "Optimized" fails | SVGO moves the shapes even at four decimals: simplify them in an editor |

### Options

| Option | What it does |
| :--- | :--- |
| `--type=<type>` | `logo` (the default), `logo-stacked` or `icon`, each also with `-dark` or `-mono`. A `-dark` needs the airline's own dark version as its source |
| `--airline=<slug>` | Whose mark it is: writes `airlines/<slug>/<type>.svg`, with the name from `airlines.json` as its `<title>` |
| `--title="Name"` | The same for an airline not in `airlines.json` yet. With `--out`, only the `<title>` |
| `--out=<file.svg>` | Writes here instead, for a trial or an SVG that is no airline's |
| `--size=64` or `24` | The `viewBox`, with `--out`, when it isn't the type's |
| `--list` | Lists the shapes and writes nothing |
| `--only=1-4,7` | Keeps only these shapes |
| `--skip=1,9` | Leaves these out |
| `--cut=2,5` | In a `-mono`, makes these holes |
| `--join=3` | In a `-mono`, fills these in |
| `--report=<file.html>` | Where the comparison page goes, with its PNG beside it (default: the system's temporary folder) |
| `--force` | Replaces a file that is already there |

## Drafting a tail with a script (experimental)

`scripts/tail-from-icon.js` places an airline's icon or logo on the shared fin and cuts it to the fin's outline. It saves the placing and cutting for a tail that really is that mark on a plain fin, such as Lufthansa's white crane on dark blue.

> [!IMPORTANT]
> This script is an experiment, not the way tails are made here. Draw a tail by hand over a source, in [Figma](tails.md#in-figma), [Inkscape](tails.md#in-inkscape) or another vector editor, and compare it with that source. What the script writes is a draft: it can't know what the airline paints, and its defaults are a starting point, never an answer.

### When to draft a tail

Use it only when all of these are true:

- You have a source showing the tail: the brand guidelines, the airline's fleet page or its own images, or a photo. An airline without one gets no tail.
- The source shows the mark on a fin of one color, without stripes, gradients or lettering.
- The mark is the airline's `icon.svg` or `logo.svg`, or part of it.

Otherwise draw the tail in [Figma](tails.md#in-figma) or [Inkscape](tails.md#in-inkscape). Never run it over many airlines, or commit a draft left at its defaults. AI agents don't make tails with it.

### Drafting it step by step

#### 1. Read the source

Find the fin's color, the mark's color, and where the mark sits and how big it is. Then pick the nearest case from [By numbers](tails.md#by-numbers) and size from [Accepted sizes](tails.md#accepted-sizes).

#### 2. Write a draft

Outside the airline's folder, so nothing is mistaken for a finished tail:

```bash
node scripts/tail-from-icon.js lufthansa --level high --color '#ffffff' --out /tmp/lufthansa-tail-draft.svg
```

```text
✅ Wrote /tmp/lufthansa-tail-draft.svg: 1 shapes of airlines/lufthansa/icon.svg on the fin, 0 of them cut to its outline.
   Made with: node scripts/tail-from-icon.js lufthansa --at 14.386,13 --size 9 --color #ffffff
```

"Made with" is the same placement in numbers: change `--at` and `--size` from there to nudge the mark. Put quotes around the colors when you run it again, as a shell can read `#` as the start of a comment.

#### 3. Compare it with the source

Open the draft over the source in your editor, as in [From a photo](tails.md#from-a-photo), and switch the source on and off. Check each of these, and follow the source where they differ:

- the fin's color and the mark's colors
- how high the mark sits, and how far from each edge
- how big it is against the fin's height
- its angle
- what the script can't know: stripes, lettering, a second color

The shared fin isn't the aircraft's real one, so exact positions may be a little off ([Sources](tails.md#sources)). Finish the tail there, or run the script again with other numbers.

#### 4. Finish it

Save it as `airlines/<slug>/tail.svg`. The script's output isn't optimized, so run:

```bash
npm run optimize -- airlines/<slug>/tail.svg
node scripts/lint-svg.js --fix airlines/<slug>/tail.svg
```

#### 5. Say so in the pull request

- **Link the source,** as for every tail.
- **Say that the tail started from the script,** with its "Made with" command and what you changed after it. Mentioning it in the commit message as well is even better.
- **Add a comparison:** the source beside the tail, and the two laid over each other when the source is square to the side. Drag the images into the description; don't commit them. For someone else's photo, link it and show only your tail.

### Placing the mark

Give a level, a guide, or numbers. The case numbers are those in [`tails.md`](tails.md#by-numbers).

#### By level

`--level` sets the height the mark's middle sits at, and `--frame` its size. The mark then moves sideways until it is as far from both edges.

| `--level` | Where | `--frame` it takes, the default first | Cases |
| :--- | :--- | :--- | :--- |
| `low` (default) | 12.6,15.7 | `circle` (10.2), `outer` (11.212), `inside` | 1a, 1b, 1c |
| `high` | 14.4,13 | `circle` (9), `outer` (10.076), `inside` | 2a, 2b, 2c |
| `frame` | Height 12 | None by default: give `--size` | 3a |
| `centroid` | Height 13.31 | `height` (12, or `--height`); or give `--size` | 3c, 3b |
| `root` | Standing on 20.933 | `height` (12, or `--height`), `square` (7.832) | 7, 6a |

- `circle` makes the mark's longer side as wide as the circle, for a mark that leaves its corners empty.
- `outer` is the circle that meets the fin's edges, for a round mark that fills its width.
- `inside` keeps all of the mark's shape inside the circle, for one that fills its corners.
- `height` sets the mark's height, whatever its width.
- `square` is the largest upright square by the root. It has its own place, so the mark doesn't move sideways.

#### By guide

`--guide` is for a mark the livery sets against the fin's edges. It replaces `--level`, and turns the mark with the edge.

| `--guide` | What | Case |
| :--- | :--- | :--- |
| `large` | A circle 14 across that the leading edge cuts | 4 |
| `leading` | A square of 8.738, turned 43.36° with the leading edge | 5a |
| `trailing` | A square of 8.594, turned 22.71° with the trailing edge | 5b |
| `leading-large` | A square of 12 along the leading edge | 5c |
| `trailing-large` | A square of 12 along the trailing edge | 5d |

A mark narrower than its square keeps to the edge it follows; `--align center` keeps it in the middle.

#### By numbers

`--at x,y` is where the mark's center goes and `--size` its longer side, both in the fin's 24×24 units, and `--rotate` turns it clockwise, in degrees. With `--at`, the mark isn't moved sideways.

### Tail examples

```bash
# 2a: high, circle, with the mark in white
node scripts/tail-from-icon.js lufthansa --level high --color '#ffffff' --out /tmp/lufthansa-tail-draft.svg
# 2c: high, all of a mark that fills its corners inside the circle
node scripts/tail-from-icon.js <slug> --level high --frame inside --out /tmp/<slug>-tail-draft.svg
# 3a, 16: frame, at the size the source shows
node scripts/tail-from-icon.js <slug> --level frame --size 16 --out /tmp/<slug>-tail-draft.svg
# 3c, 12: centroid, a mark of one height
node scripts/tail-from-icon.js <slug> --level centroid --out /tmp/<slug>-tail-draft.svg
# 7, 16: root, without the mark's first shape (a ring around it)
node scripts/tail-from-icon.js <slug> --level root --height 16 --skip 1 --out /tmp/<slug>-tail-draft.svg
# 5d: leaning with the trailing edge, large
node scripts/tail-from-icon.js <slug> --guide trailing-large --out /tmp/<slug>-tail-draft.svg
# where the source puts it, by numbers
node scripts/tail-from-icon.js lufthansa --at 14,12 --size 10 --color '#ffffff' --out /tmp/lufthansa-tail-draft.svg
```

### Tail options

| Option | What it does |
| :--- | :--- |
| `--from <mark>` | The mark to place: `icon` (the default), `logo`, or the path of an SVG |
| `--fin-color '#hex'` | The fin's color (default: `branding.primary_color`) |
| `--color '#hex'` | Paints every shape of the mark in one color |
| `--skip 1,3` | Leaves out these shapes of the mark, counted from 1 in the order it draws them |
| `--fit viewbox` | Fits the mark's whole `viewBox` rather than its shape, to keep the space around it |
| `--align <sides>` | The sides of a square a narrower mark keeps to: `center`, or a list of `left`, `right`, `top`, `bottom` |
| `--fin <file.svg>` | Another fin outline; it takes no `--level` or `--guide` |
| `--out <file.svg>` | Where to write (default: `airlines/<slug>/tail.svg`) |
| `--force` | Replaces a file that is already there |

### When the tail script stops

| It says | What to do |
| :--- | :--- |
| `no airline with the slug …` | Add the airline to `airlines.json` first |
| The mark uses a clip, mask or gradient, or has a stroke or transparency | Use a mark without them, or draw the tail by hand |
| The `frame` level takes the source's size | Give `--size`, from the source |
| `--level` and `--guide` are two ways to place the mark | Give one of them |
| `tail.svg already exists` | Write the draft elsewhere with `--out`; add `--force` only to replace that tail |

## In the pull request

- **Say that you used the script,** if you did, and for which files, in the "Changes" column of the pull request's Sources table. Mentioning it in the commit message as well is even better, with the options that shaped the mark:

  ```text
  feat: add Example Air

  The icon was made with mark-from-svg (experimental), --only=5.

  Sources:
  - https://www.example-air.com/logo.svg
  ```

- **Add a comparison** for each mark, made by hand or with the script: the PNG the script prints, or a screenshot of the original beside your mark and of the two laid over each other. Drag the images into the description; don't commit them.
- **Name any difference** you see and why it is there, such as a dropped tagline.

## After it

Go on with [`CONTRIBUTING.md`](../CONTRIBUTING.md#3-json-data-updates) from the airline's data on. AI agents follow the [`mark-from-svg`](../.claude/skills/mark-from-svg/SKILL.md) skill; how the script works inside is in [`architecture.md`](architecture.md).
