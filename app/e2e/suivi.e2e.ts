import { expect, test } from '@playwright/test';

// What the assistant's use brings back to humans: who must decide, an answer someone flagged, a question no page answers.
test('a refusal names who must decide, a flagged answer waits for a human, a miss is kept as a gap', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	const demander = async (question: string) => {
		await page.getByLabel('Votre question').fill(question);
		await page.getByRole('button', { name: 'Demander', exact: true }).click();
	};
	const reponse = page.getByTestId('reponse');
	const responsable = page.getByTestId('responsable');

	// Two teams own the two pages that disagree: the refusal and the sheet both say so.
	await demander("Longueur minimale d'un mot de passe ?");
	await expect(reponse).toContainText('À choisir par : Équipe Sécurité et Équipe Informatique.');
	await expect(responsable).toContainText('Équipe Sécurité et Équipe Informatique, ensemble');
	await responsable.getByRole('button', { name: 'Passer au responsable' }).click();
	await expect(responsable).toContainText('Transmis');
	await page.locator('#envois summary').click();
	await expect(page.getByRole('heading', { name: 'Aux équipes qui doivent choisir · 1' })).toBeVisible();

	// An agreed fact is answered without any model; someone flags the answer, a human confirms it.
	await demander("Délai de dépôt d'une note de frais ?");
	await expect(reponse).toContainText('30 jours');
	await expect(reponse).toContainText('sans modèle · 0 token');
	await reponse.getByRole('button', { name: 'Signaler cette réponse' }).click();
	await expect(reponse).toContainText('Réponse signalée, à vérifier par : Équipe Finance.');
	await expect(responsable).toContainText('À vérifier par : Équipe Finance');
	await responsable.getByRole('button', { name: 'Confirmer 30 jours' }).click();
	await expect(responsable).toBeHidden();
	await expect(page.locator('#fiche')).toContainText('choisie par vous le ');

	// A question nothing answers is kept: it is what the documentation lacks.
	await demander('Quelle heure est-il ?');
	await expect(reponse).toContainText('Question notée');
	await expect(page.getByRole('heading', { name: 'Questions sans réponse · 1' })).toBeVisible();
	await expect(page.getByTestId('usage')).toContainText('3 questions, dont 3 sans appeler de modèle · 0 token');
	await page.getByRole('button', { name: /Retirer la question/ }).click();
	await expect(page.getByRole('heading', { name: 'Questions sans réponse · 1' })).toBeHidden();

	expect(errors).toEqual([]);
});

test('an outside AI is told who must decide, and the connection page shows what an agent receives', async ({ page, request }) => {
	const api = await (await request.get('/api/v1/vues/tout/rechercher?q=Plafond%20repas')).json();
	expect(api).toMatchObject({ reponse: { refus: 'conflit' }, responsables: ['Équipe Finance'] });

	await page.goto('/fr/connecter');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'Interroger comme un agent' }).click();
	const recu = page.getByLabel("Ce que l'agent reçoit");
	await expect(recu).toContainText('pas de réponse');
	await expect(recu).toContainText('À choisir par : Équipe Finance.');
	await expect(page.getByLabel('Commande Claude Code')).toContainText('claude mcp add --transport http brain-scan');
	await expect(page.getByLabel('Configuration MCP')).toContainText('"type": "http"');
});
