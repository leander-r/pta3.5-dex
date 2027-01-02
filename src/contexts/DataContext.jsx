// ============================================================
// Data Context
// ============================================================
// Manages data persistence: save, load, import, export

import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { safeLocalStorageGet, safeLocalStorageSet } from '../utils/storageUtils.js';
import { getActualStats, calculatePokemonHP, resolveMonsterDie } from '../utils/dataUtils.js';
import { copyToClipboard, getPokemonBadges, shareOrDownloadJson } from '../utils/exportUtils.js';
import { prepareSave, capImportedPayloadSizes } from '../utils/dataMigration.js';
import { sanitizeImportedSave } from '../utils/importSanitizers.js';
import { mergeInventory, mergeByName, withUniqueIds, hasProgress, summarizeTrainers, formatExportedAt } from '../utils/importMerge.js';
import { readBackupHistory, pushBackup, dropOldestBackup } from '../utils/autoBackup.js';
import { gameDataLoadPromise } from '../data/gameDataLoader.js';
import { buildEmbed } from '../utils/discordEmbeds.js';
import toast from '../utils/toast.js';
import { useConfirmModal } from './ConfirmModalContext.jsx';
import { usePokedex } from './PokedexContext.jsx';
import { useUI } from './UIContext.jsx';
import { useTrainerContext } from './TrainerContext.jsx';
import { useGameData } from './GameDataContext.jsx';
import {
    CURRENT_SAVE_VERSION,
    MAX_TRAINER_IMPORT_BYTES,
    MS_PER_DAY,
    BACKUP_REMINDER_DAYS,
    AUTOSAVE_DEBOUNCE_MS,
    AUTOSAVE_INTERVAL_MS,
    APP_ID,
    LEGACY_APP_ID,
    isOwnAppId
} from '../data/constants.js';
import { createDemoTrainer } from '../data/demoTrainer.js';

const SAVE_KEY = 'pta35-save-data';
// The sibling pta-dex app's live save (pta3-dex's earliest saves are under it too). The apps are
// served from the same origin, so they share localStorage. Only read, and only copied if the user agrees.
const PTA_DEX_SAVE_KEY = 'pta-enhanced-save-data';

// A save that could not be read is copied here before anything can write over it
const DAMAGED_SAVE_KEY = 'pta35-damaged-save';

const PTA_DEX_DECLINED_KEY = 'pta35-pta-dex-copy-declined';

const readFileAsText = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
});

const asArray = (value) => (Array.isArray(value) ? value : []);

const DataContext = createContext(null);

export const useData = () => {
    const context = useContext(DataContext);
    if (!context) {
        throw new Error('useData must be used within DataProvider');
    }
    return context;
};

