import { test, expect } from '@playwright/test';
import { goToTab } from './helpers.js';

const stats = { hp: 30, atk: 6, def: 6, satk: 7, sdef: 7, spd: 5 };
const MOVES = [
    { name: 'Slam', type: 'Normal', category: 'Physical', frequency: '3/day', damage: '3dMD', range: 'Melee', effect: '' },
    { name: 'Slash', type: 'Normal', category: 'Physical', frequency: '3/day', damage: '3dMD', range: 'Melee', effect: 'Slash is Lethal.' },
    { name: 'Howl', type: 'Normal', category: 'Style', frequency: 'At-Will', damage: null, range: 'Self', effect: 'At the start of combat, get Attack.' },
];
const entry = (species, extra) => ({ species, types: ['Electric'], stats, skills: [], passives: ['Static'], moves: MOVES, ...extra });
const POKEDEX = [entry('Pikachu', { monsterDie: 'd4', ruleset: '3.5' }), entry('Mewtwo', { ruleset: 'PTA3' })];
const GAME_DATA = { moves: Object.fromEntries(MOVES.map(({ name, ...m }) => [name, m])), abilities: {}, items: {}, features: {}, natures: { Hardy: {} } };
const mon = (id, name, species, extra) => ({ id, name, species, types: ['Electric'], nature: 'Hardy', baseStats: { ...stats, hp: 11 }, moves: MOVES, ...extra });

const open = async (page, team) => {
    await page.route('**/pokedex.min.json', r => r.fulfill({ json: POKEDEX }));
    await page.route('**/pta-game-data.min.json', r => r.fulfill({ json: GAME_DATA }));
    await page.addInitScript(s => { if (!localStorage.getItem('pta35-save-data')) localStorage.setItem('pta35-save-data', s); }, JSON.stringify({
        app: 'pta35', version: 3, activeTrainerId: 1,
        trainers: [{ id: 1, name: 'Ash', level: 3, party: team, reserve: [], stats: { atk: 3, def: 3, satk: 3, sdef: 3, spd: 3 } }],
    }));
    await page.goto('/');
    await page.waitForSelector('[aria-label="Loading application data"]', { state: 'detached', timeout: 15_000 });
};
const pick = (page, move) => page.locator('.detail-tile, .detail-tile-filled').filter({ hasText: move }).first().click();

test('a Monster Die move rolls the species die, a Style is logged, and Lethal can chip', async ({ page }) => {
    await open(page, [mon(11, 'Sparky', 'Pikachu')]);
    await goToTab(page, 'Dice Roller');
    await page.getByTitle(/^Sparky — /).click();
    await page.evaluate(() => { Math.random = () => 0; }); // every die shows 1

    await pick(page, 'Slam');
    await page.getByRole('button', { name: 'Roll Attack!' }).click();
    const last = page.locator('.roll-history-item').first();
    await expect(last).toContainText('[1, 1, 1] = 3');
    await expect(page.getByLabel('Lethal benefit')).toHaveCount(0);

    await pick(page, 'Slash');
    await page.getByLabel('Lethal benefit').selectOption('chip');
    await page.getByLabel("Target's DEF").fill('10');
    await page.getByRole('button', { name: 'Roll Attack!' }).click();
    await expect(last).toContainText('1 Lethal chip damage (1d4)');

    await pick(page, 'Howl');
    await page.getByRole('button', { name: 'Log Style' }).click();
    await expect(last).toContainText('Style used');
});

test('a move is not rolled while the Monster Die is unknown', async ({ page }) => {
    await open(page, [mon(12, 'Mew', 'Mewtwo')]);
    await goToTab(page, 'Dice Roller');
    await page.getByTitle(/^Mew — /).click();
    await pick(page, 'Slam');
    await page.getByRole('button', { name: 'Roll Attack!' }).click();
    await expect(page.getByText(/Set Mew's Monster Die/)).toBeVisible();
    await expect(page.locator('.roll-history-item')).toHaveCount(0);
});

test('saved Pokémon are updated to PTA3.5 only after confirming', async ({ page }) => {
    await open(page, [mon(11, 'Sparky', 'Pikachu', { notes: 'mine' }), mon(12, 'Mew', 'Mewtwo')]);
    const party = () => page.evaluate(() => JSON.parse(localStorage.getItem('pta35-save-data')).trainers[0].party);
    await goToTab(page, 'Pokémon Team');
    await page.getByRole('button', { name: /More$/ }).first().click();
    await page.getByRole('button', { name: 'Update 1 Pokémon to PTA3.5' }).click();
    await expect(page.getByRole('dialog')).toContainText('Update Sparky to the 3.5 Pokédex?');
    expect((await party())[0].monsterDie).toBeUndefined();
    await page.getByRole('dialog').getByRole('button', { name: 'Update', exact: true }).click();
    await expect.poll(async () => (await party())[0]).toMatchObject({ name: 'Sparky', notes: 'mine', monsterDie: 'd4', baseStats: { hp: 30 } });
    expect((await party())[1]).toMatchObject({ name: 'Mew', baseStats: { hp: 11 } });
});
