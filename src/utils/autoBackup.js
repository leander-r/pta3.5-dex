// ============================================================
// ROLLING AUTO-BACKUP
// ============================================================
// Newest-first list of { savedAt, data }, where `data` is the raw JSON string of a past
// save. Restoring one goes through the same migration pipeline as any other load.

import { AUTO_BACKUP_GENERATIONS } from '../data/constants.js';

export const BACKUP_HISTORY_KEY = 'pta35-auto-backup-history';
export const LEGACY_BACKUP_KEY = 'pta35-auto-backup'; // single generation, before the rolling window

/** Read the history, falling back to the old single backup so it isn't lost on upgrade. */
export const readBackupHistory = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(BACKUP_HISTORY_KEY));
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.filter(e => e && typeof e.data === 'string');
        }
    } catch {}
    try {
        const legacy = localStorage.getItem(LEGACY_BACKUP_KEY);
        if (legacy) {
            let savedAt = null;
            try { savedAt = JSON.parse(legacy)?.lastSaved || null; } catch {}
            return [{ savedAt: savedAt || 'legacy', data: legacy }];
        }
    } catch {}
    return [];
};

/** Store as many generations as fit, dropping the oldest until the browser accepts it. */
const writeBackupHistory = (history) => {
    for (let keep = Math.min(history.length, AUTO_BACKUP_GENERATIONS); keep > 0; keep--) {
        try {
            localStorage.setItem(BACKUP_HISTORY_KEY, JSON.stringify(history.slice(0, keep)));
            localStorage.removeItem(LEGACY_BACKUP_KEY); // now carried inside the history
            return true;
        } catch {}
    }
    return false;
};

const withoutTimestamp = (json) => json.replace(/"lastSaved":"[^"]*"/, '');

/**
 * Snapshot the save that is about to be overwritten. Skipped when the new save has the
 * same content, otherwise idle autosaves would push every useful generation out.
 */
export const pushBackup = (previousJson, nextJson) => {
    if (!previousJson || withoutTimestamp(previousJson) === withoutTimestamp(nextJson)) return;
    const history = readBackupHistory();
    // savedAt identifies the entry when restoring, so it has to be unique
    let time = Date.now();
    while (history.some(e => e.savedAt === new Date(time).toISOString())) time++;
    if (!writeBackupHistory([{ savedAt: new Date(time).toISOString(), data: previousJson }, ...history])) {
        console.warn('Auto-backup snapshot failed: not enough browser storage.');
    }
};

/** Free space by dropping the oldest generation; always keeps the newest one. */
export const dropOldestBackup = () => {
    const history = readBackupHistory();
    return history.length > 1 && writeBackupHistory(history.slice(0, -1));
};
