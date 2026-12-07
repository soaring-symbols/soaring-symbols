// Make a GitHub release a copy of its notes file, releases/v<version>.md:
// its title (v<version> - <title>) and its notes without the frontmatter.
// Run by the workflows, never by hand: release.yml creates the release when
// its tag is pushed, release-notes.yml copies later edits of the file.
//
// Usage: node scripts/publish-release.js <tag> [--create]
//   --create: create the release when it has none (from the tag, which
//             must be pushed), with only a compare link when the tag has no
//             notes file; without it, a tag without a release is skipped
//
// Editing a release notifies no one, and a release that already matches
// its file is left alone.
import { spawnSync } from 'child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { parseArgs } from 'util'
import {
    compareLine,
    frontmatterField,
    previousTag,
    releaseFile,
    releaseTitle,
    splitNotesFile,
} from './release-notes.js'

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { create: { type: 'boolean', default: false } },
})
const tag = positionals[0]
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '')) {
    console.error('Usage: node scripts/publish-release.js <tag> [--create]')
    process.exit(1)
}
const version = tag.slice(1)

const gh = (args, options = {}) =>
    spawnSync('gh', args, { encoding: 'utf8', ...options })

let title, notes
if (existsSync(releaseFile(version))) {
    const { frontmatter, body } = splitNotesFile(
        readFileSync(releaseFile(version), 'utf8'),
    )
    title = releaseTitle(version, frontmatterField(frontmatter, 'title'))
    notes = body.trim()
} else {
    title = releaseTitle(version)
    notes = compareLine({ from: previousTag(tag), version })
}

const current = gh(['release', 'view', tag, '--json', 'name,body'])
if (current.status !== 0 && !values.create) {
    console.log(`${tag} has no release yet: release.yml creates it.`)
    process.exit(0)
}

const notesFile = join(mkdtempSync(join(tmpdir(), 'release-')), 'notes.md')
writeFileSync(notesFile, `${notes}\n`)

if (current.status !== 0) {
    const result = gh(
        [
            'release',
            'create',
            tag,
            '--verify-tag',
            '--title',
            title,
            '--notes-file',
            notesFile,
        ],
        { stdio: 'inherit' },
    )
    if (result.status !== 0) process.exit(1)
    console.log(`Published the release ${title}.`)
    process.exit(0)
}

const release = JSON.parse(current.stdout)
if (
    release.name === title &&
    release.body.replaceAll('\r', '').trim() === notes
) {
    console.log(`${tag} is up to date.`)
    process.exit(0)
}

const result = gh(
    ['release', 'edit', tag, '--title', title, '--notes-file', notesFile],
    { stdio: 'inherit' },
)
if (result.status !== 0) process.exit(1)
console.log(`Updated the release ${title}.`)
