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

test('a source link from the fact sheet points at the cited passage', async ({ page }) => {
	await page.goto('/fr/scan');
	await page.waitForLoadState('networkidle');
	await page.getByRole('region', { name: 'Faits du cerveau' }).getByRole('button', { name: /Nuit d'hôtel à Paris/ }).click();
	const lien = page.getByRole('complementary').getByRole('link', { name: /Guide voyages/ }).first();
	await expect(lien).toHaveAttribute('href', '/fr/nordia/guide-voyages#hotels');
	// The link opens a new tab; following its address in this one checks the same thing without a popup.
	await page.goto((await lien.getAttribute('href'))!);
	await expect(page.locator('section#hotels mark')).toHaveText('130 € la nuit');
});
