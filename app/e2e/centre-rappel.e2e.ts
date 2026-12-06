import { expect, test } from '@playwright/test';

test('le centre répare et clôt le même incident que Brain Scan', async ({ page }) => {
	const erreurs: string[] = [];
	page.on('pageerror', (e) => erreurs.push(e.message));
	page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
	await page.goto('/fr/scan?corpus=nordia');
	await page.getByRole('group', { name: /Cerveau/ }).getByRole('button', { name: /Plafond repas en déplacement/ }).click();
	await page.getByRole('button', { name: 'Choisir 28 €' }).click();
	await page.getByRole('button', { name: 'Valider le choix' }).click();
	await page.getByRole('link', { name: 'Ouvrir l’incident dans Rappel' }).click();
	await expect(page).toHaveURL(/\/scan\/rappel\/incidents\?corpus=nordia&incident=/);
	await expect(page.getByTestId('contexte-genre')).toHaveText('Données de la session');
	await expect(page.getByTestId('contexte-incident')).toContainText('décision v1');
	await expect(page.getByRole('main').getByText('28 €', { exact: true }).first()).toBeVisible();
	await expect(page.getByRole('region', { name: 'Rapport d’incident', exact: true }).first()).toBeVisible();

	await page.getByRole('link', { name: 'Voir l’impact' }).click();
	await expect(page.getByRole('heading', { name: 'Analyse d’impact', exact: true })).toBeVisible();
	await expect(page.getByText('D’où vient l’erreur, et jusqu’où elle est allée')).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
	await page.goBack();

	await page.getByRole('link', { name: 'Voir les reçus classés' }).click();
	await expect(page.getByRole('heading', { name: 'Explorateur de reçus', level: 1 })).toBeVisible();
	await page.goBack();

	await page.getByRole('button', { name: 'Tout approuver' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Confirmer', exact: true }).click();
	await page.getByRole('button', { name: 'Simuler les envois' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Confirmer', exact: true }).click();
	await page.getByRole('button', { name: 'Vérifier l’assistant' }).click();
	await expect(page.getByRole('list', { name: 'Résultats de vérification' })).toContainText('Réussi');
	await page.getByRole('button', { name: 'Clore le rappel' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Confirmer', exact: true }).click();
	await expect(page.getByText('Clos · v1', { exact: true })).toBeVisible();

	const menu = page.getByRole('button', { name: 'Menu' });
	if (await menu.isVisible()) await menu.click();
	await page.getByRole('link', { name: 'Retour au Brain Scan' }).click();
	await expect(page.getByTestId('compteurs')).toContainText('0 à réparer');
	expect(erreurs).toEqual([]);
});
