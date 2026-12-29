// The two shapes of the airline catalog. The repo keeps only the fields people
// write, `slug` included (normalizeCatalog); the build adds `assets` and
// `history`, which come from the SVGs on disk, the slugs of aliases and
// former names (in `aliases` and `former`), the slug and assets of each other
// tail (in `tails`), and `predecessors`, the reverse of `successor`, to the copy it publishes
// (publishCatalog). A cargo brand flying under its parent's codes gets those
// and the country there too (utils/parent-codes.js).
// Keeping generated fields out of the repo means a pull request that adds an
// airline only touches its own entry.
import sortBy from 'lodash.sortby'
import {
    AIRLINES_DIR,
    ALLIANCES_DIR,
    assetTypes,
    borrowedTypes,
    borrowedEra,
    getAirlineAssets,
    getAirlineTails,
    hasOwnMarks,
    getAirlineHistory,
    toFullHex,
    toSlug,
} from './index.js'
import { withParentCodes, withoutParentCodes } from './parent-codes.js'
import { airlineFields, allianceFields } from './schema.js'

// Fields only the published catalog has
const GENERATED_FIELDS = ['assets', 'history', 'predecessors']

// The items of `aliases` or `former` without the `slug` the build adds
const withoutSlugs = (items) => items.map(({ slug, ...item }) => item)

const ALIAS_FIELDS = ['name', 'slug']
const FORMER_FIELDS = ['name', 'slug', 'iata', 'icao', 'callsign', 'until']

// The items of `aliases` or `former` with the slug of each name that differs
// from the airline's own
const withSlugs = (items, airline, fields) =>
    items.map((item) => {
        const slug = item.name && toSlug(item.name)

        return orderKeys(
            { ...item, ...(slug && slug !== airline.slug && { slug }) },
            fields,
        )
    })

// A copy of the object with its keys in the given order; unknown keys go
// last so the schema check can report them
const orderKeys = (object, fields) =>
    Object.fromEntries(
        Object.entries(object).sort(
            ([a], [b]) =>
                (fields.indexOf(a) + 1 || Infinity) -
                (fields.indexOf(b) + 1 || Infinity),
        ),
    )

// A catalog as the repo keeps it, airlines or alliances: sorted by name,
// keys in the schema's order (`fields`), colors in six-digit lowercase hex,
// a `slug` from the name where an entry has none yet, no generated fields
// and no flag that is `false`, which says the same as leaving it out
const normalizeEntries = (entries, fields) =>
    sortBy(entries, (a) => a.name.toLowerCase()).map((item) => {
        const entry = Object.fromEntries(
            Object.entries(item).filter(
                ([key, value]) =>
                    !GENERATED_FIELDS.includes(key) && value !== false,
            ),
        )
        entry.slug ??= toSlug(entry.name)
        // An older mark's credit is kept in `attribution` with its year
        const older = (item.history ?? []).flatMap((mark) =>
            (mark.attribution ?? []).map((credit) => ({
                since: mark.since,
                ...credit,
            })),
        )
        if (older.length)
            entry.attribution = [...(entry.attribution ?? []), ...older]
        for (const field of ['aliases', 'former']) {
            if (Array.isArray(entry[field]))
                entry[field] = withoutSlugs(entry[field])
        }
        // Each of `tails` is only its name in the repo
        if (Array.isArray(entry.tails))
            entry.tails = entry.tails.map(({ name }) => ({ name }))
        if (entry.branding?.primary_color) {
            entry.branding = {
                ...entry.branding,
                primary_color: toFullHex(entry.branding.primary_color),
            }
        }

        return orderKeys(entry, fields)
    })

// An airline catalog also leaves out the codes and country a cargo brand only
// repeats from its parent
const normalizeCatalog = (airlines) =>
    withoutParentCodes(normalizeEntries(airlines, airlineFields))

// The slugs of the defunct airlines each airline carried on, by its slug:
// those whose `successor` names it, the earliest to cease first
const getPredecessors = (airlines) => {
    const predecessors = new Map()
    const ceased = sortBy(
        airlines.filter((a) => a.successor),
        (a) => a.ceased ?? Infinity,
    )
    for (const a of ceased) {
        predecessors.set(a.successor, [
            ...(predecessors.get(a.successor) ?? []),
            a.slug,
        ])
    }

    return predecessors
}

// The older marks in <assetsDir>/<slug>/history/, oldest first, each used
// until the next one and the last until the current marks (branding.since,
// which validation requires then)
const publishedHistory = (entry, assetsDir) => {
    const older = getAirlineHistory(entry.slug, assetsDir)

    return older.map(({ since, name, assets }, i) => {
        // Left out when branding.since is missing, which validation reports
        const until = older[i + 1]?.since ?? entry.branding?.since
        const attribution = creditsFor(entry.attribution, since)

        return {
            since,
            ...(until && { until }),
            name,
            ...(attribution.length && { attribution }),
            assets,
        }
    })
}

// The `attribution` items of one older mark, by its year, without `since`
const creditsFor = (attribution = [], since) =>
    attribution
        .filter((item) => item.since === since)
        .map(({ since, ...item }) => item)

// The `attribution` items of the current marks, and those whose `since`
// names no older mark, kept with it so validation reports them
const currentCredits = (attribution = [], history) =>
    attribution.filter(
        ({ since }) =>
            since === undefined ||
            !history.some((mark) => mark.since === since),
    )

