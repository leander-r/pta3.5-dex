// ============================================================
// IMPORT SANITIZERS (full-backup files)
// ============================================================
// Validates every collection in a save payload that crosses a trust boundary
// (a file the user picked). Two rules shape this module:
//
//   1. Lossless for legitimate backups. Free text is bounded, never rewritten —
//      stripping "<...>" would mangle notes like "HP < 10 and > 5". React escapes
//      text on render and the print sheet escapes its own output, so markup in a
//      string is inert.
//   2. Every field that render code dereferences ends up with the type it expects,
//      so a hand-edited or corrupt file can't crash a tab.
//
// Runs AFTER the rules migration: old-format files need their raw stats converted
// first (see prepareSave in dataMigration.js).

import { DEFAULT_TRAINER, DEFAULT_POKEMON, MAX_PARTY_SIZE, MAX_TOTAL_MOVES } from '../data/constants.js';
import { validateAvatar } from './avatarUtils.js';

const LIMITS = {
    NAME: 200,
    TEXT: 10000,
    ANY_STRING: 100000,
    ARRAY: 2000,
    OBJECT_KEYS: 500,
    DEPTH: 8,
    RESERVE: 500,
    STAT: 999,
    HP: 99999,
};

const STAT_KEYS = ['atk', 'def', 'satk', 'sdef', 'spd'];
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

let idCounter = 0;
const freshId = () => Date.now() * 1000 + (idCounter++ % 1000);

/** Bound sizes at every depth without otherwise changing the value. */
const capDeep = (value, depth = 0) => {
    if (typeof value === 'string') return value.slice(0, LIMITS.ANY_STRING);
    if (!value || typeof value !== 'object') return value;
    if (depth >= LIMITS.DEPTH) return null;
    if (Array.isArray(value)) return value.slice(0, LIMITS.ARRAY).map(v => capDeep(v, depth + 1));
    const out = {};
    Object.keys(value).slice(0, LIMITS.OBJECT_KEYS).forEach(k => {
        if (k !== '__proto__') out[k] = capDeep(value[k], depth + 1);
    });
    return out;
};

const text = (v, max = LIMITS.TEXT) =>
    typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : '';

