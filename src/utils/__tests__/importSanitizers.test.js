import { describe, it, expect } from 'vitest';
import {
    sanitizeImportedTrainer, sanitizeImportedPokemon, sanitizeImportedInventory, sanitizeImportedCustomSpecies,
    sanitizeImportedCustomMoves, sanitizeImportedCustomOrigins, sanitizeImportedNpcs, sanitizeImportedSave
} from '../importSanitizers.js';
import { validateAvatar } from '../avatarUtils.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('sanitizeImportedTrainer', () => {
    it('backfills the 5 default stats when stats are missing', () => {
        expect(sanitizeImportedTrainer({ name: 'Ash' }).stats).toEqual({ atk: 3, def: 3, satk: 3, sdef: 3, spd: 3 });
    });

    it('replaces only the invalid stats, and never adds an hp stat', () => {
        expect(sanitizeImportedTrainer({ stats: { atk: 7, def: '<img>', satk: null, sdef: '5', hp: 9 } }).stats)
            .toEqual({ atk: 7, def: 3, satk: 3, sdef: 5, spd: 3 });
    });

    it('returns a legitimate trainer unchanged', () => {
        const trainer = {
            id: 1, name: 'Ash', age: '10', avatar: PNG, level: 7, honors: 9, origin: 'Academic', originSkills: ['History'],
            classes: ['Ace Trainer'], classLevels: { 'Ace Trainer': 7 }, stats: { atk: 5, def: 4, satk: 3, sdef: 6, spd: 2 },
            maxHp: 20, hpRolls: [3, 4], statPoints: 0, skills: { History: 2 }, features: ['Affirmation', { name: 'Mine', effect: 'x' }],
            notes: 'If HP < 10 and > 5, use <Potion>', sessionNotes: 'a'.repeat(50000), badges: [{ id: 1, name: 'Boulder' }], money: 50,
            quests: [{ id: 1, title: 'Find Mew', status: 'active', notes: '' }], equippedItems: ['Hat'],
            party: [{
                id: 2, name: 'Pika', species: 'Pikachu', types: ['Electric'], nature: 'Hardy', notes: '', avatar: PNG,
                baseStats: { hp: 40, atk: 5, def: 4, satk: 6, sdef: 5, spd: 10 }, loyalty: 3,
                moves: [{ name: 'Thunderbolt', type: 'Electric', damage: '3d8', frequency: '3/day' }],
                pokemonSkills: [{ name: 'Zapper' }], isShiny: true
            }],
            reserve: []
        };
        expect(sanitizeImportedTrainer(trainer)).toEqual(trainer);
    });

    it('survives wrong types in every field render code reads', () => {
        const t = sanitizeImportedTrainer({
            name: { a: 1 }, level: 'x', money: {}, classes: 'Ace', features: [null, 5, {}], badges: 'no', party: [null, 'x', {}],
            reserve: {}, skills: 'x', hpRolls: ['<b>'], quests: [null], notes: []
        });
        expect(t).toMatchObject({ name: '', level: 0, money: 0, classes: [], features: [], badges: [], reserve: [], skills: {}, hpRolls: [0], quests: [], notes: '' });
        expect(t.party).toHaveLength(1);
        expect(t.party[0]).toMatchObject({ species: '', types: [], moves: [], baseStats: { hp: 30, atk: 5 } });
    });
});

describe('avatars', () => {
    it('accepts embedded images and rejects remote URLs and CSS breakouts', () => {
        expect(validateAvatar(PNG)).toBe(PNG);
        expect(validateAvatar('https://evil.example/pixel.png')).toBe('');
        expect(validateAvatar('data:image/png;base64,AAAA) , url(https://evil.example')).toBe('');
        expect(sanitizeImportedPokemon({ avatar: 'https://evil.example/x.png' }).avatar).toBe('');
    });
});

describe('collections', () => {
    it('drops nameless inventory items and fixes quantities', () => {
        expect(sanitizeImportedInventory([{ name: 'Potion', quantity: 'lots', type: 'healing', price: 200 }, { quantity: 3 }, null]))
            .toEqual([{ name: 'Potion', quantity: 1, type: 'healing', price: 200 }]);
    });

    it('caps the number of entries and rejects non-arrays', () => {
        expect(sanitizeImportedInventory(Array.from({ length: 5000 }, (_, i) => ({ name: `I${i}` })))).toHaveLength(2000);
        [sanitizeImportedInventory, sanitizeImportedCustomSpecies, sanitizeImportedCustomMoves, sanitizeImportedCustomOrigins, sanitizeImportedNpcs]
            .forEach(fn => expect(fn('nope')).toEqual([]));
    });

    it('gives custom species every field the editor and Pokédex read', () => {
        const [sp, legacy] = sanitizeImportedCustomSpecies([
            { species: 'Fakemon', levelUpMoves: [{ level: 1, move: 'Tackle' }, { level: 2 }] },
            { species: 'Old', skills: { overland: 7 } },
            { types: ['Fire'] }
        ]);
        expect(sp).toMatchObject({
            species: 'Fakemon', types: ['Normal'], abilities: { basic: [], adv: [], high: [] },
            baseStats: { hp: 30, atk: 5 }, levelUpMoves: [{ level: 1, move: 'Tackle' }], isCustom: true
        });
        expect(sp.id).toBeTruthy();
        expect(legacy.skills).toEqual({ overland: 7 });
    });

    it('validates custom moves, origins and NPCs', () => {
        expect(sanitizeImportedCustomMoves([{ id: 'm1', name: 'Zap', type: 'Electric', effect: { x: 1 } }, { type: 'Fire' }]))
            .toEqual([{ id: 'm1', name: 'Zap', type: 'Electric', effect: '', category: 'Physical', frequency: 'At-Will' }]);

        const origin = {
            id: 'o1', name: 'Sailor', lifestyle: 'Modest', skillTalents: [{ chooseN: 2, pool: ['Athletics', 'Nature'] }],
            feature: { name: 'Sea Legs', effect: 'y', category: 'Custom Origin' }, isCustom: true
        };
        expect(sanitizeImportedCustomOrigins([origin, { lifestyle: 'x' }])).toEqual([origin]);

        const [npc] = sanitizeImportedNpcs([{ name: 'Brock', stats: 'x', team: [{ species: 'Onix' }, 3] }, 'x']);
        expect(npc).toMatchObject({ name: 'Brock', level: 1, stats: { atk: 3 }, hpRolls: [], currentDamage: 0 });
        expect(npc.team).toHaveLength(1);
    });

    it('keeps a collection the file does not include absent', () => {
        const save = sanitizeImportedSave({ trainers: [], inventory: [] });
        expect(save.inventory).toEqual([]);
        expect('npcs' in save).toBe(false);
    });

    it('cannot be used to change an object prototype', () => {
        const [item] = sanitizeImportedInventory(JSON.parse('[{"name":"X","__proto__":{"polluted":true}}]'));
        expect(item.polluted).toBeUndefined();
    });
});
