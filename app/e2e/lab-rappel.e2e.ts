import { expect, test, type Page } from '@playwright/test';

// The developer lab (now the Control Center's advanced mode) runs the real Rappel functions and the real AI endpoint
// (injected mode: no provider call).
const nombre = async (page: Page, id: string) => Number((await page.getByTestId(id).textContent())?.replace(/\s/g, ''));

test('le lab Rappel génère, analyse, passe ses régressions et rejette une sortie hostile', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} (${m.location().url})`));
	page.on('pageerror', (e) => errors.push(e.message));

	const lab = await page.goto('/lab/rappel');
	await expect(page).toHaveURL(/\/scan\/rappel\/avance\/scenarios$/);
	expect(lab?.headers()['content-security-policy']).toContain("connect-src 'self'");
	expect(lab?.headers()['x-content-type-options']).toBe('nosniff');
	await expect(page.getByRole('heading', { name: 'Studio de scénarios' })).toBeVisible();
	await expect(page.getByTestId('contexte-genre')).toHaveText('Simulation synthétique');

	await page.getByLabel('Nombre de réponses').selectOption('1000');
	await page.getByTestId('lancer').click();
	await expect(page.getByTestId('synthese-resume')).toContainText('1 000 reçus synthétiques');

	await expect(page.getByTestId('recus-affectes')).toBeVisible();
	const affectes = await nombre(page, 'recus-affectes');
	const uniques = await nombre(page, 'destinataires-uniques');
	expect(affectes).toBeGreaterThan(0);
	expect(uniques).toBeGreaterThan(0);
	expect(uniques).toBeLessThanOrEqual(affectes);

	await page.getByRole('tab', { name: /^Reçus/ }).click();
	await page.getByRole('button', { name: /^Voir la preuve du reçu/ }).first().click();
	await expect(page.getByTestId('preuve')).toContainText('Preuve :');
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('preuve')).toBeHidden();

	await page.getByRole('tab', { name: /^Incident simulé/ }).click();
	await expect(page.getByTestId('progression')).toContainText('À rédiger');

	await page.goto('/scan/rappel/avance/confiance');
	await page.getByRole('button', { name: 'Lancer les régressions' }).click();
	await expect(page.getByTestId('regressions-bilan')).toHaveText(/^(\d+)\/\1 réussies$/);

	await page.goto('/scan/rappel/avance/ia');
	await page.getByRole('button', { name: 'Préréglage : « 280 »' }).click();
	await page.getByRole('button', { name: 'Valider la sortie injectée' }).click();
	await expect(page.getByTestId('ia-verdict')).toContainText('Sortie rejetée par la validation');
	await expect(page.getByTestId('ia-resultat')).toContainText('sortie injectée, aucun appel');

	expect(errors).toEqual([]);
});
