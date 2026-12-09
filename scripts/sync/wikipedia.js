// Fetching and parsing English Wikipedia airline infoboxes for
// scripts/sync-data.js. The parsing helpers are pure so tests can use them.

const USER_AGENT =
    'soaring-symbols-sync/1.0 (+https://github.com/soaring-symbols/soaring-symbols)'

// Templates whose arguments are the value itself (lists, wrappers); every
// other template (citations, footnotes, dates...) is dropped
const LIST_TEMPLATES = new Set([
    'ubl',
    'unbulleted list',
    'plainlist',
    'plain list',
    'flatlist',
    'hlist',
    'nowrap',
    'small',
])

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Index just past the "}}" or "]]" that closes the bracket pair at `start`
const closingIndex = (text, start) => {
    let depth = 0
    for (let i = start; i < text.length - 1; i++) {
        const pair = text.slice(i, i + 2)
        if (pair === '{{' || pair === '[[') {
            depth++
            i++
        } else if (pair === '}}' || pair === ']]') {
            depth--
            i++
            if (depth === 0) return i + 1
        }
    }

    return text.length
}

// Split on `separator` only outside nested templates and links
const splitTopLevel = (text, separator) => {
    const parts = []
    let start = 0
    for (let i = 0; i < text.length; i++) {
        if (text.startsWith('{{', i) || text.startsWith('[[', i)) {
            i = closingIndex(text, i) - 1
        } else if (text[i] === separator) {
            parts.push(text.slice(start, i))
            start = i + 1
        }
    }
    parts.push(text.slice(start))

    return parts
}

const stripComments = (text) =>
    text
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<ref[^>/]*\/>/gi, '')
        .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')

