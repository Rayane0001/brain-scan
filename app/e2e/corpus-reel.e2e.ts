import { expect, test } from '@playwright/test';

// A to Z on a real, messy corpus: the GitLab handbook. See the contradiction, ask, choose, repair, ask again.
test('the real GitLab handbook: from its contradiction to a sourced answer', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/scan?corpus=gitlab');
	await page.waitForLoadState('networkidle');

	const compteurs = page.getByTestId('compteurs');
	await expect(compteurs).toContainText('1 en conflit');
	await expect(compteurs).toContainText('10 accordés');
	await expect(page.getByText(/Données réelles : Handbook GitLab/)).toBeVisible();

	const question = page.getByLabel('Votre question');
	await question.fill("Quel est le plafond d'un repas d'équipe ?");
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');

	// The refusal opens the fact: both pages side by side, each linked to its exact lines in the handbook.
	await expect(page.locator('a[href*="corp-credit-cards.md#L"]').first()).toBeVisible();
	await page.getByRole('button', { name: 'Choisir 80 USD' }).click();
	await page.getByLabel('Motif (facultatif)').fill('La politique de frais fait foi');
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await expect(compteurs).toContainText('1 à réparer');
	await expect(page.getByText('Aucun reçu enregistré pour cette décision.')).toBeVisible();
	await expect(page.getByTestId('bilan-rappel')).toContainText('0 reçu affecté');

	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(compteurs).toContainText('11 accordés');

	await question.fill("Quel est le plafond d'un repas d'équipe ?");
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('80 USD');
	await expect(page.getByTestId('reponse')).toContainText('Global Travel and Expense Policy');
	await page.getByText('Impact', { exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Reçus de la session après la décision' })).toBeVisible();
	const ids = () => page.evaluate(() => {
		const cle = Object.keys(localStorage).find((cle) => cle.startsWith('brainscan:'))!;
		return Object.keys(JSON.parse(localStorage.getItem(cle)!).registre.incidents);
	});
	const incidents = await ids();
	expect(incidents).toHaveLength(1);
	await page.goto(`/scan?${new URLSearchParams({ corpus: 'gitlab', incident: incidents[0] })}`);
	await expect(page.getByTestId('bilan-rappel')).toBeVisible();
	expect(await ids()).toEqual(incidents);
	expect(errors).toEqual([]);
});

test('an unknown brain is a 404, not the demo brain', async ({ page }) => {
	const reponse = await page.goto('/scan?corpus=toString');
	expect(reponse?.status()).toBe(404);
});
