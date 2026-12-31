# Making a Mark from an SVG (Experimental)

> [!IMPORTANT]
> This script is an experiment. The way to make a mark is by hand, in Inkscape, Figma or another vector editor, and then to compare it with the original. Use the script to save some steps, or to check your own work against, and look at its result as closely as at one you drew. [Say so in the pull request](#in-the-pull-request) when you used it.

`npm run mark-from-svg` turns an SVG, such as the logo on an airline's website, into a mark that follows the [SVG Specifications](../CONTRIBUTING.md#2-svg-specifications), and compares the result with the original. It does what you would otherwise do in an editor: release clips and masks, ungroup, join the shapes of one color, scale and center the artwork, optimize and lint.

It is for logos and icons. Tails are drawn by hand ([Drawing a Tail](tails.md)), and a logo you only have as an image has to be redrawn first ([Redrawing a Logo from an Image](../CONTRIBUTING.md#redrawing-a-logo-from-an-image)).

## By hand

1. **Open the original** in your editor and convert text and strokes to paths (Inkscape: _Path → Object to Path_ and _Path → Stroke to Path_; Figma: _Flatten_ and _Outline stroke_).
2. **Cut the clips and masks:** releasing one only uncovers what it hid. Release it, then intersect each shape with a copy of it (Inkscape: _Path → Intersection_; Figma: _Intersect selection_, then _Flatten_).
3. **Join the shapes of one color** where none of another color lies between them (Inkscape: _Path → Union_; Figma: _Union selection_, then _Flatten_).
4. **Fit the artwork** to a 64×64 page (24×24 for an icon): its longer side as large as the page, centered on the other.
5. **Save** as Plain SVG, then run `npm run optimize -- <file>` and `node scripts/lint-svg.js --fix <file>`.
6. **Compare it with the original,** as below.

### Comparing with the original

Put the original over your mark at the same size and place, and set its blend mode to **Difference** (Inkscape: _Fill and Stroke → Blend mode_; Figma: the layer's blend mode). Where the two are the same it turns black, and anything else shows: a moved edge as a thin line, a lost shape or another color as a whole area. Hide any background first, zoom in on small details and where shapes meet, and compare the colors' hex values too.

To compare with the script as well, let it write its own version outside `airlines/` with `--out`, and lay that over yours the same way.

## Before you start with the script

- Run `npm ci` in the repository, and run the commands below from its root.
- Install [Inkscape](https://inkscape.org) if the file has strokes: the script runs it to outline them. Set `INKSCAPE` to its path when it isn't found.
- Get the best source: the airline's brand guidelines or press kit, then its website. Note the link, which the pull request needs.

## Step by step

### 1. List the shapes

```bash
npm run mark-from-svg -- ~/Downloads/header_logo.svg --list
```

```text
  1  fill #35b0e6  M 118.27901 14.1295 L 127.13 14.1295 L 1…
  2  fill #35b0e6  M 107.39 13.5923 C 110.019 13.5923 112.1…
  3  fill #ff0000  M 107.39 10.315 C 110.234 10.315 112.539…
```

Shapes are numbered from 1 in the order the file draws them, so a later one lies on top. The numbers are always those of the original file, and `--only`, `--skip`, `--cut` and `--join` all take them, as a list with ranges: `1-4,7`.

### 2. Make the logo

```bash
npm run mark-from-svg -- ~/Downloads/header_logo.svg --title="Example Air"
```

This writes `airlines/example-air/logo.svg`; the file you give it is never changed. For an airline already in `airlines.json`, `--airline=example-air` does instead of `--title`.

When the file holds more than the mark, leave the rest out: `--skip=1` for a background, a ® or a tagline.

### 3. Make the icon

From the airline's own icon, such as its favicon, or from the symbol in its logo:

```bash
npm run mark-from-svg -- ~/Downloads/favicon.svg --type=icon --airline=example-air
npm run mark-from-svg -- ~/Downloads/header_logo.svg --type=icon --airline=example-air --only=5
```

### 4. Make the one-color versions

Only a mark of several colors needs a `-mono.svg`; the build makes the others, and the script stops to say so. When the airline publishes its own one-color version, use that file as the source.

```bash
npm run mark-from-svg -- ~/Downloads/header_logo.svg --type=logo-mono --airline=example-air
```

Give it the same `--only` or `--skip` as the color version. [One-color versions](#one-color-versions) explains what to do when it stops.

### 5. Look at the comparison

Each run ends with the path of a page and a PNG showing the original, the result, and what differs in red. Open the page even when every check passes: it shows the original as your browser reads it, beside the result and over it.

## What the checks mean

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

## One-color versions

A `-mono` is every shape joined into one path in `currentColor`, with the white ones cut out as holes. That is all most marks need. Where two other colors meet, one color would lose the line between them, so the script stops and names the shapes:

```text
❌ Details kept: shape 2 meets 1 in another color, and one color loses the line between them. Make one of each pair a hole with --cut, or fill it in with --join (see --list)
```

- `--cut=2` makes shape 2 a hole: for a detail lying on a larger shape.
- `--join=2` fills it in with the rest: for a detail one color can do without. It also fills in a white shape that belongs to the mark rather than the background.
- Two shapes side by side need a gap between them, which neither gives: draw it in an editor, or find the airline's own version.

Which is right depends on the mark, so compare with how the airline prints it in one color.

## When it stops

| It says | What to do |
| :--- | :--- |
| `airlines/…/logo.svg exists` | Add `--force` if you mean to replace it |
| It has text | Convert it to paths in an editor with the right font installed (Inkscape: _Path → Object to Path_) |
| It has an image | Find a vector source, or redraw it |
| It has strokes | Install Inkscape, or outline them in an editor (_Path → Stroke to Path_) |
| It has a soft mask, a filter, a blend mode or a pattern | Redraw that part in an editor: filled paths can't draw it |
| It has a see-through group whose shapes overlap | Join those shapes in an editor first |
| "Same drawing" fails | Look at the red parts of the PNG, at the place it names, and make the mark in an editor |
| "Optimized" fails | SVGO moves the shapes even at four decimals: simplify them in an editor |

## Options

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

## In the pull request

- **Say that you used the script,** and for which files, in the "Changes" column of the pull request's Sources table. Mentioning it in the commit message as well is even better, with the options that shaped the mark:

  ```text
  feat: add Example Air

  The icon was made with mark-from-svg (experimental), --only=5.

  Sources:
  - https://www.example-air.com/logo.svg
  ```

- **Add a comparison** for each mark, made by hand or with the script: the PNG the script prints, or a screenshot of the original beside your mark and of the two laid over each other. Drag the images into the description; don't commit them.
- **Name any difference** you see and why it is there, such as a dropped tagline.

## After it

Go on with the rest of [`CONTRIBUTING.md`](../CONTRIBUTING.md): add the airline to `airlines.json`, run `npm run generate` and `npm test`, and list where the SVGs came from under `Sources:` in the commit message. AI agents follow the [`mark-from-svg`](../.claude/skills/mark-from-svg/SKILL.md) skill; how the script works inside is in [`architecture.md`](architecture.md).
