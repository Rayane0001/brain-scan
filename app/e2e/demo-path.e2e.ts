import { expect, test } from '@playwright/test';

// The demo path: extend this as the journey grows (home → full demo → ending). It runs on mobile and desktop.
test('demo path runs with zero console or uncaught errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	const brouillons: string[] = [];
	page.on('request', (r) => {
		if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/api/v1/rappel/correction')) brouillons.push(r.postDataJSON().cible);
	});

	await page.goto('/fr/scan');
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
	await page.getByRole('button', { name: 'Choisir 28 €' }).click();
	await expect(compteurs).toContainText('5 en conflit');
	await page.getByLabel('Motif (facultatif)').fill('note de service');
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await expect(compteurs).toContainText('4 en conflit');
	await expect(page.getByRole('region', { name: /Historique/ })).toContainText('note de service');
	await expect(compteurs).toContainText('1 à réparer');

	const graphe = page.getByRole('group', { name: /Cerveau/ });
	const source = graphe.getByRole('button', { name: /FAQ nouveaux arrivants · Frais/ });
	await expect(source).toContainText('à réparer');
	await expect(graphe.getByRole('button', { name: /Jours de télétravail/ })).toContainText('en conflit');

	// Repair: pages and people that still carry the old value.
	await page.getByText('Analyse intelligente', { exact: true }).click();
	await expect(page.getByText('Modèle déterministe', { exact: true })).toBeVisible();
	// A fallback is said where it is news (the model did not write the 3 messages), not on the 2 routine page swaps.
	await expect(page.locator('[data-testid="brouillon-correction"][data-mode="secours"]')).toHaveCount(5);
	await expect(page.getByText('Texte de secours')).toHaveCount(3);
	expect(brouillons).toEqual(['personne']);
	await expect(page.getByTestId('bilan-rappel')).toHaveText('2 pages à corriger · 3 personnes à prévenir');
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(page.locator('h4.pages + ul .etat[data-etat="approuvee"]')).toHaveCount(2);
	await expect(source).toContainText('à réparer');
	await expect(compteurs).toContainText('1 à réparer');
	await page.getByRole('button', { name: 'Envoyer les approuvées (simulé)' }).click();
	await expect(compteurs).toContainText('8 accordés');
	await expect(compteurs).toContainText('0 à réparer');
	// What was approved shows where it would go: to the owners of the pages, and to the people.
	await page.locator('#envois summary').click();
	await expect(page.getByRole('heading', { name: 'Aux responsables des pages · 2' })).toBeVisible();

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

test('a first visit is welcomed once, and the welcome leads into the tour', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');

	const accueil = page.getByRole('region', { name: 'Bienvenue' });
	await expect(accueil).toContainText('13 fois');
	// Nothing paints over its first line (on a phone, the brain's legend once did).
	const dessus = async (bloc: typeof accueil) =>
		bloc.evaluate((el) => {
			const r = el.querySelector('h2, p')!.getBoundingClientRect();
			return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
		});
	expect(await dessus(accueil)).toBe(true);
	await accueil.getByRole('button', { name: 'Lancer la démo' }).click();
	await expect(accueil).toBeHidden();
	await expect(page.getByRole('region', { name: 'Mode démo' })).toContainText('1 / 6');
	expect(await dessus(page.getByRole('region', { name: 'Mode démo' }))).toBe(true);

	await page.keyboard.press('Escape');
	await expect(page.getByRole('region', { name: 'Mode démo' })).toBeHidden();
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(accueil).toBeHidden();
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
		recu: { valeur_donnee: '90', section: 'S-secu-mdp', commit: 'exemple-v3', via: 'Agent test' }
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
	await page.route('**/api/v1/rappel/correction**', async (route) => {
		if (estAncienne(route.request().postDataJSON())) {
			retardee.resolve();
			await liberer.promise;
		}
		await route.continue();
	});
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Jours de télétravail par semaine/ }).click();
	await page.getByRole('button', { name: 'Choisir 3 jours' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await retardee.promise;
	await page.getByLabel('Votre question').fill('Combien de jours de télétravail par semaine ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('3 jours');
	await expect(page.getByTestId('reponse')).toContainText('Réponse gardée');

	await page.getByRole('button', { name: 'Revenir sur ce choix' }).click();
	await page.getByRole('button', { name: 'Choisir 2 jours' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	const correction = page.getByTestId('correction-destinataire').filter({ hasText: 'visiteur' });
	await expect(correction).toHaveCount(1);
	await expect(correction).toContainText('1 reçu');
	await expect(correction).toContainText('2 jours');
	await expect(correction).toContainText('À approuver');
	const ancienne = page.waitForResponse((response) =>
		new URL(response.url()).pathname.endsWith('/api/v1/rappel/correction') && estAncienne(response.request().postDataJSON()));
	liberer.resolve();
	await (await ancienne).finished();
	await expect(correction).toContainText('A reçu 3 jours');
	await expect(correction.getByTestId('brouillon-correction')).not.toContainText('3 jours');
	await expect(correction.getByTestId('brouillon-correction')).toContainText('2 jours');
	await expect(page.getByRole('alert')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('les reçus incertains cessent de bloquer après une décision de revue', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Jours de télétravail par semaine/ }).click();
	await page.getByRole('button', { name: 'Choisir 3 jours' }).click();
	await page.getByText('Options de décision').click();
	await page.getByLabel('Changement de règle').check();
	await page.getByLabel('À partir du').fill('2026-12-05');
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	const compteurs = page.getByTestId('compteurs');
	const destinataires = page.getByTestId('correction-destinataire');
	await expect(destinataires).toHaveCount(2);
	await expect(compteurs).toContainText('1 à réparer');
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await page.getByText('Vérification et rapport', { exact: true }).click();
	await expect(page.getByRole('button', { name: 'Clore le rappel' })).toBeDisabled();

	for (const destinataire of await destinataires.all()) {
		await expect(destinataire).toContainText('Revue manuelle');
		await destinataire.getByRole('button', { name: 'Rejeter', exact: true }).click();
		await destinataire.getByLabel('Motif du rejet').fill('Applicabilité non établie après examen.');
		await destinataire.getByRole('button', { name: 'Confirmer le rejet' }).click();
	}

	await expect(compteurs).toContainText('0 à réparer');
	await expect(destinataires.first()).toContainText('Incertain');
	await expect(destinataires.last()).toContainText('Incertain');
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
		if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/api/v1/rappel/correction')) brouillons.push(r.postDataJSON().cible);
	});
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Jours de télétravail par semaine/ }).click();
	await page.getByRole('button', { name: 'Choisir 3 jours' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await expect(page.locator('[data-testid="brouillon-correction"][data-mode="secours"]')).toHaveCount(2);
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

	const tentativesIA: string[] = [];
	await page.route(/\/api\/(assistant|v1\/rappel)\//, async (route) => {
		tentativesIA.push(route.request().url());
		await route.abort();
	});
	await page.goto('/fr/scan?demo');
	await page.waitForLoadState('networkidle');
	const demo = page.getByRole('region', { name: 'Mode démo' });
	await expect(demo).toContainText(/Voir\s*1 \/ 6/);

	// The whole product in six words, the recall included; each step puts its own proof on screen.
	const temps = ['Analyser', 'Trancher', 'Corriger', 'Rappeler', 'Vérifier'];
	for (const [i, nom] of temps.entries()) {
		await page.keyboard.press('ArrowRight');
		await expect(demo).toContainText(new RegExp(`${nom}\\s*${i + 2} / 6`));
		// A film: the fact sheet shows each step's result and no control, so it never runs ahead of the caption.
		await expect(page.locator('#fiche')).toBeVisible();
		await expect(page.locator('#fiche button:visible')).toHaveCount(0);
		if (nom === 'Analyser') await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');
		if (nom === 'Corriger') await expect(page.getByRole('heading', { name: 'Pages corrigées' })).toBeInViewport();
		if (nom === 'Rappeler') await expect(demo).toContainText('3 personnes avaient reçu');
		// The caption also draws what the step produced: here the choice, value by value.
		if (nom === 'Trancher') await expect(demo.locator('.sortie')).toHaveText(/28\s€\s*Retenue\s*20\s€\s*Écartée/);
	}

	// One step back replays the journey up to that step, then forward again.
	await page.keyboard.press('ArrowLeft');
	await expect(demo).toContainText('5 / 6');
	await expect(page.getByTestId('reponse')).toBeHidden();
	// The recall step shows its proof on screen: the people who got the fix.
	await expect(page.getByRole('heading', { name: 'Personnes prévenues' })).toBeInViewport();
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText('6 / 6');
	await expect(page.getByTestId('compteurs')).toContainText('8 accordés');
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	// The caption guides: the panel keeps only what the step shows.
	await expect(page.locator('#envois')).toHaveCount(0);
	await expect(page.getByText(/Vérification et rapport · 13 \/ 13 réussies/)).toBeVisible();
	expect(tentativesIA).toEqual([]);

	// The tour was a film: leaving it hands the brain back as it was, with nothing of the film left on screen.
	await demo.getByRole('button', { name: "À vous d'essayer" }).click();
	await expect(demo).toBeHidden();
	await expect(page.getByTestId('compteurs')).toContainText('5 en conflit');
	await expect(page.getByTestId('reponse')).toBeHidden();
	expect(new URL(page.url()).search).toBe('');
	expect(errors).toEqual([]);
});