const num = (v, min, max, fallback) => {
    if (v === null || v === '' || typeof v === 'boolean' || typeof v === 'object') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

const list = (v) => (Array.isArray(v) ? v : []);
const stringList = (v, max = LIMITS.NAME) =>
    list(v).filter(s => typeof s === 'string' && s).map(s => s.slice(0, max));
const id = (v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v) ? v : freshId();

/** Apply sanitizers only to keys the object actually has, so optional fields stay optional. */
const present = (obj, rules) => {
    const out = {};
    Object.entries(rules).forEach(([key, fn]) => {
        if (obj[key] !== undefined && obj[key] !== null) out[key] = fn(obj[key]);
    });
    return out;
};

const textFields = (obj, keys, max) =>
    present(obj, Object.fromEntries(keys.map(k => [k, v => text(v, max)])));

/** The 5 PTA3.5 trainer stats; anything missing or non-numeric falls back to the creation default. */
export const sanitizeTrainerStats = (stats) => Object.fromEntries(
    STAT_KEYS.map(k => [k, num(isObject(stats) ? stats[k] : undefined, 1, 99, DEFAULT_TRAINER.stats[k])])
);

const sanitizeBaseStats = (stats) => ({
    hp: num(isObject(stats) ? stats.hp : undefined, 1, LIMITS.HP, DEFAULT_POKEMON.baseStats.hp),
    ...Object.fromEntries(STAT_KEYS.map(k =>
        [k, num(isObject(stats) ? stats[k] : undefined, 0, LIMITS.STAT, DEFAULT_POKEMON.baseStats[k])]
    ))
});

const numberMap = (v, min, max) => {
    if (!isObject(v)) return {};
    return Object.fromEntries(Object.entries(v).map(([k, n]) => [k.slice(0, LIMITS.NAME), num(n, min, max, 0)]));
};

const MOVE_TEXT_FIELDS = ['type', 'category', 'frequency', 'damage', 'range', 'effect', 'description', 'source'];

const sanitizeMove = (move) => {
    if (!isObject(move)) return null;
    const name = text(move.name, LIMITS.NAME).trim();
    if (!name) return null;
    return { ...move, name, ...textFields(move, MOVE_TEXT_FIELDS) };
};

const sanitizeMoves = (moves) => list(moves).map(sanitizeMove).filter(Boolean);

const sanitizeNamed = (entry) => {
    if (typeof entry === 'string') return entry.slice(0, LIMITS.NAME) || null;
    if (!isObject(entry)) return null;
    const name = text(entry.name, LIMITS.NAME);
    return name ? { ...entry, name } : null;
};

export const sanitizeImportedPokemon = (raw) => {
    if (!isObject(raw)) return null;
    const { avatar, ...rest } = raw;
    const poke = capDeep(rest);
    return {
        ...poke,
        ...textFields(poke, ['nature', 'ability', 'ability2', 'ability3', 'heldItem', 'teraType', 'gender', 'regionalForm'], LIMITS.NAME),
        ...present(poke, {
            abilities: v => stringList(v),
            pokemonSkills: v => list(v).map(sanitizeNamed).filter(isObject),
            passives: v => list(v).map(sanitizeNamed).filter(Boolean),
            statBonuses: v => numberMap(v, -99, 99),
            tempStatBoosts: v => numberMap(v, -99, 99),
            loyalty: v => num(v, 0, 5, DEFAULT_POKEMON.loyalty),
            currentDamage: v => num(v, 0, LIMITS.HP, 0),
            availableAbilities: list,
            availableLevelUpMoves: list,
        }),
        id: id(poke.id),
        name: text(poke.name, LIMITS.NAME) || text(poke.species, LIMITS.NAME),
        species: text(poke.species, LIMITS.NAME),
        notes: text(poke.notes),
        types: stringList(poke.types, 30).slice(0, 3),
        moves: sanitizeMoves(poke.moves).slice(0, MAX_TOTAL_MOVES),
        baseStats: sanitizeBaseStats(poke.baseStats),
        avatar: validateAvatar(avatar)
    };
};

const sanitizeTeam = (team, max) =>
    list(team).slice(0, max).map(sanitizeImportedPokemon).filter(Boolean);

const sanitizeQuest = (quest) => {
    if (!isObject(quest)) return null;
    return { ...quest, title: text(quest.title, LIMITS.NAME), ...textFields(quest, ['notes', 'description', 'status', 'reward']) };
};

export const sanitizeImportedTrainer = (raw) => {
    if (!isObject(raw)) return null;
    const { avatar, party, reserve, ...rest } = raw;
    const t = capDeep(rest);
    return {
        ...t,
        ...textFields(t, ['age', 'gender', 'origin', 'primaryBaseClass', 'dailyBonusUsed'], LIMITS.NAME),
        ...textFields(t, ['sessionNotes'], LIMITS.ANY_STRING),
        ...present(t, {
            quests: v => list(v).map(sanitizeQuest).filter(Boolean),
            originSkills: v => stringList(v),
            droppedFeatures: v => stringList(v),
            secondaryBaseClasses: v => stringList(v),
            levelStatAllocations: v => stringList(v),
            equippedItems: v => stringList(v),
            classLevels: v => numberMap(v, 0, 100),
            maxHp: v => num(v, 1, 9999, DEFAULT_TRAINER.maxHp),
            honors: v => num(v, 0, 99999, 0),
            statPoints: v => num(v, 0, 999, 0),
            levelStatPoints: v => num(v, 0, 999, 0),
            featureDropsUsed: v => num(v, 0, 999, 0),
            currentDamage: v => num(v, 0, 9999, 0),
            statHistory: v => list(v).filter(isObject).map(h => ({ ...h, stats: sanitizeTrainerStats(h.stats) })),
        }),
        id: id(t.id),
        name: text(t.name, LIMITS.NAME),
        notes: text(t.notes),
        level: num(t.level, 0, 100, 0),
        money: num(t.money, 0, 999999999, 0),
        // Never optional: TrainerStats, the exports and level-down all read trainer.stats directly.
        stats: sanitizeTrainerStats(t.stats),
        hpRolls: list(t.hpRolls).map(r => num(r, 0, 100, 0)).slice(0, 20),
        classes: stringList(t.classes),
        features: list(t.features).map(sanitizeNamed).filter(Boolean),
        skills: Array.isArray(t.skills) ? stringList(t.skills) : numberMap(t.skills, 0, 99),
        badges: list(t.badges).map(sanitizeNamed).filter(Boolean),
        party: sanitizeTeam(party, MAX_PARTY_SIZE),
        reserve: sanitizeTeam(reserve, LIMITS.RESERVE),
        avatar: validateAvatar(avatar)
    };
};

export const sanitizeImportedInventory = (inventory) => list(inventory).slice(0, LIMITS.ARRAY).map(raw => {
    if (!isObject(raw)) return null;
    const item = capDeep(raw);
    const name = text(item.name, LIMITS.NAME).trim();
    if (!name) return null;
    return {
        ...item,
        ...textFields(item, ['type'], 30),
        ...textFields(item, ['effect', 'description']),
        ...present(item, { price: v => num(v, 0, 999999999, 0) }),
        name,
        quantity: num(item.quantity, 1, 999999, 1)
    };
}).filter(Boolean);

export const sanitizeImportedCustomSpecies = (customSpecies) => list(customSpecies).slice(0, LIMITS.ARRAY).map(raw => {
    if (!isObject(raw)) return null;
    const sp = capDeep(raw);
    const species = text(sp.species, LIMITS.NAME).trim();
    if (!species) return null;
    const types = stringList(sp.types, 30).slice(0, 3);
    const abilities = isObject(sp.abilities) ? sp.abilities : {};
    return {
        ...sp,
        ...present(sp, {
            evolvesTo: v => list(v).filter(isObject).map(e => ({ ...e, species: text(e.species, LIMITS.NAME) })),
            passives: v => list(v).map(sanitizeNamed).filter(Boolean),
            // The oldest custom species stored skills as an { overland: 7 } object, which the editor still accepts.
            skills: v => (Array.isArray(v) ? list(v).map(sanitizeNamed).filter(Boolean) : isObject(v) ? v : []),
        }),
        evolvesFrom: isObject(sp.evolvesFrom)
            ? { ...sp.evolvesFrom, species: text(sp.evolvesFrom.species, LIMITS.NAME) }
            : null,
        id: id(sp.id),
        species,
        types: types.length ? types : ['Normal'],
        baseStats: sanitizeBaseStats(sp.baseStats),
        abilities: {
            ...abilities,
            basic: stringList(abilities.basic),
            adv: stringList(abilities.adv),
            high: stringList(abilities.high)
        },
        levelUpMoves: list(sp.levelUpMoves).map(m => (typeof m === 'string' ? m : sanitizeLevelUpMove(m))).filter(Boolean),
        isCustom: true
    };
}).filter(Boolean);

// Level-up entries name the move as either `name` or `move` depending on their age.
function sanitizeLevelUpMove(m) {
    if (!isObject(m)) return null;
    const label = text(m.name ?? m.move, LIMITS.NAME);
    if (!label) return null;
    return { ...m, ...textFields(m, ['name', 'move'], LIMITS.NAME), ...textFields(m, MOVE_TEXT_FIELDS) };
}

export const sanitizeImportedCustomMoves = (customMoves) =>
    list(customMoves).slice(0, LIMITS.ARRAY)
        .map(m => sanitizeMove(capDeep(m)))
        .filter(Boolean)
        .map(m => ({ ...m, id: id(m.id), type: m.type || 'Normal', category: m.category || 'Physical', frequency: m.frequency || 'At-Will' }));

const sanitizeSkillTalent = (group) => {
    if (!isObject(group)) return null;
    if (Array.isArray(group.fixed)) return { ...group, fixed: stringList(group.fixed) };
    if (Array.isArray(group.pool)) {
        const pool = stringList(group.pool);
        return { ...group, pool, chooseN: num(group.chooseN, 1, Math.max(1, pool.length), 1) };
    }
    return null;
};

export const sanitizeImportedCustomOrigins = (customOrigins) => list(customOrigins).slice(0, LIMITS.ARRAY).map(raw => {
    if (!isObject(raw)) return null;
    const origin = capDeep(raw);
    const name = text(origin.name, LIMITS.NAME).trim();
    if (!name) return null;
    const featureName = isObject(origin.feature) ? text(origin.feature.name, LIMITS.NAME) : '';
    return {
        ...origin,
        ...textFields(origin, ['lifestyle', 'savings', 'startingEquipment', 'startingPokemon', 'note']),
        id: id(origin.id),
        name,
        skillTalents: list(origin.skillTalents).map(sanitizeSkillTalent).filter(Boolean),
        feature: featureName
            ? { ...origin.feature, name: featureName, effect: text(origin.feature.effect), category: text(origin.feature.category, LIMITS.NAME) || 'Custom Origin' }
            : null,
        isCustom: true
    };
}).filter(Boolean);

export const sanitizeImportedNpcs = (npcs) => list(npcs).slice(0, LIMITS.ARRAY).map(raw => {
    if (!isObject(raw)) return null;
    const { team, ...rest } = raw;
    const npc = capDeep(rest);
    return {
        ...npc,
        ...present(npc, { maxHp: v => num(v, 1, 9999, DEFAULT_TRAINER.maxHp) }),
        id: id(npc.id),
        name: text(npc.name, LIMITS.NAME) || 'Unnamed NPC',
        tier: text(npc.tier, LIMITS.NAME) || 'custom',
        trainerClass: text(npc.trainerClass, LIMITS.NAME),
        level: num(npc.level, 0, 100, 1),
        stats: sanitizeTrainerStats(npc.stats),
        hpRolls: list(npc.hpRolls).map(r => num(r, 0, 100, 0)).slice(0, 20),
        currentDamage: num(npc.currentDamage, 0, 9999, 0),
        notes: text(npc.notes),
        team: sanitizeTeam(team, LIMITS.RESERVE)
    };
}).filter(Boolean);

/**
 * Sanitize every collection of an already-migrated multi-trainer payload.
 * A collection missing from the file stays missing, so the importer can tell
 * "not included" apart from "included but empty".
 */
export const sanitizeImportedSave = (data) => ({
    ...data,
    trainers: list(data.trainers).map(sanitizeImportedTrainer).filter(Boolean),
    ...present(data, {
        inventory: sanitizeImportedInventory,
        customSpecies: sanitizeImportedCustomSpecies,
        customMoves: sanitizeImportedCustomMoves,
        customOrigins: sanitizeImportedCustomOrigins,
        npcs: sanitizeImportedNpcs,
    })
});
