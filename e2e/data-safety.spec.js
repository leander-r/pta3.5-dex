import { test, expect } from '@playwright/test';
import { openDataMenu } from './helpers.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const STATS = { atk: 4, def: 4, satk: 4, sdef: 4, spd: 4 };

const trainer = (over = {}) => ({
    id: 1, name: 'Ash', level: 3, honors: 2, classes: [], stats: STATS, skills: {}, features: [], badges: [], money: 100,
    party: [{ id: 11, name: 'Sparky', species: 'Pikachu', types: ['Electric'], nature: 'Hardy', moves: [], baseStats: { hp: 40, atk: 5, def: 4, satk: 6, sdef: 5, spd: 10 } }],
    reserve: [], quests: [], ...over
});
const save = (over = {}) => ({ app: 'pta3', version: 3, activeTrainerId: 1, inventory: [], customSpecies: [], customMoves: [], customOrigins: [], npcs: [], trainers: [trainer()], ...over });
const incoming = save({
    exportedAt: '2026-12-01T12:00:00Z',
    trainers: [trainer({ name: 'Misty', level: 5, stats: undefined, quests: [{ id: 1, title: 'Q', status: 'active' }] })],
    npcs: [{ id: 1, name: 'Brock' }], inventory: [{ name: 'Potion', quantity: 2 }]
});

