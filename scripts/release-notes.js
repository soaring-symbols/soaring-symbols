// Draft a release's notes from the Conventional Commits since the previous
// tag. The draft is the starting point for the notes written by hand in
// releases/unreleased.md before the release, which `npm run release` refuses
// to run without and turns into releases/v<version>.md ("Releasing" in
// docs/RELEASING.md). The GitHub releases are copies of those files.
//
// Usage: node scripts/release-notes.js [--from <ref>] [--to <ref>] [--version <x.y.z>] [--write]
//   --from:    the previous release (default: the latest v* tag before --to)
//   --to:      the release commit (default: HEAD)
//   --version: the release the notes are for (default: package.json's)
//   --write:   start releases/unreleased.md from the draft's sections, for
//              the summary and the rewording; never over an existing one
//
// Commits are grouped by type: breaking changes (`!` or a `BREAKING CHANGE:`
// footer), airlines (commits that touch only the catalog and the SVGs),
// features and fixes. Docs, chores, CI, refactors, tests and the release
// commits are left out. The draft lists every commit, so a change made and
// undone within the release still shows up: rewrite it for the net result.
import { spawnSync } from 'child_process'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { parseArgs } from 'util'
import { withParentCodes } from '../utils/parent-codes.js'

export const REPO_URL = 'https://github.com/soaring-symbols/soaring-symbols'

// Files that make a commit an airline change rather than a tooling one
// (airline marks were in assets/ before 0.6)
const DATA_FILE =
    /^(airlines\.json|alliances\.json|airports\.json|published-slugs\.json|airlines\/|assets\/|alliances\/)/

const SUBJECT =
    /^(?<type>\w+)(?:\((?<scope>[^)]*)\))?(?<bang>!)?: (?<summary>.+)$/

// A pull request number in a subject, e.g. ` (#91)`
const PR_REF = / \(#\d+\)/g

const SECTIONS = [
    ['breaking', 'Breaking changes'],
    ['features', 'Features'],
    ['airlines', 'Airlines'],
    ['fixes', 'Fixes'],
]

// An airline's lines, as the notes write them: each airline that "Add …"
// names (by name or alias, joined by commas or "and") gets its IATA and ICAO
// codes after it, unless the line gives them already, and a line that only
// lists airlines becomes one line each, "Add Air Busan (BX, ABL)" then "Add
// Air Seoul (RS, ASV)". A line with more to say, such as the marks they
// share, stays one line
export function airlineLines(entry, airlines) {
    const match = /^Add (.+)$/.exec(entry)
    if (!match) return [entry]
    const byName = new Map(
        airlines.flatMap((airline) =>
            [
                airline.name,
                ...(airline.aliases ?? []).map(({ name }) => name),
            ].map((name) => [name.toLowerCase(), airline]),
        ),
    )
    // The names and what joins them, never splitting inside parentheses
    const parts = match[1].split(/(, | and )(?![^(]*\))/)
    const named = parts.map((part, i) => {
        if (i % 2) return { part }
        const name = part.replace(/ \([^)]*\)$/, '')
        const airline = byName.get(name.toLowerCase())
        if (!airline || name !== part) return { part, airline }
        const codes = [airline.iata, airline.icao].filter(Boolean).join(', ')

        return { part: codes ? `${part} (${codes})` : part, airline }
    })
    const names = named.filter((_, i) => i % 2 === 0)
    if (names.length > 1 && names.every(({ airline }) => airline)) {
        return names.map(({ part }) => `Add ${part}`)
    }

    return [`Add ${named.map(({ part }) => part).join('')}`]
}

