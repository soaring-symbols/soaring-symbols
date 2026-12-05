// The packages in packages/ (npm workspaces) and how their versions follow
// soaring-symbols (docs/RELEASING.md). Each release of soaring-symbols
// carries every one of them, under its own version, and each depends on the
// release it came with: the draw.io libraries (packages/drawio) build from
// it, and the framework packages (AirlineLogo, AllianceLogo) depend on it or
// a later patch.
//
// The framework packages are in beta until STABLE. Each release carries them: under its version once
// they are stable (0.6.3), as its first beta until then (0.6.3-beta.0). A
// fix between two releases goes out alone as the next beta: of that
// version while in beta (0.6.3-beta.1), of the next patch once stable
// (0.6.4-beta.0), so it sorts after the release it fixes and before the
// next one. They always depend on the soaring-symbols release they came
// with or a later patch (~0.6.3), so an app with a later patch installed
// gets one copy of the catalog.
//
// Their dist-tags (releaseTags, fixTags): in beta, every version they
// get, a release's or a fix's, goes out under both `latest` and `beta`,
// since there is no steadier version to keep `latest` on. Once stable, a
// release goes out under `latest` alone and a fix under `beta` alone, and
// each release removes a `beta` it has overtaken (isStaleBeta), so
// `npm install <name>@beta` never gets a version older than `latest`.
import { existsSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'

// False while the framework packages are in beta. Set it to true once they
// are stable, so releases of soaring-symbols give them its version without
// a suffix.
export const STABLE = false

// The label in a beta's version and the dist-tag it goes out under
export const BETA = 'beta'

const packagesDir = fileURLToPath(new URL('../packages', import.meta.url))

// Their folders, relative to the repository root
export const PACKAGES = readdirSync(packagesDir)
    .filter((name) => existsSync(`${packagesDir}/${name}/package.json`))
    .map((name) => `packages/${name}`)

// The framework packages, which share mark.js and the beta rules below
export const FRAMEWORK_PACKAGES = PACKAGES.filter((dir) =>
    existsSync(`${packagesDir}/${dir.split('/')[1]}/mark.js`),
)

// The dist-tags a framework package's version goes out under: one that
// comes with a release of soaring-symbols, and a fix between two releases.
// The first is the one `npm publish --tag` takes, the rest are added after.
export const releaseTags = (stable = STABLE) =>
    stable ? ['latest'] : ['latest', BETA]
export const fixTags = (stable = STABLE) => (stable ? [BETA] : ['latest', BETA])

// A package's version and dist-tags in the release of soaring-symbols
// `core`, and how its package.json names that release: a framework
// package's dependency on it or a later patch, the draw.io libraries' exact
// devDependency, since they only build from it. `dropStaleBeta`: the
// release removes a `beta` dist-tag it has overtaken (isStaleBeta).
export const packageRelease = (dir, core, stable = STABLE) =>
    FRAMEWORK_PACKAGES.includes(dir)
        ? {
              version: releaseVersion(core, stable),
              tags: releaseTags(stable),
              dropStaleBeta: stable,
              field: 'dependencies',
              range: `~${core}`,
          }
        : {
              version: core,
              tags: ['latest'],
              dropStaleBeta: false,
              field: 'devDependencies',
              range: core,
          }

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

// Whether a `beta` dist-tag on `tagged` is behind the stable `released`:
// a beta of it or of an earlier version (1.0.1-beta.2 for 1.0.1), or an
// earlier version itself. A beta of a later one (1.0.2-beta.0) is not.
export const isStaleBeta = (tagged, released) => {
    const parts = (version) => {
        const [base, pre] = version.split('-')

        return { core: base.split('.').map(Number), pre }
    }
    const a = parts(tagged)
    const b = parts(released)
    for (let i = 0; i < 3; i++) {
        if (a.core[i] !== b.core[i]) return a.core[i] < b.core[i]
    }

    // Same x.y.z: its beta is behind it, and so is the version itself
    return true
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
