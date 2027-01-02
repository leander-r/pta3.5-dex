import { describe, it, expect } from 'vitest';
import { speciesWithMove, speciesWithAbility, matchNames } from '../speciesLookup.js';

const dex = [
    { species: 'Pikachu', levelUpMoves: [{ name: 'Tackle' }], passives: ['Static'] },
    { species: 'Bulbasaur', levelUpMoves: [{ name: 'tackle' }], passives: ['Overgrow'] },
    { species: 'Bulbasaur', levelUpMoves: [{ name: 'Tackle' }] }, // another form with the same name
    { species: 'Homebrew', levelUpMoves: [{ move: 'Vine Whip', level: 1 }], abilities: { basic: ['Static'], adv: [], high: [] } },
];

describe('species lookup', () => {
    it('finds each species once, from Pokédex and custom entries', () => {
        expect(speciesWithMove('Tackle', dex)).toEqual(['Bulbasaur', 'Pikachu']);
        expect(speciesWithMove('Vine Whip', dex)).toEqual(['Homebrew']);
        expect(speciesWithAbility('Static', dex)).toEqual(['Homebrew', 'Pikachu']);
        expect(speciesWithAbility('', dex)).toEqual([]);
    });

    it('lists names starting with the query first', () => {
        expect(matchNames(['Mud Slap', 'Slam', 'Body Slam', 'Slash'], 'sla')).toEqual(['Slam', 'Slash', 'Body Slam', 'Mud Slap']);
        expect(matchNames(['Slam'], '  ')).toEqual([]);
    });
});
