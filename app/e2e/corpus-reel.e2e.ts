import { expect, test } from '@playwright/test';
import brut from '../../moteur/data/brain.json' with { type: 'json' };
import gitlab from '../../moteur/data/gitlab.json' with { type: 'json' };
import vca from '../../moteur/data/vca.json' with { type: 'json' };

// A to Z on a real, messy corpus: the GitLab handbook. See the contradiction, ask, choose, repair, ask again.
test('the real GitLab handbook: from its contradiction to a sourced answer', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/fr/scan?corpus=gitlab');
	await page.waitForLoadState('networkidle');

	const compteurs = page.getByTestId('compteurs');
	await expect(compteurs).toContainText('1 en conflit');
	await expect(compteurs).toContainText('10 accordés');
	await expect(page.getByText(/Données réelles : Handbook GitLab/)).toBeVisible();

	const question = page.getByLabel('Votre question');
	await question.fill("Quel est le plafond d'un repas d'équipe ?");
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');
	// The answer names the fact it found, so a vague question shows what was understood.
	await expect(page.getByTestId('reponse')).toContainText("Plafond par personne d'un repas d'équipe");

	// The refusal opens the fact: both pages side by side, each linked to its exact lines in the handbook.
	await expect(page.locator('a[href*="corp-credit-cards.md#L"]').first()).toBeVisible();
	// Each value says when its page last changed: a reason to choose.
	await expect(page.locator('#fiche')).toContainText('Dernière modification : 03/12/2026');
	await expect(page.locator('#fiche')).toContainText('Dernière modification : 02/12/2026');
	await page.getByRole('button', { name: 'Choisir 80 USD' }).click();
	await page.getByLabel('Motif (facultatif)').fill('La politique de frais fait foi');
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await expect(compteurs).toContainText('1 à réparer');
	await expect(page.getByTestId('bilan-rappel')).toHaveText('1 page à corriger · 0 personne à prévenir');

	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(compteurs).toContainText('11 accordés');
	// The corrected page goes back to the company's wiki in one click.
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByRole('button', { name: 'Copier le texte corrigé' }).click();
	await expect(page.getByRole('button', { name: 'Texte copié' })).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/should not exceed \$80 per person/);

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
	await page.goto(`/fr/scan?${new URLSearchParams({ corpus: 'gitlab', incident: incidents[0] })}`);
	await expect(page.getByTestId('bilan-rappel')).toBeVisible();
	expect(await ids()).toEqual(incidents);
	expect(errors).toEqual([]);
});

// The hackathon's own rules, FAQ and kickoff slides: the tour plays on them, with simulated answers to recall, said so on screen.
test("the hackathon's own documents: the tour goes from the contradiction to the sourced answer", async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/fr/scan?corpus=vca&demo');
	await page.waitForLoadState('networkidle');
	const demo = page.getByRole('region', { name: 'Mode démo' });
	const compteurs = page.getByTestId('compteurs');

	await expect(compteurs).toContainText('3 en conflit');
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText('2 / 6');
	await expect(page.getByTestId('reponse')).toContainText('Je ne réponds pas');
	// The refusal names who decides: the organisers publish all four documents.
	await expect(page.getByTestId('reponse')).toContainText('À choisir par : Organisation');
	// No AI ever answered these teams: on real documents the count says it is simulated, even outside the tour.
	await expect(page.locator('#fiche')).toContainText('Déjà donnée 3 fois par une IA (simulation)');
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText("page d'équipe");
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText("Le code vérifie que l'ancienne valeur n'y est plus");
	// The answers to recall are simulated on these real documents, and the caption says it.
	await page.keyboard.press('ArrowRight');
	await expect(demo).toContainText('3 personnes avaient reçu par mail');
	await expect(demo).toContainText('réponses simulées');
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
	const reponse = await page.goto('/fr/scan?corpus=toString');
	expect(reponse?.status()).toBe(404);
});

