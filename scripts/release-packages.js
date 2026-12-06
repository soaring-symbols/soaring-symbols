// Release a fix of the framework packages (scripts/packages.js) on its own,
// between two releases of soaring-symbols, which carry them too: test, set
// their version to the next beta after the release (0.6.3-beta.1 after
// 0.6.3-beta.0 while in beta, 0.6.4-beta.0 after 0.6.3 once stable;
// scripts/packages.js), publish them under their dist-tags (distTags),
// then commit that and tag it packages-v<version>. Nothing is pushed, and the
// tag starts no workflow: release.yml runs on v* tags only.
//
// Usage: npm run release:packages -- [--dry-run]
//
// See docs/RELEASING.md for when fixes go out.
import { readFileSync, writeFileSync } from 'fs'
import { parseArgs } from 'util'
import {
    FRAMEWORK_PACKAGES as PACKAGES,
    distTags,
    nextFix,
} from './packages.js'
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

const RELEASE_FILES = [
    'package-lock.json',
    ...PACKAGES.map((dir) => `${dir}/package.json`),
]

const { values } = parseArgs({
    options: {
        'dry-run': { type: 'boolean', default: false },
    },
})
const dryRun = values['dry-run']

const restoreReleaseFiles = () =>
    run('git', ['checkout', '--', ...RELEASE_FILES])

const nameOf = (dir) =>
    JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')).name

// Every version a package has on npm; none before its first release
const publishedVersions = (name) => [npmView(name, 'versions') ?? []].flat()

checkReadyToRelease({ dryRun })

const core = readVersion()
if (core.includes('-')) fail(`soaring-symbols is ${core}, a prerelease.`)

step('Choosing the version')
const names = PACKAGES.map(nameOf)
const published = names.flatMap(publishedVersions)
if (!published.length) {
    fail(
        'The packages are not on npm yet: their first release goes out with "npm run release".',
    )
}
const version = nextFix(core, published)
// The same for every package: they are all framework packages
const tags = distTags({ dir: PACKAGES[0], version, fix: true })
const tag = `packages-v${version}`
console.log(
    `\n  packages:  ${names.join(', ')}\n  version:   ${version}` +
        `\n  needs:     soaring-symbols@~${core}\n  dist-tags: ${[tags.publish, ...tags.add].join(', ')}\n  tag:       ${tag}`,
)
if (read('git', ['tag', '--list', tag])) fail(`Tag ${tag} already exists.`)

step(`Setting the packages to ${version}`)
// Until the publish, a failed step puts the release files back as they were
try {
    for (const dir of PACKAGES) {
        const file = `${dir}/package.json`
        const pkg = JSON.parse(readFileSync(file, 'utf8'))
        pkg.version = version
        pkg.dependencies['soaring-symbols'] = `~${core}`
        writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`)
    }
    // Refresh the lockfile's copy of the workspaces' versions
    runOrThrow('npm', ['install', '--package-lock-only', '--ignore-scripts'])
} catch (error) {
    restoreReleaseFiles()
    fail(`${error.message}\n   The release files were restored.`)
}

if (dryRun) {
    step('Dry run: showing the package contents')
    run('npm', [
        'pack',
        '--dry-run',
        ...PACKAGES.flatMap((dir) => ['--workspace', dir]),
    ])
    restoreReleaseFiles()
    console.log('\n✅ Dry run finished; no changes were kept.')
    process.exit(0)
}

// Scoped packages are private by default, hence --access public
step(`Publishing ${version} to npm under "${tags.publish}"`)
if (
    !run(
        'npm',
        [
            'publish',
            ...PACKAGES.flatMap((dir) => ['--workspace', dir]),
            '--tag',
            tags.publish,
            '--access',
            'public',
        ],
        { allowFail: true },
    )
) {
    fail(
        `Not every package was published. Publish the rest with` +
            `\n   "npm publish --workspace packages/<name> --tag ${tags.publish} --access public",` +
            `\n   or, if none was, "git checkout -- ${RELEASE_FILES.join(' ')}" and try again;` +
            `\n   then commit the release files and tag ${tag} by hand.`,
    )
}

// Their other dist-tags; what fails is left for the end, the versions
// being out
step('Setting the dist-tags')
const tagsTodo = names.flatMap((name) => applyDistTags(name, version, tags))

step('Committing the version')
run('git', ['add', ...RELEASE_FILES])
run('git', ['commit', '-m', `chore(release): packages v${version}`])

step(`Tagging ${tag}`)
run('git', ['tag', '--annotate', '--message', tag, tag])

console.log(
    `\n✅ Published ${names.map((name) => `${name}@${version}`).join(', ')} and tagged ${tag}.` +
        `\n   Push both with "git push --atomic ${REMOTE} ${BRANCH} ${tag}".`,
)
reportDistTags(tagsTodo)
