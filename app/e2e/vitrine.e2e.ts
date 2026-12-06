import { expect, test } from '@playwright/test';

test('the landing shows the film, replays the journey on the brain step by step, then leads to the demo', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	// Reduced motion: the preview waits for the visitor instead of playing the steps by itself.
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/fr');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Votre entreprise se contredit.');
	// Dark only: "dark light" let Brave's night mode repaint the page (light background, invisible text).
	expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark only');
	// The hero has one action: the demo.
	await expect(page.locator('.heros').getByRole('link', { name: 'Voir la démo' })).toHaveAttribute('href', '/fr/scan?demo');
	// The 8 MB film sits right under the hero, with the browser's full player, and costs nothing until asked for.
	const film = page.locator('.heros + .film video');
	await expect(film).toHaveAttribute('preload', 'none');
	await expect(film).toHaveAttribute('controls');
	// The 3D brain is further down: it costs nothing (three.js, the GPU) before the visitor heads to it.
	const cerveau = page.locator('.apercu .cerveau');
	await expect(cerveau).not.toHaveClass(/pret/);
	await page.locator('.apercu').scrollIntoViewIfNeeded();
	await expect(cerveau).toHaveClass(/pret/);
	const fait = page.getByRole('button', { name: /Plafond repas en déplacement/ });
	await expect(fait).toContainText('en conflit');
	await expect(page.getByTestId('etats')).toHaveText(/5\s*en conflit\s*0\s*à réparer\s*7\s*accordés/);
	await page.getByRole('list', { name: 'Les six étapes' }).getByRole('button', { name: 'Vérifier' }).click();
	await expect(fait).toContainText('accordé');
	await expect(page.getByTestId('etats')).toHaveText(/4\s*en conflit\s*0\s*à réparer\s*8\s*accordés/);
	await expect(page.getByRole('link', { name: 'Politique de frais, Repas en déplacement' })).toHaveAttribute('href', '/fr/nordia/politique-de-frais#repas-en-deplacement');

	// The plugged-in assistant answers with its source, or refuses when the pages disagree.
	const assistant = page.locator('.branchement');
	await expect(assistant.getByRole('link', { name: 'Politique de frais' })).toBeVisible();
	await assistant.getByRole('button', { name: 'Elles se contredisent' }).click();
	await expect(assistant).toContainText('Je ne réponds pas : ces pages se contredisent.');

	await page.getByRole('link', { name: 'Voir la démo' }).last().click();
	await expect(page).toHaveURL('/fr/scan?demo');
	await expect(page.getByRole('region', { name: 'Mode démo' })).toBeVisible();
	expect(errors).toEqual([]);
});
