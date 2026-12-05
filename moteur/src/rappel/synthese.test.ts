import { describe, expect, it } from 'vitest';
import type { DonneesCerveau } from '../types.ts';
import { analyserImpact, indexerRecus } from './index.ts';
import { categories, genererSynthese, VIA_SYNTHETIQUE, type Melange } from './synthese.ts';
import type { Resolution } from './types.ts';

const base: Pick<DonneesCerveau, 'faits' | 'sections'> = {
	faits: [{
		id: 'repas', sujet: 'Repas', unite: '€', verite: null, tranche_par: null,
		enonces: [{ section: 'regle', valeur: '28', citation: '28 €' }, { section: 'guide', valeur: '20', citation: '20 €' }]
	}],
	sections: [
		{ id: 'regle', page: 'Règle', titre: 'Repas', commit: 'b', url: '', texte: '28 €' },
		{ id: 'guide', page: 'Guide', titre: 'Frais', commit: 'a', url: '', texte: '20 €' }
	]
};
const changement: Resolution = {
	fait: 'repas', valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'changement',
	effetLe: '2026-09-01', valeurPrecedente: '20', exceptions: [], version: 1
};
const egal = Object.fromEntries(categories.map((c) => [c, 1])) as Melange;
const seul = (c: keyof Melange): Melange => ({ ...Object.fromEntries(categories.map((k) => [k, 0])), [c]: 1 }) as Melange;

describe('genererSynthese', () => {
	it('produit exactement la même sortie pour la même graine, et une autre pour une autre graine', () => {
		const a = genererSynthese(base, changement, { graine: 42, taille: 500, melange: egal });
		expect(genererSynthese(base, changement, { graine: 42, taille: 500, melange: egal })).toEqual(a);
		expect(genererSynthese(base, changement, { graine: 43, taille: 500, melange: egal }).recus).not.toEqual(a.recus);
		expect(a.recus).toHaveLength(500);
	});

	it('respecte le mélange et étiquette tout reçu comme synthétique', () => {
		const { recus, categories: cats } = genererSynthese(base, changement, { graine: 7, taille: 2000, melange: egal });
		for (const c of categories) expect(cats.filter((x) => x === c).length).toBeGreaterThan(150);
		expect(recus.every((r) => r.origine === 'synthetique' && r.via === VIA_SYNTHETIQUE)).toBe(true);
		const seulementCorrects = genererSynthese(base, changement, { graine: 7, taille: 50, melange: seul('correct') });
		expect(new Set(seulementCorrects.categories)).toEqual(new Set(['correct']));
	});

	it('donne au moteur réel des reçus que chaque catégorie classe comme prévu', () => {
		const attendus: [keyof Melange, string][] = [
			['correct', 'juste'], ['incorrect', 'errone'], ['historique', 'perime'], ['sansDate', 'incertain']
		];
		for (const [categorie, classement] of attendus) {
			const s = genererSynthese(base, changement, { graine: 1, taille: 20, melange: seul(categorie) });
			const impact = analyserImpact(s.donnees, changement, indexerRecus(s.recus), new Set());
			expect(new Set(impact.recus.map((r) => r.classement)), categorie).toEqual(new Set([classement]));
		}
		const repetes = genererSynthese(base, changement, { graine: 1, taille: 20, melange: { ...seul('repete'), correct: 1 } });
		expect(indexerRecus(repetes.recus).doublons).toBe(repetes.categories.filter((c) => c === 'repete').length);
		const horsSujet = genererSynthese(base, changement, { graine: 1, taille: 20, melange: seul('sansRapport') });
		expect(indexerRecus(horsSujet.recus).parFait.get('repas')).toBeUndefined();
	});

	it('refuse un mélange impossible au lieu de l’ignorer', () => {
		const sansHistoire = { ...changement, effetLe: null };
		expect(() => genererSynthese(base, sansHistoire, { graine: 1, taille: 10, melange: seul('historique') })).toThrow();
		expect(() => genererSynthese(base, changement, { graine: 1, taille: 10, melange: { ...egal, correct: -1 } })).toThrow();
		expect(() => genererSynthese(base, { ...changement, fait: 'x' }, { graine: 1, taille: 1, melange: egal })).toThrow();
	});
});
