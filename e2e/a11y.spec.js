import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { goToTab, openDataMenu } from './helpers.js';

const POKEDEX = [
    { id: 1, species: 'Bulbasaur', types: ['Grass', 'Poison'],
      baseStats: { hp: 30, atk: 5, def: 6, satk: 7, sdef: 7, spd: 5 },
      abilities: { basic: ['Overgrow'], adv: [], high: [] }, skills: ['Sprouter'] },
];
const GAME_DATA = {
    moves: { Tackle: { type: 'Normal', category: 'Physical', frequency: 'At-Will', damage: '2d6', range: 'Melee', effect: 'Hits.' } },
    abilities: { Overgrow: 'Boosts Grass moves.' },
    items: { Potion: { type: 'healing', effect: 'Heals 20 HP.', cost: 200 } },
    features: {}, natures: { Adamant: { buff: 'atk', nerf: 'satk' } },
};
const SAVE = {
    app: 'pta3', version: 3, activeTrainerId: 1,
    inventory: [{ name: 'Potion', quantity: 2 }],
    trainers: [{
        id: 1, name: 'Ash', level: 3, honors: 2, badges: ['Boulder Badge'], reserve: [],
        stats: { atk: 3, def: 3, satk: 3, sdef: 3, spd: 3 },
        party: [
            { id: 11, name: 'Leafy', species: 'Bulbasaur', types: ['Grass', 'Poison'], nature: 'Hardy', baseStats: POKEDEX[0].baseStats, moves: [{ name: 'Tackle', type: 'Normal', category: 'Physical', frequency: 'At-Will', damage: '2d6' }], currentDamage: 20 },
            { id: 12, name: 'Sparky', species: 'Pikachu', types: ['Electric'], nature: 'Hardy', baseStats: POKEDEX[0].baseStats, moves: [] },
        ],
    }],
};

async function openApp(page, save) {
    await page.route('**/pokedex.min.json',       r => r.fulfill({ json: POKEDEX }));
    await page.route('**/pta-game-data.min.json', r => r.fulfill({ json: GAME_DATA }));
    if (save) await page.addInitScript(s => localStorage.setItem('pta35-save-data', s), JSON.stringify(save));
    await page.goto('/');
    await page.waitForSelector('[aria-label="Loading application data"]', { state: 'detached', timeout: 15_000 });
}

// Scans the page as it is now, in both themes
async function expectNoViolations(page) {
    // Colors read halfway through a fade would be wrong
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
    const found = [];
    for (const theme of ['light', 'dark']) {
        await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
        // Legacy mode skips the extra page axe opens per scan, which only matters for iframes (we have none).
        // Only contrast depends on the theme, so the dark pass checks just that.
        const axe = new AxeBuilder({ page }).setLegacyMode(true);
        const { violations } = await (theme === 'light' ? axe.withTags(['wcag2a', 'wcag2aa']) : axe.withRules(['color-contrast'])).analyze();
        // One short line per element, so a failure says what to fix
        found.push(...violations.flatMap(v => v.nodes.map(n => `${theme} ${v.id}: ${n.target} | ${n.any[0]?.message || v.help}`)));
    }
    expect(found).toEqual([]);
}

// One test per tab, so a failure names the tab. Seeded data, because an empty
// trainer renders mostly placeholders.
test.describe(() => {
test.describe.configure({ timeout: 60_000 }); // two scans for each section
for (const tab of ['Trainer', 'Pokémon Team', 'Inventory', 'Dice Roller', 'Quick Reference', 'Campaign Notes', 'GM Tools']) {
    test(`${tab} tab`, async ({ page }) => {
        await openApp(page, SAVE);
        if (tab !== 'Trainer') {
            await goToTab(page, tab);
            await expect(page.locator('.content-area h2.section-title:visible')).toBeVisible({ timeout: 10_000 });
        }
        const expand = page.getByRole('button', { name: /^Expand / });
        if (tab === 'Trainer') while (await expand.count()) await expand.first().click();

        // Tabs with their own sections (reference pages, GM tools...) are scanned one section at a time
        const sections = page.getByRole('tab');
        const count = await sections.count();
        if (count === 0) await expectNoViolations(page);
        for (let i = 0; i < count; i++) {
            const name = (await sections.nth(i).textContent()).trim();
            await test.step(name, async () => {
                await sections.nth(i).click();
                await expect(sections.nth(i)).toHaveAttribute('aria-selected', 'true');
                await expectNoViolations(page);
            });
        }
    });
}
});

test('empty trainer', async ({ page }) => {
    await openApp(page);
    await expectNoViolations(page);
});

// These mount their own markup only once opened
for (const tab of ['info', 'stats', 'moves', 'skills', 'evolution']) {
    test(`Pokémon edit card: ${tab}`, async ({ page }) => {
        await openApp(page, SAVE);
        await goToTab(page, 'Pokémon Team');
        await page.locator('.pokemon-card-collapsed').getByText('Leafy', { exact: true }).click();
        await page.locator('.pokemon-card-tabs .tab', { hasText: tab }).click();
        await expectNoViolations(page);
    });
}

