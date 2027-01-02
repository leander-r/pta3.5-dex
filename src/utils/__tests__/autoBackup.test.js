import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readBackupHistory, pushBackup, dropOldestBackup, BACKUP_HISTORY_KEY, LEGACY_BACKUP_KEY } from '../autoBackup.js';

const save = (n, lastSaved = 'x') => JSON.stringify({ n, lastSaved });
const contents = () => readBackupHistory().map(e => JSON.parse(e.data).n);

describe('autoBackup', () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => vi.restoreAllMocks());

    it('keeps 5 generations, newest first, with unique timestamps', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
        for (let i = 1; i <= 7; i++) pushBackup(save(i), save(i + 1));
        expect(contents()).toHaveLength(5);
        expect(contents()[0]).toBe(7);
        expect(new Set(readBackupHistory().map(e => e.savedAt)).size).toBe(5);
    });

    it('keeps the session start after hours of edits, with the rest spread out', () => {
        const start = 1_800_000_000_000;
        const now = vi.spyOn(Date, 'now');
        const MINUTE = 60_000;
        // One edit every 10 seconds for 3 hours; n = seconds since the start
        for (let s = 0; s <= 3 * 3600; s += 10) {
            now.mockReturnValue(start + s * 1000);
            pushBackup(save(s), save(s + 10));
        }
        const ages = contents().map(s => 3 * 3600 - s);
        expect(ages).toHaveLength(5);
        expect(ages[0]).toBe(0);
        expect(ages[4]).toBe(3 * 3600);
        expect(ages[3] * 1000).toBeGreaterThan(10 * MINUTE);
    });

    it('lets an old session go once a newer one is a day old', () => {
        const start = 1_800_000_000_000;
        const now = vi.spyOn(Date, 'now');
        for (let day = 0; day < 10; day++) {
            for (let i = 0; i < 20; i++) {
                now.mockReturnValue(start + day * 86_400_000 + i * 60_000);
                pushBackup(save(day * 100 + i), save('next'));
            }
        }
        const days = contents().map(n => Math.floor(n / 100));
        expect(days[0]).toBe(9);
        expect(days[4]).toBeLessThan(9);
        expect(days[4]).toBeGreaterThanOrEqual(7);
    });

    it('does not store a damaged save', () => {
        pushBackup('{"trainers":[', save(1));
        expect(readBackupHistory()).toEqual([]);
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
