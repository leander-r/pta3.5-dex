import { describe, it, expect } from 'vitest';
import { mergeInventory, mergeByName, withUniqueIds, hasProgress, summarizeTrainers, formatExportedAt } from '../importMerge.js';
import { DEFAULT_TRAINER } from '../../data/constants.js';

describe('import merging', () => {
    it('adds quantities for items with the same name', () => {
        expect(mergeInventory([{ name: 'Potion', quantity: 2 }], [{ name: 'potion', quantity: 3 }, { name: 'Rope', quantity: 1 }]))
            .toEqual([{ name: 'Potion', quantity: 5 }, { name: 'Rope', quantity: 1 }]);
    });

    it('keeps the existing entry when names clash', () => {
        expect(mergeByName([{ id: 1, name: 'Zap', damage: 'mine' }], [{ id: 1, name: 'ZAP' }, { id: 1, name: 'Boom' }]))
            .toEqual([{ id: 1, name: 'Zap', damage: 'mine' }, { id: expect.any(Number), name: 'Boom' }]);
    });

    it('never produces a repeated id', () => {
        const added = withUniqueIds([{ id: 1 }], [{ id: 1 }, { id: 1 }, { id: 2 }]);
        expect(new Set([1, ...added.map(e => e.id)]).size).toBe(4);
        expect(added[2].id).toBe(2);
    });
});

describe('hasProgress', () => {
    const fresh = { ...DEFAULT_TRAINER };
    it('is false for an untouched trainer', () => expect(hasProgress({ trainers: [fresh] })).toBe(false));
    it('is true for an unnamed trainer with a party, spent stats, or any custom content', () => {
        expect(hasProgress({ trainers: [{ ...fresh, party: [{}] }] })).toBe(true);
        expect(hasProgress({ trainers: [{ ...fresh, stats: { ...fresh.stats, atk: 4 } }] })).toBe(true);
        expect(hasProgress({ trainers: [fresh], npcs: [{}] })).toBe(true);
    });
});

describe('summaries', () => {
    it('describes trainers and caps long rosters', () => {
        const t = { name: 'Ash', level: 5, party: [{}, {}], quests: [{}] };
        expect(summarizeTrainers([t])).toBe('Ash (Lv. 5, 2/6 party, 1 quest)');
        expect(summarizeTrainers(Array(6).fill(t))).toMatch(/; \+2 more$/);
    });
    it('handles a missing or invalid export time', () => {
        expect(formatExportedAt(undefined)).toBe('unknown');
        expect(formatExportedAt('garbage')).toBe('unknown');
        expect(formatExportedAt('2026-12-29T10:00:00Z')).toMatch(/2026/);
    });
});
