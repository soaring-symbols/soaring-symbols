import airlines from './airlines.json' with { type: 'json' }
import alliances from './alliances.json' with { type: 'json' }

// Same list as utils/index.js, which can't be imported here: it uses fs
const ASSET_TYPES = ['icon', 'logo', 'logo-stacked', 'tail']
// An alliance has no tail
const ALLIANCE_ASSET_TYPES = ['icon', 'logo']
// The package's own version, which scripts/build.js writes in place of the
// placeholder, so getAssetUrl() links the files of this very release
const VERSION = '0.0.0-development'
const CDN_URL = `https://cdn.jsdelivr.net/npm/soaring-symbols@${VERSION}/dist`

const byIata = new Map()
const byIcao = new Map()
const bySlug = new Map()
const byName = new Map()
const byFormerIata = new Map()
const byFormerIcao = new Map()
// Every airline holding a code, current or former, in catalog (name) order
const holders = new Map()
const formerHolders = new Map()

const addHolder = (map, code, airline) => {
    if (!code) return
    const key = code.toUpperCase()
    const list = map.get(key) ?? []
    if (!list.includes(airline)) map.set(key, [...list, airline])
}

const deepFreeze = (value) => {
    if (value && typeof value === 'object') {
        Object.values(value).forEach(deepFreeze)
        Object.freeze(value)
    }

    return value
}

// Codes of airlines that ceased operations get reassigned, so a code can
// belong to one active airline and any number of defunct ones. The active
// airline wins; among defunct ones, the first by name does. A brand that
// flies under its parent's codes (Hawaiian Airlines under Alaska Airlines)
// shares them with the parent, which wins. An IATA code IATA gave to two
// airlines (a controlled duplicate) finds the holder without the asterisk,
// i.e. without `iata_duplicate`.
const setCode = (map, code, airline, { iata = false } = {}) => {
    if (!code) return
    const key = code.toUpperCase()
    const current = map.get(key)
    if (
        !current ||
        (current.defunct && !airline.defunct) ||
        (!airline.defunct && current.parent === airline.slug) ||
        (iata &&
            !airline.defunct &&
            current.iata_duplicate &&
            !airline.iata_duplicate)
    ) {
        map.set(key, airline)
    }
}

for (const airline of airlines) {
    deepFreeze(airline)
    setCode(byIata, airline.iata, airline, { iata: true })
    // IATA writes a controlled duplicate with an asterisk ("SL*"), which
    // finds the starred holder
    if (airline.iata_duplicate) setCode(byIata, `${airline.iata}*`, airline)
    setCode(byIcao, airline.icao, airline)
    addHolder(holders, airline.iata, airline)
    addHolder(holders, airline.icao, airline)
    bySlug.set(airline.slug, airline)
    byName.set(airline.name.toLowerCase(), airline)
}
// An airline is also found by its aliases and their slugs (SWISS for Swiss
// International Air Lines), which no other airline may use
for (const airline of airlines) {
    for (const { name, slug } of airline.aliases ?? []) {
        if (slug && !bySlug.has(slug)) bySlug.set(slug, airline)
        if (!byName.has(name.toLowerCase())) {
            byName.set(name.toLowerCase(), airline)
        }
    }
}
// A renamed airline is also found by the slugs and names it had before, which
// no other airline may use, and by its former codes, which another airline
// may hold now
for (const airline of airlines) {
    for (const { name, slug, iata, icao } of airline.former ?? []) {
        if (slug && !bySlug.has(slug)) bySlug.set(slug, airline)
        if (name && !byName.has(name.toLowerCase())) {
            byName.set(name.toLowerCase(), airline)
        }
        setCode(byFormerIata, iata, airline)
        setCode(byFormerIcao, icao, airline)
        addHolder(formerHolders, iata, airline)
        addHolder(formerHolders, icao, airline)
    }
}

// Alliances by slug and by name, both lowercase
const alliancesByKey = new Map()
for (const alliance of alliances) {
    deepFreeze(alliance)
    alliancesByKey.set(alliance.slug, alliance)
    alliancesByKey.set(alliance.name.toLowerCase(), alliance)
}

/**
 * All airlines, sorted by name. The array is a fresh copy; the airline
 * objects are frozen.
 */
function listAirlines() {
    return airlines.slice()
}

/**
 * Find an airline by IATA code, ICAO code, slug or name (case-insensitive),
 * tried in that order. A code shared with a defunct airline finds the
 * active one, a code a brand shares with its parent finds the parent, and an
 * IATA code IATA gave to two airlines finds the one without `iata_duplicate`
 * and, written with IATA's asterisk ("SL*"), the one with it. An airline is
 * also found by its aliases (`aliases`) and their slugs. A renamed
 * airline is also found by its former slugs and names, and returned with its
 * current slug; a former code (`former`) finds it only when no airline has
 * that code now.
 */
function getAirline(query) {
    if (typeof query !== 'string' || !query.trim()) return undefined
    const q = query.trim()
    const upper = q.toUpperCase()
    const lower = q.toLowerCase()

    return (
        byIata.get(upper) ||
        byIcao.get(upper) ||
        bySlug.get(lower) ||
        byName.get(lower) ||
        byFormerIata.get(upper) ||
        byFormerIcao.get(upper)
    )
}

/**
 * Every airline holding an IATA or ICAO code (case-insensitive), where
 * getAirline() returns one: a code reassigned from a defunct airline, one a
 * brand shares with its parent, or an IATA controlled duplicate. The airline
 * getAirline() finds by the code comes first, then the other active ones, then
 * the defunct ones, each by name. With `former: true`, airlines that held the
 * code before (`former`) follow, in the same order. Returns a fresh array,
 * empty when no airline holds the code.
 */