test('Data & Export menu', async ({ page }) => {
    await openApp(page, SAVE);
    await openDataMenu(page);
    await expect(page.locator('.header-menu-item').first()).toBeVisible();
    await expectNoViolations(page);
});

for (const card of ['Trainer', 'Team Card', 'Pokémon']) {
    test(`Card Export dialog: ${card}`, async ({ page }) => {
        await openApp(page, SAVE);
        await openDataMenu(page);
        await page.locator('.header-menu-item', { hasText: /card/i }).first().click();
        const dialog = page.getByRole('dialog');
        await dialog.locator('.tab', { hasText: card }).click();
        if (card === 'Pokémon') await dialog.getByText('Leafy').first().click();
        await expectNoViolations(page);
    });
}

test('expanded export menu, roster menu and lookup dialogs', async ({ page }) => {
    await openApp(page, SAVE);
    await openDataMenu(page);
    await page.getByRole('button', { name: /^Export All Data/ }).click();
    await expectNoViolations(page);
    await page.keyboard.press('Escape');

    await goToTab(page, 'Pokémon Team');
    await page.getByRole('button', { name: /⋯ More/ }).click();
    await expectNoViolations(page);

    await goToTab(page, 'Quick Reference');
    await page.getByLabel('Search all reference sections').fill('o');
    await expectNoViolations(page);
    await page.getByRole('button', { name: /Overgrow/ }).click();
    await page.getByRole('region', { name: 'Abilities' }).getByText('Overgrow').click();
    await expect(page.getByRole('dialog')).toContainText('Usable by (1)');
    await expectNoViolations(page);
});

test('type chart grid', async ({ page }) => {
    await openApp(page, SAVE);
    await goToTab(page, 'Quick Reference');
    await page.getByRole('tab', { name: 'Type Chart' }).click();
    await page.getByRole('button', { name: /Show All Types as a Grid/ }).click();
    const grid = page.getByRole('region', { name: 'Type chart grid' });
    await expect(grid.getByTitle('Fire against Grass: +1 damage die')).toHaveText('+1');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await expect(grid.getByText('+1').first()).toHaveCSS('background-color', 'rgb(58, 35, 40)');
    // The row names stay in view while the grid scrolls sideways
    await grid.evaluate(el => { el.scrollLeft = 200; });
    const edge = await grid.boundingBox();
    expect((await grid.getByRole('rowheader', { name: 'Grass' }).boundingBox()).x).toBeGreaterThanOrEqual(edge.x - 1);
    await expect(grid.getByTitle('Normal against Ghost: no damage (immune)')).toHaveText('0');
    await expectNoViolations(page);
});

test('tabs move with the arrow keys and take one Tab stop', async ({ page }) => {
    await openApp(page, SAVE);
    await goToTab(page, 'Quick Reference');
    const tabs = page.getByRole('tablist', { name: 'Reference sections' }).getByRole('tab');
    await tabs.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(tabs.last()).toBeFocused();
    await expect(tabs.and(page.locator('[tabindex="0"]'))).toHaveCount(1);
});

test('a Pokémon card can be opened from the keyboard', async ({ page }) => {
    await openApp(page, SAVE);
    await goToTab(page, 'Pokémon Team');
    await page.getByRole('button', { name: 'Leafy', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.pokemon-card-expanded')).toBeVisible();
});

test('dialog close buttons are at least 40px and stay on screen', async ({ page }) => {
    await openApp(page, SAVE);
    for (const item of [/card/i, /print/i, /save.*load|load.*save/i]) {
        await openDataMenu(page);
        await page.locator('.header-menu-item', { hasText: item }).first().click();
        const close = page.getByRole('dialog').getByRole('button', { name: 'Close modal' });
        // offsetWidth, because the dialog is still scaling up when it appears
        const size = await close.evaluate(e => Math.min(e.offsetWidth, e.offsetHeight));
        expect(size).toBeGreaterThanOrEqual(40);
        await expect(close).toBeInViewport({ ratio: 1 });
        await close.click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
    }
});

test('Pokédex list view shows rows and is remembered', async ({ page }) => {
    await openApp(page, SAVE);
    await goToTab(page, 'Quick Reference');
    await page.getByRole('button', { name: 'List', exact: true }).click();
    const row = page.locator('.pokedex-list-row').first();
    const box = await row.boundingBox();
    expect(box.width).toBeGreaterThan(box.height * 3);
    await expect(row.getByText('Bulbasaur')).toBeVisible();
    await page.reload();
    await goToTab(page, 'Quick Reference');
    await expect(page.locator('.pokedex-list-row').first()).toBeVisible();
});
