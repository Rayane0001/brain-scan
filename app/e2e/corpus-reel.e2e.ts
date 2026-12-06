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

// The hackathon's own rules, FAQ and kickoff slides: the tour plays on them, with no logged answer to repair.
test("the hackathon's own documents: the tour goes from the contradiction to the sourced answer", async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/scan?corpus=vca&demo');
	await page.waitForLoadState('networkidle');
	const demo = page.getByRole('region', { name: 'Mode démo' });
	const compteurs = page.getByTestId('compteurs');

	await page.keyboard.press('ArrowRight');
	await expect(compteurs).toContainText('3 en conflit');
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText('3 / 6');
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');
	// The refusal names who decides: the organisers publish all four documents.
	await expect(page.getByTestId('reponse')).toContainText('À choisir par : Organisation');
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText("page d'équipe");
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText('la page fautive est corrigée');
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText('6 / 6');
	await expect(page.getByTestId('reponse')).toContainText("page d'équipe");
	await expect(page.getByTestId('reponse')).toContainText('Règlement');
	await expect(compteurs).toContainText('2 en conflit');

	// Leaving the tour stays on this brain.
	await demo.getByRole('button', { name: "À vous d'essayer" }).click();
	expect(new URL(page.url()).search).toBe('?corpus=vca');
	expect(errors).toEqual([]);
});

test('an unknown brain is a 404, not the demo brain', async ({ page }) => {
	const reponse = await page.goto('/scan?corpus=toString');
	expect(reponse?.status()).toBe(404);
});

test('pasting documents: the page opens, and without a model it says so instead of pretending', async ({ page, request }) => {
	await page.goto('/coller');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('heading', { name: 'Collez vos documents.' })).toBeVisible();
	await expect(page.getByLabel('Vos documents')).toHaveValue(/# Guide du télétravail/);
	await expect(page.getByRole('alert')).toContainText("L'IA n'est pas branchée");
	// Files become pages, named after the file unless they carry their own title.
	await page.getByLabel(/déposez vos fichiers/).setInputFiles([
		{ name: 'frais.md', mimeType: 'text/markdown', buffer: Buffer.from('Plafond repas : 25 €.') },
		{ name: 'faq.txt', mimeType: 'text/plain', buffer: Buffer.from('# FAQ\nPlafond repas : 30 €.') }
	]);
	await expect(page.getByLabel('Vos documents')).toHaveValue('# frais\nPlafond repas : 25 €.\n\n# FAQ\nPlafond repas : 30 €.');
	await expect(page.getByText(/\/ 20\s000 caractères/)).toBeVisible();
	// The real case fills the box with the two texts the tribunal compared.
	await page.getByRole('button', { name: "le chatbot d'Air Canada contre sa propre page" }).click();
	await expect(page.getByLabel('Vos documents')).toHaveValue(/within 90 days[\s\S]*does not apply to requests/);
	const reponse = await request.post('/api/scan', { data: { texte: '# A\nPlafond : 25 €.' } });
	expect(reponse.status()).toBe(503);
	expect((await request.post('/api/scan', { data: { texte: '' } })).status()).toBe(400);
	expect((await request.post('/api/scan', { data: { texte: 'x'.repeat(20_001) } })).status()).toBe(400);
});
