// Reverse lookups over the Pokédex: which species have a given move or ability.

const nameOf = (entry) => (typeof entry === 'string' ? entry : entry?.name || entry?.move || '');
const has = (list, name) => Array.isArray(list) && list.some(entry => nameOf(entry).toLowerCase() === name.toLowerCase());
const names = (species) => [...new Set(species.map(s => s.species).filter(Boolean))].sort((a, b) => a.localeCompare(b));

export const speciesWithMove = (move, allSpecies) =>
    move ? names(allSpecies.filter(s => has(s.levelUpMoves, move) || has(s.moves, move))) : [];

/** PTA3 entries list abilities under `passives`; custom species use the basic/adv/high tiers. */
export const speciesWithAbility = (ability, allSpecies) =>
    ability ? names(allSpecies.filter(s =>
        has(s.passives, ability) || ['basic', 'adv', 'high'].some(tier => has(s.abilities?.[tier], ability))
    )) : [];

/** Names containing the query, those starting with it first. */
export const matchNames = (allNames, query, limit = 6) => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const starts = (n) => (n.toLowerCase().startsWith(q) ? 0 : 1);
    return [...new Set(allNames)]
        .filter(n => n?.toLowerCase().includes(q))
        .sort((a, b) => starts(a) - starts(b) || a.localeCompare(b))
        .slice(0, limit);
};
