// Release to npm: test, bump the version in package.json, publish, then
// commit the bump (with the docs' release line links, moved on a minor
// release) and tag it v<version>. Nothing is pushed: pushing the tag
// makes the release workflow publish a GitHub release, whose notes are
// written afterwards (see scripts/release-notes.js and "Releasing" in
// AGENTS.md), and purge jsDelivr's cache of the changed files
// (scripts/purge-cdn.js).
//
// Usage: npm run release -- [bump] [--dry-run]
//   bump: patch (default), minor, major or an exact version such as 0.2.0.
//
// While on 0.x, patch is for anything that keeps compatibility (new airlines
// and assets, fixes, additions) and minor for breaking API or data changes.
// Every release goes to the `latest` dist-tag; prereleases are not used,
// except for the framework packages while in beta (scripts/packages.js).
import { readFileSync, writeFileSync } from 'fs'
import { parseArgs } from 'util'
import { BETA, PACKAGES, STABLE, releaseVersion } from './packages.js'
import { purgeRelease } from './purge-cdn.js'
import {
    BRANCH,
    REMOTE,
    checkReadyToRelease,
    fail,
    read,
    readVersion,
    run,
    runOrThrow,
    step,
} from './release-common.js'
import { LINE_DOCS, releaseLine, updateLineDocs } from './release-line.js'

// The framework packages (packages/*) go out with it, under the same
// version (its first beta, 0.6.3-beta.0, until they are stable) and
// depending on that version of soaring-symbols or a later patch (~), so an
// app that installs a later one shares it
const PACKAGES_TAG = STABLE ? 'latest' : BETA
const RELEASE_FILES = [
    'package.json',
    'package-lock.json',
    ...PACKAGES.map((dir) => `${dir}/package.json`),
    'published-slugs.json',
    // A minor release moves their release line links (scripts/release-line.js)
    ...LINE_DOCS,
]

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        'dry-run': { type: 'boolean', default: false },
    },
})

const bump = positionals[0] || 'patch'
const dryRun = values['dry-run']

const restoreReleaseFiles = () =>
    run('git', ['checkout', '--', ...RELEASE_FILES])

// --- Preflight ---
if (
    !['patch', 'minor', 'major'].includes(bump) &&
    !/^\d+\.\d+\.\d+$/.test(bump)
) {
    fail(
        `Unknown bump "${bump}". Use patch, minor, major or an exact version like 0.2.0.`,
    )
}

const currentVersion = readVersion()
// From a prerelease, npm resolves patch and minor to its base version
// (0.1.0-alpha.14 -> 0.1.0), which may not be what was meant
if (currentVersion.includes('-') && !/^\d/.test(bump)) {
    fail(
        `${currentVersion} is a prerelease; pass the version to release, e.g. "npm run release -- 0.2.0".`,
    )
}

checkReadyToRelease({ dryRun })

// --- Version bump ---
step(`Bumping version from ${currentVersion} (${bump})`)
// Bumps every release file; returns the new version and the docs it moved
const bumpReleaseFiles = () => {
    runOrThrow('npm', ['version', bump, '--no-git-tag-version'])
    const version = readVersion()
    for (const dir of PACKAGES) {
        const file = `${dir}/package.json`
        const pkg = JSON.parse(readFileSync(file, 'utf8'))
        pkg.version = releaseVersion(version)
        pkg.dependencies['soaring-symbols'] = `~${version}`
        writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`)
    }
    // Refresh the lockfile's copy of the workspaces' versions
    runOrThrow('npm', ['install', '--package-lock-only', '--ignore-scripts'])

    // A minor release starts a new line: the docs' examples move to it
    // before publishing, so the README on npm shows it too
    return { version, movedDocs: updateLineDocs(releaseLine(version)) }
}
// Until the publish, a failed step puts the release files back as they were
let version, movedDocs
try {
    ;({ version, movedDocs } = bumpReleaseFiles())
} catch (error) {
    restoreReleaseFiles()
    fail(`${error.message}\n   The release files were restored.`)
}
const tag = `v${version}`
if (movedDocs.length) {
    console.log(
        `  Moved the release line links in ${movedDocs.join(' and ')} to @${releaseLine(version)}`,
    )
}
console.log(
    `\n  version:   ${version}\n  dist-tag:  latest\n  packages:  ${releaseVersion(version)} (${PACKAGES_TAG})\n  tag:       ${tag}`,
)
if (read('git', ['tag', '--list', tag])) {
    restoreReleaseFiles()
    fail(`Tag ${tag} already exists.`)
}

if (dryRun) {
    step('Dry run: showing the package contents')
    run('npm', ['pack', '--dry-run'])
    run('npm', ['pack', '--dry-run', '--workspaces'])
    step('Dry run: files jsDelivr would be purged of')
    await purgeRelease({
        version,
        previous: currentVersion,
        distDir: 'dist',
        dryRun: true,
    })
    restoreReleaseFiles()
    console.log('\n✅ Dry run finished; no changes were kept.')
    process.exit(0)
}

// --- Publish (prepublishOnly rebuilds dist/) ---
step(`Publishing ${version} to npm`)
if (!run('npm', ['publish', '--tag', 'latest'], { allowFail: true })) {
    restoreReleaseFiles()
    fail('npm publish failed; the version bump was reverted.')
}
// --- Record the slugs this release shipped, so a later rename keeps their
// links working (scripts/build.js copies files only to published slugs).
// Done now, before the framework packages, so the release files hold them
// even if one of those fails to publish ---
const shipped = JSON.parse(readFileSync('dist/airlines.json', 'utf8')).map(
    (airline) => airline.slug,
)
const known = JSON.parse(readFileSync('published-slugs.json', 'utf8'))
writeFileSync(
    'published-slugs.json',
    `${JSON.stringify([...new Set([...known, ...shipped])].sort(), null, 4)}\n`,
)

// The framework packages after it, since they depend on this very version.
// Scoped packages are private by default, hence --access public.
step(
    `Publishing the framework packages ${releaseVersion(version)} to npm under "${PACKAGES_TAG}"`,
)
if (
    !run(
        'npm',
        [
            'publish',
            '--workspaces',
            '--tag',
            PACKAGES_TAG,
            '--access',
            'public',
        ],
        { allowFail: true },
    )
) {
    fail(
        `soaring-symbols@${version} is published but a framework package is not.` +
            `\n   Publish the rest with "npm publish --workspace packages/<name> --tag ${PACKAGES_TAG} --access public",` +
            `\n   then commit the release files and tag ${tag} by hand.`,
    )
}

// --- Commit the bump (not pushed) ---
step('Committing the version bump')
run('git', ['add', ...RELEASE_FILES])
run('git', ['commit', '-m', `chore(release): ${tag}`])

// --- Tag the release commit ---
step(`Tagging ${tag}`)
run('git', ['tag', '--annotate', '--message', tag, tag])

console.log(
    `\n✅ Published soaring-symbols@${version} (and ${PACKAGES.map((dir) => `@soaring-symbols/${dir.split('/')[1]}`).join(', ')} @${releaseVersion(version)}) and tagged ${tag}.` +
        `\n   Push both with "git push --atomic ${REMOTE} ${BRANCH} ${tag}"; the release workflow` +
        `\n   then publishes the GitHub release, ready for its notes, and purges jsDelivr.`,
)
