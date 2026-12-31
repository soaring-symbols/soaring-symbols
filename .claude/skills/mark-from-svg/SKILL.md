---
name: mark-from-svg
description: Turn an SVG, such as an airline's own logo file, into a mark that follows this project's guidelines (clips and masks cut in, one path per color, 64×64 or 24×24, optimized, linted) and check it against the original. Use when the maintainer gives an SVG file and asks to clean it up, convert it or add it as a logo or an icon. Not for raster images (redraw-logo-svg), and never for tails.
---

# Make a mark from an SVG

`npm run mark-from-svg` does the drawing work and the checks. Your part is choosing what goes into the mark, and looking at the result. Read "SVG Specifications" in `CONTRIBUTING.md` first; the script's options are in the header of `scripts/mark-from-svg.js`.

## Steps

1. **Try it outside `airlines/`.** The original is never changed:

   ```bash
   npm run mark-from-svg -- <file.svg> --type=logo --title="Airline Name" --out=<temporary folder>/logo.svg
   ```

2. **Look at the PNG it prints:** the original, the result, and the differences in red. Do this even when every check passes.
3. **Leave out what isn't the mark:** a background, a ® or ™, a tagline, or everything but the symbol for an icon. `--list` numbers the shapes with their colors; pass the numbers to `--skip` or `--only`, and look again. If it isn't clear which parts belong to the mark, ask.
4. **Write it into the project** once it looks right, with the same `--only` or `--skip`:

   ```bash
   npm run mark-from-svg -- <file.svg> --type=logo --airline=<slug>
   ```

   An airline not in `airlines.json` yet also needs `--title`. `--force` replaces an existing mark: use it only when the maintainer asked for that.
5. **Report** the files written, what you left out, every ⚠️ line, and the path of the comparison page, for the maintainer to open. Then go on with "Adding or updating an airline" in `AGENTS.md`, if that was the task.

## When it stops

Nothing is written when a check fails. Never edit the SVG by hand to get past one, and never loosen a check. Say what it reported and where, and what would fix it:

- **Text, a raster image, a soft mask, a filter, a blend mode or an overlapping see-through group:** the maintainer redraws that part in an editor, or finds another file.
- **Strokes without Inkscape:** install it, or outline them in an editor.
- **"Same drawing" fails:** give the place it names, and show the PNG.
- **"Optimized" fails:** SVGO can't write the shapes in four decimals without moving them; they need fixing in an editor.

## Limits

- Never a tail: those are drawn by hand (`docs/TAILS.md`).
- Only the color versions: `-mono` files are derived by the build. A `-dark` file needs the airline's own dark version as its source, never a recolor.
