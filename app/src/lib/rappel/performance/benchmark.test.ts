import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '@brainscan/moteur/rappel/index.ts';
import { executerBenchmark } from './benchmark.ts';

const construit = BIBLIOTHEQUE[0].construire();
const demande = {
	scenario: construit,
	taille: 20,
	essais: 3,
	graine: construit.parametres.graine,
	melange: construit.parametres.melange
};

describe('benchmark Rappel', () => {
	it('rejoue le même jeu avec la même graine et mesure les trois phases', async () => {
		const progres: number[] = [];
		const premier = await executerBenchmark(demande, () => false, (fait) => progres.push(fait));
		const second = await executerBenchmark(demande, () => false, () => {});

		expect(progres).toEqual([1, 2, 3]);
		expect(premier.runs.generation).toHaveLength(3);
		expect(premier.runs.index).toHaveLength(3);
		expect(premier.runs.impact).toHaveLength(3);
		expect(premier.runs.total[0]).toBeCloseTo(
			premier.runs.generation[0] + premier.runs.index[0] + premier.runs.impact[0]
		);
		expect([premier.affectes, premier.uniques]).toEqual([second.affectes, second.uniques]);
		expect(premier.arrete).toBe(false);
	});

	it('s’arrête entre les exécutions et conserve seulement les mesures complètes', async () => {
		let arret = false;
		const resultat = await executerBenchmark(demande, () => arret, () => { arret = true; });

		expect(resultat.arrete).toBe(true);
		expect(resultat.runs.total).toHaveLength(1);
		expect(resultat.runs.generation).toHaveLength(1);
	});

	it('ne marque pas la mesure arrêtée si toutes les exécutions sont déjà complètes', async () => {
		let arret = false;
		const resultat = await executerBenchmark({ ...demande, essais: 1 }, () => arret, () => { arret = true; });

		expect(resultat.arrete).toBe(false);
		expect(resultat.runs.total).toHaveLength(1);
	});

	it('rejette une taille hors limite', async () => {
		await expect(executerBenchmark({ ...demande, taille: 0 }, () => false, () => {}))
			.rejects.toThrow('Taille de benchmark invalide');
	});
});
