import { expect, test } from '@playwright/test';

// The demo path: extend this as the journey grows (home → full demo → ending). It runs on mobile and desktop.
test('demo path runs with zero console or uncaught errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	const brouillons: string[] = [];
	page.on('request', (r) => {
		if (r.method() === 'POST' && r.url().endsWith('/api/v1/rappel/correction')) brouillons.push(r.postDataJSON().cible);
	});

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
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Plafond repas en déplacement/ }).click();
	await page.getByRole('button', { name: 'Trancher : 28 €' }).click();
	await expect(compteurs).toContainText('4 en conflit');
	await expect(compteurs).toContainText('1 à réparer');

	// Repair: pages and people that still carry the old value.
	await expect(page.getByText('Texte de secours', { exact: true })).toHaveCount(5);
	expect(brouillons).toEqual(['personne']);
	await expect(page.getByTestId('bilan-rappel')).toContainText('3 destinataire(s) unique(s)');
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(page.getByText('Correction approuvée — page non modifiée', { exact: true })).toHaveCount(2);
	await expect(compteurs).toContainText('1 à réparer');
	await page.getByRole('button', { name: 'Envoyer les approuvées (simulé)' }).click();
	await expect(compteurs).toContainText('8 accordés');
	await expect(compteurs).toContainText('0 à réparer');

	await page.getByRole('button', { name: 'Vérifier l’assistant' }).click();
	const verification = page.getByRole('list', { name: 'Résultats de vérification' });
	await expect(verification.locator('[data-ok="true"]')).toHaveCount(13);
	await expect(verification.locator('[data-ok="false"]')).toHaveCount(0);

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
	expect(await conflit.json()).toMatchObject({ fait: 'F-plafond-repas', reponse: { refus: 'conflit' }, recu: null });

	const horsVue = await request.get('/api/v1/vues/frais/rechercher?q=mots de passe');
	expect(await horsVue.json()).toMatchObject({ fait: null, reponse: null, recu: null });

	const valeur = await request.get('/api/v1/vues/tout/rechercher', { params: { q: 'renouvellement mots de passe', via: 'Agent test' } });
	const avecAgent = await valeur.json();
	expect(avecAgent).toMatchObject({
		fait: 'F-rotation-mdp',
		reponse: { valeur: '90' },
		recu: { valeur_donnee: '90', section: 'S-secu-mdp', commit: expect.any(String), via: 'Agent test' }
	});
	const defaut = await request.get('/api/v1/vues/tout/rechercher', { params: { q: 'renouvellement mots de passe' } });
	const sansAgent = await defaut.json();
	expect(sansAgent).toMatchObject({ recu: { via: 'IA externe' } });
	expect(sansAgent.recu.id).not.toBe(avecAgent.recu.id);

	expect((await request.get('/api/v1/vues/inconnue/rechercher?q=x')).status()).toBe(404);
});