// The "{{Infobox airline ...}}" block of a page, or '' when there is none.
// A page about an airline that was renamed may hold one infobox per name
// (Pacific Airlines also has Jetstar Pacific's): given `name`, the one whose
// `airline` is that name, or starts with it ("Jetstar Pacific Airlines"),
// otherwise the first.
export function extractInfobox(wikitext, name) {
    const infoboxes = []
    const pattern = /\{\{\s*Infobox airline/gi
    for (let match; (match = pattern.exec(wikitext));) {
        const end = closingIndex(wikitext, match.index)
        infoboxes.push(wikitext.slice(match.index, end))
        pattern.lastIndex = end
    }
    if (!name) return infoboxes[0] ?? ''

    const wanted = name.trim().toLowerCase()
    const names = infoboxes.map(
        (infobox) =>
            listItems(infoboxParams(infobox).airline)[0]?.toLowerCase() ?? '',
    )
    const exact = names.indexOf(wanted)
    const index =
        exact >= 0 ? exact : names.findIndex((n) => n.startsWith(wanted))

    return infoboxes[Math.max(index, 0)] ?? ''
}

// Infobox parameters as { lowercased name: raw value }
export function infoboxParams(infobox) {
    const inner = infobox.slice(2, -2)
    const params = {}
    for (const part of splitTopLevel(inner, '|').slice(1)) {
        const eq = part.indexOf('=')
        if (eq > 0) {
            params[part.slice(0, eq).trim().toLowerCase()] = part
                .slice(eq + 1)
                .trim()
        }
    }

    return params
}

// Plain text of a wikitext value: list templates keep their items (one per
// line), other templates, references and markup are removed
function stripMarkup(value = '') {
    const text = stripComments(value)
    let out = ''
    for (let i = 0; i < text.length; i++) {
        if (text.startsWith('{{', i)) {
            const end = closingIndex(text, i)
            const inner = text.slice(i + 2, end - 2)
            const [name, ...args] = splitTopLevel(inner, '|')
            if (LIST_TEMPLATES.has(name.trim().toLowerCase())) {
                out +=
                    '\n' +
                    args
                        .filter((arg) => !/^\s*[\w-]+\s*=/.test(arg))
                        .map((arg) => stripMarkup(arg))
                        .join('\n') +
                    '\n'
            }
            i = end - 1
        } else {
            out += text[i]
        }
    }

    return out
        .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/'{2,}/g, '')
        .replace(/&nbsp;/g, ' ')
}

// The separate items of a value: lines, bullets and ;/,-separated parts,
// without parenthetical notes such as "(formerly J5)"
export function listItems(value) {
    return stripMarkup(value)
        .replace(/\([^)]*\)/g, '')
        .split(/[\n;,]+/)
        .map((item) =>
            item
                .replace(/^[\s*#:]+/, '')
                .replace(/\s+/g, ' ')
                .trim(),
        )
        .filter(Boolean)
}

// Targets of the wiki links in a value, e.g. hub airport page titles
export function linkTargets(value = '') {
    return [...stripComments(value).matchAll(/\[\[([^\]|#]+)/g)].map((match) =>
        match[1].trim().replace(/_/g, ' '),
    )
}

// How a "ceased" value says the airline carried on under another name, e.g.
// "rebranded to Pacific Airlines" or "merged into Air India", if it does
export function carriedOn(value) {
    return stripMarkup(value)
        .match(
            /\b(?:rebranded|renamed|merged|integrated|absorbed)\b[^\n()]*/i,
        )?.[0]
        .trim()
}

// The first of `names` a value mentions, e.g. 'SkyTeam' in "[[SkyTeam]]",
// for a member only: an affiliate ("SkyTeam (affiliate)") flies under its
// parent's membership and a connecting partner (Juneyao Air in Star
// Alliance) isn't one, nor is an airline that left, "Oneworld (2012–2017)"
// or "formerly SkyTeam"
export function allianceOf(value = '', names = []) {
    const text = stripMarkup(value).toLowerCase()
    if (
        /affiliate|connecting partner|formerly|\b\d{4}\s*[–-]\s*\d{4}\b/.test(
            text,
        )
    ) {
        return undefined
    }
    const found = names
        .map((name) => ({ name, at: text.indexOf(name.toLowerCase()) }))
        .filter(({ at }) => at >= 0)
        .sort((a, b) => a.at - b.at)

    return found[0]?.name
}

// The first four-digit year in a value, e.g. a "ceased" date
export function firstYear(value = '') {
    const match = stripComments(value).match(/\b(1[89]\d\d|20\d\d)\b/)

    return match ? Number(match[1]) : undefined
}

// Every "<date> (as Name)" in a value, in order, e.g. "1968 (as Sahakol
// Air)" in a "founded": the year before the note, when there is one, and
// the name without links or italics
export function namedDates(value = '') {
    const text = stripComments(value)
    const dates = []
    const pattern = /\(\s*as\s+([^()]+?)\s*\)/gi
    let last = 0
    for (let match; (match = pattern.exec(text));) {
        const years = [
            ...text
                .slice(last, match.index)
                .matchAll(/\b(1[89]\d\d|20\d\d)\b/g),
        ]
        const name = match[1]
            .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
            .replace(/'{2,}/g, '')
            .trim()
        if (name)
            dates.push({ year: Number(years.at(-1)?.[1]) || undefined, name })
        last = match.index + match[0].length
    }

    return dates
}

// The names an airline flew under before `current`, from the "(as ...)"
// notes of its "founded" and "commenced" dates, oldest first. Each name a
// later one replaced gets `until`, the later one's year. The latest name is
// the current one, however the infobox spells it ("LATAM Brasil"), unless it
// is the only one: "founded 1932 (as Tata Airlines)" says the airline once
// had that name, but not until when, so it gets `since` instead.
export function formerNames(params, current) {
    const seen = new Map()
    for (const { year, name } of [
        ...namedDates(params.founded),
        ...namedDates(params.commenced),
    ]) {
        const key = name.toLowerCase()
        if (year && !(seen.get(key)?.year <= year))
            seen.set(key, { year, name })
    }
    const chain = [...seen.values()].sort((a, b) => a.year - b.year)

    if (chain.length === 1) {
        const [{ year, name }] = chain

        return name.toLowerCase() === current.toLowerCase()
            ? []
            : [{ name, since: year }]
    }

    return chain
        .slice(0, -1)
        .flatMap(({ name }, i) =>
            name.toLowerCase() === current.toLowerCase()
                ? []
                : [{ name, until: chain[i + 1].year }],
        )
}

// The first sentence of a page's lead, as plain text: before its first
// heading, without templates (the infobox, hatnotes) or files. It ends at a
// full stop followed by a capital, so "S.A. de C.V." and "Inc. is" stay in
export function openingSentence(wikitext = '') {
    let text = stripComments(wikitext.split(/\n==[^=]/)[0])
    for (
        let at = text.search(/\[\[(?:File|Image):/i);
        at >= 0;
        at = text.search(/\[\[(?:File|Image):/i)
    ) {
        text = text.slice(0, at) + text.slice(closingIndex(text, at))
    }

    return stripMarkup(text)
        .replace(/\s+/g, ' ')
        .trim()
        .split(/(?<=\.)\s+(?=[A-Z])/)[0]
}

// The business model a page's opening sentence names, e.g. 'low-cost' for
// "is an Indian low-cost airline", if it names one. A flag carrier or
// national airline that names none is taken as full-service, as nearly every
// one in the catalog is (Aer Lingus and airBaltic are hybrid)
export function businessModelOf(wikitext) {
    const sentence = openingSentence(wikitext).toLowerCase()
    const models = [
        ['ultra-low-cost', /ultra[- ]low[- ]cost/],
        ['hybrid', /\bhybrid (?:airline|carrier)/],
        ['low-cost', /low[- ](?:cost|fare)|\bbudget (?:airline|carrier)/],
        ['full-service', /full[- ]service/],
        ['leisure', /\bleisure (?:airline|carrier)|scheduled and charter/],
        ['charter', /\bcharter (?:airline|carrier)/],
        ['full-service', /flag carrier|national (?:airline|carrier)/],
    ]

    return models.find(([, pattern]) => pattern.test(sentence))?.[0]
}

// GET a MediaWiki API, retrying with backoff when rate limited
async function api(host, params) {
    const url =
        `https://${host}/w/api.php?` +
        new URLSearchParams({ format: 'json', formatversion: '2', ...params })
    for (let attempt = 1; attempt <= 6; attempt++) {
        await sleep(attempt === 1 ? 1000 : 5000 * attempt)
        const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
        const body = await res.text()
        if (res.ok) {
            try {
                return JSON.parse(body)
            } catch {
                // Rate-limit notices come back as plain text; retry
            }
        }
    }
    throw new Error(`MediaWiki API kept failing: ${url.slice(0, 200)}`)
}

// Follow normalization and redirects reported by a query response
const resolver = (query) => {
    const alias = {}
    for (const entry of [
        ...(query.normalized ?? []),
        ...(query.redirects ?? []),
    ]) {
        alias[entry.from] = entry.to
    }

    return (title) => {
        let current = title
        const seen = new Set()
        while (alias[current] && !seen.has(current)) {
            seen.add(current)
            current = alias[current]
        }

        return current
    }
}

// One value per requested page title, read with `pick` from a batched
// query (redirects followed); `pick` gets undefined for missing pages
async function queryPages(titles, params, pick, batchSize) {
    const result = {}
    for (let i = 0; i < titles.length; i += batchSize) {
        const batch = titles.slice(i, i + batchSize)
        const { query } = await api('en.wikipedia.org', {
            action: 'query',
            redirects: '1',
            titles: batch.join('|'),
            ...params,
        })
        const resolve = resolver(query)
        const byTitle = Object.fromEntries(
            query.pages.map((page) => [page.title, page]),
        )
        for (const title of batch) result[title] = pick(byTitle[resolve(title)])
    }

    return result
}

// Wikitext of each page, keyed by the requested title; '' for missing pages
export const fetchPages = (titles) =>
    queryPages(
        titles,
        { prop: 'revisions', rvprop: 'content', rvslots: 'main' },
        (page) => page?.revisions?.[0]?.slots?.main?.content ?? '',
        20,
    )

// The airports behind hub page titles, from Wikidata: each title's IATA code
// (P238) and coordinates (P625, rounded to two decimals, about a kilometre),
// e.g. { 'Noi Bai International Airport': { iata: 'HAN', lat: 21.22,
// lon: 105.81 } }; undefined for a page Wikidata has no item for
export async function fetchAirports(titles) {
    const unique = [...new Set(titles)]
    const itemByTitle = await queryPages(
        unique,
        { prop: 'pageprops', ppprop: 'wikibase_item' },
        (page) => page?.pageprops?.wikibase_item,
        50,
    )

    const items = [...new Set(Object.values(itemByTitle).filter(Boolean))]
    const airportByItem = {}
    const round = (n) => Math.round(n * 100) / 100
    for (let i = 0; i < items.length; i += 50) {
        const { entities } = await api('www.wikidata.org', {
            action: 'wbgetentities',
            ids: items.slice(i, i + 50).join('|'),
            props: 'claims',
            formatversion: '1',
        })
        for (const [id, entity] of Object.entries(entities)) {
            const value = (property) =>
                entity.claims?.[property]?.[0]?.mainsnak?.datavalue?.value
            const place = value('P625')
            airportByItem[id] = {
                iata: value('P238'),
                ...(place && {
                    lat: round(place.latitude),
                    lon: round(place.longitude),
                }),
            }
        }
    }

    return Object.fromEntries(
        unique.map((title) => [title, airportByItem[itemByTitle[title]]]),
    )
}

// The IATA code of each hub page title, e.g. { 'Noi Bai International
// Airport': 'HAN' }
export async function fetchAirportCodes(titles) {
    const airports = await fetchAirports(titles)

    return Object.fromEntries(
        Object.entries(airports).map(([title, airport]) => [
            title,
            airport?.iata,
        ]),
    )
}

export const pageUrl = (title) =>
    `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
