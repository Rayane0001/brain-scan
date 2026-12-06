import { expect, test } from '@playwright/test';

// Editing the graph: add a node, validate a proposed link, survive a reload, go back in the history and forward again.
test('a node added by hand gets proposed links, survives a reload, and the history goes back and forth', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');

	const ajouter = page.getByRole('region', { name: 'Ajouter au cerveau' });
	await ajouter.locator('summary').click();
	await ajouter.getByLabel('Type').selectOption({ label: 'Outil' });
	await ajouter.getByLabel('Nom').fill('Coffre de mots de passe');
	await ajouter.getByRole('button', { name: 'Ajouter' }).click();

	await expect(page.getByRole('heading', { name: 'Coffre de mots de passe' })).toBeVisible();
	await expect(page.getByText(/mots en commun : .*passe/).first()).toBeVisible();
	await page.getByRole('button', { name: 'Valider' }).first().click();

	await page.reload();
	await page.waitForLoadState('networkidle');
	const historique = page.getByRole('region', { name: /Historique/ });
	await expect(page.getByText('Travail précédent restauré.')).toBeVisible();
	await expect(historique).toContainText('Coffre de mots de passe');
	await expect(historique).toContainText('Ajouté');

	await expect(historique).toContainText('Lien validé');
	await historique.locator('summary').click();

	// The validation touched the node: the addition no longer undoes alone, but the brain can go back to before it.
	const coffre = page.getByRole('group', { name: "Cerveau de l'entreprise" }).getByRole('button', { name: /^Coffre de mots de passe/ });
	await expect(historique.getByRole('button', { name: /^Annuler D-1$/ })).toHaveCount(0);
	await historique.getByRole('button', { name: 'Revenir avant D-1' }).click();
	await expect(historique).toContainText('Retour avant D-1');
	await expect(coffre).toHaveCount(0);
	// Going back is one more entry, and it undoes too.
	await historique.getByRole('button', { name: 'Annuler D-3' }).click();
	await expect(coffre).toHaveCount(1);
	expect(errors).toEqual([]);
});

