// The packages in packages/ (npm workspaces) and how their versions follow
// soaring-symbols (docs/RELEASING.md). Each release of soaring-symbols
// carries every one of them, under its own version, and each depends on the
// release it came with: the draw.io libraries (packages/drawio) build from
// it, and the framework packages (AirlineLogo, AllianceLogo) depend on it or
// a later patch.
//
// Each release carries them under its own version. A fix to the framework
// packages between two releases goes out alone, as the next beta of the next
// patch (1.0.1-beta.0 after 1.0.0), so it sorts after the release it fixes
// and before the next one. They always depend on the soaring-symbols release
// they came with or a later patch (~1.0.0), so an app with a later patch
// installed gets one copy of the catalog.
//
// Their dist-tags: a release goes out under `latest` alone and a fix under
// `beta` alone, and each release removes a `beta` it has overtaken
// (staleTags), so `npm install <name>@beta` never gets a version older than
// `latest`.
import { existsSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'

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

// How the package.json of the package in `dir` names the release of
// soaring-symbols `core` it goes out with: a framework package's dependency
// on it or a later patch, the draw.io libraries' exact devDependency, since
// they only build from it
export const coreDependency = (dir, core) =>
    FRAMEWORK_PACKAGES.includes(dir)
        ? { field: 'dependencies', range: `~${core}` }
        : { field: 'devDependencies', range: core }

// The dist-tags to remove from a package once its release `version` is out,
// given the ones it has now (npm view <name> dist-tags): a `beta` the release
// has overtaken
export const staleTags = (version, current = {}) =>
    current[BETA] && isStaleBeta(current[BETA], version) ? [BETA] : []

// The x.y.z numbers of a version, without any prerelease
const numbersOf = (version) => version.split('-')[0].split('.').map(Number)

export const nextPatch = (version) => {
    const [major, minor, patch] = numbersOf(version)

    return `${major}.${minor}.${patch + 1}`
}

const BETA_VERSION = new RegExp(`^(\\d+\\.\\d+\\.\\d+)-${BETA}\\.(\\d+)$`)

// The next beta of a fix between two releases, after soaring-symbols
// `core`, given every version the packages already have on npm: the one
// after the last beta of the next patch, or its first
export function nextFix(core, published) {
    const base = nextPatch(core)
    const taken = published
        .map((version) => version.match(BETA_VERSION))
        .filter((match) => match?.[1] === base)
        .map((match) => Number(match[2]))

    return `${base}-${BETA}.${taken.length ? Math.max(...taken) + 1 : 0}`
}

// Whether a `beta` dist-tag on `tagged` is behind the release `released`:
// a beta of it or of an earlier version (1.0.1-beta.2 for 1.0.1), or an
// earlier version itself. A beta of a later one (1.0.2-beta.0) is not.
export const isStaleBeta = (tagged, released) => {
    const a = numbersOf(tagged)
    const b = numbersOf(released)
    const i = a.findIndex((n, j) => n !== b[j])

    // Same x.y.z: its beta is behind it, and so is the version itself
    return i === -1 || a[i] < b[i]
}

// What is wrong with a package's version and its soaring-symbols
// dependency against soaring-symbols' version `core`: its own, or a
// beta of the next patch after a fix
export function checkPackageVersion({ version, dependency }, core) {
    const problems = []
    if (dependency !== `~${core}`) {
        problems.push(
            `depends on soaring-symbols "${dependency}", not ~${core}`,
        )
    }

    const base = version.match(BETA_VERSION)?.[1]
    if (version !== core && base !== nextPatch(core)) {
        problems.push(
            `is ${version}, not ${core} or a ${BETA} of ${nextPatch(core)}`,
        )
    }

    return problems
}
