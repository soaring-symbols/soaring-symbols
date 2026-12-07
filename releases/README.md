# Release notes

Each release's notes, one file per release (`v<version>.md`, with the release's `date`, `authors` and optional `title` in its frontmatter), as published on [GitHub Releases](https://github.com/soaring-symbols/soaring-symbols/releases) and the website's [changelog](https://soaringsymbols.org/changelog). The GitHub releases are copies of these files: edit a file here, never a release on GitHub, and `.github/workflows/release-notes.yml` copies it there once it reaches `main`. The website reads the files at build time, so a change shows there from its next deploy.

The notes for the next release are written in `unreleased.md` before it is cut, and `npm run release` turns them into its file. How to write them is in [`docs/RELEASING.md`](../docs/RELEASING.md).
