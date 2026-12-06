import { expect, test } from '@playwright/test';

// The developer lab (Control Center advanced mode) runs real Rappel functions; injected AI never calls a provider.
const avance = process.env.RAPPEL_LABO === '1';

test('le lab Rappel génère, analyse, passe ses régressions et rejette une sortie hostile', async ({ page }) => {
	test.skip(!avance, 'Le labo est fermé dans ce build');
	test.setTimeout(90_000);
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} (${m.location().url})`));
	page.on('pageerror', (e) => errors.push(e.message));

	const lab = await page.goto('/fr/lab/rappel');
	// The server already renders the default size: wait for the page to be live before acting on it.
	await page.waitForLoadState('networkidle');
	await expect(page).toHaveURL(/\/scan\/rappel\/avance\/scenarios/);
	expect(lab?.headers()['content-security-policy']).toContain("connect-src 'self'");
	expect(lab?.headers()['x-content-type-options']).toBe('nosniff');
	await expect(page.getByRole('heading', { name: 'Studio de scénarios' })).toBeVisible();
	await expect(page.getByTestId('contexte-genre')).toHaveText('Simulation synthétique');

	// Wait for biblio init (graine 101 → taille 500) so selectOption is not overwritten by the effect.
	const taille = page.getByLabel('Nombre de réponses');
	await expect(taille).toHaveValue('500', { timeout: 15_000 });
	await taille.selectOption('1000');
	await expect(taille).toHaveValue('1000');
	await page.getByTestId('lancer').click();
	await expect(page.getByTestId('synthese-resume')).toContainText('1 000 reçus synthétiques', { timeout: 30_000 });

	const comptes = page.locator('dd').filter({ hasText: /personnes.*reçus/ }).first();
	await expect(comptes).toBeVisible();
	const [uniques, affectes] = ((await comptes.textContent())?.match(/\d[\d\u202f]*/g) ?? [])
		.map((compte) => Number(compte.replace(/\s/g, '')));
	expect(affectes).toBeGreaterThan(0);
	expect(uniques).toBeGreaterThan(0);
	expect(uniques).toBeLessThanOrEqual(affectes);

	await page.getByRole('tab', { name: /^Reçus/ }).click();
	await page.getByRole('button', { name: /^Ouvrir le reçu/ }).first().click();
	const preuve = page.getByRole('dialog', { name: /^Reçu/ });
	await expect(preuve).toContainText('Verdict du moteur');
	await expect(preuve.locator('.verdict p').first()).not.toBeEmpty();
	await page.keyboard.press('Escape');
	await expect(preuve).toBeHidden();

	await page.getByRole('tab', { name: /^Incident simulé/ }).click();
	await expect(page.getByTestId('progression')).toContainText('À rédiger');

	// Full navigations: on mobile the advanced links live behind the menu drawer.
	await page.goto('/fr/scan/rappel/avance/confiance');
	await expect(page.getByRole('heading', { name: 'Confiance et audit' })).toBeVisible();
	await page.getByRole('button', { name: 'Lancer les régressions' }).click();
	await expect(page.getByTestId('regressions-bilan')).toHaveText(/^(\d+)\/\1 réussies$/);

	await page.goto('/fr/scan/rappel/avance/ia');
	await expect(page.getByRole('heading', { name: 'Bac à sable IA' })).toBeVisible();
	await page.getByRole('button', { name: 'Préréglage : « 280 »' }).click();
	await page.getByRole('button', { name: 'Valider la sortie injectée' }).click();
	await expect(page.getByTestId('ia-verdict')).toContainText('Sortie rejetée par la validation');
	await expect(page.getByTestId('ia-resultat')).toContainText('sortie injectée, aucun appel');

	expect(errors).toEqual([]);
});

test('le flag contrôle les liens et les accès directs au labo', async ({ page, request }) => {
	await page.goto('/fr/scan/rappel');
	await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toBeVisible();
	const menu = page.getByRole('button', { name: 'Menu' });
	if (await menu.isVisible()) await menu.click();
	await expect(page.getByTestId('mode-avance')).toHaveCount(avance ? 1 : 0);

	for (const chemin of ['scenarios', 'performance', 'confiance', 'ia']) {
		const r = await request.get(`/scan/rappel/avance/${chemin}`);
		expect(r.status()).toBe(avance ? 200 : 404);
	}
	const index = await request.get('/scan/rappel/avance', { maxRedirects: 0 });
	expect(index.status()).toBe(avance ? 307 : 404);
	const ancien = await request.get('/lab/rappel?corpus=nordia', { maxRedirects: 0 });
	expect(ancien.status()).toBe(avance ? 307 : 404);
	if (avance) expect(ancien.headers().location).toBe('/scan/rappel/avance/scenarios?corpus=nordia');
});
