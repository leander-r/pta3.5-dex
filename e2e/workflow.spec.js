import { test, expect } from '@playwright/test';
import { goToTab, openDataMenu } from './helpers.js';

const stats = { hp: 30, atk: 5, def: 6, satk: 7, sdef: 7, spd: 5 };
const POKEDEX = [
    { species: 'Bulbasaur', types: ['Grass', 'Poison'], stats, skills: [], passives: ['Overgrow'], moves: [{ name: 'Tackle', type: 'Normal' }] },
    { species: 'Pikachu', types: ['Electric'], stats, skills: [], passives: ['Static'], moves: [{ name: 'Tackle', type: 'Normal' }] },
];
const moves = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`Move ${String(i + 1).padStart(2, '0')}`, { type: 'Fire', category: 'Special', frequency: 'At-Will' }]));
const GAME_DATA = {
    moves: { ...moves, Tackle: { type: 'Normal', category: 'Physical', frequency: 'At-Will', damage: '2d6' } },
    abilities: { Overgrow: 'Boosts Grass moves.', Static: 'May paralyze.' }, items: {}, features: {}, natures: {},
};
const mon = (id, name) => ({ id, name, species: 'Pikachu', types: ['Electric'], nature: 'Hardy', baseStats: stats, moves: [] });
const SAVE = {
    app: 'pta3', version: 3, activeTrainerId: 1, inventory: [{ name: 'Potion', quantity: 2 }], npcs: [{ id: 5, name: 'Brock', team: [] }],
    trainers: [{ id: 1, name: 'Ash', level: 3, honors: 2, badges: [], party: [mon(11, 'Sparky'), mon(12, 'Zappy')], reserve: [], stats: { atk: 3, def: 3, satk: 3, sdef: 3, spd: 3 } }],
};

test.beforeEach(async ({ page }) => {
    await page.route('**/pokedex.min.json', r => r.fulfill({ json: POKEDEX }));
    await page.route('**/pta-game-data.min.json', r => r.fulfill({ json: GAME_DATA }));
    await page.addInitScript(s => {
        if (!localStorage.getItem('pta35-save-data')) localStorage.setItem('pta35-save-data', s);
        // A clipboard the test controls, without browser permissions
        let text = '';
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { text = t; }, readText: async () => text } });
    }, JSON.stringify(SAVE));
    await page.goto('/');
    await page.waitForSelector('[aria-label="Loading application data"]', { state: 'detached', timeout: 15_000 });
});

test('Award Honors opens from the trainer profile and adds honors', async ({ page }) => {
    const expand = page.getByRole('button', { name: /^Expand / });
    while (await expand.count()) await expand.first().click();
    await page.getByRole('button', { name: 'Award Honors', exact: true }).click();
    await page.getByLabel('Honors to Award').fill('3');
    await page.getByRole('button', { name: 'Award 3 Honors' }).click();
    await expect(page.getByRole('dialog')).toContainText('total now 5');
});

test('a full backup copied to the clipboard can be pasted back in', async ({ page }) => {
    await openDataMenu(page);
    await page.getByRole('button', { name: /^Export All Data/ }).click();
    await page.getByRole('button', { name: 'To Clipboard' }).click();
    await expect(page.getByText('All data copied to clipboard!')).toBeVisible();
    const copied = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
    expect(copied).toMatchObject({ app: 'pta35', npcs: [{ name: 'Brock' }], trainers: [{ honors: 2 }] });
    expect(copied).toHaveProperty('customMoves');
    expect(copied).toHaveProperty('customOrigins');

    await openDataMenu(page);
    await page.getByRole('button', { name: /^Import Data/ }).click();
    await page.getByRole('button', { name: 'From Clipboard' }).click();
    await expect(page.getByRole('dialog')).toContainText('In the file: Ash');
});

