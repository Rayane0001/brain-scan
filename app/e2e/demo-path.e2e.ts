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
	// What was approved shows where it would go: to the owners of the pages, and to the people.
	await expect(page.getByRole('heading', { name: 'Aux responsables des pages · 2' })).toBeVisible();

	// The assistant now answers, with its source.
	await page.getByLabel('Votre question').fill('Quel est le plafond pour un repas ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	await expect(page.getByTestId('reponse')).toContainText('Politique de frais');

	expect(errors).toEqual([]);
});

test('a first visit is welcomed once, and the welcome leads into the tour', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	const accueil = page.getByRole('region', { name: 'Bienvenue' });
	await expect(accueil).toContainText('6 fois');
	await accueil.getByRole('button', { name: 'Lancer la visite' }).click();
	await expect(accueil).toBeHidden();
	await expect(page.getByRole('region', { name: 'Visite guidée' })).toContainText('1 / 6');

	await page.keyboard.press('Escape');
	await expect(page.getByRole('region', { name: 'Visite guidée' })).toBeHidden();
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(accueil).toBeHidden();
});

test('the page for a company counts what the demo holds and leads to it', async ({ page }) => {
	await page.goto('/entreprise');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('votre IA répète la mauvaise version');
	await expect(page.getByText('2 faits en conflit')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Une question, 2 réponses officielles' })).toBeVisible();

	await page.getByRole('link', { name: 'Voir la démonstration' }).first().click();
	await expect(page.getByRole('region', { name: 'Visite guidée' })).toContainText('1 / 6');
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

	// On a conflict the door names the pages that disagree and keeps their values to itself.
	const refus = await (await request.get('/api/v1/vues/tout/faits/F-plafond-repas')).json();
	expect(refus.reponse).toMatchObject({ refus: 'conflit', pages: [{ page: expect.any(String) }, {}, {}] });
	expect(JSON.stringify(refus)).not.toContain('enonces');
	expect((await request.post('/api/assistant/router', { data: { question: '' } })).status()).toBe(400);
});

test('an agent connects by MCP, lists the tools and reads a fact', async ({ request }) => {
	const mcp = (data: object, headers = {}) =>
		request.post('/api/v1/vues/tout/mcp', { data, headers: { accept: 'application/json, text/event-stream', ...headers } });

	const ouverture = await mcp({
		jsonrpc: '2.0',
		id: 1,
		method: 'initialize',
		params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '0' } }
	});
	expect(await ouverture.json()).toMatchObject({ id: 1, result: { protocolVersion: '2025-11-25', capabilities: { tools: {} } } });
	expect((await mcp({ jsonrpc: '2.0', method: 'notifications/initialized' })).status()).toBe(202);

	const suite = { 'mcp-protocol-version': '2025-11-25' };
	const liste = await (await mcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, suite)).json();
	expect(liste.result.tools.map((o: { name: string }) => o.name)).toEqual(['rechercher', 'lire_fait', 'voisins']);

	const lire = { name: 'lire_fait', arguments: { fait: 'F-rotation-mdp' } };
	const appel = await (await mcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: lire }, suite)).json();
	expect(JSON.parse(appel.result.content[0].text)).toMatchObject({
		reponse: { valeur: '90', source: { page: 'Politique mots de passe' } }
	});

	// The protocol's own refusals: no stream to listen to, another site's page, an unknown version.
	expect((await request.get('/api/v1/vues/tout/mcp')).status()).toBe(405);
	expect((await mcp({ jsonrpc: '2.0', id: 4, method: 'ping' }, { origin: 'https://ailleurs.example' })).status()).toBe(403);
	expect((await mcp({ jsonrpc: '2.0', id: 5, method: 'ping' }, { 'mcp-protocol-version': '1999-01-01' })).status()).toBe(400);
	expect((await request.post('/api/v1/vues/inconnue/mcp', { data: {} })).status()).toBe(404);
});

test('demo mode plays the whole journey from the keyboard', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/?demo');
	await page.waitForLoadState('networkidle');
	const demo = page.getByRole('region', { name: 'Visite guidée' });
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
	await expect(page.getByTestId('compteurs')).toContainText('3 accordés');
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	await expect(page.getByText("Boîte d'envoi")).toBeVisible();

	// The tour was a film: leaving it hands the brain back as it was, with nothing of the film left on screen.
	await demo.getByRole('button', { name: "À vous d'essayer" }).click();
	await expect(demo).toBeHidden();
	await expect(page.getByTestId('compteurs')).toContainText('2 en conflit');
	await expect(page.getByTestId('reponse')).toBeHidden();
	expect(new URL(page.url()).search).toBe('');
	expect(errors).toEqual([]);
});