function findAirlines(code, options = {}) {
    if (typeof code !== 'string' || !code.trim()) return []
    const key = code.trim().toUpperCase()
    const rank = (list) => {
        const first = byIata.get(key) || byIcao.get(key)

        return [...list].sort(
            (a, b) =>
                (b === first) - (a === first) ||
                Boolean(a.defunct) - Boolean(b.defunct),
        )
    }
    const current = holders.get(key) ?? []
    if (!options.former) return rank(current)
    const former = (formerHolders.get(key) ?? []).filter(
        (airline) => !current.includes(airline),
    )

    return [...rank(current), ...rank(former)]
}

/**
 * All alliances, sorted by name, the ones airlines name in `alliance`
 * included when they have no SVGs yet (empty `assets`). The array is a fresh
 * copy; the alliance objects are frozen.
 */
function listAlliances() {
    return alliances.slice()
}

/**
 * Find an alliance by name, as airlines write it in `alliance` (e.g.
 * "Star Alliance"), or by slug ("star-alliance"), case-insensitive.
 */
function getAlliance(query) {
    if (typeof query !== 'string' || !query.trim()) return undefined

    return alliancesByKey.get(query.trim().toLowerCase())
}

// The package path of one file of an airline's or alliance's marks, under
// `root` (assets or alliances), or undefined when there is no such file
const markPath = (root, types, entry, type, options) => {
    if (!types.includes(type)) {
        throw new TypeError(
            `Unknown asset type "${type}", expected one of: ${types.join(', ')}`,
        )
    }
    const { since, tail } = options
    if (tail !== undefined && type !== 'tail') {
        throw new TypeError('`tail` picks one of the tails, for type "tail"')
    }
    if (tail !== undefined && since !== undefined) {
        throw new TypeError('Pass either `since` or `tail`, not both')
    }
    // The set of marks asked for and its folder under the airline's
    const [assets, sub] =
        tail !== undefined
            ? [
                  entry?.tails?.find((other) => other.slug === tail)?.assets,
                  `/tails/${tail}`,
              ]
            : since !== undefined
              ? [
                    entry?.history?.find((mark) => mark.since === since)
                        ?.assets,
                    `/history/${since}`,
                ]
              : [entry?.assets, '']
    const asset = assets?.[type]
    const mono = Boolean(options.mono)
    const dark = Boolean(options.dark)
    if (mono && dark) {
        throw new TypeError('Pass either `mono` or `dark`, not both')
    }
    const variant = mono ? 'mono' : dark ? 'dark' : 'color'
    if (!asset?.[variant]) return undefined
    const suffix = variant === 'color' ? '' : `-${variant}`

    return `soaring-symbols/${root}/${entry.slug}${sub}/${type}${suffix}.svg`
}

/**
 * Package path of one asset file, e.g.
 * 'soaring-symbols/airlines/vietnam-airlines/logo.svg'. With `mono`, the
 * monochrome file; with `dark`, the one for dark backgrounds
 * ('.../logo-dark.svg'); never both. With `since`, the file
 * of an older mark from the airline's `history`, e.g.
 * 'soaring-symbols/airlines/sun-phuquoc-airways/history/2025/logo.svg'.
 * With `tail`, the slug of one of the airline's `tails`, the file of that
 * other tail design, for type 'tail' only and never with `since`, e.g.
 * 'soaring-symbols/airlines/jetblue-airways/tails/dots/tail.svg'.
 * Returns undefined when the airline, that mark or that file does not exist.
 */
function getAssetPath(airline, type, options = {}) {
    const entry = typeof airline === 'string' ? getAirline(airline) : airline

    return markPath('airlines', ASSET_TYPES, entry, type, options)
}

/**
 * Package path of one file of an alliance's marks, icon or logo, e.g.
 * 'soaring-symbols/alliances/star-alliance/logo.svg'; `mono`, `dark` and
 * `since` work as in getAssetPath(). Returns undefined when the alliance,
 * that mark or that file does not exist.
 */
function getAllianceAssetPath(alliance, type, options = {}) {
    const entry =
        typeof alliance === 'string' ? getAlliance(alliance) : alliance

    return markPath('alliances', ALLIANCE_ASSET_TYPES, entry, type, options)
}

// A package path from markPath() as a URL under `baseUrl`, which stands for
// the package's dist/ folder
const markUrl = (path, options) => {
    if (!path) return undefined
    const base = (options.baseUrl ?? CDN_URL).replace(/\/+$/, '')

    return `${base}/${path.slice('soaring-symbols/'.length)}`
}

/**
 * URL of one asset file, for an `<img>` or a CSS background: by default on
 * jsDelivr, pinned to this release, e.g.
 * 'https://cdn.jsdelivr.net/npm/soaring-symbols@0.6.2/dist/airlines/vietnam-airlines/logo.svg'.
 * `options.baseUrl` puts it under another copy of the package's dist/
 * folder (a self-hosted one, say). `mono`, `dark`, `since` and `tail` work
 * as in getAssetPath(). Returns undefined when that file does not exist.
 */
function getAssetUrl(airline, type, options = {}) {
    return markUrl(getAssetPath(airline, type, options), options)
}

/**
 * URL of one file of an alliance's marks, as getAssetUrl() for an airline.
 */
function getAllianceAssetUrl(alliance, type, options = {}) {
    return markUrl(getAllianceAssetPath(alliance, type, options), options)
}

export {
    listAirlines,
    getAirline,
    findAirlines,
    getAssetPath,
    getAssetUrl,
    listAlliances,
    getAlliance,
    getAllianceAssetPath,
    getAllianceAssetUrl,
}
