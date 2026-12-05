import { expect, test } from '@playwright/test';
import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import brut from '../../moteur/data/brain.json' with { type: 'json' };

const donnees = brut as DonneesCerveau;

test('every quote the brain relies on is highlighted on its source page', async ({ page }) => {
	for (const fait of donnees.faits) {
		for (const e of fait.enonces) {
			const section = donnees.sections.find((s) => s.id === e.section)!;
			await page.goto(section.url);
			await expect(page.locator(`section#${section.url.split('#')[1]} mark`).filter({ hasText: e.citation })).toBeVisible();
		}
	}
});

test('a source link from the fact sheet opens the page on the cited passage', async ({ page, context }) => {
	await page.goto('/scan');
	await page.getByRole('region', { name: 'Faits du cerveau' }).getByRole('button', { name: /Nuit d'hôtel à Paris/ }).click();
	const [onglet] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name: /Guide voyages/ }).first().click()]);
	await expect(onglet).toHaveURL(/\/nordia\/guide-voyages#hotels$/);
	await expect(onglet.locator('section#hotels mark')).toHaveText('130 € la nuit');
});
