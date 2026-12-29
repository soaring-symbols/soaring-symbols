// A passenger airline's cargo brand that flies under its parent's codes
// (Qatar Airways Cargo) has none of its own, nor a country: the repo leaves
// them out and the published catalog gets the parent's. No dependencies, as
// scripts/release-notes.js runs without an install.
const PARENT_FIELDS = ['iata', 'iata_duplicate', 'icao', 'callsign', 'country']

// Whether the entry, as the repo keeps it, is such a brand: every airline
// has an ICAO code, so one without it takes its parent's
const takesParentCodes = (airline) =>
    Boolean(airline.cargo && airline.parent && !airline.icao)

const bySlug = (airlines) => new Map(airlines.map((a) => [a.slug, a]))

// The catalog with each brand's codes and country filled in
const withParentCodes = (airlines) => {
    const parents = bySlug(airlines)

    return airlines.map((airline) => {
        const parent = takesParentCodes(airline) && parents.get(airline.parent)
        if (!parent) return airline
        const taken = PARENT_FIELDS.filter((field) => field in parent)

        return {
            ...airline,
            ...Object.fromEntries(taken.map((field) => [field, parent[field]])),
        }
    })
}

// The reverse: a cargo brand holding its parent's ICAO code loses every
// field that only repeats the parent's
const withoutParentCodes = (airlines) => {
    const parents = bySlug(airlines)

    return airlines.map((airline) => {
        const parent = airline.cargo && parents.get(airline.parent)
        if (!parent?.icao || airline.icao !== parent.icao) return airline

        return Object.fromEntries(
            Object.entries(airline).filter(
                ([field, value]) =>
                    !PARENT_FIELDS.includes(field) || value !== parent[field],
            ),
        )
    })
}

export { PARENT_FIELDS, takesParentCodes, withParentCodes, withoutParentCodes }
