import { expect, test } from '@playwright/test';

// The developer lab runs the real Rappel functions and the real AI endpoint (injected mode: no provider call).
test('le lab Rappel génère, analyse, passe ses régressions et rejette une sortie hostile', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} (${m.location().url})`));
	page.on('pageerror', (e) => errors.push(e.message));

	const lab = await page.goto('/lab/rappel');
	expect(lab?.headers()['content-security-policy']).toContain("connect-src 'self'");
	expect(lab?.headers()['x-content-type-options']).toBe('nosniff');
	await expect(page.getByRole('heading', { name: 'Lab Rappel' })).toBeVisible();

	await page.getByLabel('Taille').selectOption('1000');
	await page.getByRole('button', { name: 'Générer' }).click();
	await expect(page.getByTestId('synthese-resume')).toContainText('1 000 reçus synthétiques');

	await page.getByRole('button', { name: 'Analyser l’impact' }).click();
	const nombre = async (id: string) => Number(await page.getByTestId(id).textContent());
	await expect(page.getByTestId('recus-affectes')).toBeVisible();
	const affectes = await nombre('recus-affectes');
	const uniques = await nombre('destinataires-uniques');
	expect(affectes).toBeGreaterThan(0);
	expect(uniques).toBeGreaterThan(0);
	expect(uniques).toBeLessThanOrEqual(affectes);
	await page.getByRole('button', { name: /^Voir la preuve du reçu/ }).first().click();
	await expect(page.getByTestId('preuve')).toContainText('Preuve :');

	await page.getByRole('button', { name: 'Ouvrir l’incident depuis l’impact' }).click();
	await expect(page.getByTestId('progression')).toContainText('a_rediger');

	await page.getByRole('button', { name: 'Lancer les régressions' }).click();
	await expect(page.getByTestId('regressions-bilan')).toHaveText(/^(\d+)\/\1 réussies$/);

	await page.getByRole('button', { name: 'Préréglage : « 280 »' }).click();
	await page.getByRole('button', { name: 'Valider la sortie injectée' }).click();
	await expect(page.getByTestId('ia-verdict')).toContainText('Sortie rejetée par la validation');
	await expect(page.getByTestId('ia-resultat')).toContainText('sortie injectée, aucun appel');

	expect(errors).toEqual([]);
});
