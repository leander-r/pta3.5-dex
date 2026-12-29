import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    timeout: 30_000,
    retries: process.env.CI ? 1 : 0,
    // The default (half the CPU cores) overloads the single dev server and causes
    // failures that look like regressions.
    workers: process.env.CI ? 2 : 4,
    use: {
        baseURL: 'http://localhost:5173',
        headless: true,
        actionTimeout: 10_000, // report a missing element quickly instead of using up the whole test timeout
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
        // Requests made by a service worker bypass page.route() mocks
        serviceWorkers: 'block',
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    ],
    webServer: {
        command: 'npm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 30_000,
    },
});
