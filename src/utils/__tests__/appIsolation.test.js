// pta-dex, pta3-dex and this app are served from one origin, so they share localStorage,
// IndexedDB and cache storage. This app must never touch the other two apps' data.
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { it, expect } from 'vitest';
import { DATA_CONFIG, POKEDEX_CONFIG } from '../../data/configs.js';

it('the service worker deletes only its own old caches, and reads only its own cache', async () => {
    const names = ['pta-dex-v2', 'pta3-dex-v2', 'pta3.5-dex-v1', 'pta3.5-dex-v2'];
    const handlers = {}, deleted = [], opened = [];
    const cache = { addAll: async () => {}, put: async () => {}, match: async () => 'own copy' };
    runInNewContext(readFileSync('public/sw.js', 'utf8'), {
        URL, Promise, fetch: async () => { throw new Error('offline'); },
        self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} }, location: { origin: 'https://x.test' } },
        caches: { // no top-level match(): that would search every app's caches
            keys: async () => names, delete: async (n) => { deleted.push(n); }, open: async (n) => { opened.push(n); return cache; }
        },
    });
    let work;
    handlers.activate({ waitUntil: (p) => { work = p; } });
    await work;
    expect(deleted).toEqual(['pta3.5-dex-v1']);

    for (const accept of ['text/html', '*/*']) {
        let response;
        handlers.fetch({ request: { method: 'GET', url: 'https://x.test/a', headers: { get: () => accept } }, respondWith: (p) => { response = p; } });
        expect(await response).toBe('own copy');
    }
    expect(new Set(opened)).toEqual(new Set(['pta3.5-dex-v2']));
});

it('databases, data files and every storage key written belong to this app', () => {
    expect([DATA_CONFIG.dbName, POKEDEX_CONFIG.dbName]).toEqual(['PTA35Data', 'PTA35Pokedex']);
    for (const url of [DATA_CONFIG.pokedexUrl, DATA_CONFIG.gameDataUrl]) expect(url).toContain('/pta3.5-dex/');
    const files = readdirSync('src', { recursive: true }).map(String).filter(f => /\.jsx?$/.test(f) && !f.includes('__tests__'));
    const foreign = files.flatMap(f => [...readFileSync(`src/${f}`, 'utf8').matchAll(/(?:safeLocalStorageSet|(?:setItem|removeItem))\(\s*['"`]([^'"`]+)/g)]
        .filter(m => !m[1].startsWith('pta35-')).map(m => `${f}: ${m[1]}`));
    expect(foreign).toEqual([]);
});