// The catalog as the package ships it: every entry also gets the `assets`
// found in `assetsDir`, the `history` of its older marks when it has any
// (each with the years it was used and the name on it),
// the slug of each alias and former name that has another one (in `aliases`
// and `former`), and
// `predecessors`
// when it carried on a defunct airline. An airline with
// `marks` reports the current files of the airline it names (for a defunct
// one that ceased before those came in, the older ones it flew with:
// borrowedEra), which the build copies to its own slug, and no
// history; with `marks_types`, only
// those types come from there, the others and any history from its own
// folder. The airline it names may itself take types from another
// (`marks_types`), and those come through too.
// So does the `attribution` of the marks it takes from there.
// An airline's own assets with the types in `types` taken from `shared`
// instead, in the usual type order
const sharedTypes = (own, shared, types) =>
    Object.fromEntries(
        assetTypes
            .map((type) => [
                type,
                types.includes(type) ? shared[type] : own[type],
            ])
            .filter(([, info]) => info),
    )

const publishCatalog = (airlines, assetsDir = AIRLINES_DIR) => {
    const catalog = withParentCodes(normalizeCatalog(airlines))
    const predecessorsOf = getPredecessors(catalog)
    const bySlug = new Map(catalog.map((a) => [a.slug, a]))
    const historyOf = new Map(
        catalog
            .filter(hasOwnMarks)
            .map((a) => [a.slug, publishedHistory(a, assetsDir)]),
    )

    // The assets an airline takes from the one in `marks`: the older ones
    // it flew with when it ceased before that airline's current marks
    // (borrowedEra), else that airline's published assets
    const borrowedAssets = (airline, depth) => {
        const owner = bySlug.get(airline.marks)
        if (!owner) return {}
        const era = borrowedEra(airline, {
            ...owner,
            history: historyOf.get(owner.slug),
        })
        if (era !== undefined) return era?.assets ?? {}

        // A chain longer than the catalog must loop; the schema reports it
        return depth < catalog.length ? assetsOf(owner, depth + 1) : {}
    }

    // An airline's assets: its own, with the types it borrows taken from
    // the published assets of the airline in `marks`. Shared marks keep the
    // colors their owner keeps on dark.
    const assetsOf = (airline, depth = 0) => {
        const own = hasOwnMarks(airline)
            ? getAirlineAssets(
                  airline.slug,
                  assetsDir,
                  airline.branding?.dark_color,
              )
            : {}
        const shared = borrowedAssets(airline, depth)

        return sharedTypes(own, shared, borrowedTypes(airline))
    }

    // An airline's attribution: its own, then that of the airline in
    // `marks` (through its own `marks`), each source once
    const attributionOf = (airline, depth = 0) => {
        const own = currentCredits(
            airline.attribution,
            historyOf.get(airline.slug) ?? [],
        )
        const owner = bySlug.get(airline.marks)
        // A chain longer than the catalog must loop; the schema reports it
        if (!owner || depth >= catalog.length) return own
        // The older mark it flew with, when it ceased before the lender's
        // current ones (borrowedEra), else the lender's current marks
        const era = borrowedEra(airline, {
            ...owner,
            history: historyOf.get(owner.slug),
        })
        const lent = (
            era
                ? creditsFor(owner.attribution, era.since)
                : era === undefined
                  ? attributionOf(owner, depth + 1)
                  : []
        ).filter((item) => !own.some(({ source }) => source === item.source))

        return [...own, ...lent]
    }

    return catalog.map((airline) => {
        const assets = assetsOf(airline)
        const attribution = attributionOf(airline)

        const history = historyOf.get(airline.slug) ?? []

        // Only an airline whose tail is its own has other tails, which
        // validation checks
        const tails =
            Array.isArray(airline.tails) &&
            (hasOwnMarks(airline)
                ? getAirlineTails(airline, assetsDir)
                : airline.tails)

        const predecessors = predecessorsOf.get(airline.slug)

        const { attribution: credits, ...fields } = airline

        return orderKeys(
            {
                ...fields,
                ...(Array.isArray(airline.aliases) && {
                    aliases: withSlugs(airline.aliases, airline, ALIAS_FIELDS),
                }),
                ...(Array.isArray(airline.former) && {
                    former: withSlugs(airline.former, airline, FORMER_FIELDS),
                }),
                ...(predecessors && { predecessors }),
                ...(tails && { tails }),
                ...(attribution.length && { attribution }),
                assets,
                ...(history.length && { history }),
            },
            airlineFields,
        )
    })
}

const normalizeAlliances = (alliances) =>
    normalizeEntries(alliances, allianceFields)

// The alliance catalog as the package ships it: every entry also gets the
// `assets` found in alliances/<slug>/ (empty until it has SVGs) and the
// `history` of its older marks when it has any, like an airline's
const publishAlliances = (alliances, assetsDir = ALLIANCES_DIR) =>
    normalizeAlliances(alliances).map((alliance) => {
        const history = publishedHistory(alliance, assetsDir)
        const { attribution: credits, ...fields } = alliance
        const attribution = currentCredits(credits, history)

        return orderKeys(
            {
                ...fields,
                ...(attribution.length && { attribution }),
                assets: getAirlineAssets(
                    alliance.slug,
                    assetsDir,
                    alliance.branding?.dark_color,
                ),
                ...(history.length && { history }),
            },
            allianceFields,
        )
    })

export {
    normalizeCatalog,
    publishCatalog,
    normalizeAlliances,
    publishAlliances,
}
