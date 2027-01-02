import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { shareOrDownloadJson } from '../exportUtils.js';

let download;
const setup = ({ touch = true, share }) => {
    window.matchMedia = () => ({ matches: touch });
    navigator.share = share;
    navigator.canShare = () => true;
};

beforeEach(() => {
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => { download.mockRestore(); delete navigator.share; delete navigator.canShare; delete window.matchMedia; });

describe('shareOrDownloadJson', () => {
    it('shares on touch devices and does not download too', async () => {
        const share = vi.fn().mockResolvedValue();
        setup({ share });
        expect(await shareOrDownloadJson({ a: 1 }, 'x.json', 'X')).toBe(true);
        expect(share.mock.calls[0][0].files[0].name).toBe('x.json');
        expect(download).not.toHaveBeenCalled();
    });

    it('does nothing more when the user closes the share sheet', async () => {
        setup({ share: vi.fn().mockRejectedValue(Object.assign(new Error(), { name: 'AbortError' })) });
        expect(await shareOrDownloadJson({}, 'x.json', 'X')).toBe(false);
        expect(download).not.toHaveBeenCalled();
    });

    it('downloads when sharing fails, and always on desktop', async () => {
        setup({ share: vi.fn().mockRejectedValue(Object.assign(new Error(), { name: 'NotAllowedError' })) });
        expect(await shareOrDownloadJson({}, 'x.json', 'X')).toBe(true);
        expect(download).toHaveBeenCalledTimes(1);
        const share = vi.fn();
        setup({ touch: false, share });
        await shareOrDownloadJson({}, 'x.json', 'X');
        expect(share).not.toHaveBeenCalled();
        expect(download).toHaveBeenCalledTimes(2);
    });
});
