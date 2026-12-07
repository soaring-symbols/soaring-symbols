// Release to npm: test, bump the version in package.json, publish, then
// commit the bump (with the docs' release line links, moved on a minor
// release, and the notes written in releases/unreleased.md, which it
// refuses to run without, moved to releases/v<version>.md) and tag it
// v<version>. Nothing is pushed: pushing the tag makes the release workflow
// publish a GitHub release with those notes and purge jsDelivr's cache of
// the changed files (scripts/purge-cdn.js). See docs/RELEASING.md.
//
// Usage: npm run release -- [bump] [--dry-run]
//   bump: patch (default), minor, major or an exact version such as 0.2.0.
//
// While on 0.x, patch is for anything that keeps compatibility (new airlines
// and assets, fixes, additions) and minor for breaking API or data changes.
// Every release goes to the `latest` dist-tag; prereleases are not used,
// except for the framework packages while in beta (their versions and
// dist-tags are in scripts/packages.js).
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { parseArgs } from 'util'
import { PACKAGES, distTags, packageRelease } from './packages.js'
import { purgeRelease } from './purge-cdn.js'
import {
    BRANCH,
    REMOTE,
    applyDistTags,
    checkReadyToRelease,
    fail,
    npmView,
    read,
    readVersion,
    reportDistTags,
    run,
    runOrThrow,
    step,
} from './release-common.js'
import { LINE_DOCS, releaseLine, updateLineDocs } from './release-line.js'
import {
    UNRELEASED,
    finishNotes,
    githubUser,
    notesProblem,
    releaseFile,
} from './release-notes.js'

// The packages in packages/ go out with it, under its version (the
// framework packages as its first beta, 0.6.3-beta.0, until they are
// stable) and naming this very release (scripts/packages.js)
// Each package's folder and npm name, then its version, soaring-symbols
// range and dist-tags in the release `version`, given the dist-tags it has
// now (`current`)
const PACKAGE_NAMES = PACKAGES.map((dir) => ({
    dir,
    name: `@soaring-symbols/${dir.split('/')[1]}`,
}))
const packageReleases = (version, current) =>
    PACKAGE_NAMES.map(({ dir, name }) => {
        const release = packageRelease(dir, version)
        const tags = distTags({
            dir,
            version: release.version,
            current: current.get(name),
        })

        return { dir, name, ...release, tags }
    })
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

// The notes are written before the release, so none goes out without them;
// a dry run only warns, to preview a release before writing them. Checked
// first, before the tests take their time
step(`Checking the notes in ${UNRELEASED}`)
const notes = existsSync(UNRELEASED) ? readFileSync(UNRELEASED, 'utf8') : ''
const notesError = existsSync(UNRELEASED)
    ? notesProblem(notes)
    : `${UNRELEASED} doesn't exist: start it with "node scripts/release-notes.js --write".`
if (notesError && !dryRun) fail(`The release needs its notes. ${notesError}`)
if (notesError) console.warn(`⚠️  ${notesError} The release would stop here.`)

checkReadyToRelease({ dryRun })

// The packages' dist-tags now, read before anything changes: a stable
// release drops a `beta` it overtakes
const currentTags = new Map(
    PACKAGE_NAMES.map(({ name }) => [name, npmView(name, 'dist-tags') ?? {}]),
)

// --- Version bump ---
step(`Bumping version from ${currentVersion} (${bump})`)
// Bumps every release file; returns the new version and the docs it moved
const bumpReleaseFiles = () => {
    runOrThrow('npm', ['version', bump, '--no-git-tag-version'])
    const version = readVersion()
    for (const { dir, ...release } of packageReleases(version, currentTags)) {
        const file = `${dir}/package.json`
        const pkg = JSON.parse(readFileSync(file, 'utf8'))
        pkg.version = release.version
        pkg[release.field]['soaring-symbols'] = release.range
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
const packages = packageReleases(version, currentTags)
if (movedDocs.length) {
    console.log(
        `  Moved the release line links in ${movedDocs.join(' and ')} to @${releaseLine(version)}`,
    )
}
console.log(
    `\n  version:   ${version}\n  dist-tag:  latest` +
        packages
            .map(
                ({ name, version, tags: { publish, add, remove } }) =>
                    `\n  ${name}: ${version} (${[publish, ...add].join(', ')}` +
                    `${remove.length ? `; removes ${remove.join(', ')}` : ''})`,
            )
            .join('') +
        `\n  tag:       ${tag}`,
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

// The packages after it, since they name this very version, one at a time
// so a failure says which are out. Scoped packages are private by default,
// hence --access public.
step('Publishing the packages to npm')
const unpublished = []
for (const pkg of packages) {
    const ok =
        !unpublished.length &&
        run(
            'npm',
            [
                'publish',
                '--workspace',
                pkg.dir,
                '--tag',
                pkg.tags.publish,
                '--access',
                'public',
            ],
            { allowFail: true },
        )
    if (!ok)
        unpublished.push(
            `${pkg.name}@${pkg.version} (--tag ${pkg.tags.publish})`,
        )
}
if (unpublished.length) {
    fail(
        `soaring-symbols@${version} is published but these packages are not: ${unpublished.join(', ')}.` +
            `\n   Publish each with "npm publish --workspace packages/<name> --tag <tag> --access public",` +
            `\n   then commit the release files and tag ${tag} by hand.`,
    )
}

// Their other dist-tags; what fails is left for the end, the versions
// being out
step('Setting the dist-tags')
const tagsTodo = packages.flatMap((pkg) =>
    applyDistTags(pkg.name, pkg.version, pkg.tags),
)

// --- The notes become the release's own file, with the compare link ---
step(`Moving the notes to ${releaseFile(version)}`)
// Dated by the local day, so a release cut late in the evening keeps it, and
// credited to the GitHub CLI's user when the notes name no author
const today = new Date()
const date = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
].join('-')
const user = githubUser()
writeFileSync(
    releaseFile(version),
    finishNotes(notes, {
        from: `v${currentVersion}`,
        version,
        date,
        authors: user ? [user] : [],
    }),
)
run('git', ['rm', '--quiet', UNRELEASED])

// --- Commit the bump (not pushed) ---
step('Committing the version bump')
run('git', ['add', ...RELEASE_FILES, releaseFile(version)])
run('git', ['commit', '-m', `chore(release): ${tag}`])

// --- Tag the release commit ---
step(`Tagging ${tag}`)
run('git', ['tag', '--annotate', '--message', tag, tag])

console.log(
    `\n✅ Published soaring-symbols@${version} (and ${packages.map((pkg) => `${pkg.name}@${pkg.version}`).join(', ')}) and tagged ${tag}.` +
        `\n   Push both with "git push --atomic ${REMOTE} ${BRANCH} ${tag}"; the release workflow` +
        `\n   then publishes the GitHub release with its notes and purges jsDelivr.`,
)
reportDistTags(tagsTodo)
