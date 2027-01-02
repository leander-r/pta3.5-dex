import { expect } from '@playwright/test';

/** Open a main tab by its full label. On mobile, secondary tabs are behind the "More" button. */
export async function goToTab(page, label) {
    await page.locator('.nav-button').first().waitFor(); // isVisible() below doesn't wait
    const button = page.locator('.nav-button', { hasText: label });
    if (await button.isVisible()) {
        await button.click();
    } else {
        await page.getByRole('button', { name: 'More navigation options' }).click();
        await page.locator('.nav-more-item', { hasText: label }).click();
    }
    // The current tab's own button is hidden on mobile for secondary tabs, but still marked
    await expect(page.locator('.nav-button[aria-current="page"]')).toContainText(label, { timeout: 10_000 });
}

/** Open the header menu holding theme and trainer actions (one combined menu on mobile). */
export const openAccountMenu = (page) =>
    page.getByRole('button', { name: /^(Open Character & Account menu|Open menu)$/ }).click();

/** Open the header menu holding save, import and export (one combined menu on mobile). */
export const openDataMenu = (page) =>
    page.getByRole('button', { name: /^(Open Data & Export menu|Open menu)$/ }).click();
