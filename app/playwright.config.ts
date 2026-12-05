import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testMatch: '**/*.e2e.ts',
	fullyParallel: true,
	// The CI runner has 2 cores; Playwright's default (half the cores) would run one test at a time.
	workers: process.env.CI ? 2 : undefined,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? 'github' : 'list',
	// Tests hit the built Worker in local wrangler, the same code that ships to Cloudflare.
	webServer: { command: 'npm run build && npm run preview', port: 4173, reuseExistingServer: !process.env.CI },
	// CI uses the runner's preinstalled Chrome instead of downloading Chromium.
	use: {
		baseURL: 'http://localhost:4173',
		channel: process.env.CI ? 'chrome' : undefined,
		launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME_PATH }
	},
	projects: [
		{ name: 'mobile', use: { ...devices['Pixel 7'] } },
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }
	]
});