test('the tour never costs the visitor their work, and an unreadable save does not break the page', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	// What a crashed tab or another version may leave behind.
	await page.evaluate(() => Object.keys(localStorage).forEach((cle) => cle.startsWith('brainscan:') && localStorage.setItem(cle, '{oops')));
	await page.reload();
	await page.waitForLoadState('networkidle');
	const compteurs = page.getByTestId('compteurs');
	await expect(page.getByText(/Sauvegarde ignorée/)).toBeVisible();
	await expect(compteurs).toContainText('5 en conflit');

	await page.getByRole('region', { name: 'Faits du cerveau' }).getByRole('button', { name: /Jours de télétravail/ }).click();
	await page.getByRole('button', { name: 'Choisir 3 jours' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await expect(compteurs).toContainText('1 à réparer');

	await page.getByRole('button', { name: 'Mode démo' }).click();
	await expect(page.getByRole('region', { name: 'Mode démo' })).toContainText('1 / 6');
	await expect(compteurs).toContainText('0 à réparer');
	await page.keyboard.press('Escape');
	await expect(compteurs).toContainText('1 à réparer');

	// The tour left no trace in the save either.
	await page.reload();
	await expect(compteurs).toContainText('1 à réparer');
});

test('a question the brain cannot answer leads to the ones it can', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	await page.getByLabel("Votre question à l'assistant").fill('bonjour');
	await page.keyboard.press('Enter');

	const reponse = page.getByTestId('reponse');
	await expect(reponse).toContainText('Je ne sais pas');
	await reponse.getByRole('button', { name: /Fréquence de renouvellement des mots de passe/ }).click();
	await expect(page.getByTestId('reponse')).toContainText('90 jours');
});