test('a clipboard export from another app is refused', async ({ page }) => {
    await page.evaluate(() => navigator.clipboard.writeText('{"app":"pta-dex","trainers":[{"name":"Gary"}]}'));
    await openDataMenu(page);
    await page.getByRole('button', { name: /^Import Data/ }).click();
    await page.getByRole('button', { name: 'From Clipboard' }).click();
    await expect(page.getByText(/different version of the app/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a file pta-dex or pta3-dex could have written asks before converting it', async ({ page }) => {
    for (const marker of [{}, { app: 'pta3', version: '2.1' }]) {
        await page.evaluate(d => navigator.clipboard.writeText(JSON.stringify(d)), { ...marker, trainers: [{ id: 9, name: 'Gary', level: 4 }] });
        await openDataMenu(page);
        await page.getByRole('button', { name: /^Import Data/ }).click();
        await page.getByRole('button', { name: 'From Clipboard' }).click();
        await expect(page.getByRole('dialog')).toContainText('may come from PTA Dex or PTA3 Dex');
        await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
    }
});

test('importing a Pokémon shows it before adding it', async ({ page }) => {
    await goToTab(page, 'Pokémon Team');
    await page.evaluate(() => navigator.clipboard.writeText(JSON.stringify({ type: 'pta-pokemon', pokemon: { name: 'Gifted', species: 'Bulbasaur', types: ['Grass'], moves: [{ name: 'Tackle' }] } })));
    const importIt = async () => {
        await page.getByRole('button', { name: /More$/ }).first().click();
        const item = page.getByRole('button', { name: 'Import Pokémon from Clipboard' });
        await expect(item).toBeInViewport({ ratio: 1 });
        await item.click();
        await expect(page.getByRole('dialog')).toContainText('Moves: Tackle');
    };
    await importIt();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('tab', { name: 'Party (2/6)' })).toBeVisible();
    await importIt();
    await page.getByRole('button', { name: 'Add Pokémon', exact: true }).last().click();
    await expect(page.getByRole('tab', { name: 'Party (3/6)' })).toBeVisible();
});

test('a tile moves to Reserve in one tap, and cards open on the tab used last', async ({ page }) => {
    await goToTab(page, 'Pokémon Team');
    await page.getByRole('button', { name: 'Sparky', exact: true }).click();
    await page.getByRole('tab', { name: 'moves' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Zappy', exact: true }).click();
    await expect(page.getByRole('tab', { name: 'moves' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Move Sparky to Reserve' }).click();
    await expect(page.getByRole('tab', { name: 'Reserve (1)' })).toBeVisible();
});

test('a captured Pokémon can be added to the team, and the GM section is remembered', async ({ page }) => {
    await goToTab(page, 'GM Tools');
    await page.getByRole('tab', { name: /Gym Guide/ }).click();
    await page.reload();
    await goToTab(page, 'GM Tools');
    await expect(page.getByRole('tab', { name: /Gym Guide/ })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: /Capture Rates/ }).click();
    await page.getByLabel('Pokéball').selectOption('Master Ball');
    await page.getByRole('button', { name: /Roll d100/ }).click();
    await page.getByRole('button', { name: 'Add to Reserve' }).click();
    await expect(page.getByRole('tab', { name: 'Reserve (1)' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: 'info' })).toHaveAttribute('aria-selected', 'true');
});

test('reference search leads to a move, its learners, and their Pokédex entry', async ({ page }) => {
    await goToTab(page, 'Quick Reference');
    const search = page.getByLabel('Search all reference sections');
    await search.fill('tack');
    await page.getByRole('button', { name: /Tackle/ }).click();
    await expect(page.getByRole('tab', { name: 'Moves Database' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('region', { name: 'Moves' }).getByText('Tackle').click();
    await expect(page.getByRole('dialog')).toContainText('Learned by (2)');
    await page.getByRole('dialog').getByRole('button', { name: 'Pikachu' }).click();
    await expect(page.getByRole('tab', { name: 'Pokédex' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByPlaceholder('Search species…')).toHaveValue('Pikachu');
    await page.getByText('Static', { exact: true }).first().waitFor();
});

test('long reference lists are split into pages', async ({ page }) => {
    await goToTab(page, 'Quick Reference');
    await page.getByRole('tab', { name: 'Moves Database' }).click();
    await expect(page.getByText('Page 1 of 3 (1–30 of 66)')).toBeVisible();
    await page.getByRole('button', { name: 'Last page' }).click();
    await expect(page.getByText('Page 3 of 3 (61–66 of 66)')).toBeVisible();
    await page.getByRole('region', { name: 'Moves' }).getByText('Tackle').waitFor();
});

test('overwriting a save slot is styled as destructive', async ({ page }) => {
    await openDataMenu(page);
    await page.getByRole('button', { name: /^Save \/ Load/ }).click();
    const saveHere = page.getByRole('button', { name: 'Save Here' });
    await saveHere.first().click();
    await page.getByRole('button', { name: 'Overwrite' }).click();
    const confirm = page.getByRole('dialog', { name: /Overwrite Slot 1/ });
    await expect(confirm.getByRole('button', { name: 'Overwrite' })).toHaveCSS('background-color', 'rgb(231, 76, 60)');
});

test('panels and dialog titles stay readable in dark mode', async ({ page }) => {
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await goToTab(page, 'Quick Reference');
    await page.getByLabel('Search all reference sections').fill('tack');
    await page.getByRole('button', { name: /Tackle/ }).click();
    await page.getByRole('region', { name: 'Moves' }).getByText('Tackle').click();
    const label = page.getByRole('dialog').getByText('Learned by (2)');
    await expect(label).toHaveCSS('color', 'rgb(144, 202, 249)');
    await expect(label.locator('..')).toHaveCSS('background-color', 'rgb(26, 44, 64)');
});

test('a search without results shows the shared empty state', async ({ page }) => {
    await goToTab(page, 'Quick Reference');
    await page.getByRole('tab', { name: 'Moves Database' }).click();
    await page.getByPlaceholder('Search by name, effect, or description...').fill('zzzz');
    await expect(page.locator('.empty-state:visible')).toContainText('No moves found');
});

test('evolution line, honors bar and capture marker', async ({ page }) => {
    await expect(page.getByRole('progressbar', { name: 'Honors toward level 4' })).toHaveAttribute('aria-valuenow', '2');

    await goToTab(page, 'Pokémon Team');
    await page.getByRole('button', { name: 'Sparky', exact: true }).click();
    await page.getByRole('tab', { name: 'evolution' }).click();
    const line = page.getByRole('region', { name: 'Evolution line' });
    await expect(line.getByRole('listitem')).toHaveText(['Pichu', 'Pikachu', 'Raichu', 'Raichu (Island)']);
    await expect(line.locator('[aria-current]')).toHaveText('Pikachu');

    await goToTab(page, 'GM Tools');
    await page.evaluate(() => { Math.random = () => 0.24; });
    await page.getByRole('button', { name: /Roll d100/ }).click();
    await expect(page.getByTestId('roll-marker')).toHaveAttribute('title', 'Rolled 25');
});
