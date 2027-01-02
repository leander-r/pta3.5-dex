import { EVOLUTION_CHAINS } from '../data/evolutionChains.js';
import { getBookSpecies } from '../data/regionalNames.js';

const key = (s) => `${s.species}|${s.regionalForm || ''}`;

/**
 * The whole evolution line of a species, as columns: each column holds the species at one
 * stage, so branches (Eevee, Wurmple) become a column with several entries.
 * Returns { stages, current } where `current` is the index of the species' own column.
 * Uses the same data and form rules as the Evolution tab's options; custom species come first.
 */
export const getEvolutionLine = (pokemon, customSpecies = []) => {
    const species = getBookSpecies(pokemon);
    const regionalForm = species === pokemon.species ? pokemon.regionalForm : null;
    const find = (name) => customSpecies.find(s => s.species?.toLowerCase() === name?.toLowerCase()) || EVOLUTION_CHAINS[name];
    const own = { species, regionalForm: regionalForm || null };
    const seen = new Set([key(own)]); // custom species could point back at each other

    const before = [];
    for (let at = own; ;) {
        const from = find(at.species)?.evolvesFrom;
        if (!from?.species) break;
        // An Alolan Sandslash comes from an Alolan Sandshrew, but an Alolan Raichu from a plain
        // Pikachu: there the form is picked when evolving, and listed on the parent
        const form = at.regionalForm;
        const option = form && find(from.species)?.evolvesTo?.find(e => e.species === at.species && e.regionalForm === form);
        const parentHasForm = !option || option.note === `${form} ${from.species}`;
        const parent = { species: from.species, regionalForm: from.regionalForm || (parentHasForm ? form : null) };
        if (seen.has(key(parent))) break;
        seen.add(key(parent));
        before.unshift([parent]);
        at = parent;
    }

    const after = [];
    for (let column = [own]; ;) {
        const next = [];
        column.forEach(at => (find(at.species)?.evolvesTo || []).forEach(evo => {
            if (!evo.species || (at.regionalForm && evo.regionalForm !== at.regionalForm)) return;
            const stage = { species: evo.species, regionalForm: evo.regionalForm || null };
            if (seen.has(key(stage))) return;
            seen.add(key(stage));
            next.push(stage);
        }));
        if (next.length === 0) break;
        after.push(next);
        column = next;
    }

    return { stages: [...before, [own], ...after], current: before.length };
};
