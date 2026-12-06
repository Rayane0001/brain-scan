import { expect, test } from '@playwright/test';

test('every page exists in English and in French, one click apart, and each language has its own film', async ({ page }) => {
	// English is the default: it has the root address.
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your company contradicts itself.');
	await expect(page.locator('.film video')).toHaveAttribute('src', '/film/brain-scan-en.mp4');
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /:\d+\/$/);
	await expect(page.locator('link[hreflang=fr]')).toHaveAttribute('href', /\/fr$/);
	await expect(page.locator('link[hreflang=x-default]')).toHaveAttribute('href', /:\d+\/$/);

	await page.getByRole('link', { name: 'FR, français' }).click();
	await expect(page).toHaveURL(/\/fr$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Votre entreprise se contredit.');
	await expect(page.locator('.film video')).toHaveAttribute('src', '/film/brain-scan.mp4');
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/fr$/);

	// The language follows the visitor from page to page.
	await page.getByRole('link', { name: 'Voir la démo' }).first().click();
	await expect(page).toHaveURL(/\/fr\/scan\?demo$/);
	await expect(page.getByRole('region', { name: 'Mode démo' })).toContainText('Voir');

	// And back to English, on the same page with the same parameters.
	await page.getByRole('link', { name: 'EN, English' }).click();
	await expect(page).toHaveURL(/:\d+\/scan\?demo$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByRole('region', { name: 'Demo mode' })).toContainText('See');
});
