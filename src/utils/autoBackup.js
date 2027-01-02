// ============================================================
// ROLLING AUTO-BACKUP
// ============================================================
// A handful of snapshots spread over time, not simply the last few saves: an autosave runs a
// second after every edit, so "the last five" would only reach back a few seconds.
//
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

const DAY_MS = 24 * 60 * 60 * 1000;
const timeOf = (entry) => Date.parse(entry.savedAt) || 0;

/**
 * Reduce a newest-first history to `limit` entries. The newest always stays. The oldest stays
 * until the next one is a day old, so there is always a way back to before today's session.
 * In between, the entry whose removal leaves the smallest gap for its age goes first, which
 * keeps recent snapshots close together and older ones further apart.
 */
export const thinHistory = (history, limit = AUTO_BACKUP_GENERATIONS, now = Date.now()) => {
    const kept = [...history];
    while (kept.length > limit) {
        if (limit < 3 || now - timeOf(kept[kept.length - 2]) >= DAY_MS) {
            kept.pop();
            continue;
        }
        let drop = 1;
        let smallest = Infinity;
        for (let i = 1; i < kept.length - 1; i++) {
            const gap = (timeOf(kept[i - 1]) - timeOf(kept[i + 1])) / (now - timeOf(kept[i + 1]) + 1000);
            if (gap < smallest) { smallest = gap; drop = i; }
        }
        kept.splice(drop, 1);
    }
    return kept;
};

const isReadable = (json) => {
    try { return !!JSON.parse(json) && typeof JSON.parse(json) === 'object'; } catch { return false; }
};

/** Store as many generations as fit, dropping the oldest until the browser accepts it. */
const writeBackupHistory = (history) => {
    for (let keep = Math.min(history.length, AUTO_BACKUP_GENERATIONS); keep > 0; keep--) {
        try {
            localStorage.setItem(BACKUP_HISTORY_KEY, JSON.stringify(thinHistory(history, keep)));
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
    if (!isReadable(previousJson)) return; // a damaged save must not push out a good one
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