/** Opens the app with the given localStorage content; returns the CSP violations seen so far. */
async function open(page, storage = {}) {
    const violations = [];
    page.on('console', m => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
    await page.route('**/pokedex.min.json', r => r.fulfill({ json: [] }));
    await page.route('**/pta-game-data.min.json', r => r.fulfill({ json: { moves: {}, abilities: {}, items: {}, features: {}, natures: {} } }));
    await page.route('https://play.pokemonshowdown.com/**', r => r.fulfill({ body: PNG, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
    await page.addInitScript(entries => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
    }, storage);
    await page.goto('/');
    await page.waitForSelector('[aria-label="Loading application data"]', { state: 'detached', timeout: 15_000 });
    return violations;
}

const importFile = async (page, data) => {
    await page.locator('#import-data-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
};
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pta35-save-data')));
const storedNames = async (page) => (await stored(page))?.trainers.map(t => t.name);

test('import shows both copies, and Escape leaves current data alone', async ({ page }) => {
    await open(page, { 'pta35-save-data': save() });
    await importFile(page, incoming);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('In the file: Misty (Lv. 5, 1/6 party, 1 quest)');
    await expect(dialog).toContainText('Exported: Dec 1, 2026');
    await expect(dialog).toContainText('You have now: Ash (Lv. 3, 1/6 party, 0 quests)');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.waitForTimeout(1300); // longer than the autosave delay
    expect(await storedNames(page)).toEqual(['Ash']);
});

test('Add as New keeps existing data and backfills missing stats', async ({ page }) => {
    await open(page, { 'pta35-save-data': save({ npcs: [{ id: 1, name: 'Oak', stats: STATS, team: [] }], inventory: [{ name: 'Potion', quantity: 1 }] }) });
    await importFile(page, incoming);
    await page.getByRole('button', { name: 'Add as New' }).click();
    await expect.poll(() => storedNames(page)).toEqual(['Ash', 'Misty']);
    const data = await stored(page);
    expect(data.trainers[1].stats).toEqual({ atk: 3, def: 3, satk: 3, sdef: 3, spd: 3 });
    expect(data.trainers[1].id).not.toBe(data.trainers[0].id);
    expect(data.npcs.map(n => n.name)).toEqual(['Oak', 'Brock']);
    expect(data.inventory).toMatchObject([{ name: 'Potion', quantity: 3 }]);
});

test('Replace All can be undone from the auto-backup list', async ({ page }) => {
    await open(page, { 'pta35-save-data': save() });
    await importFile(page, incoming);
    await page.getByRole('button', { name: 'Replace All' }).click();
    await expect.poll(() => storedNames(page)).toEqual(['Misty']);

    await openDataMenu(page);
    await page.getByText('Save / Load', { exact: true }).click();
    await expect(page.getByText('Most Recent')).toBeVisible();
    await page.getByRole('button', { name: 'Load This Backup' }).first().click();
    await page.getByRole('button', { name: 'Restore', exact: true }).click();
    await expect.poll(() => storedNames(page)).toEqual(['Ash']);
});

test('a pta-dex save is only copied after asking, and is left untouched', async ({ page }) => {
    const ptaDex = { version: 3, activeTrainerId: 9, trainers: [{ id: 9, name: 'Gary', level: 4, stats: { hp: 10, atk: 20, def: 10, satk: 10, sdef: 10, spd: 10 }, party: [], reserve: [] }] };
    await open(page, { 'pta-enhanced-save-data': ptaDex, 'pta-theme': '"dark"' });
    await expect(page.getByRole('dialog')).toContainText('Gary (Lv. 4');
    // The empty trainer is autosaved meanwhile; reloading without answering must ask again
    await expect.poll(() => storedNames(page)).toEqual(['']);
    await page.reload();
    await expect(page.getByRole('dialog')).toContainText('Gary (Lv. 4');
    await page.getByRole('button', { name: 'Copy It Here' }).click();
    await expect.poll(() => storedNames(page)).toEqual(['Gary']);
    expect((await stored(page)).trainers[0].stats).toEqual({ atk: 8, def: 4, satk: 4, sdef: 4, spd: 4 });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pta-enhanced-save-data')))).toEqual(ptaDex);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('printing and card export work under the CSP', async ({ page, context }) => {
    await context.addInitScript(() => { window.print = () => { window.__printed = true; }; });
    const violations = await open(page, { 'pta35-save-data': save() });

    await openDataMenu(page);
    const popupPromise = page.waitForEvent('popup');
    await page.getByText('Print Sheet', { exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /print/i }).last().click();
    const popup = await popupPromise;
    await expect(popup.locator('h1')).toContainText('Ash');
    await expect.poll(() => popup.evaluate(() => window.__printed)).toBe(true);
    expect(await popup.evaluate(() => window.opener)).toBeNull();
    await popup.close();

    const dialog = page.getByRole('dialog');
    if (await dialog.isVisible()) await page.keyboard.press('Escape');
    await openDataMenu(page);
    await page.getByText('Export Cards', { exact: true }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download Image/ }).click();
    expect((await download).suggestedFilename()).toBe('Ash-card.png');

    expect(violations).toEqual([]);
});

test('an unreadable avatar image shows an error', async ({ page }) => {
    await open(page, { 'pta35-save-data': save() });
    await page.locator('#trainerAvatarInput').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await expect(page.getByText('Could not load that image')).toBeVisible();
    await page.locator('#trainerAvatarInput').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('img[alt="Avatar"]')).toBeVisible();
});

test('Start Fresh stops the pta-dex question for good', async ({ page }) => {
    await open(page, { 'pta-enhanced-save-data': { trainers: [{ id: 9, name: 'Gary', level: 4 }] } });
    await page.getByRole('button', { name: 'Start Fresh' }).click();
    await page.reload();
    await expect(page.locator('h1')).toBeVisible();
    await expect.poll(() => storedNames(page)).toEqual(['']);
    await page.waitForTimeout(500);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

const nameField = (page) => page.getByPlaceholder('Trainer Name...');

test('an edit made just before closing or reloading is saved', async ({ page }) => {
    await open(page, { 'pta35-save-data': save() });
    await nameField(page).fill('Ash K');
    await page.reload();
    await expect(nameField(page)).toHaveValue('Ash K');
});

test('a second tab follows the first instead of overwriting it', async ({ page, context }) => {
    await open(page, { 'pta35-save-data': save() });
    const second = await context.newPage();
    await open(second);
    await expect(nameField(second)).toHaveValue('Ash');

    await nameField(page).fill('Ash K');
    await expect(nameField(second)).toHaveValue('Ash K');
    await second.getByLabel('Age', { exact: true }).fill('12');
    await expect.poll(async () => (await stored(page)).trainers[0].age).toBe('12');
    expect(await storedNames(page)).toEqual(['Ash K']);
    await expect(page.getByLabel('Age', { exact: true })).toHaveValue('12');
});

test('a damaged save is kept and a backup is offered', async ({ page }) => {
    const damaged = JSON.stringify(save()).slice(0, -40);
    const backup = [{ savedAt: '2026-12-30T10:00:00.000Z', data: JSON.stringify(save()) }];
    await open(page, { 'pta35-save-data': damaged, 'pta35-auto-backup-history': backup });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('is damaged and could not be read');
    await page.waitForTimeout(1300); // longer than the autosave delay
    expect(await page.evaluate(() => localStorage.getItem('pta35-save-data'))).toBe(damaged);
    await dialog.getByRole('button', { name: 'Restore Backup' }).click();
    await expect.poll(() => storedNames(page).catch(() => null)).toEqual(['Ash']);
    expect(await page.evaluate(() => localStorage.getItem('pta35-damaged-save'))).toBe(damaged);
});

test('a save from another app is not overwritten without asking', async ({ page }) => {
    const foreign = save({ app: 'pta-dex' });
    await open(page, { 'pta35-save-data': foreign });
    await expect(page.getByRole('dialog')).toContainText('was written by a different app');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1300);
    expect(await stored(page)).toEqual(foreign);

    // Playing on without an answer would lose the edits, so the first one brings the question back
    await nameField(page).fill('Misty');
    await page.getByRole('dialog').getByRole('button', { name: 'Start Fresh' }).click();
    await expect.poll(() => storedNames(page)).toEqual(['Misty']);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pta35-damaged-save')))).toEqual(foreign);
});
