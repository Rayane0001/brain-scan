import { expect, test } from '@playwright/test';

// Editing the graph: add a node, validate a proposed link, survive a reload, undo.
test('a node added by hand gets proposed links, survives a reload and can be undone', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/scan');
	await page.waitForLoadState('networkidle');

	const ajouter = page.getByRole('region', { name: 'Ajouter au cerveau' });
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

	await historique.getByRole('button', { name: 'Annuler D-1' }).click();
	await expect(historique).toContainText('Supprimé');
	await expect(historique.getByRole('button', { name: /^Annuler D-1$/ })).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('the right-click menu isolates a node with its neighbours and deletes a hand-made one; search jumps to a node', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/scan');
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