test('the tour never costs the visitor their work, and an unreadable memory does not break the page', async ({ page }) => {
	// What a crashed tab or another version may leave behind.
	await page.addInitScript(() => sessionStorage.getItem('brainscan:session:1') ?? sessionStorage.setItem('brainscan:session:1', '{oops'));
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	const compteurs = page.getByTestId('compteurs');
	await expect(compteurs).toContainText('2 en conflit');

	await page.getByRole('region', { name: 'Faits du cerveau' }).getByRole('button', { name: /Jours de télétravail/ }).click();
	await page.getByRole('button', { name: 'Trancher : 3 jours' }).click();
	await expect(compteurs).toContainText('1 à réparer');

	await page.getByRole('button', { name: 'Visite guidée' }).click();
	await expect(page.getByRole('region', { name: 'Visite guidée' })).toContainText('1 / 6');
	await expect(compteurs).toContainText('0 à réparer');
	await page.keyboard.press('Escape');
	await expect(compteurs).toContainText('1 à réparer');

	// The tour left no trace in the tab's memory either.
	await page.reload();
	await expect(compteurs).toContainText('1 à réparer');
});

test('a question the brain cannot answer leads to the ones it can', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.getByLabel("Votre question à l'assistant").fill('bonjour');
	await page.keyboard.press('Enter');

	const reponse = page.getByTestId('reponse');
	await expect(reponse).toContainText('Je ne sais pas');
	await reponse.getByRole('button', { name: /Fréquence de renouvellement des mots de passe/ }).click();
	await expect(page.getByTestId('reponse')).toContainText('90 jours');
});

test('a node can be renamed and a proposed link validated', async ({ page }) => {
	await page.goto('/');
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
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	const faits = page.getByRole('region', { name: 'Faits du cerveau' });
	await expect(faits.getByRole('button').first()).toContainText('se contredit');
	await faits.getByRole('button', { name: /Plafond repas en déplacement/ }).focus();
	await page.keyboard.press('Enter');
	// The button that was pressed is gone with the list: focus stays in the panel, one Tab from the next step.
	await expect(page.locator('#panneau')).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.locator('#panneau :focus')).toBeVisible();

	// The sheet says how often an AI already gave each value, then lets a human decide.
	await expect(page.getByText('Déjà donnée 3 fois par une IA')).toBeVisible();
	await page.getByRole('button', { name: 'Trancher : 28 €' }).click();
	await expect(page.getByRole('heading', { name: 'Réparer · 0 / 5' })).toBeVisible();

	// A wrong click is not final: until a repair is approved, the choice can be taken back.
	await page.getByRole('button', { name: 'Revenir sur ce choix' }).click();
	await expect(page.getByTestId('compteurs')).toContainText('2 en conflit');
	await page.getByRole('button', { name: 'Trancher : 28 €' }).click();

	await page.getByRole('button', { name: 'Fermer' }).click();
	await expect(faits.getByRole('button', { name: /Plafond repas en déplacement/ })).toContainText('à réparer');

	// A reload keeps what was decided.
	await page.reload();
	await expect(page.getByTestId('compteurs')).toContainText('1 à réparer');
	await expect(faits.getByRole('button', { name: /Plafond repas en déplacement/ })).toContainText('à réparer');
});

test('the guide alone leads a newcomer from the first contradiction to the answer', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	const guide = page.getByRole('region', { name: 'Prochaine étape' });
	await guide.getByRole('button', { name: 'Voir le premier' }).click();
	await guide.getByRole('button', { name: "Demander à l'assistant" }).click();
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');

	await page.getByRole('button', { name: 'Trancher : 28 €' }).click();
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await guide.getByRole('button', { name: 'Reposer la question' }).click();
	await expect(page.getByTestId('reponse')).toContainText('28 €');
	await expect(guide).toContainText('Un fait se contredit');

	// Wiping everything takes two clicks: the first one changes nothing.
	const compteurs = page.getByTestId('compteurs');
	await page.getByRole('button', { name: 'Remettre à zéro' }).click();
	await expect(compteurs).toContainText('1 en conflit');
	await page.getByRole('button', { name: 'Confirmer : tout effacer' }).click();
	await expect(compteurs).toContainText('2 en conflit');
});

test('the Connect an AI screen gives a call that works', async ({ page }) => {
	await page.goto('/connecter');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('pre').first()).toContainText('/api/v1/vues/tout/rechercher?q=');

	await page.getByRole('button', { name: 'Essayer ici' }).click();
	await expect(page.getByLabel('Réponse')).toContainText('"refus": "conflit"');

	await page.getByRole('button', { name: 'Lister ses outils' }).click();
	await expect(page.getByLabel('Outils MCP')).toContainText('lire_fait');

	await page.getByRole('button', { name: /Frais professionnels/ }).click();
	await expect(page.locator('pre').first()).toContainText('/api/v1/vues/frais/rechercher?q=');
	await expect(page.getByLabel('Adresse MCP')).toContainText('/api/v1/vues/frais/mcp');
});
