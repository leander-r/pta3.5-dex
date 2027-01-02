import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculatePokemonHP, needsRules35Update, updateToRules35 } from '../dataUtils.js';
import { prepareSave, repairLegacyMoveCategories } from '../dataMigration.js';
import { getFeatureChanges35, applyFeatureChanges35, getFeatureLevel } from '../classFeatures35.js';
import { FALLBACK_POKEDEX } from '../../data/configs.js';

const dex = JSON.parse(readFileSync('pokedex.min.json', 'utf8')).pokemon;
const game = JSON.parse(readFileSync('pta-game-data.min.json', 'utf8'));
const bySpecies = Object.fromEntries(dex.map(p => [p.species, p]));

describe('special form HP', () => {
    it('multiplies max HP everywhere it is calculated', () => {
        const poke = { nature: 'Hardy', baseStats: { hp: 40, atk: 5, def: 5, satk: 5, sdef: 5, spd: 5 } };
        const hp = (specialForm) => calculatePokemonHP({ ...poke, specialForm });
        expect([null, 'alpha', 'totem', 'titan', 'shadow'].map(hp)).toEqual([40, 80, 80, 400, 40]);
    });
});

describe('species data', () => {
    it('gives every move a category and every list clean names', () => {
        expect(dex.flatMap(p => p.moves.filter(m => !m.category).map(m => `${p.species}: ${m.name}`))).toEqual([]);
        expect(bySpecies.Mewtwo.moves.find(m => m.name === 'Psychic').category).toBe('Special');
        const messy = dex.flatMap(p => [...(p.passives || []), ...(p.skills || [])].filter(n => /[a-z]-( |$)|\s{2}|Passives:|Skills:|,/.test(n)).map(n => `${p.species}: ${n}`));
        expect(messy).toEqual([]);
    });

    it('has offline entries that match the full Pokédex', () => {
        FALLBACK_POKEDEX.forEach(({ id, ...entry }) => expect(entry).toEqual(bySpecies[entry.species]));
    });

    it('has Z-Moves only for species that exist', () => {
        expect(Object.keys(game.uniqueZMoves).filter(n => !bySpecies[n])).toEqual([]);
    });
});

describe('repairLegacyMoveCategories', () => {
    const psychic = { name: 'Psychic', category: 'Physical' };
    const team = (species, over) => ({ trainers: [{ party: [{ species, moves: [{ ...psychic, ...over }] }] }] });
    const category = (data) => repairLegacyMoveCategories(data, game.moves, game.legacySpecies).data.trainers[0].party[0].moves[0].category;

    it('corrects moves of PTA3 legendaries, and nothing else', () => {
        expect(category(team('Mewtwo'))).toBe('Special');
        expect(category(team('Mewtwo', { source: 'custom' }))).toBe('Physical');
        expect(category(team('Abra'))).toBe('Physical');
    });

    it('runs on load, including the NPC roster', () => {
        const { data, changed } = prepareSave({ app: 'pta35', version: 3, trainers: [], npcs: [{ team: [{ species: 'Mewtwo', moves: [psychic] }] }] },
            { moves: game.moves, legacySpecies: game.legacySpecies });
        expect(data.npcs[0].team[0].moves[0].category).toBe('Special');
        expect(changed).toBe(true);
    });
});

describe('updating a regional form saved as species + form', () => {
    it('moves it to its own entry', () => {
        const old = { species: 'Raichu', regionalForm: 'Alolan', name: 'Surfer', moves: [] };
        expect(needsRules35Update(old, dex)).toBe(true);
        expect(updateToRules35(old, bySpecies['Raichu (Island)'], game.moves)).toMatchObject({
            name: 'Surfer', species: 'Raichu (Island)', regionalForm: null, types: ['Electric', 'Psychic'],
        });
    });
});

describe('class features', () => {
    const { features, trainerClasses } = game;

    it('belong to real classes and never grant a retired one', () => {
        expect(Object.entries(features).filter(([, f]) => f.retired && getFeatureLevel(f)).map(([n]) => n)).toEqual([]);
        expect(Object.entries(features).filter(([, f]) => f.since === '3.5' && !trainerClasses[f.category]).map(([n]) => n)).toEqual([]);
        expect(JSON.stringify(features)).not.toMatch(/System notice/);
    });

    it('replace the old ones and keep custom, dropped and unaffected features', () => {
        const trainer = {
            classes: ['Breeder'], primaryBaseClass: 'Ranger', classLevels: { Breeder: 4, Photographer: 3 },
            features: ['Egg Finder', 'Pester Ball A', { name: 'Gift' }, 'Camera Flash'], droppedFeatures: ['Pester Ball δ'],
        };
        const { lose, gain } = getFeatureChanges35(trainer, features);
        expect(lose).toEqual(['Egg Finder', 'Pester Ball A']);
        expect(gain).toContain('Pester Ball β');
        expect(gain).not.toContain('Pester Ball δ');
        gain.forEach(n => expect(getFeatureLevel(features[n])).toBeLessThanOrEqual(trainer.classLevels[features[n].category]));
        const updated = { ...trainer, features: applyFeatureChanges35(trainer, features) };
        expect(updated.features).toEqual(expect.arrayContaining([{ name: 'Gift' }, 'Camera Flash']));
        expect(getFeatureChanges35(updated, features)).toEqual({ lose: [], gain: [] });
    });

    it('have nothing to change for a trainer built under 3.5', () => {
        Object.keys(trainerClasses).forEach(cls => [1, 7, 15].forEach(level => {
            const owned = Object.entries(features).filter(([, f]) => f.category === cls && getFeatureLevel(f) <= level && getFeatureLevel(f)).map(([n]) => n);
            expect(getFeatureChanges35({ primaryBaseClass: cls, classLevels: { [cls]: level }, features: owned }, features), `${cls} ${level}`).toEqual({ lose: [], gain: [] });
        }));
    });
});
