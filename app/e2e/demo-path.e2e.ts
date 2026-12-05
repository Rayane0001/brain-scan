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

	// See: the brain shows where the company contradicts itself.
	const compteurs = page.getByTestId('compteurs');
	await expect(compteurs).toContainText('2 en conflit');

	// The assistant refuses to answer on a fact in conflict.
	await page.getByLabel('Votre question').fill('Quel est le plafond pour un repas ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');

	// Decide: a human picks the true value.
	await page.getByRole('button', { name: /Plafond repas en déplacement/ }).click();
	await page.getByRole('button', { name: 'Trancher : 28 €' }).click();
	await expect(compteurs).toContainText('1 en conflit');
	await expect(compteurs).toContainText('1 à réparer');

	// Repair: pages and people that still carry the old value.
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(compteurs).toContainText('3 accordés');
	await expect(compteurs).toContainText('0 à réparer');

	// The assistant now answers, with its source.
	await page.getByLabel('Votre question').fill('Quel est le plafond pour un repas ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	await expect(page.getByTestId('reponse')).toContainText('Politique de frais');

	expect(errors).toEqual([]);
});

test('an external AI can query a view of the brain', async ({ request }) => {
	const conflit = await request.get('/api/v1/vues/frais/rechercher?q=plafond repas');
	expect(await conflit.json()).toMatchObject({ fait: 'F-plafond-repas', reponse: { refus: 'conflit' } });

	const horsVue = await request.get('/api/v1/vues/frais/rechercher?q=mots de passe');
	expect(await horsVue.json()).toMatchObject({ fait: null, reponse: null });

	expect((await request.get('/api/v1/vues/inconnue/rechercher?q=x')).status()).toBe(404);
});
