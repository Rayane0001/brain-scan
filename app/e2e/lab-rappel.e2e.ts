import { expect, test } from '@playwright/test';

// Advanced Rappel: /lab/rappel redirects into Control Center scenarios; injected AI never calls a provider.
test('le lab Rappel génère, analyse, passe ses régressions et rejette une sortie hostile', async ({ page }) => {
	test.setTimeout(90_000);
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} (${m.location().url})`));
	page.on('pageerror', (e) => errors.push(e.message));

	const lab = await page.goto('/lab/rappel');
	expect(lab?.headers()['content-security-policy']).toContain("connect-src 'self'");
	expect(lab?.headers()['x-content-type-options']).toBe('nosniff');
	await expect(page).toHaveURL(/\/scan\/rappel\/avance\/scenarios/);
	await expect(page.getByRole('heading', { name: 'Studio de scénarios' })).toBeVisible();

	await page.getByLabel('Nombre de réponses').selectOption('1000');
	await page.getByRole('button', { name: 'Lancer la simulation' }).click();
	await expect(page.getByTestId('synthese-resume')).toContainText('1 000 reçus synthétiques');

	const nombre = async (id: string) => Number(await page.getByTestId(id).textContent());
	await expect(page.getByTestId('recus-affectes')).toBeVisible();
	const affectes = await nombre('recus-affectes');
	const uniques = await nombre('destinataires-uniques');
	expect(affectes).toBeGreaterThan(0);
	expect(uniques).toBeGreaterThan(0);
	expect(uniques).toBeLessThanOrEqual(affectes);

	await page.getByRole('tab', { name: /^Reçus/ }).click();
	await page.getByRole('button', { name: /^Voir la preuve du reçu/ }).first().click();
	const preuve = page.getByRole('dialog').getByTestId('preuve');
	await expect(preuve).toContainText('Preuve :');
	await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();

	await page.getByRole('tab', { name: /^Incident simulé/ }).click();
	await expect(page.getByTestId('progression')).toContainText('À rédiger');

	// Full navigations: on mobile the advanced links live behind the menu drawer.
	await page.goto('/scan/rappel/avance/confiance');
	await expect(page.getByRole('heading', { name: 'Confiance et audit' })).toBeVisible();
	await page.getByRole('button', { name: 'Lancer les régressions' }).click();
	await expect(page.getByTestId('regressions-bilan')).toHaveText(/^(\d+)\/\1 réussies$/);

	await page.goto('/scan/rappel/avance/ia');
	await expect(page.getByRole('heading', { name: 'Bac à sable IA' })).toBeVisible();
	await page.getByRole('button', { name: 'Préréglage : « 280 »' }).click();
	await page.getByRole('button', { name: 'Valider la sortie injectée' }).click();
	await expect(page.getByTestId('ia-verdict')).toContainText('Sortie rejetée par la validation');
	await expect(page.getByTestId('ia-resultat')).toContainText('sortie injectée, aucun appel');

	expect(errors).toEqual([]);
});