test('pasting documents: the page opens, and without a model it says so instead of pretending', async ({ page, request }) => {
	await page.goto('/fr/coller');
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
	await page.getByRole('button', { name: 'Cas réel : Air Canada' }).click();
	await expect(page.getByLabel('Vos documents')).toHaveValue(/within 90 days[\s\S]*does not apply to requests/);
	const reponse = await request.post('/api/scan', { data: { texte: '# A\nPlafond : 25 €.' } });
	expect(reponse.status()).toBe(503);
	expect((await request.post('/api/scan', { data: { texte: '' } })).status()).toBe(400);
	expect((await request.post('/api/scan', { data: { texte: 'x'.repeat(20_001) } })).status()).toBe(400);
});

// A one-page PDF, built here so the test needs no binary file. No text gives a PDF like a scan: images only.
function pdf(texte: string) {
	const flux = texte ? `BT /F1 12 Tf 10 50 Td (${texte}) Tj ET` : '';
	const objets = [
		'<< /Type /Catalog /Pages 2 0 R >>',
		'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
		'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 100] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
		`<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`,
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
	];
	let corps = '%PDF-1.4\n';
	const positions = objets.map((o, i) => {
		const position = corps.length;
		corps += `${i + 1} 0 obj\n${o}\nendobj\n`;
		return position;
	});
	const xref = corps.length;
	corps += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${positions.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
	corps += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
	return Buffer.from(corps, 'latin1');
}

test('a dropped PDF becomes a page with its text; a PDF without text is refused out loud', async ({ page }) => {
	await page.goto('/fr/coller');
	// The file input only reads a PDF once hydrated: a file set on the server-rendered page is lost.
	await page.waitForLoadState('networkidle');
	const fichiers = page.getByLabel(/déposez vos fichiers/);
	await fichiers.setInputFiles({ name: 'politique.pdf', mimeType: 'application/pdf', buffer: pdf('Plafond repas : 40 euros.') });
	await expect(page.getByLabel('Vos documents')).toHaveValue('# politique\nPlafond repas : 40 euros.');
	await fichiers.setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: pdf('') });
	await expect(page.getByRole('alert').filter({ hasText: 'scan.pdf ne contient pas de texte' })).toBeVisible();
	await expect(page.getByLabel('Vos documents')).toHaveValue('# politique\nPlafond repas : 40 euros.');
});

