import { expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { evaluerQualite, synthese, type LigneQualite } from './qualite.ts';

it('every adversarial case gets the expected verdict from the real validators, on several facts', () => {
	const lignes = evaluerQualite(donnees);
	expect(lignes.filter((l) => !l.conforme)).toEqual([]);
	expect(new Set(lignes.map((l) => l.fait)).size).toBeGreaterThanOrEqual(2);
	expect(new Set(lignes.map((l) => l.but))).toEqual(new Set(['rapport', 'patch', 'correction']));
	expect(lignes.every((l) => l.origine === 'injecte')).toBe(true);
	expect(lignes.filter((l) => l.obtenu === 'rejete').every((l) => l.raisons.length > 0)).toBe(true);
});

it('works on a corpus other than the demo company and keeps live rows labelled', () => {
	const corpus = {
		faits: [{ id: 'F-x', sujet: 'Délai de revue', unite: 'jours', verite: null, tranche_par: null, enonces: [
			{ section: 'S-a', valeur: '5', citation: 'revue sous 5 jours ouvrés' }, { section: 'S-b', valeur: '7', citation: 'revue sous 7 jours ouvrés' }
		] }],
		sections: [
			{ id: 'S-a', page: 'Guide', titre: 'Revue', url: '', commit: 'a1', texte: 'Toute demande passe en revue sous 5 jours ouvrés.' },
			{ id: 'S-b', page: 'Wiki', titre: 'Revue', url: '', commit: 'b1', texte: 'Délai : revue sous 7 jours ouvrés, sauf urgence.' }
		]
	};
	const live: LigneQualite = { but: 'rapport', fait: 'F-x', cas: 'Sortie du modèle', origine: 'live', attendu: 'accepte', obtenu: 'rejete', raisons: ['x'], conforme: false };
	const lignes = evaluerQualite(corpus, { live: [live] });
	expect(lignes.filter((l) => l.origine === 'injecte' && !l.conforme)).toEqual([]);
	expect(synthese(lignes).parOrigine.live).toBe(1);
});

it('says so when there is nothing to evaluate', () => {
	expect(() => evaluerQualite({ faits: [], sections: [] })).toThrow();
});
