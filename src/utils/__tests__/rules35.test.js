// PTA3.5 rules: Monster Die, Styles, Lethal, and updating saved Pokémon; plus the shipped data files.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
    getMonsterDie, hasStyleConflict, isLethalMove, isNonDamaging, needsRules35Update, parseDice, resolveMonsterDie, updateToRules35, usesMonsterDie
} from '../dataUtils.js';
import { MONSTER_DICE } from '../../data/constants.js';

const entry = {
    species: 'Pikachu', types: ['Electric'], baseStats: { hp: 30, atk: 6, def: 4, satk: 6, sdef: 5, spd: 9 }, monsterDie: 'd6',
    accuracyMods: { atk: 3, satk: 3, eff: 2 }, passives: ['Static'], skills: ['Zapper'],
    moves: [{ name: 'Slam', type: 'Normal', category: 'Physical', frequency: '3/day', damage: '3dMD', range: 'Melee', effect: '' }],
};

describe('Monster Die', () => {
    it('fills in the die size, and only then can the power be rolled', () => {
        expect(parseDice(resolveMonsterDie('3dMD', 'd10'))).toMatchObject({ count: 3, sides: 10 });
        expect(resolveMonsterDie('+1dMD power', 'd4')).toBe('+1d4 power');
        expect(resolveMonsterDie('3dMD', null)).toBe('3dMD');
        expect(resolveMonsterDie('2d6', 'd10')).toBe('2d6');
        expect(usesMonsterDie('3dMD')).toBe(true);
        expect(usesMonsterDie('3d8')).toBe(false);
    });
    it('comes from the Pokémon, else its species, else is unknown', () => {
        expect(getMonsterDie({ species: 'Pikachu', monsterDie: 'd12' }, [entry])).toBe('d12');
        expect(getMonsterDie({ species: 'Pikachu' }, [entry])).toBe('d6');
        expect(getMonsterDie({ species: 'Homebrew' }, [entry])).toBeNull();
        expect(getMonsterDie({ species: 'Homebrew', monsterDie: 'd999' }, [entry])).toBeNull();
    });
});

describe('Styles and Lethal', () => {
    const style = (name) => ({ name, category: 'Style' });
    it('allows one Style, unless the Pokémon has Lucky Charm', () => {
        expect(hasStyleConflict({ moves: [style('Howl')] }, style('Withdraw'))).toBe(true);
        expect(hasStyleConflict({ moves: [style('Howl')] }, style('Howl'))).toBe(false);
        expect(hasStyleConflict({ moves: [style('Howl')] }, { name: 'Tackle', category: 'Physical' })).toBe(false);
        expect(hasStyleConflict({ moves: [style('Howl')], passives: ['Lucky Charm'] }, style('Withdraw'))).toBe(false);
    });
    it('classifies moves', () => {
        expect(isNonDamaging(style('Howl'))).toBe(true);
        expect(isNonDamaging({ category: 'Physical' })).toBe(false);
        expect(isLethalMove({ effect: 'Slash is Lethal.' })).toBe(true);
        expect(isLethalMove({ effect: 'all of your moves are Lethal' })).toBe(false);
    });
});

describe('updating a saved PTA3 Pokémon', () => {
    const saved = {
        id: 7, name: 'Sparky', species: 'Pikachu', nature: 'Bold', statBonuses: { atk: 2 }, currentDamage: 9, notes: 'mine', heldItem: 'Oran Berry',
        types: ['Electric'], baseStats: { hp: 24 }, passives: ['Lightning Rod'],
        moves: [
            { name: 'Slam', damage: '3d12', category: 'Physical', source: 'natural' },
            { name: 'Slam', damage: '9d9', category: 'Physical', source: 'custom' },
            { name: 'Old Move', damage: '1d4' },
        ],
    };
    it('takes rules data from the entry and keeps what the player chose', () => {
        const next = updateToRules35(saved, entry);
        expect(next).toMatchObject({ id: 7, name: 'Sparky', nature: 'Bold', statBonuses: { atk: 2 }, currentDamage: 9, notes: 'mine', heldItem: 'Oran Berry', monsterDie: 'd6', passives: ['Static'], baseStats: entry.baseStats });
        expect(next.moves.map(m => m.damage)).toEqual(['3dMD', '9d9', '1d4']);
        expect(next.moves[0].source).toBe('natural');
        expect(saved.moves[0].damage).toBe('3d12');
    });
    it('is only offered when it would do something', () => {
        expect(needsRules35Update(saved, [entry])).toBe(true);
        expect(needsRules35Update(updateToRules35(saved, entry), [entry])).toBe(false);
        expect(needsRules35Update({ ...saved, species: 'Mewtwo' }, [{ species: 'Mewtwo', ruleset: 'PTA3' }])).toBe(false);
    });
});

describe('shipped data files', () => {
    const { pokemon } = JSON.parse(readFileSync('pokedex.min.json', 'utf8'));
    const game = JSON.parse(readFileSync('pta-game-data.min.json', 'utf8'));
    it('gives every species a 3.5 Monster Die or marks it as a PTA3 entry', () => {
        expect(new Set(pokemon.map(p => p.species)).size).toBe(pokemon.length);
        expect(pokemon.filter(p => !(p.ruleset === 'PTA3' || MONSTER_DICE.includes(p.monsterDie)))).toEqual([]);
    });
    it('has every 3.5 move in the catalogue, and at most one Style per species', () => {
        const current = pokemon.filter(p => p.monsterDie);
        expect(current.flatMap(p => p.moves.filter(m => !game.moves[m.name]).map(m => m.name))).toEqual([]);
        expect(current.filter(p => p.moves.filter(m => m.category === 'Style').length > 1).map(p => p.species)).toEqual([]);
    });
    it('has only readable powers: dice, a Monster Die, or a fixed amount the book states', () => {
        const fixed = ['Guillotine', 'Horn Drill', 'Sheer Cold'];
        const moves = pokemon.filter(p => p.monsterDie).flatMap(p => p.moves);
        const odd = moves.filter(m => m.damage && !/^\d+d(\d+|MD)$/.test(m.damage) && !fixed.includes(m.name));
        expect(odd.map(m => `${m.name}: ${m.damage}`)).toEqual([]);
    });
    it('caps the starting Pokémon of every origin', () => {
        expect(Object.entries(game.origins).filter(([, o]) => !/Monster Die d\d/.test(o.startingPokemon)).map(([n]) => n)).toEqual([]);
    });
});
