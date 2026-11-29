// The framework packages (packages/*) and how their versions follow
// soaring-symbols (docs/RELEASING.md).
//
// Each release of soaring-symbols carries them too: under its version once
// they are stable (0.6.3), as its first beta until then (0.6.3-beta.0). A
// fix between two releases goes out alone as the next beta: of that
// version while in beta (0.6.3-beta.1), of the next patch once stable
// (0.6.4-beta.0), so it sorts after the release it fixes and before the
// next one. They always depend on the soaring-symbols release they came
// with or a later patch (~0.6.3), so an app with a later patch installed
// gets one copy of the catalog.
import { existsSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'

// False while they are in beta. Set it to true once they are stable, so
// releases of soaring-symbols give them its version without a suffix.
export const STABLE = false

// The label in a beta's version and the dist-tag it goes out under
export const BETA = 'beta'

const packagesDir = fileURLToPath(new URL('../packages', import.meta.url))

// Their folders, relative to the repository root
export const PACKAGES = readdirSync(packagesDir)
    .filter((name) => existsSync(`${packagesDir}/${name}/package.json`))
    .map((name) => `packages/${name}`)

export const nextPatch = (version) => {
    const [major, minor, patch] = version.split('.').map(Number)

    return `${major}.${minor}.${patch + 1}`
}

const BETA_VERSION = new RegExp(`^(\\d+\\.\\d+\\.\\d+)-${BETA}\\.(\\d+)$`)

// Their version in the release of soaring-symbols `core`
export const releaseVersion = (core, stable = STABLE) =>
    stable ? core : `${core}-${BETA}.0`

// The release a fix between two releases of soaring-symbols `core` is a
// beta of: that one while in beta, the next patch once stable
export const fixBase = (core, stable = STABLE) =>
    stable ? nextPatch(core) : core

// The next beta of a fix, given every version the packages already have
// on npm: the one after the last beta of its base, or its first
export function nextFix(core, published, stable = STABLE) {
    const base = fixBase(core, stable)
    const taken = published
        .map((version) => version.match(BETA_VERSION))
        .filter((match) => match?.[1] === base)
        .map((match) => Number(match[2]))

    return `${base}-${BETA}.${taken.length ? Math.max(...taken) + 1 : 0}`
}

// What is wrong with a package's version and its soaring-symbols
// dependency against soaring-symbols' version `core`: either its own
// (before the first release that carries them, and once stable) or a beta
// of it or of the next patch (a beta of it is left on after they become
// stable, until the next release)
export function checkPackageVersion({ version, dependency }, core) {
    const problems = []
    if (dependency !== `~${core}`) {
        problems.push(
            `depends on soaring-symbols "${dependency}", not ~${core}`,
        )
    }

    const base = version.match(BETA_VERSION)?.[1]
    if (version !== core && base !== core && base !== nextPatch(core)) {
        problems.push(
            `is ${version}, not ${core} or a ${BETA} of ${core} or ${nextPatch(core)}`,
        )
    }

    return problems
}