test('a node can be renamed and a proposed link validated', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: /Outil de notes de frais/ }).click();
	await expect(page.getByText('lien proposé, à valider')).toBeVisible();
	await page.getByRole('button', { name: 'Valider' }).click();
	await expect(page.getByText('lien proposé, à valider')).toBeHidden();

	await page.getByLabel('Libellé').fill('Notes de frais en ligne');
	await page.getByRole('button', { name: 'Renommer' }).click();
	await expect(page.getByRole('group', { name: "Cerveau de l'entreprise" }).getByRole('button', { name: /Notes de frais en ligne/ })).toBeVisible();
	await expect(page.getByRole('region', { name: /Historique/ })).toContainText('Renommé');

	// A link drawn by hand from the panel.
	const panneau = page.getByRole('complementary');
	await page.getByLabel('Lier à un autre nœud').selectOption({ label: 'Équipe Finance' });
	await page.getByRole('button', { name: 'Lier', exact: true }).click();
	await expect(panneau.getByRole('button', { name: 'Équipe Finance', exact: true })).toBeVisible();
});

test('the list of facts leads through the journey without the brain, from the keyboard', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');

	const faits = page.getByRole('region', { name: 'Faits du cerveau' });
	await expect(faits.getByRole('button').first()).toContainText('2 valeurs');
	await faits.getByRole('button', { name: /Plafond repas en déplacement/ }).focus();
	await page.keyboard.press('Enter');
	// The button that was pressed is gone with the list: focus stays in the panel, one Tab from the next step.
	await expect(page.locator('#panneau')).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.locator('#panneau :focus')).toBeVisible();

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

	// A reload keeps what was decided.
	await page.reload();
	await expect(page.getByTestId('compteurs')).toContainText('1 à réparer');
	await expect(faits.getByRole('button', { name: /Plafond repas en déplacement/ })).toContainText('à réparer');
});

