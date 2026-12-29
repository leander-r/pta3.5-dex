import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readBackupHistory, pushBackup, dropOldestBackup, BACKUP_HISTORY_KEY, LEGACY_BACKUP_KEY } from '../autoBackup.js';

const save = (n, lastSaved = 'x') => JSON.stringify({ n, lastSaved });
const contents = () => readBackupHistory().map(e => JSON.parse(e.data).n);

describe('autoBackup', () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => vi.restoreAllMocks());

    it('keeps the 5 newest generations, newest first, with unique timestamps', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
        for (let i = 1; i <= 7; i++) pushBackup(save(i), save(i + 1));
        expect(contents()).toEqual([7, 6, 5, 4, 3]);
        expect(new Set(readBackupHistory().map(e => e.savedAt)).size).toBe(5);
    });

    it('skips saves that differ only by timestamp', () => {
        pushBackup(save(1, 'monday'), save(1, 'tuesday'));
        expect(readBackupHistory()).toEqual([]);
    });

    it('falls back to the old single backup, then carries it into the history', () => {
        localStorage.setItem(LEGACY_BACKUP_KEY, save('old', '2026-01-01'));
        expect(readBackupHistory()).toEqual([{ savedAt: '2026-01-01', data: save('old', '2026-01-01') }]);
        pushBackup(save(1), save(2));
        expect(contents()).toEqual([1, 'old']);
        expect(localStorage.getItem(LEGACY_BACKUP_KEY)).toBeNull();
    });

    it('stores fewer generations when the browser runs out of space', () => {
        pushBackup(save(1), save(2));
        pushBackup(save(2), save(3));
        const original = Storage.prototype.setItem;
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
            if (key === BACKUP_HISTORY_KEY && JSON.parse(value).length > 2) throw new Error('quota');
            return original.call(this, key, value);
        });
        pushBackup(save(3), save(4));
        expect(contents()).toEqual([3, 2]);
    });

    it('drops the oldest generation on request but never the last one', () => {
        pushBackup(save(1), save(2));
        pushBackup(save(2), save(3));
        expect(dropOldestBackup()).toBe(true);
        expect(contents()).toEqual([2]);
        expect(dropOldestBackup()).toBe(false);
    });
});