// Sort commits into the release notes' sections, oldest first.
// Each commit is { subject, body, files }; with `airlines`, the catalog,
// each airline added gets its codes and a line of its own (airlineLines).
export function groupCommits(commits, { airlines = [] } = {}) {
    const groups = Object.fromEntries(SECTIONS.map(([key]) => [key, []]))
    for (const { subject, body = '', files = [] } of commits) {
        const match = SUBJECT.exec(subject.trim())
        if (!match) continue
        const { type, scope, bang, summary } = match.groups
        if (type === 'chore' && scope === 'release') continue

        const entry = summary.charAt(0).toUpperCase() + summary.slice(1)
        const breaking = bang || /^BREAKING[ -]CHANGE: /m.test(body)
        const dataOnly =
            files.length > 0 && files.every((file) => DATA_FILE.test(file))

        if (breaking) groups.breaking.push(entry)
        // An airline's line drops its pull request: one that also brought a
        // feature or a fix is linked there already, so it would show twice
        else if (dataOnly && ['feat', 'fix', 'chore'].includes(type))
            groups.airlines.push(
                ...airlineLines(entry.replace(PR_REF, ''), airlines),
            )
        else if (type === 'feat') groups.features.push(entry)
        else if (type === 'fix' || type === 'perf') groups.fixes.push(entry)
    }

    return groups
}

// Each release's notes, as published on its GitHub release, and the notes
// for the next one, written before it is cut
export const RELEASES_DIR = 'releases'
export const UNRELEASED = `${RELEASES_DIR}/unreleased.md`
export const releaseFile = (version) => `${RELEASES_DIR}/v${version}.md`

// The sections of the notes, without the compare link
function renderSections(groups) {
    const sections = SECTIONS.filter(([key]) => groups[key].length).map(
        ([key, title]) =>
            `### ${title}\n\n${groups[key].map((entry) => `- ${entry}`).join('\n')}`,
    )
    if (!sections.length)
        sections.push('Maintenance release with no user-facing changes.')

    return sections.join('\n\n')
}

// The line that ends every release's notes
export function compareLine({ from, version }) {
    const compare = from
        ? `${REPO_URL}/compare/${from}...v${version}`
        : `${REPO_URL}/commits/v${version}`

    return `**Full Changelog**: <${compare}>`
}

// Markdown for a GitHub release body
export function renderNotes(groups, { from, version }) {
    return `${renderSections(groups)}\n\n${compareLine({ from, version })}\n`
}

// A notes file: its frontmatter (the release's `title`, its `date` once
// released and its `authors`, GitHub usernames or `{ name, icon, color, to }`
// for those without one) as YAML lines, and the notes
export function splitNotesFile(text) {
    const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text)

    return match
        ? { frontmatter: match[1], body: match[2] }
        : { frontmatter: '', body: text }
}

// A plain or quoted scalar from the frontmatter, or undefined when empty
export function frontmatterField(frontmatter, key) {
    const value = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm')
        .exec(frontmatter)?.[1]
        ?.trim()
    if (!value) return undefined
    if (value.startsWith('"')) return JSON.parse(value)
    if (value.startsWith("'")) return value.slice(1, -1).replaceAll("''", "'")

    return value
}

// The `authors` block of the frontmatter, its lines as written
function authorsBlock(frontmatter) {
    return /^authors:.*(?:\n[ \t].*)*/m.exec(frontmatter)?.[0]
}

// The frontmatter lines crediting one GitHub user, none without one
function authorsLines(login) {
    return login ? ['authors:', `  - ${login}`] : []
}