test('a session receipt becomes an affected recipient when a decision changes', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	const retardee = Promise.withResolvers<void>();
	const liberer = Promise.withResolvers<void>();
	const estAncienne = (body: { valeur: string; cible: string }) => body.valeur === '3' && body.cible === 'personne';
	await page.route('**/api/v1/rappel/correction', async (route) => {
		if (estAncienne(route.request().postDataJSON())) {
			retardee.resolve();
			await liberer.promise;
		}
		await route.continue();
	});
	await page.goto('/scan');
	await page.waitForLoadState('networkidle');
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Jours de télétravail par semaine/ }).click();
	await page.getByRole('button', { name: 'Trancher : 3 jours' }).click();
	await retardee.promise;
	await page.getByLabel('Votre question').fill('Combien de jours de télétravail par semaine ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('3 jours');
	await expect(page.getByTestId('reponse')).toContainText(/Reçu .+ enregistré/);

	await page.getByRole('button', { name: 'Trancher : 2 jours' }).click();
	const correction = page.getByTestId('correction-destinataire').filter({ hasText: 'visiteur' });
	await expect(correction).toHaveCount(1);
	await expect(correction).toContainText('1 reçu(s)');
	await expect(correction).toContainText('2 jours');
	await expect(correction).toContainText('À approuver');
	const ancienne = page.waitForResponse((response) =>
		response.url().endsWith('/api/v1/rappel/correction') && estAncienne(response.request().postDataJSON()));
	liberer.resolve();
	await (await ancienne).finished();
	await expect(correction).toContainText('A reçu 3 jours');
	await expect(correction.getByTestId('brouillon-correction')).not.toContainText('3 jours');
	await expect(correction.getByTestId('brouillon-correction')).toContainText('2 jours');
	await expect(page.getByRole('alert')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('les reçus incertains cessent de bloquer après une décision de revue', async ({ page }) => {
	await page.goto('/scan');
	await page.waitForLoadState('networkidle');
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Jours de télétravail par semaine/ }).click();
	await page.getByText('Options de décision').click();
	await page.getByLabel('Changement de règle').check();
	await page.getByLabel('À partir du').fill('2026-12-05');
	await page.getByRole('button', { name: 'Trancher : 3 jours' }).click();
	const compteurs = page.getByTestId('compteurs');
	const destinataires = page.getByTestId('correction-destinataire');
	await expect(destinataires).toHaveCount(2);
	await expect(compteurs).toContainText('1 à réparer');
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(page.getByRole('button', { name: 'Clore le rappel' })).toBeDisabled();

	for (const destinataire of await destinataires.all()) {
		await expect(destinataire).toContainText('Revue manuelle');
		await destinataire.getByRole('button', { name: 'Rejeter', exact: true }).click();
		await destinataire.getByLabel('Motif du rejet').fill('Applicabilité non établie après examen.');
		await destinataire.getByRole('button', { name: 'Confirmer le rejet' }).click();
	}

	await expect(compteurs).toContainText('0 à réparer');
	await expect(destinataires.first()).toContainText('À vérifier');
	await expect(destinataires.last()).toContainText('À vérifier');
	await page.getByRole('button', { name: 'Clore le rappel' }).click();
	await expect(page.getByText('Rappel clos')).toBeVisible();
	const fiche = page.getByRole('region', { name: 'Nombre de jours de télétravail par semaine' });
	await fiche.getByRole('button', { name: 'Fermer' }).press('Enter');
	const faits = page.getByRole('region', { name: 'Faits du cerveau' });
	await expect(faits.getByRole('button', { name: /Jours de télétravail par semaine/ })).toContainText('accordé');
});

test('une correction éligible peut être rédigée à nouveau après revue', async ({ page }) => {
	const brouillons: string[] = [];
	page.on('request', (r) => {
		if (r.method() === 'POST' && r.url().endsWith('/api/v1/rappel/correction')) brouillons.push(r.postDataJSON().cible);
	});
	await page.goto('/scan');
	await page.waitForLoadState('networkidle');
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Jours de télétravail par semaine/ }).click();
	await page.getByRole('button', { name: 'Trancher : 3 jours' }).click();
	await expect(page.getByText('Texte de secours', { exact: true })).toHaveCount(2);
	const cible = page.getByTestId('correction-destinataire').first();
	await cible.getByRole('button', { name: 'Revue manuelle' }).click();
	await cible.getByRole('button', { name: 'Rédiger à nouveau' }).click();
	await expect(cible).toContainText('À approuver');
	expect(brouillons).toEqual(['personne', 'personne']);
	await cible.getByRole('button', { name: 'Approuver', exact: true }).click();
	await expect(cible.getByRole('button', { name: 'Envoyer (simulé)' })).toBeVisible();
});

test('le GET publié refuse les paramètres trop longs avant de construire le reçu', async ({ request }) => {
	const url = '/api/v1/vues/tout/rechercher';
	const prefixe = 'renouvellement mots de passe';
	const assemble = (taille: number) => prefixe + ' ' + 'x'.repeat(taille - prefixe.length - 1);
	expect((await request.get(url, { params: { q: assemble(301) } })).status()).toBe(400);
	expect((await request.get(url, { params: { q: 'mots de passe', via: 'x'.repeat(257) } })).status()).toBe(400);
	const limite = await request.get(url, { params: { q: assemble(300), via: 'x'.repeat(256) } });
	expect(limite.status()).toBe(200);
	expect(await limite.json()).toMatchObject({ recu: { question: assemble(300), via: 'x'.repeat(256) } });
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
	await page.getByRole('button', { name: 'Trancher : 28 €' }).click();
	await expect(page.getByRole('heading', { name: 'Réparer · 0 / 5' })).toBeVisible();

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
