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