test('the right-click menu isolates a node with its neighbours and deletes a hand-made one; search jumps to a node', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	const cerveau = page.getByRole('group', { name: "Cerveau de l'entreprise" });

	await cerveau.getByRole('button', { name: /^Équipe Finance/ }).click({ button: 'right' });
	await page.getByRole('menuitem', { name: 'Isoler avec ses voisins' }).click();
	await expect(page.getByText('Voisins de « Équipe Finance »')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByText('Voisins de « Équipe Finance »')).toHaveCount(0);

	await cerveau.getByRole('button', { name: /^Équipe Finance/ }).click({ button: 'right' });
	await page.getByRole('menuitem', { name: 'Supprimer ce nœud' }).click();
	await expect(cerveau.getByRole('button', { name: /^Équipe Finance/ })).toHaveCount(0);
	await expect(page.getByRole('region', { name: /Historique/ })).toContainText('Supprimé');

	// Pages and facts come from the documents: their menu has no delete.
	await cerveau.getByRole('button', { name: /^Plafond repas en déplacement/ }).click({ button: 'right' });
	await expect(page.getByRole('menuitem', { name: 'Ouvrir la fiche' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Supprimer ce nœud' })).toHaveCount(0);
	await page.keyboard.press('Escape');

	await page.getByLabel('Chercher un nœud').fill('hotel');
	await page.getByLabel('Chercher un nœud').press('Enter');
	await expect(page.getByRole('heading', { name: /hôtel/i }).first()).toBeVisible();
	expect(errors).toEqual([]);
});

test('Escape closes the open sheet, but not while typing in a field', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	const fiche = page.locator('#fiche');
	await page.getByRole('region', { name: 'Faits du cerveau' }).getByRole('button', { name: /Plafond repas en déplacement/ }).click();
	await expect(fiche).toBeVisible();

	await page.getByLabel('Votre question').press('Escape');
	await expect(fiche).toBeVisible();

	await page.getByRole('button', { name: 'Choisir 28 €' }).focus();
	await page.keyboard.press('Escape');
	await expect(fiche).toBeHidden();
});

test('approved repairs are in the history: undone, then brought back with the choice', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	const historique = page.getByRole('region', { name: /Historique/ });

	await page.getByRole('button', { name: /Plafond repas en déplacement/ }).first().click();
	await page.getByRole('button', { name: 'Choisir 28 €' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await expect(page.getByRole('heading', { name: 'Réparer · 2 / 5' })).toBeVisible();
	await expect(historique).toContainText('Réparation approuvée');
	await expect(page.getByRole('button', { name: 'Envoyer les approuvées (simulé)' })).toBeVisible();

	await historique.locator('summary').click();
	await historique.getByRole('button', { name: 'Annuler D-2' }).click();
	await expect(historique).toContainText('Réparation retirée');
	await page.getByRole('button', { name: /Plafond repas en déplacement/ }).first().click();
	await expect(page.getByRole('heading', { name: 'Réparer · 0 / 5' })).toBeVisible();

	// Back before the choice, then forward again: the value and its repairs return together.
	await historique.getByRole('button', { name: 'Annuler D-3' }).click();
	await historique.getByRole('button', { name: 'Revenir avant D-1' }).click();
	await expect(page.getByTestId('compteurs')).toContainText('5 en conflit');
	await historique.getByRole('button', { name: 'Annuler D-5' }).click();
	await page.getByRole('button', { name: /Plafond repas en déplacement/ }).first().click();
	await expect(page.getByRole('heading', { name: 'Réparer · 2 / 5' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Envoyer les approuvées (simulé)' })).toBeVisible();
	expect(errors).toEqual([]);
});

test('the list has its own header and leaves the graph in sight; link mode says its two steps and can be cancelled', async ({ page, isMobile }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	const cerveau = page.locator('.cerveau .cerveau');
	await cerveau.getByRole('button', { name: 'Liste', exact: true }).click();
	await cerveau.getByRole('button', { name: 'Relier', exact: true }).click();
	const consigne = cerveau.locator('.consigne');
	await expect(consigne).toContainText('Cliquez un premier nœud');

	// The line that says what to do sits above the first row, never on it.
	const premier = cerveau.getByRole('button', { name: /^Plafond repas en déplacement/ });
	const [entete, rang] = [await consigne.boundingBox(), await premier.boundingBox()];
	expect(entete!.y + entete!.height).toBeLessThanOrEqual(rang!.y);
	// On a wide screen the 3D view moves aside instead of hiding behind the list.
	if (!isMobile) expect((await cerveau.locator('canvas').boundingBox())!.x).toBeGreaterThanOrEqual(entete!.x + entete!.width - 1);

	await premier.click();
	await expect(consigne).toContainText('Plafond repas en déplacement');
	await expect(consigne).toContainText('Cliquez le second');
	await consigne.getByRole('button', { name: 'Annuler' }).click();
	await expect(consigne).not.toContainText('Relier');
	await expect(cerveau.getByRole('button', { name: 'Relier', exact: true })).toHaveAttribute('aria-pressed', 'false');
	expect(errors).toEqual([]);
});

test('the panel is as wide as the visitor makes it, and stays so after a reload', async ({ page, isMobile }) => {
	test.skip(isMobile, 'On a phone the panel is a sheet under the brain: there is no side to drag.');
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	const panneau = page.locator('#panneau');
	const avant = (await panneau.boundingBox())!.width;
	const poignee = page.getByRole('separator', { name: /Largeur du panneau/ });
	await poignee.focus();
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await expect.poll(async () => (await panneau.boundingBox())!.width).toBe(avant + 64);
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect.poll(async () => (await panneau.boundingBox())!.width).toBe(avant + 64);
	await poignee.dblclick();
	await expect.poll(async () => (await panneau.boundingBox())!.width).toBe(avant);
});
