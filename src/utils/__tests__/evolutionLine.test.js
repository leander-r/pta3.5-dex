import { describe, it, expect } from 'vitest';
import { getEvolutionLine } from '../evolutionLine.js';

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

    it('keeps the regional form only where the earlier stage has it too', () => {
        expect(names({ species: 'Raichu', regionalForm: 'Alolan' })).toEqual([['Pichu'], ['Pikachu'], ['Alolan Raichu']]);
        expect(names({ species: 'Ninetales', regionalForm: 'Alolan' })).toEqual([['Alolan Vulpix'], ['Alolan Ninetales']]);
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