test('the guide alone leads a newcomer from the first contradiction to the answer', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');

	const guide = page.getByRole('region', { name: 'Prochaine étape' });
	await guide.getByRole('button', { name: 'Voir le premier' }).click();
	await guide.getByRole('button', { name: "Demander à l'assistant" }).click();
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');

	await page.getByRole('button', { name: 'Choisir 28 €' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await page.getByRole('button', { name: 'Envoyer les approuvées (simulé)' }).click();
	await guide.getByRole('button', { name: 'Reposer la question' }).click();
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	await expect(guide).toContainText('4 faits se contredisent');

	// Wiping everything takes two clicks: the first one changes nothing.
	const compteurs = page.getByTestId('compteurs');
	await page.getByRole('button', { name: 'Remettre à zéro' }).click();
	await expect(compteurs).toContainText('4 en conflit');
	await page.getByRole('button', { name: 'Confirmer : tout effacer' }).click();
	await expect(compteurs).toContainText('5 en conflit');
});

test('the Connect an AI screen gives a call that works', async ({ page }) => {
	await page.goto('/fr/connecter');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('pre').first()).toContainText('/api/v1/vues/tout/rechercher?corpus=nordia&q=');

	await page.getByRole('button', { name: 'Essayer ici' }).click();
	await expect(page.getByLabel('Réponse')).toContainText('"refus": "conflit"');

	await page.getByRole('button', { name: 'Lister ses outils' }).click();
	await expect(page.getByLabel('Outils MCP')).toContainText('lire_fait');

	await page.getByRole('button', { name: /Frais professionnels/ }).click();
	await expect(page.locator('pre').first()).toContainText('/api/v1/vues/frais/rechercher?corpus=nordia&q=');
	await expect(page.getByLabel('Adresse MCP')).toContainText('/mcp/frais?corpus=nordia');
});

test('the pitch deck runs from the keyboard and replays the journey on the brain', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/fr/pitch');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Votre entreprise se contredit.');
	// The deck plays on the hackathon's own documents: the fact is where to submit the project.
	const fait = page.getByRole('button', { name: /Où déposer le projet avant la clôture/ });

	// A key pressed before the page listens is lost: replay from the first slide until the deck answers.
	await expect(async () => {
		await page.keyboard.press('Home');
		await page.keyboard.press('ArrowRight');
		await expect(page.getByText('2 / 12')).toBeVisible({ timeout: 1000 });
	}).toPass();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('5 pages, 2 réponses.');
	await expect(fait).toContainText('en conflit');

	// The proof slide on real documentation links each value to the exact lines of GitLab's handbook.
	for (let k = 0; k < 4; k++) await page.keyboard.press('ArrowRight');
	await expect(page.getByText('7 / 12')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Navan Purchasing Card' })).toHaveAttribute('href', /corp-credit-cards\.md#L39-L68$/);
	await expect(page.getByRole('link', { name: 'Scanner GitLab' })).toHaveAttribute('href', '/fr/scan?corpus=gitlab');

	await page.keyboard.press('End');
	await expect(page.getByText('12 / 12')).toBeVisible();
	await expect(fait).toContainText('accordé');
	// The room opens the product on their phones: the code carries the deck's own address.
	await expect(page.getByRole('img', { name: /^QR code de localhost:\d+$/ })).toBeVisible();
	await page.getByRole('link', { name: 'Lancer la démo' }).click();
	await expect(page).toHaveURL('/fr/scan?corpus=vca&demo');
	expect(errors).toEqual([]);
});

test('the pitch deck still plays on the fictive company, as a fallback', async ({ page }) => {
	await page.goto('/fr/pitch?corpus=nordia');
	await page.waitForLoadState('networkidle');
	await expect(async () => {
		await page.keyboard.press('End');
		await expect(page.getByRole('button', { name: /Plafond repas en déplacement/ })).toContainText('accordé', { timeout: 2000 });
	}).toPass();
	await expect(page.getByRole('link', { name: 'Lancer la démo' })).toHaveAttribute('href', '/fr/scan?demo');
});
