import { expect, test } from '@playwright/test';

// The demo path: extend this as the journey grows (home → full demo → ending). It runs on mobile and desktop.
test('demo path runs with zero console or uncaught errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/');
	await expect(page.locator('h1')).toBeVisible();

	// Server-rendered HTML shows before hydration; wait for it, or errors thrown on startup are missed.
	await page.waitForLoadState('networkidle');
	expect(errors).toEqual([]);
});
