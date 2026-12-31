# AGENTS.md

Instructions for AI coding agents working in this repository. Human-facing docs live in `README.md`, `CONTRIBUTING.md` (with `docs/tails.md` for drawing tails, `docs/mark-from-svg.md` for the `mark-from-svg` and `tail-from-icon.js` scripts), `API.md` and `UPGRADING.md`; read `CONTRIBUTING.md` before adding or changing any airline. [`docs/architecture.md`](docs/architecture.md) explains how the catalog, the build and the tooling fit together, with the functions behind each rule: read its part on whatever you change in `utils/`, `scripts/`, the build or the packages.

## Project

Soaring Symbols is an npm package (`soaring-symbols`) that ships a curated collection of airline logos, icons and tail designs as SVG, plus a small JS API to look them up.

- `airlines.json` — the airline catalog, sorted by `name`, holding only hand-written fields. The build adds the published-only fields (`assets`, `history`, alias, former and tail `slug`s, `predecessors`) to `dist/airlines.json`; the repo copy never has them. A cargo brand under its parent's codes (Qatar Airways Cargo) has no `iata`, `icao`, `callsign`, `country` or `hubs` in the repo: the build fills in the parent's, except `hubs`. `alliances.json` (alliances, marks in `alliances/<slug>/`) and `airports.json` (hub coordinates, from Wikidata P625) sit beside it.
- `airlines.schema.json` — the schema for both copies (root: the repo's, `$defs/published`: the built one). Adding or changing a field means updating the schema, `index.d.ts`, `CONTRIBUTING.md` and `API.md` together.
- `airlines/<slug>/` — the SVGs per airline: `icon`, `logo`, optional `logo-stacked` and `tail`, with hand-made `-mono` and `-dark` files only where the build can't derive them, older marks in `history/<year>/` and other tails in `tails/<tail slug>/`. `<slug>` is always `slugify(name, { lower: true, strict: true })`, never chosen by hand, and unique across all airlines, defunct included. An airline with `marks` has no folder and borrows another's files. A hand-made `-dark.svg` is the airline's own recolor (part of the mark, or all of it in a color other than white), drawn from what it shows on a dark background, never recolored by hand; an all-white version is a `-mono.svg`.
- Each entry is one airline, not one brand: a rename changes `name` and adds the old one to `former` (a patch release, old slugs keep working), while only a merger, a refounding or a move into or out of a group's brand gets a new entry. A name reused by an unrelated airline (Pan Am) is not decided yet, so ask first. "When an airline changes" in `CONTRIBUTING.md` sums up every case.
- Marks made from other people's files are credited in `attribution`; only CC BY is accepted, never CC BY-SA, GFDL, NC or ND ("Pull Requests" in `CONTRIBUTING.md`).
- Tails: `tail.svg` is drawn on the shared fin in `templates/tail-fin.svg`, fitted to the guides in `templates/` ([`docs/tails.md`](docs/tails.md)). Tails are drawn by hand in a vector editor over the source: never draw or generate a tail's SVG yourself, and never offer to; help with the tooling and the checks instead. A tail reproduces the livery the airline flies, from its brand guidelines or its own images (linked in the pull request), never a design of our own: an airline without a source gets no tail. `scripts/tail-from-icon.js` is an experiment, not a source nor the way tails are made: never generate tails with it in bulk or commit a draft left at its defaults.
- `index.js` — the ESM library entry. It reads only `airlines.json` and `alliances.json` (no Node built-ins), so it stays browser-safe. Keep its types in `index.d.ts` and `API.md` in step with any API change, and say in `UPGRADING.md` what a breaking one needs updated.
- `svg-validator.js` and `svg-fixer.js` — the lint rules and `--fix` for the browser (the website's validate page); they share their code with `scripts/lint/` and must stay free of Node built-ins.
- `packages/` — the React, Vue and Svelte components and the draw.io libraries, released with each version of `soaring-symbols`. `mark.js` is one file copied into each framework package, identical: change all three together. A component's `variant` never follows the page's theme: which suits the background is the app's call.
- `utils/` (repo tooling, not published) and `scripts/` (build, lint, sync and release tooling, lint rules in `scripts/lint/`).

## Commands

Node ≥ 20.12 is required; CI uses Node 24. Dependencies are tracked in `package-lock.json` only (npm, not bun); Husky hooks call `npx`. "Commands in detail" in `docs/architecture.md` says what each does and why.

- `npm run optimize -- <files>`: optimize SVGs in place (`-- --precision=4` keeps more decimals). It prints any bounding box value that changed. Agents run it only when the maintainer asks: see "SVG files are the maintainer's" below.
- `npm run optimize:check`: fail on an SVG changed since `origin/main` that was never optimized (more than 10% left to remove); CI and the pre-commit hook run it on changed SVGs only.
- `npm run mark-from-svg -- <file.svg>`: make a mark from any SVG (clips and masks cut in, one path per color, fitted to the viewBox, optimized, linted) and compare it with the original. Only when the maintainer asks: see below.
- `node scripts/lint-svg.js --fix`: lint and fix SVGs in place, the one tool agents may run on SVGs unasked (see below); `--check` lints without writing and fails on any issue (CI); `npm run lint:svg` only reports. `--changed` (experimental) or file arguments limit it to some files: verify a change across the collection with a plain `node scripts/lint-svg.js --check`.
- `npm run generate`: tidy `airlines.json`, `alliances.json` and `airports.json`, fill in slugs, delete derivable `-mono.svg` files and check the folders and the catalog; it writes nothing unless every check passes.
- `npm run build`: lint (reporting only), `generate`, then build `dist/`.
- `npm run lint`, `npm run format:check`: ESLint and oxfmt on `**/*.{js,ts}`; CI fails on either (`lint:fix`, `format` fix them).
- `npm test`: build, then test the ESM and CJS builds and each package.
- `npm run sync:data`: compare the catalog with Wikipedia and Wikidata and print the differences (`-- --write` applies them and runs `generate`). Needs network.
- `npm run release`, `npm run release:packages`: see "Releasing".

## SVG files are the maintainer's

Never change an SVG file unless the maintainer asks you to. The one exception is `node scripts/lint-svg.js --fix`, which you may run: never `npm run optimize`, never a hand edit, and never reverting or restoring a file. Check the rest read-only with `node scripts/check-optimized.js <files>`, then `node scripts/lint-svg.js --check <files>` after the fix, and when either still fails, stop and tell the maintainer which file and what the tool reported, so they fix it themselves. The same goes for a `-mono.svg` that `npm run generate` deletes as derivable: report it rather than commit the deletion unasked.

When the maintainer asks you to turn an SVG into a mark, follow the [`mark-from-svg`](.claude/skills/mark-from-svg/SKILL.md) skill: `npm run mark-from-svg` may then write the files they asked for, never a tail, and optimizes them itself. Don't edit its output by hand. The script is experimental: the commit message says, above `Sources:`, which files it made and with which `--only`, `--skip`, `--cut` or `--join`, and a pull request shows its comparison PNGs (ask the maintainer to add the images when you can't).

When the maintainer asks you to redraw a logo or an icon from an image, follow the [`redraw-logo-svg`](.claude/skills/redraw-logo-svg/SKILL.md) skill (an installed copy; its source is [anhthang/skills](https://github.com/anhthang/skills)): you may then write the files they asked for, never a tail, and `npm run optimize` still runs only when they tell you to. When the wordmark's font is known, the commit message names it above `Sources:`, and says whether the letters are the font's outlines or drawn from the image.

## Adding or updating an airline

1. The maintainer puts the SVGs in `airlines/<slug>/` following `CONTRIBUTING.md`: optimized with `npm run optimize` (never SVGO's defaults, which drop `role="img"`), `role="img"`, `xmlns`, `<title>Airline Name</title>` as the first child, `viewBox="0 0 64 64"` for logos and `0 0 24 24` for icons and tails, six-digit lowercase hex colors only, no `transform`, no scripts.
2. Add the base entry to `airlines.json` (`name`, `slug`, `iata` unless IATA gave it none, `icao`, `country`, `website`, `branding.primary_color`, plus optional fields from `CONTRIBUTING.md`). A hub not yet in `airports.json` needs its coordinates there (Wikidata P625), or `generate` stops.

   Check the codes at their source before writing them, never from Wikipedia or a search result alone, and say in your report what each source showed:
   - `iata`: IATA's code search, by code and, when that finds another airline or nothing, by name: `https://www.iata.org/en/publications/directories/code-search/?airline.search=<code or name>` (it lists the company's legal name, and shows two results at most). A code with an asterisk (`SL*`) needs `iata_duplicate: true`.
   - `icao` and `callsign`: the FAA's list of ICAO designators, by code: `https://www.faa.gov/air_traffic/publications/atpubs/cnt_html/chap3_section_3.html` (one page of about 2.5 MB: download it and search the file). It can lag behind a new airline or a rename.
   - When a source disagrees with Wikipedia or the airline's website, or can't be read, tell the maintainer rather than pick one. A defunct airline is often in neither list: say its codes were not confirmed.
3. Run `node scripts/lint-svg.js --fix <files>`, check the SVGs with `node scripts/check-optimized.js <files>` and `node scripts/lint-svg.js --check <files>` (report any failure and stop), then run `npm run generate`, and commit the SVGs together with `airlines.json` and whatever `generate` rewrote (`airports.json`, `alliances.json`). The commit message body lists, under `Sources:`, where its SVGs came from (the airline's website, its brand guidelines, Wikipedia), as a link where there is one, before any `Co-Authored-By` trailer. Only the marks get a line, never the sources of the data in `airlines.json` or `airports.json`, so a commit that adds or changes no SVG has no `Sources:`. Tails need no line either: they usually follow the airline's fleet or spotters' photos, linked in the pull request when there is one. For example:

   ```text
   feat: add Example Air

   Sources:
   - https://www.example-air.com
   ```

4. Run `npm test`, `npm run lint` and `npm run format:check`, then check `git status` is clean: CI fails a pull request whose tooling output is not committed.

For a new logo under the same name, the new SVGs replace the files in `airlines/<slug>/` and the old ones, if kept, move to `airlines/<slug>/history/<year introduced>/` ("Older Marks (Logo History)" in `CONTRIBUTING.md`); set `branding.since` to the year the new marks came in (required once the airline has history) and change `branding.primary_color` only if it changed.

## Gotchas

"Gotchas in detail" in `docs/architecture.md` has the reasons and thresholds behind each.

- `lint-svg.js` exits 0 even when it finds issues unless you pass `--check`: read its output, or use `--check` when the exit code matters. Merging same-color paths (`--fix --merge-paths`) is experimental: never run it unasked, and have the result looked at.
- `lint-svg.js` checks what an optimized SVG looks like, not that it matches one SVGO version, and `optimizeSvg` picks three or four decimals so the artwork keeps its edges and centers. `rule-geometry.js` measures with `@resvg/resvg-js`, which needs a workaround for quadratic curves (`scripts/lint/cubic-path.js`): after upgrading it, check whether the workaround can go.
- `generate.js` rewrites `airlines.json` from scratch, so the published-only fields exist only in `dist/airlines.json`: read them there after a build. `npm run build` and `npm test` also run `generate`, so a build can leave the working tree dirty.
- The CJS build is two regex replacements in `scripts/build.js` (`transformToCJS`): adding an import to `index.js` means updating it.
- `sync-data.js` treats Wikipedia as a hint, never an authority. Its monthly pull request (`chore/sync-airline-data`) is always reviewed by hand, never merged automatically. Wikipedia rate-limits hard: keep requests batched.
- A new lint rule puts its check in `scripts/lint/validators.js` as a top-level `export function`, gets a row in `runSvgValidations` (`svg-validator.js`) and is listed in `scripts/lint/rules.js`; for a rule `--fix` can't fix, pass `false` as `row()`'s last argument (`fixable`, after `level`), or the website offers a fix that does nothing.

## Conventions

- Commits follow Conventional Commits and are checked by commitlint, e.g. `feat: add Vietravel Airlines`, `fix(build): ...`, `chore(release): v0.2.1`.
- The roadmap for the collection and every integration (npm, CDN, the website's API, Raycast, plugins, packages) lives only in this repository's `README.md`; the website's README tracks only the site's own plans and links here, so the roadmap is updated in one place. It lists only work not built yet: an app or plugin leaves it once it has its own repository, even in beta or waiting on a store's review, and from then on is only its row in an Ecosystem table, its status shown on the website's ecosystem page and in its own README.
- Lists of the apps and plugins live in two places only: the Ecosystem tables in `README.md`, for GitHub, one per group in the website's order, and `app/data/ecosystem.ts` in soaring-symbols/website, from which the site builds its pages and menus. Everywhere else (these docs, the website's README, its legal pages and `llms.txt`, the organization profile) speaks of "the apps and plugins" and links one of the two, so a new one never needs them edited. What adding an app or plugin takes is in "Adding an app or plugin" in [`docs/architecture.md`](docs/architecture.md).

## Releasing

Never run `npm run release` or `npm run release:packages` unless the maintainer asks for a release: both publish to npm, where a version can't be replaced. Leave pushing the tag to the maintainer. Each release's notes are `releases/v<version>.md` (frontmatter `date`, `authors`, optional `title`), written in `releases/unreleased.md` before the release (`npm run release` stops without them) and copied to its GitHub release by the workflows, and the website reads them at build time: edit the file, never the release on GitHub. How releases are cut, when they go out, the release notes and the CDN purge are in [`docs/releasing.md`](docs/releasing.md); read it before releasing or writing release notes.

### Keeping releases compatible

The apps and plugins read the package through jsDelivr pinned to one release line (`soaring-symbols@1.<minor>`), so every patch reaches them and a minor doesn't until they are updated. Prefer additive changes, released as a patch (a new value in a listed field, such as an alliance, is one too). Removing data with the structure unchanged (an airline, a mark, an old slug) is a minor release. Changing the structure or the API (removing or renaming a field, changing its meaning or type, making a required one such as `icao` optional, moving files under `airlines/`, changing the exported functions) is a major release with a `## Changes in <major>.0` section in `UPGRADING.md`; mark only those commits with `!`. "Keeping releases compatible" in [`docs/releasing.md`](docs/releasing.md) has the details.
