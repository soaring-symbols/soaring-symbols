// Purge jsDelivr's cache of the libraries, so links to the release line
// (@soaring-symbols/drawio@1.<minor>/dist/...), the major version and the
// bare package serve a new release right away instead of after up to 12 hours. Exact-release
// links never need it. Every library is purged: a release rebuilds them all,
// and purging one that didn't change does no harm. Waiting for jsDelivr and
// purging are the root scripts/purge-cdn.js's.
//
// The release workflow (.github/workflows/release.yml at the repository
// root) runs it once the release's tag is pushed. To run it again by hand,
// from the repository root:
//
//   node packages/drawio/scripts/purge-cdn.js --version <version> [--wait <minutes>] [--dry-run]
import { parseArgs } from 'util'
import { WAIT_MINUTES, purgePaths } from '../../../scripts/purge-cdn.js'
import { releaseRanges } from '../../../scripts/release-line.js'
import { DRAWIO_LIBRARIES } from '../src/drawio.js'

const USAGE =
    'node packages/drawio/scripts/purge-cdn.js --version <version> [--wait <minutes>] [--dry-run]'

const { values } = parseArgs({
    options: {
        version: { type: 'string' },
        wait: { type: 'string', default: String(WAIT_MINUTES) },
        'dry-run': { type: 'boolean', default: false },
    },
})
const { version } = values
const wait = Number(values.wait)
if (!/^\d+\.\d+\.\d+$/.test(version ?? '') || !(wait >= 0)) {
    console.error(`Usage: ${USAGE}`)
    process.exit(1)
}

const paths = DRAWIO_LIBRARIES.flatMap(({ file }) => [
    ...releaseRanges(version).map((range) => `@${range}/dist/${file}`),
    `/dist/${file}`,
])
console.log(`${paths.length} path(s) to purge on jsDelivr.`)
if (values['dry-run']) {
    paths.forEach((path) => console.log(`  ${path}`))
    process.exit(0)
}

const ok = await purgePaths({
    pkg: '@soaring-symbols/drawio',
    version,
    paths,
    wait,
    rerun: `node packages/drawio/scripts/purge-cdn.js --version ${version}`,
})
process.exitCode = ok ? 0 : 1
