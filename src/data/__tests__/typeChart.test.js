import { describe, it, expect } from 'vitest';
import { getCombinedTypeEffectiveness, POKEMON_TYPES } from '../typeChart.js';

const sorted = (result) => Object.fromEntries(Object.entries(result).map(([k, v]) => [k, [...v].sort()]));

describe('getCombinedTypeEffectiveness', () => {
    it('gives the same result whichever type is listed first, for every type pair', () => {
        POKEMON_TYPES.forEach(a => POKEMON_TYPES.forEach(b => {
            if (a === b) return;
            expect(sorted(getCombinedTypeEffectiveness([a, b])), `${a}/${b}`)
                .toEqual(sorted(getCombinedTypeEffectiveness([b, a])));
        }));
    });

    it('keeps an immunity when the other type is weak to or resists the same attack', () => {
        [['Ground', 'Flying', 'Electric'], ['Ghost', 'Dark', 'Fighting'], ['Steel', 'Fairy', 'Poison']].forEach(([a, b, attack]) => {
            [[a, b], [b, a]].forEach(types => {
                const result = getCombinedTypeEffectiveness(types);
                expect(result.immune).toContain(attack);
                expect([...result.weak, ...result.superWeak, ...result.resist]).not.toContain(attack);
            });
        });
    });
});
