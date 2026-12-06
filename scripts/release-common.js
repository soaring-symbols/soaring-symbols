// What scripts/release.js and scripts/release-packages.js share: running
// commands and checking the repository is ready for a release
import { spawnSync } from 'child_process'
import { readFileSync } from 'fs'

export const BRANCH = 'main'
export const REMOTE = 'origin'

export const fail = (message) => {
    console.error(`\n❌ ${message}`)
    process.exit(1)
}

export const step = (message) => console.log(`\n▶ ${message}`)

// Run a command with inherited stdio (so npm can prompt for an OTP); exit on failure
export const run = (cmd, args, { allowFail = false } = {}) => {
    console.log(`$ ${cmd} ${args.join(' ')}`)
    const result = spawnSync(cmd, args, { stdio: 'inherit' })
    if (result.status !== 0 && !allowFail) {
        fail(`Command failed: ${cmd} ${args.join(' ')}`)
    }

    return result.status === 0
}

// Run a command, throwing on failure, for steps whose caller undoes them
export const runOrThrow = (cmd, args) => {
    if (!run(cmd, args, { allowFail: true })) {
        throw new Error(`Command failed: ${cmd} ${args.join(' ')}`)
    }
}

// Run a command and return its trimmed stdout
export const read = (cmd, args) => {
    const result = spawnSync(cmd, args, { encoding: 'utf8' })
    if (result.status !== 0) {
        fail(`Command failed: ${cmd} ${args.join(' ')}\n${result.stderr}`)
    }

    return result.stdout.trim()
}

export const readVersion = (file = 'package.json') =>
    JSON.parse(readFileSync(file, 'utf8')).version

export const ensureCleanTree = (hint) => {
    if (read('git', ['status', '--porcelain'])) {
        run('git', ['status', '--short'])
        fail(`Working tree is not clean. ${hint}`)
    }
}

// A clean, up-to-date main, logged in to npm (unless a dry run), whose
// tests pass without changing tracked files
export const checkReadyToRelease = ({ dryRun }) => {
    step('Checking repository state')

    const branch = read('git', ['rev-parse', '--abbrev-ref', 'HEAD'])
    if (branch !== BRANCH)
        fail(`Releases are cut from "${BRANCH}", not "${branch}".`)

    ensureCleanTree('Commit or stash your changes first.')

    run('git', ['fetch', REMOTE, BRANCH])
    const behind = read('git', [
        'rev-list',
        '--count',
        `HEAD..${REMOTE}/${BRANCH}`,
    ])
    if (behind !== '0')
        fail(`"${BRANCH}" is ${behind} commit(s) behind ${REMOTE}.`)

    run('git', ['fetch', '--tags', REMOTE])

    if (!dryRun) {
        const user = read('npm', ['whoami'])
        console.log(`Logged in to npm as ${user}`)
    }

    // --- Test (also lints SVGs and tidies airlines.json) ---
    step('Running tests')
    run('npm', ['test'])
    ensureCleanTree(
        'The build regenerated tracked files; review and commit them before releasing.',
    )
}

// A field of a package on npm (npm view <name> <field> --json), or
// undefined before its first publish
export const npmView = (name, field) => {
    const result = spawnSync('npm', ['view', name, field, '--json'], {
        encoding: 'utf8',
    })
    if (result.status !== 0) {
        if (/E404/.test(result.stderr + result.stdout)) return undefined
        fail(`Could not read ${name}'s ${field} on npm.\n${result.stderr}`)
    }

    return JSON.parse(result.stdout)
}

// After `npm publish --tag`, add and remove the other dist-tags of
// `name@version` (distTags in scripts/packages.js). The version is out by
// then, so a failure doesn't stop the release: returns the commands to run
// by hand instead, for reportDistTags.
export const applyDistTags = (name, version, { add, remove }) =>
    [
        ...add.map((tag) => ['dist-tag', 'add', `${name}@${version}`, tag]),
        ...remove.map((tag) => ['dist-tag', 'rm', name, tag]),
    ]
        .filter((args) => !run('npm', args, { allowFail: true }))
        .map((args) => `npm ${args.join(' ')}`)

export const reportDistTags = (todo) => {
    if (todo.length) {
        console.log(
            `\n⚠️  Some dist-tags were not set; run these by hand:\n   ${todo.join('\n   ')}`,
        )
    }
}
