import { expect, test } from '@playwright/test';

// The demo path: extend this as the journey grows (home → full demo → ending). It runs on mobile and desktop.
test('demo path runs with zero console or uncaught errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/scan');
	await expect(page.locator('h1')).toBeVisible();

	// Server-rendered HTML shows before hydration; wait for it, or errors thrown on startup are missed.
	await page.waitForLoadState('networkidle');

	// See: the brain shows where the company contradicts itself.
	const compteurs = page.getByTestId('compteurs');
	await expect(compteurs).toContainText('5 en conflit');

	// The assistant refuses to answer on a fact in conflict.
	await page.getByLabel('Votre question').fill('Quel est le plafond pour un repas ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');

	// Decide: a human picks the true value.
	await page.getByRole('button', { name: /Plafond repas en déplacement/ }).click();
	await page.getByRole('button', { name: 'Choisir 28 €' }).click();
	await expect(compteurs).toContainText('5 en conflit');
	await page.getByLabel('Motif (facultatif)').fill('note de service');
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await expect(compteurs).toContainText('4 en conflit');
	await expect(page.getByRole('region', { name: /Historique/ })).toContainText('note de service');
	await expect(compteurs).toContainText('1 à réparer');

	// Repair: pages and people that still carry the old value.
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(compteurs).toContainText('8 accordés');
	await expect(compteurs).toContainText('0 à réparer');

	// The assistant now answers, with its source.
	await page.getByLabel('Votre question').fill('Quel est le plafond pour un repas ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	await expect(page.getByTestId('reponse')).toContainText('Politique de frais');

	expect(errors).toEqual([]);
});

test('the landing plays the journey on the brain as it scrolls, then leads to the demo', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Votre entreprise se contredit.');
	// Dark only: "dark light" let Brave's night mode repaint the page (light background, invisible text).
	expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark only');
	const fait = page.getByRole('button', { name: /Plafond repas en déplacement/ });
	await expect(fait).toContainText('en conflit');

	await page.getByRole('heading', { name: /Réparé/ }).scrollIntoViewIfNeeded();
	await expect(fait).toContainText('accordé');
	await expect(page.getByRole('link', { name: 'Politique de frais, Repas en déplacement' })).toHaveAttribute('href', '/nordia/politique-de-frais#repas-en-deplacement');

	await page.getByRole('link', { name: 'Lancer la démo' }).last().click();
	await expect(page).toHaveURL('/scan?demo');
	await expect(page.getByRole('region', { name: 'Mode démo' })).toBeVisible();
	expect(errors).toEqual([]);
});

test('an external AI can query a view of the brain', async ({ request }) => {
	const conflit = await request.get('/api/v1/vues/frais/rechercher?q=plafond repas');
	expect(await conflit.json()).toMatchObject({ fait: 'F-plafond-repas', reponse: { refus: 'conflit' } });

	const horsVue = await request.get('/api/v1/vues/frais/rechercher?q=mots de passe');
	expect(await horsVue.json()).toMatchObject({ fait: null, reponse: null });

	expect((await request.get('/api/v1/vues/inconnue/rechercher?q=x')).status()).toBe(404);
});

test('an external AI can read one fact, and the routing door checks its input', async ({ request }) => {
	const fait = await request.get('/api/v1/vues/tout/faits/F-rotation-mdp');
	expect(await fait.json()).toMatchObject({ reponse: { valeur: '90', unite: 'jours', source: { page: 'Politique mots de passe' } } });

	expect((await request.get('/api/v1/vues/frais/faits/F-rotation-mdp')).status()).toBe(404);
	expect((await request.post('/api/assistant/router', { data: { question: '' } })).status()).toBe(400);
});