test('a dropped file dates its page: the fact shows when each file last changed', async ({ page }) => {
	// A scan needs a model: the demo brain stands in for its answer. Its two telework pages are the two files dropped.
	await page.route('**/api/scan', (route) => route.fulfill({ json: brut }));
	await page.goto('/fr/coller');
	await page.waitForLoadState('networkidle');
	await page.getByLabel(/déposez vos fichiers/).setInputFiles([
		{ name: 'Accord télétravail.md', mimeType: 'text/markdown', buffer: Buffer.from('3 jours par semaine.') },
		{ name: 'livret.txt', mimeType: 'text/plain', buffer: Buffer.from("# Livret d'accueil\n2 jours par semaine.") }
	]);
	await expect(page.getByLabel('Vos documents')).toHaveValue(/# Accord télétravail/);
	// Without a model the page shows no Scan button; the form itself still scans.
	await page.locator('form').evaluate((f: HTMLFormElement) => f.requestSubmit());
	await page.getByLabel('Votre question').fill('Nombre de jours de télétravail par semaine ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	const aujourdhui = await page.evaluate(() => new Date().toLocaleDateString('fr-FR'));
	await expect(page.locator('#fiche')).toContainText(`Dernière modification : ${aujourdhui}`);
	// A page that came from no file stays undated.
	await page.getByLabel('Votre question').fill('Plafond de remboursement d\'un repas en déplacement ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	await expect(page.locator('#fiche')).toContainText('Plafond de remboursement');
	await expect(page.locator('#fiche')).not.toContainText('Dernière modification');
});

test('an article named by its number is found without a model, its other facts one tap away', async ({ page }) => {
	await page.goto('/fr/scan?corpus=vca');
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Votre question').fill('c quoi le règlement 7.1 ?');
	await page.getByRole('button', { name: 'Demander', exact: true }).click();
	const reponse = page.getByTestId('reponse');
	await expect(reponse).toContainText('Cet article énonce aussi');
	await reponse.getByRole('button', { name: /2e prix/ }).click();
	await expect(reponse).toContainText('1 500');
});

test('a scan survives a reload of its tab, and starting over forgets it', async ({ page }) => {
	await page.goto('/fr/coller');
	// A scan needs a model; the demo brain stands in for one already scanned and kept by the tab.
	await page.evaluate((brain) => sessionStorage.setItem('brainscan-colle', brain), JSON.stringify(brut));
	await page.reload();
	await expect(page.getByTestId('compteurs')).toBeVisible();
	await page.getByRole('button', { name: 'Recommencer' }).click();
	await expect(page.getByRole('heading', { name: 'Collez vos documents.' })).toBeVisible();
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Collez vos documents.' })).toBeVisible();
});

test("the hackathon's brain answers outside AIs too: the pitch's addresses work, sources stay real links", async ({ page, request }) => {
	const api = await (await request.get('/api/v1/vues/jury/rechercher?corpus=vca&q=qui%20passe%20au%20tour%20suivant%20après%20un%20duel')).json();
	expect(api).toMatchObject({ vue: 'jury', reponse: { refus: 'conflit' }, responsables: ['Organisation'] });
	expect((await request.get('/api/v1/vues/jury/rechercher?corpus=inconnu&q=duel')).status()).toBe(404);
	const mcp = await request.post('/mcp/jury?corpus=vca', {
		headers: { accept: 'application/json, text/event-stream' },
		data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'rechercher', arguments: { question: 'qui passe après un duel ?' } } }
	});
	const texte: string = (await mcp.json()).result.content[0].text;
	expect(texte).toContain('https://vca.euratechnologies.com/');
	expect(texte).not.toMatch(/https?:\/\/[^\s]*https:/);
	await page.goto('/fr/connecter?corpus=vca');
	// The page's styles now come with its HTML: it is drawn before its scripts have taken over the buttons.
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('button', { name: /Jury et battles/ })).toBeVisible();
	await page.getByRole('button', { name: /Jury et battles/ }).click();
	await page.getByRole('button', { name: 'Essayer ici' }).click();
	await expect(page.getByLabel('Réponse')).toContainText('"vue": "jury"');
	await expect(page.getByRole('link', { name: 'Retour au cerveau' })).toHaveAttribute('href', '/fr/scan?corpus=vca');
});

test("every published brain, as the browser sends it, passes the agent's checks", async ({ request }) => {
	for (const [corpus, { noeuds, liens, faits }] of Object.entries({ nordia: brut, gitlab, vca })) {
		const reponse = await request.post('/api/assistant/agent', { data: { consigne: 'Quels conflits trancher en premier ?', etat: { noeuds, liens, faits }, corpus } });
		// No model in the tests: a state that passes the checks reaches the model's door, which says it is not plugged in.
		expect(reponse.status(), `${corpus} : ${await reponse.text()}`).toBe(503);
	}
});

test('the pitch opens the paste page on the real Air Canada case', async ({ page }) => {
	await page.goto('/fr/coller?cas=air-canada');
	await expect(page.getByLabel('Vos documents')).toHaveValue(/within 90 days[\s\S]*does not apply to requests/);
});

test('pasted pages travel with each AI request, checked first', async ({ request }) => {
	const colle = { sections: [{ id: 'S-a', page: 'A', titre: 'A', url: '#', commit: 'collé', texte: 'Plafond : 25 €.' }], faits: [] };
	expect((await request.post('/api/assistant/router', { data: { question: 'plafond ?', colle: { sections: 'oops' } } })).status()).toBe(400);
	// Well formed, it goes as far as the model, absent from the test server.
	expect((await request.post('/api/assistant/router', { data: { question: 'plafond ?', colle } })).status()).toBe(503);
});
