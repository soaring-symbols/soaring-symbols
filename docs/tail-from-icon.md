# Drafting a Tail from an Icon (Experimental)

`scripts/tail-from-icon.js` places an airline's icon or logo on the shared fin and cuts it to the fin's outline. It saves the placing and cutting for a tail that really is that mark on a plain fin, such as Lufthansa's white crane on dark blue.

> [!IMPORTANT]
> This script is an experiment, not the way tails are made here. Draw a tail by hand over a source, in [Figma](tails.md#in-figma), [Inkscape](tails.md#in-inkscape) or another vector editor, and compare it with that source. What the script writes is a draft: it can't know what the airline paints, and its defaults are a starting point, never an answer.

## When to use it

Use it only when all of these are true:

- You have a source showing the tail: the brand guidelines, the airline's fleet page or its own images, or a photo. An airline without one gets no tail.
- The source shows the mark on a fin of one color, without stripes, gradients or lettering.
- The mark is the airline's `icon.svg` or `logo.svg`, or part of it.

Otherwise draw the tail in [Figma](tails.md#in-figma) or [Inkscape](tails.md#in-inkscape). Never run it over many airlines, or commit a draft left at its defaults. AI agents don't make tails with it.

## Step by step

### 1. Read the source

Find the fin's color, the mark's color, and where the mark sits and how big it is. Then pick the nearest case from [By numbers](tails.md#by-numbers) and size from [Accepted sizes](tails.md#accepted-sizes).

### 2. Write a draft

Outside the airline's folder, so nothing is mistaken for a finished tail:

```bash
node scripts/tail-from-icon.js lufthansa --level high --color '#ffffff' --out /tmp/tail-draft.svg
```

```text
✅ Wrote /tmp/tail-draft.svg: 1 shapes of airlines/lufthansa/icon.svg on the fin, 0 of them cut to its outline.
   Made with: node scripts/tail-from-icon.js lufthansa --at 14.386,13 --size 9 --color #ffffff
```

"Made with" is the same placement in numbers: change `--at` and `--size` from there to nudge the mark. Put quotes around the colors when you run it again, as a shell can read `#` as the start of a comment.

### 3. Compare it with the source

Open the draft over the source in your editor, as in [From a photo](tails.md#from-a-photo), and switch the source on and off. Check each of these, and follow the source where they differ:

- the fin's color and the mark's colors
- how high the mark sits, and how far from each edge
- how big it is against the fin's height
- its angle
- what the script can't know: stripes, lettering, a second color

The shared fin isn't the aircraft's real one, so exact positions may be a little off ([Sources](tails.md#sources)). Finish the tail there, or run the script again with other numbers.

### 4. Finish it

Save it as `airlines/<slug>/tail.svg`. The script's output isn't optimized, so run:

```bash
npm run optimize -- airlines/<slug>/tail.svg
node scripts/lint-svg.js --fix airlines/<slug>/tail.svg
```

### 5. In the pull request

- **Link the source,** as for every tail.
- **Say that the tail started from the script,** with its "Made with" command and what you changed after it. Mentioning it in the commit message as well is even better.
- **Add a comparison:** the source beside the tail, and the two laid over each other when the source is square to the side. Drag the images into the description; don't commit them. For someone else's photo, link it and show only your tail.

## Placing the mark

Give a level, a guide, or numbers. The case numbers are those in [`tails.md`](tails.md#by-numbers).

### By level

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

### By guide

`--guide` is for a mark the livery sets against the fin's edges. It replaces `--level`, and turns the mark with the edge.

| `--guide` | What | Case |
| :--- | :--- | :--- |
| `large` | A circle 14 across that the leading edge cuts | 4 |
| `leading` | A square of 8.738, turned 43.36° with the leading edge | 5a |
| `trailing` | A square of 8.594, turned 22.71° with the trailing edge | 5b |
| `leading-large` | A square of 12 along the leading edge | 5c |
| `trailing-large` | A square of 12 along the trailing edge | 5d |

A mark narrower than its square keeps to the edge it follows; `--align center` keeps it in the middle.

### By numbers

`--at x,y` is where the mark's center goes and `--size` its longer side, both in the fin's 24×24 units, and `--rotate` turns it clockwise, in degrees. With `--at`, the mark isn't moved sideways.

## Examples

```bash
# 2a: high, circle, with the mark in white
node scripts/tail-from-icon.js lufthansa --level high --color '#ffffff' --out /tmp/tail-draft.svg
# 2c: high, all of a mark that fills its corners inside the circle
node scripts/tail-from-icon.js <slug> --level high --frame inside --out /tmp/tail-draft.svg
# 3a, 16: frame, at the size the source shows
node scripts/tail-from-icon.js <slug> --level frame --size 16 --out /tmp/tail-draft.svg
# 3c, 12: centroid, a mark of one height
node scripts/tail-from-icon.js <slug> --level centroid --out /tmp/tail-draft.svg
# 7, 16: root, without the mark's first shape (a ring around it)
node scripts/tail-from-icon.js <slug> --level root --height 16 --skip 1 --out /tmp/tail-draft.svg
# 5d: leaning with the trailing edge, large
node scripts/tail-from-icon.js <slug> --guide trailing-large --out /tmp/tail-draft.svg
# where the source puts it, by numbers
node scripts/tail-from-icon.js lufthansa --at 14,12 --size 10 --color '#ffffff' --out /tmp/tail-draft.svg
```

## Other options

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

## When it stops

| It says | What to do |
| :--- | :--- |
| `no airline with the slug …` | Add the airline to `airlines.json` first |
| The mark uses a clip, mask or gradient, or has a stroke or transparency | Use a mark without them, or draw the tail by hand |
| The `frame` level takes the source's size | Give `--size`, from the source |
| `--level` and `--guide` are two ways to place the mark | Give one of them |
| `tail.svg already exists` | Write the draft elsewhere with `--out`; add `--force` only to replace that tail |