// What keeps hand-written notes from being released, if anything: they need
// their one-sentence summary first, before any section, and leave the
// compare link to the release. A title is optional
export function notesProblem(text) {
    const { body } = splitNotesFile(text)
    const notes = body.trim()
    if (!notes) return 'They are empty.'
    if (/^(#|[-*] )/.test(notes))
        return 'They start with a section: write the one-sentence summary first.'
    if (notes.includes('**Full Changelog**'))
        return 'They have a compare link: the release adds it.'
}

// The released file: the title, if any, and the authors of the hand-written
// notes (the given ones when they have none), the release's date, the notes
// and the compare link
export function finishNotes(text, { from, version, date, author }) {
    const { frontmatter, body } = splitNotesFile(text)
    const title = frontmatterField(frontmatter, 'title')
    const authorLines =
        authorsBlock(frontmatter)?.split('\n') ?? authorsLines(author)

    return [
        '---',
        ...(title ? [`title: ${JSON.stringify(title)}`] : []),
        `date: ${date}`,
        ...authorLines,
        '---',
        '',
        body.trim(),
        '',
        compareLine({ from, version }),
        '',
    ].join('\n')
}

// A GitHub release's title: the version, and the release's name when it has
// one (v0.7.0 - Name)
export function releaseTitle(version, title) {
    return title ? `v${version} - ${title}` : `v${version}`
}

const git = (args) => {
    const result = spawnSync('git', args, { encoding: 'utf8' })
    if (result.status !== 0) {
        throw new Error(`git ${args.join(' ')} failed: ${result.stderr.trim()}`)
    }

    return result.stdout
}

// The GitHub CLI's user, who is credited for a release whose notes name no
// author, or undefined without one
export function githubUser() {
    const result = spawnSync('gh', ['api', 'user', '--jq', '.login'], {
        encoding: 'utf8',
    })

    return result.status === 0 ? result.stdout.trim() || undefined : undefined
}

// The latest v* tag before `to` (so `to` may be a tagged release), or
// undefined before the first one
export function previousTag(to = 'HEAD') {
    const result = spawnSync(
        'git',
        ['describe', '--tags', '--abbrev=0', '--match', 'v*', `${to}^`],
        { encoding: 'utf8' },
    )

    return result.status === 0 ? result.stdout.trim() : undefined
}

// Commits in from..to (all of `to` without `from`), oldest first
export function readCommits(from, to = 'HEAD') {
    const range = from ? `${from}..${to}` : to
    const out = git([
        'log',
        '--reverse',
        '--no-merges',
        '--name-only',
        '--format=%x1e%s%x1f%b%x1f',
        range,
    ])

    return out
        .split('\x1e')
        .filter(Boolean)
        .map((record) => {
            const [subject, body, files] = record.split('\x1f')

            return {
                subject,
                body: body.trim(),
                files: files.split('\n').filter(Boolean),
            }
        })
}

// The catalog at `to`, for the codes of the airlines a release adds
function readAirlines(to = 'HEAD') {
    return withParentCodes(JSON.parse(git(['show', `${to}:airlines.json`])))
}

export function releaseNotes({ from, to = 'HEAD', version }) {
    return renderNotes(
        groupCommits(readCommits(from, to), { airlines: readAirlines(to) }),
        { from, version },
    )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { values } = parseArgs({
        options: {
            from: { type: 'string' },
            to: { type: 'string', default: 'HEAD' },
            version: { type: 'string' },
            write: { type: 'boolean', default: false },
        },
    })
    const version =
        values.version ??
        JSON.parse(readFileSync('package.json', 'utf8')).version
    const from = values.from ?? previousTag(values.to)
    if (values.write) {
        if (existsSync(UNRELEASED)) {
            console.error(`${UNRELEASED} exists already; edit it instead.`)
            process.exit(1)
        }
        const groups = groupCommits(readCommits(from, values.to), {
            airlines: readAirlines(values.to),
        })
        const authors = authorsLines(githubUser())
        const frontmatter = authors.length
            ? `${['---', ...authors, '---'].join('\n')}\n\n`
            : ''
        writeFileSync(UNRELEASED, `${frontmatter}${renderSections(groups)}\n`)
        console.log(
            `Wrote ${UNRELEASED} from the commits since ${from ?? 'the start'}.` +
                '\nWrite its one-sentence summary first and rewrite each line for readers.',
        )
    } else {
        process.stdout.write(releaseNotes({ from, to: values.to, version }))
    }
}
