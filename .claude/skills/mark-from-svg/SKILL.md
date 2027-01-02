---
name: mark-from-svg
description: Turn an SVG, such as an airline's own logo file, into a mark that follows this project's guidelines (clips and masks cut in, one path per color, 64×64 or 24×24, optimized, linted) and check it against the original. Use when the maintainer gives an SVG file and asks to clean it up, convert it or add it as a logo or an icon. Not for raster images (redraw-logo-svg), and never for tails.
---

# Make a mark from an SVG

`npm run mark-from-svg` is experimental: it does the drawing work and the checks, and the maintainer compares the result with the original, or with one made by hand. Your part is choosing what goes into the mark, and looking at the result. Read "SVG Specifications" in `CONTRIBUTING.md` first; the script's options, checks and messages are in `docs/mark-from-svg.md`.

## Steps

1. **Try it outside `airlines/`,** where it writes unless you give `--out`. The original is never changed:

   ```bash
   npm run mark-from-svg -- <file.svg> --type=logo --title="Airline Name" --out=<temporary folder>/logo.svg
   ```

2. **Look at the PNG it prints:** each part that differs is pink, with an arrow and how far it moved, and the two are laid over each other, red where only the original draws and blue where only the result does, pale gray where both do, with a box around what fails the check. Do this even when every check passes.
3. **Leave out what isn't the mark:** a background, a ® or ™, a tagline, or everything but the symbol for an icon. `--list` numbers the shapes with their colors; pass the numbers to `--skip` or `--only`, and look again. If it isn't clear which parts belong to the mark, ask.
4. **Write it into the project** once it looks right, with the same `--only` or `--skip`:

   ```bash
   npm run mark-from-svg -- <file.svg> --type=logo --airline=<slug>
   ```

   For an airline not in `airlines.json` yet, give `--title="Airline Name"` instead. `--force` replaces an existing mark: use it only when the maintainer asked for that.
5. **Make the mono** of a multi-color mark, when the maintainer wants one (see below).
6. **Report** the files written, what you left out, every ⚠️ line, how far the outlines moved, and the path of the comparison page, for the maintainer to open. Then go on with "Adding or updating an airline" in `AGENTS.md`, if that was the task. The commit message says, above `Sources:`, that the script made the files and with which options, and the pull request shows the PNGs.

## The mono

The build makes the mono of a single-color mark, so only a multi-color one needs a file: the script says so and stops otherwise. If the airline publishes its own one-color or all-white version, use that file as the source. If not, use the color one:

```bash
npm run mark-from-svg -- <file.svg> --type=logo-mono --airline=<slug>
```

Pass the same `--only` or `--skip` as for the color version. Colors that don't meet are simply joined, and white shapes become holes. When "Details kept" fails, two colors meet and the line between them would be lost:

- **Show the maintainer the PNG and ask,** naming the shapes: which become holes (`--cut`), and which are filled in (`--join`). Suggest a choice, such as a hole for a detail lying on a larger shape, but don't settle it yourself: the hand-made monos here go both ways.
- **Two shapes side by side** can't be told apart by a hole: `--cut` would remove one. They need a gap drawn in an editor, or the airline's own version.
- **Look at the holes too:** a white shape can be part of the mark rather than the background (Turkish Airlines). `--join` fills it in.

## When it stops

Nothing is written when a check fails. Never edit the SVG by hand to get past one, and never loosen a check. Say what it reported and where, and what would fix it:

- **Text, a raster image, a soft mask, a filter, a blend mode or an overlapping see-through group:** the maintainer redraws that part in an editor, or finds another file.
- **Strokes without Inkscape:** install it, or outline them in an editor.
- **"Same drawing" fails:** give the place it names, and show the PNG.
- **"Optimized" fails:** SVGO can't write the shapes in four decimals without moving them; they need fixing in an editor.

## Limits

- Never a tail: those are drawn by hand (`docs/tails.md`).
- A `-dark` file needs the airline's own dark version as its source, never a recolor.