export const DataProvider = ({ children }) => {
    const { triggerSaveIndicator } = useUI();
    const { showConfirm } = useConfirmModal();
    const { trainers, setTrainers, activeTrainerId, setActiveTrainerId } = useTrainerContext();
    const { customSpecies, setCustomSpecies } = usePokedex();
    const { customMoves, setCustomMoves, customOrigins, setCustomOrigins, GAME_DATA } = useGameData();

    // Inventory owned here; shared with PokemonProvider via useData()
    const [inventory, setInventory] = useState([]);

    // GM-only NPC roster (saved stat blocks + Pokémon teams); owned here so it
    // rides the same save/export/import/save-slot pipeline as inventory/customSpecies
    const [npcs, setNpcs] = useState([]);

    // Save slots — 3 named snapshot slots persisted to localStorage
    const [saveSlots, setSaveSlots] = useState(() => {
        try {
            const raw = localStorage.getItem('pta35-save-slots');
            if (raw) return JSON.parse(raw);
        } catch {}
        return [null, null, null];
    });

    // Discord webhook state
    const [discordWebhook, setDiscordWebhook] = useState(() => {
        try {
            const saved = localStorage.getItem('pta35-discord-webhook');
            return saved ? JSON.parse(saved) : { url: '', enabled: false, showSettings: false };
        } catch {
            return { url: '', enabled: false, showSettings: false };
        }
    });

    // Auto-save refs
    const dataLoadedRef = useRef(false);
    const lastAutoSaveDataRef = useRef(null);
    const saveDataRef = useRef(null);
    const isImportingRef = useRef(false);
    const unsavedRef = useRef(false);      // an edit is waiting for the debounced save
    const askAboutDamageRef = useRef(null); // reopens the question while a damaged save is undecided
    const adoptStateRef = useRef(false);   // the next state change came from another tab's save

    // Save Discord webhook settings
    useEffect(() => {
        try {
            localStorage.setItem('pta35-discord-webhook', JSON.stringify({
                url: discordWebhook.url,
                enabled: discordWebhook.enabled,
                showSettings: false
            }));
        } catch (e) {
            console.warn('Could not save Discord webhook settings');
        }
    }, [discordWebhook.url, discordWebhook.enabled]);

    // Note: dataLoadedRef is now set in loadData after data is actually loaded

    const buildSavePayload = () => ({
        app: APP_ID,
        trainers,
        activeTrainerId,
        inventory,
        customSpecies,
        customMoves,
        customOrigins,
        npcs,
        lastSaved: null,
        version: CURRENT_SAVE_VERSION
    });

    // Save data to storage. `onlyIfChanged` skips the write when nothing differs from the last one.
    // Without cloud storage this runs to the end synchronously, which saving on page close relies on.
    const saveData = useCallback(async (isAuto = false, onlyIfChanged = isAuto) => {
        try {
            const savePayload = { ...buildSavePayload(), lastSaved: new Date().toISOString() };
            const json = JSON.stringify(savePayload);
            const contentOnly = JSON.stringify(buildSavePayload());
            unsavedRef.current = false;
            if (onlyIfChanged && lastAutoSaveDataRef.current === contentOnly) return;

            // Snapshot the save we're about to overwrite. With cloud storage active the previous
            // save lives in window.storage, not localStorage.
            try {
                const prev = window.storage
                    ? (await window.storage.get(SAVE_KEY))?.value
                    : localStorage.getItem(SAVE_KEY);
                pushBackup(prev, json);
            } catch (backupError) {
                console.warn('Auto-backup snapshot failed:', backupError);
            }

            let saveSuccess = false;
            if (window.storage) {
                saveSuccess = !!(await window.storage.set(SAVE_KEY, json));
            } else {
                // The live save matters more than old backups: give up generations before failing.
                do {
                    try {
                        localStorage.setItem(SAVE_KEY, json);
                        saveSuccess = true;
                    } catch {}
                } while (!saveSuccess && dropOldestBackup());
                // Still full — this reports the storage error to the user
                if (!saveSuccess) saveSuccess = safeLocalStorageSet(SAVE_KEY, savePayload);
            }

            if (saveSuccess) {
                lastAutoSaveDataRef.current = contentOnly;
                triggerSaveIndicator(isAuto);
            }
        } catch (error) {
            console.error('Error saving data:', error);
            toast.error('Failed to save. Check your browser storage settings.');
        }
    }, [trainers, activeTrainerId, inventory, customSpecies, customMoves, customOrigins, npcs, triggerSaveIndicator]);

    // Keep ref current so auto-save effects always call the latest version
    useEffect(() => { saveDataRef.current = saveData; });
    const buildSavePayloadRef = useRef(buildSavePayload);
    buildSavePayloadRef.current = buildSavePayload;

    // Replace all app state with an already-prepared payload
    const applySave = useCallback((data) => {
        const loadedTrainers = asArray(data.trainers);
        if (loadedTrainers.length > 0) {
            setTrainers(loadedTrainers);
            // The stored id may point at a trainer that isn't in this payload
            setActiveTrainerId(loadedTrainers.some(t => t.id === data.activeTrainerId)
                ? data.activeTrainerId
                : loadedTrainers[0].id);
        }
        setInventory(asArray(data.inventory));
        setCustomSpecies(asArray(data.customSpecies));
        setCustomMoves(asArray(data.customMoves));
        setCustomOrigins(asArray(data.customOrigins));
        setNpcs(asArray(data.npcs));
    }, [setTrainers, setActiveTrainerId, setCustomSpecies, setCustomMoves, setCustomOrigins]);

    // Migrate any payload to the current format. Waits for game data, which the
    // legacy-feature cleanup needs. Every load path (main save, slot, backup, import) uses this.
    const prepare = useCallback(async (data, options) => {
        await gameDataLoadPromise.catch(() => {});
        return prepareSave(data, { features: GAME_DATA?.features, moves: GAME_DATA?.moves, legacySpecies: GAME_DATA?.legacySpecies, ...options });
    }, [GAME_DATA]);

    // The stored save can't be used: keep a copy of it, then let the player choose
    const handleDamagedSave = useCallback((raw, problem = 'is damaged and could not be read') => {
        try { localStorage.setItem(DAMAGED_SAVE_KEY, raw); } catch {} // the dialog also offers a download
        const ask = () => {
            const backup = readBackupHistory()[0];
            const download = () => {
                shareOrDownloadJson(raw, `pta35-damaged-save-${new Date().toISOString().split('T')[0]}.json`, 'PTA3.5 Dex damaged save');
                ask();
            };
            showConfirm({
                title: 'Your Save Could Not Be Loaded',
                message: `The save in this browser ${problem}.\n\n${backup
                    ? `There is an automatic backup from ${new Date(backup.savedAt).toLocaleString()}. Would you like to restore it?`
                    : 'There is no automatic backup. You can download the damaged file before starting over; it may still be repairable.'}`
                    + '\n\nNothing will be saved until you choose. Close this message to leave everything as it is.',
                confirmLabel: backup ? 'Restore Backup' : 'Download File',
                cancelLabel: 'Start Fresh',
                danger: true,
                onConfirm: backup
                    ? async () => {
                        try {
                            const { data } = await prepare(JSON.parse(backup.data));
                            applySave(data);
                            dataLoadedRef.current = true;
                            toast.success('Backup restored.');
                        } catch (err) {
                            console.error('Restore backup error:', err);
                            toast.error('The backup could not be read either.');
                        }
                    }
                    : download,
                onCancel: () => {
                    dataLoadedRef.current = true;
                    saveDataRef.current?.(false, true); // keeps anything entered or imported meanwhile
                }
            });
        };
        askAboutDamageRef.current = ask;
        ask();
    }, [prepare, applySave, showConfirm]);

    const prepareRef = useRef(prepare);
    prepareRef.current = prepare;

    // Load data from storage
    const loadData = useCallback(async () => {
        try {
            let loadedData = null;

            if (window.storage) {
                try {
                    const result = await window.storage.get(SAVE_KEY);
                    if (result && result.value) {
                        loadedData = JSON.parse(result.value);
                    }
                } catch (storageErr) {
                    console.warn('Cloud storage not available, falling back to localStorage');
                }
            }

            // Autosaving starts only once the player has chosen what to do about an unreadable save
            const raw = loadedData ? null : localStorage.getItem(SAVE_KEY);
            if (raw) {
                try { loadedData = JSON.parse(raw); } catch { loadedData = undefined; }
                if (!loadedData || typeof loadedData !== 'object') {
                    handleDamagedSave(raw);
                    return;
                }
            }

            const sharedSave = safeLocalStorageGet(PTA_DEX_SAVE_KEY, null);
            let hasOwnProgress = false;

            if (loadedData) {
                // Reject saves from a different app
                if (loadedData.app && !isOwnAppId(loadedData.app)) {
                    handleDamagedSave(JSON.stringify(loadedData), 'was written by a different app');
                    return;
                }

                // The migrated result is written by the regular autosave, which first keeps the
                // original as a backup generation.
                const { data, migrated } = await prepare(loadedData);
                if (migrated) toast.info('Save data converted to this app\'s rules. Please review your trainer stats.');
                applySave(data);
                hasOwnProgress = hasProgress(data);
            }
            // Mark data as loaded AFTER loading completes
            dataLoadedRef.current = true;

            // Nothing of value here yet, but this browser has a pta-dex save: offer to copy it.
            // Asked on each visit until the user picks a button or starts playing, because an
            // empty trainer is autosaved right away and can't mean "already decided".
            if (!hasOwnProgress && sharedSave && typeof sharedSave === 'object' && (!sharedSave.app || sharedSave.app === LEGACY_APP_ID)
                && !localStorage.getItem(PTA_DEX_DECLINED_KEY)) {
                // Same treatment as an imported file: it was written by a different app
                const { data } = await prepare(capImportedPayloadSizes(sharedSave), { trustVersion: false, sanitize: sanitizeImportedSave });
                if (hasProgress(data, { countStats: false })) {
                    showConfirm({
                        title: sharedSave.app ? 'Copy Your PTA3 Dex Save?' : 'Copy Your PTA Dex Save?',
                        message: `This browser has a save from the separate ${sharedSave.app ? 'PTA3 Dex' : 'PTA Dex'} app: ${summarizeTrainers(data.trainers)}.\n\nWould you like to copy it here? Its stats will be converted to this app's rules. The original will not be changed.`,
                        confirmLabel: 'Copy It Here',
                        cancelLabel: 'Start Fresh',
                        onConfirm: () => {
                            applySave(data);
                            toast.success('Save copied. Please review your trainer stats.');
                        },
                        onCancel: () => {
                            try { localStorage.setItem(PTA_DEX_DECLINED_KEY, '1'); } catch {}
                        }
                    });
                }
            }

            // Backup reminder — nudge after 7 days without export
            try {
                const lastBackup = parseInt(localStorage.getItem('pta35-last-backup') || '0');
                const daysSince = lastBackup ? Math.floor((Date.now() - lastBackup) / MS_PER_DAY) : -1;
                if (daysSince > BACKUP_REMINDER_DAYS) {
                    setTimeout(() => toast.info(`It's been ${daysSince} days since your last backup. Consider exporting your data!`), 3000);
                }
            } catch {}
        } catch (error) {
            console.error('Error loading data:', error);
            const raw = localStorage.getItem(SAVE_KEY);
            if (raw && !dataLoadedRef.current) {
                handleDamagedSave(raw);
            } else {
                toast.error('Could not load saved data. Starting fresh.');
                dataLoadedRef.current = true;
            }
        }
    }, [prepare, applySave, showConfirm, handleDamagedSave]);

    // Restore one generation of the rolling auto-backup, identified by its savedAt timestamp.
    // With no argument, restores the newest. The entry is looked up now rather than on confirm,
    // so an autosave that runs while the dialog is open can't change which one gets restored.
    const restoreAutoBackup = useCallback((savedAt) => {
        const history = readBackupHistory();
        const index = savedAt == null ? 0 : history.findIndex(e => e.savedAt === savedAt);
        const entry = history[index];
        if (!entry) {
            toast.warning(savedAt == null
                ? 'No auto-backup found. Save at least once to create a backup snapshot.'
                : 'That backup has since been replaced by newer ones. Reopen Save / Load to see the current list.');
            return;
        }
        showConfirm({
            title: 'Restore Auto-Backup',
            message: `This will replace your current data with ${index === 0 ? 'the snapshot taken before your last save' : `the snapshot from ${new Date(entry.savedAt).toLocaleString()}`}. Any changes since then will be lost. Continue?`,
            danger: true,
            confirmLabel: 'Restore',
            onConfirm: async () => {
                try {
                    const { data } = await prepare(JSON.parse(entry.data));
                    applySave(data);
                    toast.success('Auto-backup restored successfully!');
                } catch (err) {
                    console.error('Restore auto-backup error:', err);
                    toast.error('Could not restore auto-backup. The snapshot may be corrupt.');
                }
            }
        });
    }, [showConfirm, prepare, applySave]);

    const loadDemoTrainer = useCallback(() => {
        showConfirm({
            title: 'Load Example Trainer?',
            message: 'This will add "Red" as a new trainer with two Pokémon so you can explore the app. Your existing trainers will not be replaced.',
            confirmLabel: 'Load Example',
            onConfirm: () => {
                const demo = createDemoTrainer();
                setTrainers(prev => [...prev, demo]);
                setActiveTrainerId(demo.id);
                toast.success('Example trainer "Red" loaded! Explore the Trainer and Pokémon tabs.');
            }
        });
    }, [showConfirm, setTrainers, setActiveTrainerId]);

    // ── Save Slot helpers ──────────────────────────────────────

    const persistSlots = useCallback((slots) => {
        setSaveSlots(slots);
        try {
            localStorage.setItem('pta35-save-slots', JSON.stringify(slots));
        } catch {
            toast.error('Could not save slot data. Check your browser storage.');
        }
    }, []);

    const buildPreview = useCallback(() => {
        const active = trainers.find(t => t.id === activeTrainerId) || trainers[0];
        return {
            trainerName: active?.name || 'Trainer',
            trainerLevel: active?.level || 1,
            honors: active?.honors ?? 0,
            money: active?.money || 0,
            partyCount: active?.party?.length || 0,
            partyNames: (active?.party || []).slice(0, 3).map(p => p.name || p.species || 'Unknown'),
            trainerCount: trainers.length
        };
    }, [trainers, activeTrainerId]);

    const saveToSlot = useCallback((index, slotName) => {
        const doSave = (name) => {
            const slots = saveSlots ? [...saveSlots] : [null, null, null];
            slots[index] = {
                app: APP_ID,
                savedAt: new Date().toISOString(),
                slotName: name || `Save ${index + 1}`,
                trainers,
                activeTrainerId,
                inventory,
                customSpecies,
                customMoves,
                customOrigins,
                npcs,
                version: CURRENT_SAVE_VERSION,
                _preview: buildPreview()
            };
            persistSlots(slots);
            toast.success(`Slot ${index + 1} saved!`);
        };

        if (saveSlots[index]) {
            showConfirm({
                title: `Overwrite Slot ${index + 1}?`,
                message: `This will replace the existing save "${saveSlots[index].slotName}". Continue?`,
                confirmLabel: 'Overwrite',
                danger: true,
                onConfirm: () => doSave(slotName || saveSlots[index].slotName)
            });
        } else {
            doSave(slotName);
        }
    }, [saveSlots, trainers, activeTrainerId, inventory, customSpecies, customMoves, customOrigins, npcs, buildPreview, persistSlots, showConfirm]);

    const loadFromSlot = useCallback((index) => {
        const slot = saveSlots[index];
        if (!slot) return;
        showConfirm({
            title: `Load Slot ${index + 1}?`,
            message: `"${slot.slotName}" — Current progress will be replaced. Continue?`,
            confirmLabel: 'Load',
            danger: true,
            onConfirm: async () => {
                try {
                    // A slot can predate a format change just like the main save can
                    const { data, migrated, changed } = await prepare(slot);
                    if (changed) {
                        const slots = [...saveSlots];
                        slots[index] = { ...slot, ...data };
                        persistSlots(slots);
                    }
                    applySave(data);
                    if (migrated) toast.info('This slot was converted to this app\'s rules. Please review your trainer stats.');
                    toast.success(`Slot ${index + 1} loaded!`);
                } catch (err) {
                    console.error('Load slot error:', err);
                    toast.error('Could not load slot. The save may be corrupt.');
                }
            }
        });
    }, [saveSlots, showConfirm, prepare, applySave, persistSlots]);

    const deleteSlot = useCallback((index) => {
        const slot = saveSlots[index];
        if (!slot) return;
        showConfirm({
            title: `Delete Slot ${index + 1}?`,
            message: `This will permanently delete "${slot.slotName}".`,
            confirmLabel: 'Delete',
            danger: true,
            onConfirm: () => {
                const slots = [...saveSlots];
                slots[index] = null;
                persistSlots(slots);
                toast.success(`Slot ${index + 1} deleted.`);
            }
        });
    }, [saveSlots, showConfirm, persistSlots]);

    const renameSlot = useCallback((index, name) => {
        if (!saveSlots[index] || !name.trim()) return;
        const slots = [...saveSlots];
        slots[index] = { ...slots[index], slotName: name.trim() };
        persistSlots(slots);
    }, [saveSlots, persistSlots]);

    // ── End Save Slot helpers ──────────────────────────────────

    // Everything the user has. File and clipboard exports both use this.
    const buildFullExport = useCallback(() => ({
        app: APP_ID,
        trainers,
        activeTrainerId,
        inventory,
        customSpecies,
        customMoves,
        customOrigins,
        npcs,
        exportedAt: new Date().toISOString(),
        version: CURRENT_SAVE_VERSION,
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' },
        _summary: {
            trainerCount: trainers.length,
            trainerNames: trainers.map(t => t.name || 'Unnamed').join(', '),
            totalMoney: trainers.reduce((sum, t) => sum + (t.money || 0), 0),
            inventoryItemCount: inventory.length,
            totalPokemon: trainers.reduce((sum, t) => sum + (t.party?.length || 0) + (t.reserve?.length || 0), 0),
            npcCount: npcs.length
        }
    }), [trainers, activeTrainerId, inventory, customSpecies, customMoves, customOrigins, npcs]);

    const exportAllData = useCallback(async () => {
        const saved = await shareOrDownloadJson(buildFullExport(), `pta35-all-trainers-${new Date().toISOString().split('T')[0]}.json`, 'PTA3.5 Dex backup');
        if (!saved) return;
        try { localStorage.setItem('pta35-last-backup', Date.now().toString()); } catch {}
    }, [buildFullExport]);

    const copyAllData = useCallback(async () => {
        const copied = await copyToClipboard(JSON.stringify(buildFullExport()), 'All data copied to clipboard!');
        if (copied) try { localStorage.setItem('pta35-last-backup', Date.now().toString()); } catch {}
        return copied;
    }, [buildFullExport]);

    // Single trainer (no global inventory — use the full export for that)
    const buildTrainerExport = useCallback((trainerToExport) => ({
        app: APP_ID,
        trainer: {
            ...trainerToExport,
            money: trainerToExport.money || 0,
            party: trainerToExport.party || [],
            reserve: trainerToExport.reserve || []
        },
        pokemon: [...(trainerToExport.party || []), ...(trainerToExport.reserve || [])],
        exportedAt: new Date().toISOString(),
        version: CURRENT_SAVE_VERSION,
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' },
        _summary: {
            trainerName: trainerToExport.name || 'Unnamed',
            trainerLevel: trainerToExport.level || 0,
            money: trainerToExport.money || 0,
            partyCount: (trainerToExport.party || []).length,
            reserveCount: (trainerToExport.reserve || []).length
        }
    }), []);

    const exportSingleTrainer = useCallback((trainerToExport) =>
        shareOrDownloadJson(buildTrainerExport(trainerToExport), `${trainerToExport.name || 'trainer'}-pta35-data.json`, `${trainerToExport.name || 'Trainer'} — PTA3.5 Dex`),
    [buildTrainerExport]);

    const copySingleTrainer = useCallback((trainerToExport) =>
        copyToClipboard(JSON.stringify(buildTrainerExport(trainerToExport)), `${trainerToExport.name || 'Trainer'} copied to clipboard!`),
    [buildTrainerExport]);

    const importPayloadRef = useRef(null);
    // Validate an untrusted, already-parsed payload, show the user what it holds next to what
    // they have now, then apply it. Any import source must go through here.
    const importPayload = useCallback(async (rawData, confirmedSource = false) => {
        // Bound sizes before anything else touches the data
        const capped = capImportedPayloadSizes(rawData);

        // Reject saves explicitly marked for a different app
        if (capped?.app && !isOwnAppId(capped.app)) {
            toast.error('This file is from a different version of the app and cannot be imported here.');
            return;
        }
        if (!capped?.trainers && !capped?.trainer) {
            toast.error('No trainer data found in file.');
            return;
        }

        // pta-dex files have no marker, and pta3-dex files carry the one this app used to write
        // (but never a save version of 3 or later), so those may not be ours
        const isOurs = capped.app === APP_ID || (capped.app === LEGACY_APP_ID && Number(capped.version) >= 3);
        if (!isOurs && !confirmedSource) {
            showConfirm({
                title: 'Is This File From This App?',
                message: 'This file does not say it was made by PTA3.5 Dex. It may be an old backup of yours, or it may come from PTA Dex or PTA3 Dex, which use different rules.\n\nImport it only if you want its data converted for this app.',
                confirmLabel: 'Convert and Import',
                onConfirm: () => importPayloadRef.current(rawData, true)
            });
            return;
        }

        const isSingleTrainer = !capped.trainers;
        const { data, migrated } = await prepare(capped, { trustVersion: false, sanitize: sanitizeImportedSave });
        // The file's own ids may repeat, and edits are applied by id
        const incoming = withUniqueIds([], data.trainers);
        if (incoming.length === 0) {
            toast.error('No trainer data found in file.');
            return;
        }

        const pokemonCount = incoming.reduce((sum, t) => sum + t.party.length + t.reserve.length, 0);
        const reportSuccess = () => {
            if (migrated) toast.info('This file was converted to this app\'s rules. Please review the trainer stats.');
            toast.success(isSingleTrainer
                ? `Trainer "${incoming[0].name || 'Unnamed'}" imported! (Lv ${incoming[0].level}, ${pokemonCount} Pokemon)`
                : `Data imported successfully!\n${incoming.length} trainer(s), ${pokemonCount} Pokemon, ${data.inventory?.length || 0} item(s)`);
        };

        const addTrainers = () => {
            const added = withUniqueIds(trainers, incoming);
            const activeIndex = Math.max(0, incoming.findIndex(t => t.id === data.activeTrainerId));
            setTrainers(prev => [...prev, ...added]);
            setActiveTrainerId(added[activeIndex].id);
        };
        const replaceTrainers = () => {
            setTrainers(incoming);
            setActiveTrainerId(incoming.some(t => t.id === data.activeTrainerId) ? data.activeTrainerId : incoming[0].id);
        };

        // Single-trainer files normally carry no inventory, so ask what to do with one that does
        const importSingleTrainerInventory = () => {
            if (!data.inventory?.length) return;
            if (inventory.length === 0) {
                setInventory(data.inventory);
                return;
            }
            showConfirm({
                title: 'Import Inventory',
                message: `The import file contains ${data.inventory.length} inventory item(s).\n\nHow would you like to handle your existing inventory?`,
                confirmLabel: 'Merge',
                cancelLabel: 'Replace All',
                onConfirm: () => setInventory(mergeInventory(inventory, data.inventory)),
                onCancel: () => setInventory(data.inventory)
            });
        };

        const applyImport = (mode) => {
            if (mode === 'add') addTrainers();
            else replaceTrainers();

            if (isSingleTrainer) {
                importSingleTrainerInventory();
            } else if (mode === 'add') {
                // Adding must never cost the user anything they already have
                if (data.inventory) setInventory(prev => mergeInventory(prev, data.inventory));
                if (data.customSpecies) setCustomSpecies(prev => mergeByName(prev, data.customSpecies, 'species'));
                if (data.customMoves) setCustomMoves(prev => mergeByName(prev, data.customMoves));
                if (data.customOrigins) setCustomOrigins(prev => mergeByName(prev, data.customOrigins));
                if (data.npcs) setNpcs(prev => [...prev, ...withUniqueIds(prev, data.npcs)]);
            } else {
                // A collection the file doesn't include is left alone
                if (data.inventory) setInventory(data.inventory);
                if (data.customSpecies) setCustomSpecies(data.customSpecies);
                if (data.customMoves) setCustomMoves(data.customMoves);
                if (data.customOrigins) setCustomOrigins(data.customOrigins);
                if (data.npcs) setNpcs(data.npcs);
            }
            reportSuccess();
        };

        if (!hasProgress({ trainers, inventory, customSpecies, customMoves, customOrigins, npcs })) {
            applyImport('replace');
            return;
        }

        showConfirm({
            title: isSingleTrainer ? 'Import Trainer' : 'Import All Trainers',
            message: `In the file: ${summarizeTrainers(incoming)}\nExported: ${formatExportedAt(rawData.exportedAt)}`
                + `\n\nYou have now: ${summarizeTrainers(trainers)}`
                + `\n\n"Add as New" keeps everything you have. "Replace All" removes your current trainers${isSingleTrainer ? '' : ', and overwrites inventory, custom content and NPCs with the file\'s'}.`,
            confirmLabel: 'Add as New',
            cancelLabel: 'Replace All',
            onConfirm: () => applyImport('add'),
            onCancel: () => applyImport('replace')
        });
    }, [trainers, inventory, customSpecies, customMoves, customOrigins, npcs, prepare, showConfirm, setTrainers, setActiveTrainerId, setCustomSpecies, setCustomMoves, setCustomOrigins]);

    importPayloadRef.current = importPayload;

    // Import data from JSON file
    const importData = useCallback(async (file) => {
        if (!file || isImportingRef.current) return;
        if (file.size > MAX_TRAINER_IMPORT_BYTES) {
            toast.error('File too large. Maximum import size is 5MB.');
            return;
        }
        isImportingRef.current = true;
        try {
            await importPayload(JSON.parse(await readFileAsText(file)));
        } catch (err) {
            console.error('Import error:', err);
            toast.error('Error importing data: Invalid file format');
        } finally {
            isImportingRef.current = false;
        }
    }, [importPayload]);

    // Import data copied on another device; checked exactly like a file
    const importDataFromText = useCallback(async (text) => {
        if (isImportingRef.current) return;
        if (!text?.trim()) {
            toast.error('The clipboard is empty.');
            return;
        }
        if (text.length > MAX_TRAINER_IMPORT_BYTES) {
            toast.error('Clipboard data is too large. Maximum import size is 5MB.');
            return;
        }
        isImportingRef.current = true;
        try {
            await importPayload(JSON.parse(text));
        } catch (err) {
            console.error('Import error:', err);
            toast.error('The clipboard does not hold an export from this app.');
        } finally {
            isImportingRef.current = false;
        }
    }, [importPayload]);

    // Export text functions
    const exportTrainerText = useCallback((trainer) => {
        // PTA3: trainer HP = 20 base + milestone rolls; no HP stat
        const maxHP = (trainer.maxHp ?? 20) + (trainer.hpRolls || []).reduce((s, v) => s + v, 0);
        const genderSymbol = trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : '';
        const classesDisplay = (trainer.classes && trainer.classes.length > 0) ? trainer.classes.join(' / ') : 'Trainer';
        const honors = trainer.honors ?? 0;

        let text = `**━━━━━━ TRAINER CARD ━━━━━━**\n`;
        text += `**${trainer.name || 'Unnamed'}** ${genderSymbol}\n`;
        text += `Level ${trainer.level} ${classesDisplay} · ${honors} Honors\n\n`;
        text += `**Stats** (Max HP: ${maxHP})\n`;
        text += `ATK: ${trainer.stats?.atk ?? 0} | DEF: ${trainer.stats?.def ?? 0} | SATK: ${trainer.stats?.satk ?? 0}\n`;
        text += `SDEF: ${trainer.stats?.sdef ?? 0} | SPD: ${trainer.stats?.spd ?? 0}\n\n`;

        const featureNames = (trainer.features || []).map(f => typeof f === 'object' ? f.name : f);
        if (featureNames.length > 0) {
            text += `**Features:** ${featureNames.join(', ')}\n`;
        }

        const skillsForDisplay = Array.isArray(trainer.skills)
            ? trainer.skills
            : Object.entries(trainer.skills || {})
                .filter(([_, rank]) => rank > 0)
                .map(([name, rank]) => rank === 2 ? `${name} (★★)` : name);
        if (skillsForDisplay.length > 0) {
            text += `**Skills:** ${skillsForDisplay.join(', ')}\n`;
        }
        if (trainer.badges?.length > 0) {
            text += `**Badges:** ${trainer.badges.length}\n`;
        }
        if (trainer.equippedItems?.length > 0) {
            text += `**Equipped:** ${trainer.equippedItems.join(', ')}\n`;
        }
        text += `**Money:** ₽${(trainer.money || 0).toLocaleString()}\n`;
        text += `**━━━━━━━━━━━━━━━━━━━━━**`;

        return text;
    }, []);

    const exportPokemonText = useCallback((poke) => {
        const actualStats = getActualStats(poke);
        const maxHP = calculatePokemonHP(poke);
        const genderSymbol = poke.gender === 'male' ? '♂' : poke.gender === 'female' ? '♀' : poke.gender === 'genderless' ? '⚪' : '';
        const badges = getPokemonBadges(poke);

        let text = `**━━━━━━ POKÉMON ━━━━━━**\n`;
        text += `**${poke.name}** ${genderSymbol}`;
        if (poke.species && poke.species !== poke.name) {
            text += ` (${poke.species})`;
        }
        if (badges.length > 0) {
            text += ` ${badges.join(' ')}`;
        }
        text += `\n`;
        text += `${(poke.types || []).join('/')} | ${poke.nature} Nature\n`;

        const abilities = [poke.ability, poke.ability2, poke.ability3].filter(a => a);
        text += `**Abilities:** ${abilities.length > 0 ? abilities.join(', ') : 'None'}\n`;

        const skills = (poke.pokemonSkills || []);
        if (skills.length > 0) {
            const skillsStr = skills.map(s => s.value ? `${s.name} ${s.value}` : s.name).join(', ');
            text += `**Skills:** ${skillsStr}\n`;
        }
        text += `\n`;

        text += `**Stats** (Max HP: ${maxHP})\n`;
        text += `HP: ${maxHP} | ATK: ${actualStats.atk} | DEF: ${actualStats.def}\n`;
        text += `SATK: ${actualStats.satk} | SDEF: ${actualStats.sdef} | SPD: ${actualStats.spd}\n\n`;

        if ((poke.moves || []).length > 0) {
            text += `**Moves:**\n`;
            poke.moves.forEach(move => {
                text += `• ${move.name} (${move.type}) - ${resolveMonsterDie(move.damage, poke.monsterDie) || (move.category === 'Style' ? 'Style' : 'Status')} [${move.frequency}]\n`;
            });
        }

        text += `**━━━━━━━━━━━━━━━━━━━━━**`;

        return text;
    }, []);

    const exportTeamText = useCallback((trainer, party) => {
        const genderSymbol = trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : '';
        const classesDisplay = (trainer.classes && trainer.classes.length > 0) ? trainer.classes.join(' / ') : 'Trainer';

        let text = `**╔══════════════════════════════════════╗**\n`;
        text += `**║     ${trainer.name || 'Unnamed'} ${genderSymbol} - TEAM CARD     ║**\n`;
        text += `**╚══════════════════════════════════════╝**\n\n`;

        text += `📋 **TRAINER INFO**\n`;
        text += `Level ${trainer.level} ${classesDisplay}\n`;
        text += `💰 ₽${(trainer.money || 0).toLocaleString()} | 🎖️ ${trainer.badges?.length || 0} Badges\n`;
        if (trainer.equippedItems?.length > 0) {
            text += `🎒 Equipped: ${trainer.equippedItems.join(', ')}\n`;
        }
        text += `\n`;

        text += `⚔️ **ACTIVE PARTY** (${party.length}/6)\n`;
        text += `─────────────────────────────────\n`;

        if (party.length === 0) {
            text += `(No Pokémon in party)\n`;
        } else {
            party.forEach((poke, idx) => {
                const actualStats = getActualStats(poke);
                const maxHP = calculatePokemonHP(poke);
                const currentHP = Math.max(0, maxHP - (poke.currentDamage || 0));
                const genderIcon = poke.gender === 'male' ? '♂' : poke.gender === 'female' ? '♀' : '';
                const typeStr = poke.types?.join('/') || 'Normal';
                const badges = getPokemonBadges(poke);
                const badgeSuffix = badges.length > 0 ? ` ${badges.join(' ')}` : '';

                text += `\n**${idx + 1}. ${poke.name || poke.species || 'Unknown'}** ${genderIcon}${badgeSuffix}\n`;
                text += `   ${typeStr} | HP: ${currentHP}/${maxHP}\n`;
                text += `   ATK:${actualStats.atk} DEF:${actualStats.def} SATK:${actualStats.satk} SDEF:${actualStats.sdef} SPD:${actualStats.spd}\n`;

                if (poke.moves && poke.moves.length > 0) {
                    const moveNames = poke.moves.map(m => m.name).join(', ');
                    text += `   Moves: ${moveNames}\n`;
                }
            });
        }

        text += `\n─────────────────────────────────\n`;
        text += `📅 ${new Date().toLocaleDateString()} | P:TA Character Manager`;

        return text;
    }, []);

    // Send to Discord
    const sendToDiscord = useCallback(async (roll, trainerName) => {
        if (!discordWebhook.enabled || !discordWebhook.url?.trim()) return;
        const embed = buildEmbed(roll, trainerName || 'Trainer');
        if (!embed) return;
        try {
            const res = await fetch(discordWebhook.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: 'PTA Dice Roller',
                    avatar_url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png',
                    embeds: [embed],
                }),
            });
            if (!res.ok) {
                const msg = res.status === 401 || res.status === 403
                    ? 'Discord webhook rejected. Check your webhook URL.'
                    : `Discord send failed (${res.status}).`;
                toast.error(msg);
            }
        } catch (error) {
            console.error('Failed to send to Discord:', error);
            toast.error('Failed to send to Discord. Check your webhook URL.');
        }
    }, [discordWebhook.enabled, discordWebhook.url]);

    // Load data on mount
    useEffect(() => {
        loadData();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Debounced auto-save on data changes (1 second delay)
    useEffect(() => {
        if (!dataLoadedRef.current) {
            // Edits made after closing the damaged-save question aren't being saved: ask again
            if (!askAboutDamageRef.current) return;
            const reminder = setTimeout(() => { if (!dataLoadedRef.current) askAboutDamageRef.current(); }, AUTOSAVE_DEBOUNCE_MS);
            return () => clearTimeout(reminder);
        }

        // This state was just read from another tab's save: it is already stored
        if (adoptStateRef.current) {
            adoptStateRef.current = false;
            lastAutoSaveDataRef.current = JSON.stringify(buildSavePayloadRef.current());
            return;
        }

        unsavedRef.current = true;
        const saveTimeout = setTimeout(() => {
            saveDataRef.current?.(false, true);
        }, AUTOSAVE_DEBOUNCE_MS);

        return () => clearTimeout(saveTimeout);
    }, [trainers, inventory, activeTrainerId, customSpecies, customMoves, customOrigins, npcs]);

    // Leaving the page must not lose an edit that is still waiting for the delay above.
    // Phones may never fire pagehide for a backgrounded app, so hiding the page counts too.
    useEffect(() => {
        const saveNow = () => {
            if (dataLoadedRef.current && unsavedRef.current) saveDataRef.current?.(false, true);
        };
        const onVisibilityChange = () => { if (document.visibilityState === 'hidden') saveNow(); };
        window.addEventListener('pagehide', saveNow);
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            window.removeEventListener('pagehide', saveNow);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, []);

    // Follow saves made in another tab, so the next edit here doesn't write over them. This event
    // only fires in the tabs that did not write. The trainer picked in this tab stays picked.
    useEffect(() => {
        const onStorage = async (event) => {
            if (event.key === 'pta35-save-slots' && event.newValue) {
                try { setSaveSlots(JSON.parse(event.newValue)); } catch {}
                return;
            }
            if (event.key !== SAVE_KEY || !event.newValue || !dataLoadedRef.current || window.storage) return;
            try {
                const { data } = await prepareRef.current(JSON.parse(event.newValue));
                // Edits made in both tabs at once: this tab's save goes last, the other one is in the backups
                if (unsavedRef.current || localStorage.getItem(SAVE_KEY) !== event.newValue) return;
                const current = buildSavePayloadRef.current();
                const activeTrainerId = asArray(data.trainers).some(t => t.id === current.activeTrainerId)
                    ? current.activeTrainerId : data.activeTrainerId;
                adoptStateRef.current = true;
                applySave({ ...data, activeTrainerId });
            } catch (err) {
                console.warn('Could not read the save from another tab:', err);
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [applySave]);

    // Interval-based auto-save (every 2 minutes, only if changed)
    // No data dependencies — interval should not restart on every data change
    useEffect(() => {
        const autoSaveInterval = setInterval(() => {
            if (!dataLoadedRef.current) return;
            saveDataRef.current?.(true);
        }, AUTOSAVE_INTERVAL_MS);

        return () => clearInterval(autoSaveInterval);
    }, []);

    const value = useMemo(() => ({
        // Inventory State
        inventory,
        setInventory,

        // GM NPC Roster
        npcs,
        setNpcs,

        // Persistence
        saveData,
        loadData,
        restoreAutoBackup,
        loadDemoTrainer,
        exportAllData,
        exportSingleTrainer,
        importData,
        importDataFromText,
        copyAllData,
        copySingleTrainer,

        // Save Slots
        saveSlots,
        saveToSlot,
        loadFromSlot,
        deleteSlot,
        renameSlot,

        // Export Text
        exportTrainerText,
        exportPokemonText,
        exportTeamText,
        copyToClipboard,

        // Discord
        discordWebhook,
        setDiscordWebhook,
        sendToDiscord
    }), [
        inventory, setInventory, npcs, setNpcs, saveData, loadData, restoreAutoBackup,
        loadDemoTrainer, exportAllData, exportSingleTrainer, importData, importDataFromText, copyAllData, copySingleTrainer, saveSlots, saveToSlot,
        loadFromSlot, deleteSlot, renameSlot, exportTrainerText, exportPokemonText, exportTeamText,
        copyToClipboard, discordWebhook, setDiscordWebhook, sendToDiscord
    ]);

    return (
        <DataContext.Provider value={value}>
            {children}
        </DataContext.Provider>
    );
};

export default DataContext;
