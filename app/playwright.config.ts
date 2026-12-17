import { defineConfig, devices } from '@playwright/test';

// Sibling worktrees run their suites side by side: each can take its own port, and a server already listening
// is never reused, since it may be another worktree's build. A busy port fails the run instead of testing the wrong code.
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testMatch: '**/*.e2e.ts',
	fullyParallel: true,
	// The CI runner has 2 cores; Playwright's default (half the cores) would run one test at a time.
	workers: process.env.CI ? 2 : undefined,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? 'github' : 'list',
	// Tests hit the built Worker in local wrangler, the same code that ships to Cloudflare.
	// The empty AI variables override a developer's own app/.dev.vars: the suite stays offline and never spends a real key.
	webServer: { command: `npm run build && npm run preview -- --port ${port} --var RAPPEL_LABO:0 --var NVIDIA_API_KEY: --var RAPPEL_IA_BASE_URL:`, port, reuseExistingServer: false },
	// CI uses the runner's preinstalled Chrome instead of downloading Chromium.
	use: {
		baseURL: `http://localhost:${port}`,
		channel: process.env.CI && !process.env.PLAYWRIGHT_CHROME_PATH ? 'chrome' : undefined,
		launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME_PATH }
	},
	projects: [
		{ name: 'mobile', use: { ...devices['Pixel 7'] } },
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }
	]
});
