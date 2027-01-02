import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getEvolutionLine } from '../evolutionLine.js';
import { EVOLUTION_CHAINS } from '../../data/evolutionChains.js';
import { REGIONAL_SPECIES_NAMES } from '../../data/regionalNames.js';
import { EVOLUTION_STONES } from '../../data/constants.js';

const dex = new Set(JSON.parse(readFileSync('pokedex.min.json', 'utf8')).pokemon.map(p => p.species));

const names = (pokemon, custom) => getEvolutionLine(pokemon, custom).stages
    .map(column => column.map(s => (s.regionalForm ? `${s.regionalForm} ` : '') + s.species));

describe('getEvolutionLine', () => {
    it('gives the same line from any stage', () => {
        const line = [['Bulbasaur'], ['Ivysaur'], ['Venusaur']];
        ['Bulbasaur', 'Ivysaur', 'Venusaur'].forEach((species, i) => {
            expect(names({ species })).toEqual(line);
            expect(getEvolutionLine({ species }).current).toBe(i);
        });
    });

    it('puts branches in one column', () => {
        const [eevee, options] = names({ species: 'Eevee' });
        expect(eevee).toEqual(['Eevee']);
        expect(options).toContain('Vaporeon');
        expect(options.length).toBeGreaterThan(2);
        expect(names({ species: 'Vaporeon' })).toEqual([['Eevee'], ['Vaporeon']]);
    });

    it('finds regional forms under their own name, also when saved as species + form', () => {
        const raichu = [['Pichu'], ['Pikachu'], ['Raichu (Island)']];
        const ninetales = [['Vulpix (Icy Mountain)'], ['Ninetales (Icy Mountain)']];
        expect(names({ species: 'Raichu (Island)' })).toEqual(raichu);
        expect(names({ species: 'Raichu', regionalForm: 'Alolan' })).toEqual(raichu);
        expect(names({ species: 'Ninetales (Icy Mountain)' })).toEqual(ninetales);
        expect(names({ species: 'Ninetales', regionalForm: 'Alolan' })).toEqual(ninetales);
    });

    it('only names species that are in the Pokédex, and stones that exist', () => {
        const used = Object.entries(EVOLUTION_CHAINS).flatMap(([name, c]) => [name, ...(c.evolvesTo || []).map(e => e.species)]);
        expect([...used, ...REGIONAL_SPECIES_NAMES].filter(name => !dex.has(name))).toEqual([]);
        const stones = Object.values(EVOLUTION_CHAINS).flatMap(c => c.evolvesTo || []).filter(e => e.method === 'stone').map(e => e.requirement);
        expect([...new Set(stones)].filter(s => !EVOLUTION_STONES.includes(s))).toEqual([]);
    });

    it('uses custom species and survives ones that point at each other', () => {
        const custom = [
            { species: 'Aaa', evolvesTo: [{ species: 'Bbb' }], evolvesFrom: { species: 'Bbb' } },
            { species: 'Bbb', evolvesTo: [{ species: 'Aaa' }], evolvesFrom: { species: 'Aaa' } },
        ];
        expect(names({ species: 'Aaa' }, custom)).toEqual([['Bbb'], ['Aaa']]);
        expect(names({ species: 'Unknown' })).toEqual([['Unknown']]);
    });
});
