import { test, expect } from '@playwright/test';
import { goToTab } from './helpers.js';

const STATS = { atk: 3, def: 3, satk: 3, sdef: 3, spd: 3 };
const mon = (over) => ({ id: 11, nature: 'Hardy', types: ['Normal'], moves: [], baseStats: { hp: 40, atk: 5, def: 5, satk: 5, sdef: 5, spd: 5 }, ...over });

/** Opens the app with the real data files, which it normally downloads. */
const open = async (page, trainer) => {
    await page.route('**/pokedex.min.json', r => r.fulfill({ path: 'pokedex.min.json', contentType: 'application/json' }));
    await page.route('**/pta-game-data.min.json', r => r.fulfill({ path: 'pta-game-data.min.json', contentType: 'application/json' }));
    await page.route('https://play.pokemonshowdown.com/**', r => r.abort());
    await page.addInitScript(s => { if (!localStorage.getItem('pta35-save-data')) localStorage.setItem('pta35-save-data', s); }, JSON.stringify({
        app: 'pta35', version: 3, activeTrainerId: 1, trainers: [{ id: 1, name: 'Ash', level: 4, stats: STATS, reserve: [], party: [], ...trainer }],
    }));
    await page.goto('/');
    await page.waitForSelector('[aria-label="Loading application data"]', { state: 'detached', timeout: 15_000 });
};
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pta35-save-data')).trainers[0]);

test('an Alpha has the same doubled HP on its card and in battle', async ({ page }) => {
    await open(page, { party: [mon({ name: 'Big', species: 'Snorlax', specialForm: 'alpha', currentDamage: 50 })] });
    await goToTab(page, 'Pokémon Team');
    await expect(page.getByText('30/80').first()).toBeVisible();
    await goToTab(page, 'Dice Roller');
    await expect(page.getByTitle(/^Big — .*30\s*\/\s*80/)).toBeVisible();
});

test('a saved legendary gets its move categories corrected, and a regional form evolves into its own entry', async ({ page }) => {
    await open(page, {
        party: [
            mon({ id: 11, name: 'Mew', species: 'Mewtwo', moves: [{ name: 'Psychic', type: 'Psychic', category: 'Physical', frequency: '3/day', damage: '4d10', source: 'natural' }] }),
            mon({ id: 12, name: 'Ratty', species: 'Rattata (Island)' }),
        ],
    });
    await expect.poll(async () => (await saved(page)).party[0].moves[0].category).toBe('Special');
    await goToTab(page, 'Pokémon Team');
    await page.getByRole('button', { name: 'Ratty', exact: true }).click();
    await page.getByRole('tab', { name: 'evolution' }).click();
    await page.getByRole('button', { name: 'Evolve', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
    await expect.poll(async () => (await saved(page)).party[1].species).toBe('Raticate (Island)');
});

test('class features are updated to PTA3.5 only after confirming', async ({ page }) => {
    const features = ['Pester Ball A', 'Camera Flash', { name: 'GM gift' }];
    await open(page, { classes: ['Photographer'], classLevels: { Photographer: 1 }, primaryBaseClass: 'Ranger', features });
    await page.getByRole('button', { name: 'Update to PTA3.5' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Removed: Pester Ball A');
    await expect(dialog).toContainText('Pester Ball β');
    expect((await saved(page)).features).toEqual(features);
    await dialog.getByRole('button', { name: 'Update', exact: true }).click();
    await expect.poll(async () => (await saved(page)).features).toEqual(['Camera Flash', { name: 'GM gift' }, 'Pester Ball β']);
    await expect(page.getByRole('button', { name: 'Update to PTA3.5' })).toHaveCount(0);
});

test('a message leaves the header and the navigation free', async ({ page }) => {
    await open(page, {});
    await page.locator('#import-data-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('not json') });
    const toast = page.locator('.toast-notification').first();
    await expect(toast).toBeVisible();
    await toast.hover(); // pauses its countdown
    const box = await toast.boundingBox();
    const menu = await page.getByRole('button', { name: /^(Open Data & Export menu|Open menu)$/ }).boundingBox();
    expect(box.y).toBeGreaterThan(menu.y + menu.height);
    if (page.viewportSize().width <= 768) {
        const nav = await page.locator('.nav-button').first().boundingBox();
        expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
    }
});
