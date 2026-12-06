import { expect, test } from '@playwright/test';

// The organisers' machine may have no WebGL: the brain falls back to a list, which the pitch and the landing hide.
test.use({ launchOptions: { args: ['--disable-webgl', '--disable-3d-apis'] } });

test('without WebGL, the pitch deck and the landing drop the brain cleanly instead of showing its error', async ({ page }) => {
	await page.goto('/fr/pitch');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.erreur')).toBeAttached();
	await expect(page.locator('.erreur')).toBeHidden();
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.keyboard.press('End');
	await expect(page.getByRole('link', { name: 'Lancer la démo' })).toBeVisible();

	await page.goto('/fr');
	await page.waitForLoadState('networkidle');
	// The landing starts its brain only when the visitor nears it.
	await page.locator('.apercu').scrollIntoViewIfNeeded();
	await expect(page.locator('.erreur')).toBeAttached();
	await expect(page.locator('.erreur')).toBeHidden();
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('without WebGL, the scan draws the brain in 2D, and the list still opens', async ({ page }) => {
	await page.goto('/scan?demo');
	const plat = page.locator('.plat');
	await expect(plat.getByRole('button', { name: /Plafond repas en déplacement/ })).toBeVisible();
	await page.getByTitle('Every node as a list, for the keyboard').click();
	await expect(page.locator('.erreur')).toHaveText('No 3D on this device: the brain is in 2D.');
	await expect(page.getByRole('group', { name: 'The company’s brain' }).getByRole('button', { name: /Plafond repas en déplacement/ })).toBeVisible();
});
