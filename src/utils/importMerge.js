// ============================================================
// IMPORT MERGE HELPERS
// ============================================================
// Used when an import adds to the current data instead of replacing it.

import { DEFAULT_TRAINER } from '../data/constants.js';

/** Merge items by name (case-insensitive), adding quantities together. */
export const mergeInventory = (existing, incoming) => {
    const merged = [...existing];
    incoming.forEach(item => {
        const index = merged.findIndex(i => i.name?.toLowerCase() === item.name.toLowerCase());
        if (index >= 0) {
            merged[index] = { ...merged[index], quantity: (merged[index].quantity || 1) + (item.quantity || 1) };
        } else {
            merged.push(item);
        }
    });
    return merged;
};

/** Add only the entries whose name isn't already taken; the user's own version always wins. */
export const mergeByName = (existing, incoming, nameKey = 'name') => {
    const taken = new Set(existing.map(e => e[nameKey]?.toLowerCase()));
    return [...existing, ...withUniqueIds(existing, incoming.filter(e => !taken.has(e[nameKey]?.toLowerCase())))];
};

/** Give an incoming entry a new id when its id is already in use, so edits can't hit both copies. */
export const withUniqueIds = (existing, incoming) => {
    const used = new Set(existing.map(e => e.id));
    return incoming.map(entry => {
        let { id } = entry;
        if (used.has(id)) {
            id = Date.now();
            while (used.has(id)) id++;
        }
        used.add(id);
        return id === entry.id ? entry : { ...entry, id };
    });
};

const COLLECTIONS = ['inventory', 'customSpecies', 'customMoves', 'customOrigins', 'npcs'];

/**
 * Whether a payload holds anything a user would miss. Not based on the trainer's name alone:
 * naming a trainer is optional, so an unnamed one can still have a full party.
 */
export const hasProgress = (data, { countStats = true } = {}) =>
    COLLECTIONS.some(key => data[key]?.length > 0) ||
    data.trainers?.length > 1 ||
    (data.trainers || []).some(t =>
        !!t.name || t.level > 0 || t.honors > 0 || t.money > 0 || !!t.notes || !!t.sessionNotes || !!t.avatar || !!t.origin ||
        ['party', 'reserve', 'classes', 'features', 'badges', 'quests'].some(key => t[key]?.length > 0) ||
        Object.keys(t.skills || {}).length > 0 ||
        (countStats && Object.keys(DEFAULT_TRAINER.stats).some(k => t.stats?.[k] !== DEFAULT_TRAINER.stats[k]))
    );

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "Ash (Lv. 5, 6/6 party, 2 quests)" */
export const summarizeTrainer = (t) =>
    `${t?.name || 'Unnamed'} (Lv. ${t?.level ?? 0}, ${t?.party?.length || 0}/6 party, ${plural(t?.quests?.length || 0, 'quest')})`;

/** Summaries for a whole roster, capped so a big one doesn't flood the dialog. */
export const summarizeTrainers = (trainers) => {
    const named = trainers.slice(0, 4).map(summarizeTrainer).join('; ');
    return trainers.length > 4 ? `${named}; +${trainers.length - 4} more` : named;
};

export const formatExportedAt = (iso) => {
    const date = new Date(iso || NaN);
    return Number.isNaN(date.getTime())
        ? 'unknown'
        : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};
