import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE, importerScenario } from '@brainscan/moteur/rappel/index.ts';
import { preparerExportScenario } from './echange.ts';
import { formulaireDepuisScenario } from './scenario.ts';

describe('Studio de scénarios', () => {
	it('expose six cas indépendants et ne réduit pas un scénario à plusieurs valeurs', () => {
		expect(BIBLIOTHEQUE).toHaveLength(6);
		const construits = BIBLIOTHEQUE.map((m) => m.construire());
		expect(new Set(construits.map((s) => s.donnees.faits[0].sujet)).size).toBe(6);
		const conflits = BIBLIOTHEQUE.find((m) => m.id === 'sources-conflictuelles')!.construire();
		expect(formulaireDepuisScenario(conflits)).toBeNull();
		expect(formulaireDepuisScenario(BIBLIOTHEQUE[0].construire())).toMatchObject({
			sujet: BIBLIOTHEQUE[0].construire().donnees.faits[0].sujet
		});
	});

	it('exports a valid versioned scenario and omits oversized receipt sets with an explicit notice', () => {
		const scenario = BIBLIOTHEQUE[0].construire();
		const resultat = preparerExportScenario({ ...scenario, recus: [] });
		const lu = importerScenario(resultat.texte);
		expect(resultat.recusInclus).toBe(false);
		expect(lu.ok).toBe(true);

		const volumineux = Array.from({ length: 10_000 }, (_, i) => ({
			id: `r-${i}`, question: 'x'.repeat(300), fait: 'f', valeur_donnee: '1', section: 's',
			destinataire: `d-${i}`, date: '2026-01-01', via: 'test', origine: 'synthetique' as const, commit: 'c'
		}));
		const exportComplet = preparerExportScenario({ ...scenario, recus: volumineux });
		expect(exportComplet.recusInclus).toBe(false);
		expect(exportComplet.avertissement).toMatch(/graine et les réglages/);
		expect(importerScenario(exportComplet.texte).ok).toBe(true);
	});
});
