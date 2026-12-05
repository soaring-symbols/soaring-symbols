// What scripts/release.js and scripts/release-packages.js share: running
// commands and checking the repository is ready for a release
import { spawnSync } from 'child_process'
import { readFileSync } from 'fs'
import { BETA, isStaleBeta } from './packages.js'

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

// After `npm publish --tag <first tag>` of `name@version`: add its other
// dist-tags and, when asked, remove a `beta` it has overtaken
// (scripts/packages.js). The version is out by then, so a failure doesn't
// stop the release: returns the commands to run by hand instead.
export const applyDistTags = ({ name, version, tags, dropStaleBeta }) => {
    const todo = []
    for (const tag of tags.slice(1)) {
        const args = ['dist-tag', 'add', `${name}@${version}`, tag]
        if (!run('npm', args, { allowFail: true })) {
            todo.push(`npm ${args.join(' ')}`)
        }
    }
    if (dropStaleBeta) {
        const args = ['dist-tag', 'rm', name, BETA]
        const result = spawnSync('npm', ['view', name, 'dist-tags', '--json'], {
            encoding: 'utf8',
        })
        const beta =
            result.status === 0 ? JSON.parse(result.stdout)[BETA] : undefined
        if (result.status !== 0) {
            todo.push(
                `npm ${args.join(' ')} (if its ${BETA} is behind ${version})`,
            )
        } else if (beta && isStaleBeta(beta, version)) {
            console.log(`  ${name}@${BETA} is ${beta}, behind ${version}`)
            if (!run('npm', args, { allowFail: true })) {
                todo.push(`npm ${args.join(' ')}`)
            }
        }
    }

    return todo
}