test('demo mode plays the whole journey from the keyboard', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/scan?demo');
	await page.waitForLoadState('networkidle');
	const demo = page.getByRole('region', { name: 'Mode démo' });
	await expect(demo).toContainText('1 / 6');

	for (const etape of [2, 3, 4, 5, 6]) {
		await page.keyboard.press('ArrowRight');
		await expect(demo).toContainText(`${etape} / 6`);
	}

	// One step back replays the journey up to that step, then forward again.
	await page.keyboard.press('ArrowLeft');
	await expect(demo).toContainText('5 / 6');
	await expect(page.getByTestId('reponse')).toBeHidden();
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText('6 / 6');
	await expect(page.getByTestId('compteurs')).toContainText('8 accordés');
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	await expect(page.getByText("Boîte d'envoi")).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(demo).toBeHidden();
	expect(errors).toEqual([]);
});

test('a node can be renamed and a proposed link validated', async ({ page }) => {
	await page.goto('/scan');
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: /Outil de notes de frais/ }).click();
	await expect(page.getByText('lien proposé, à valider')).toBeVisible();
	await page.getByRole('button', { name: 'Valider' }).click();
	await expect(page.getByText('lien proposé, à valider')).toBeHidden();

	await page.getByLabel('Libellé').fill('Notes de frais en ligne');
	await page.getByRole('button', { name: 'Renommer' }).click();
	await expect(page.getByRole('button', { name: /Notes de frais en ligne/ })).toBeVisible();

	// A link drawn by hand from the panel.
	const panneau = page.getByRole('complementary');
	await page.getByLabel('Lier à un autre nœud').selectOption({ label: 'Équipe Finance' });
	await page.getByRole('button', { name: 'Lier', exact: true }).click();
	await expect(panneau.getByRole('button', { name: 'Équipe Finance' })).toBeVisible();
});

test('the list of facts leads through the journey without the brain, from the keyboard', async ({ page }) => {
	await page.goto('/scan');
	await page.waitForLoadState('networkidle');

	const faits = page.getByRole('region', { name: 'Faits du cerveau' });
	await expect(faits.getByRole('button').first()).toContainText('2 valeurs');
	await faits.getByRole('button', { name: /Plafond repas en déplacement/ }).focus();
	await page.keyboard.press('Enter');

	// The sheet says how often an AI already gave each value, then lets a human decide.
	await expect(page.getByText('Déjà donnée 3 fois par une IA')).toBeVisible();
	await page.getByRole('button', { name: 'Choisir 28 €' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await expect(page.getByRole('heading', { name: 'Réparer · 0 / 5' })).toBeVisible();

	// A choice can be undone: the fact is back in conflict, the journal keeps both lines.
	await page.getByRole('button', { name: 'Revenir sur ce choix' }).click();
	await expect(page.getByRole('button', { name: 'Choisir 28 €' })).toBeVisible();
	await expect(page.getByRole('region', { name: 'Historique · 2' })).toContainText('Rouvert');
	await page.getByRole('button', { name: 'Choisir 28 €' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();

	await page.getByRole('button', { name: 'Fermer' }).click();
	await expect(faits.getByRole('button', { name: /Plafond repas en déplacement/ })).toContainText('à réparer');
});

test('the Connect an AI screen gives a call that works', async ({ page }) => {
	await page.goto('/connecter');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('pre').first()).toContainText('/api/v1/vues/tout/rechercher?q=');

	await page.getByRole('button', { name: 'Essayer ici' }).click();
	await expect(page.getByLabel('Réponse')).toContainText('"refus": "conflit"');

	await page.getByRole('button', { name: /Frais professionnels/ }).click();
	await expect(page.locator('pre').first()).toContainText('/api/v1/vues/frais/rechercher?q=');
});

test('the pitch deck runs from the keyboard and replays the journey on the brain', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/pitch');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Votre entreprise se contredit.');
	const fait = page.getByRole('button', { name: /Plafond repas en déplacement/ });

	await page.keyboard.press('ArrowRight');
	await expect(page.getByText('2 / 7')).toBeVisible();
	await expect(fait).toContainText('en conflit');

	await page.keyboard.press('End');
	await expect(page.getByText('7 / 7')).toBeVisible();
	await expect(fait).toContainText('accordé');
	await page.getByRole('link', { name: 'Lancer la démo' }).click();
	await expect(page).toHaveURL('/scan?demo');
	expect(errors).toEqual([]);
});
