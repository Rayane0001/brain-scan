import { expect, it } from 'vitest';
import type { DonneesCerveau, Fait } from '../types.ts';
import { analyserImpact, indexerRecus } from './index.ts';
import type { RecuTrace, Resolution } from './types.ts';

const fait: Fait = {
	id: 'repas', sujet: 'Repas', unite: '€', verite: null, tranche_par: null,
	enonces: [
		{ section: 'guide', valeur: '20', citation: '20 €' },
		{ section: 'regle', valeur: '28', citation: '28 €' }
	]
};
const autre = { ...fait, id: 'taxi', enonces: [{ section: 'guide', valeur: '50', citation: '50 €' }] };
const donnees: Pick<DonneesCerveau, 'faits' | 'sections'> = {
	faits: [fait, autre],
	sections: [
		{ id: 'guide', page: 'Guide', titre: 'Remboursements', commit: 'a', url: '', texte: '20 € et 50 €' },
		{ id: 'regle', page: 'Règle', titre: 'Repas', commit: 'b', url: '', texte: '28 €' }
	]
};
const resolution: Resolution = {
	fait: fait.id, valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'correction',
	effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
};
const recu: RecuTrace = {
	id: 'a', fait: fait.id, valeur_donnee: '20', date: '2026-12-04', question: 'Repas ?',
	section: 'guide', origine: 'importe', commit: null, via: 'assistant', destinataire: 'visiteur'
};

it('isole les faits même lorsqu’une section en énonce plusieurs', () => {
	const index = indexerRecus([recu, { ...recu, id: 'b', fait: autre.id, valeur_donnee: '50' }]);
	const repas = analyserImpact(donnees, resolution, index, new Set());
	const taxi = analyserImpact(donnees, { ...resolution, fait: autre.id, valeur: '50' }, index, new Set());
	expect(repas.pages).toEqual([{ fait: fait.id, section: 'guide', page: 'Guide', valeur: '20', citation: '20 €' }]);
	expect(repas.recus.map((r) => r.classement)).toEqual(['errone']);
	expect(taxi.pages).toEqual([]);
	expect(taxi.recus.map((r) => r.classement)).toEqual(['juste']);
});

it('compte les doublons et les reçus distincts, avec un destinataire unique et un résultat stable', () => {
	const index = indexerRecus([recu, { ...recu, id: 'b' }, { ...recu, id: 'c', via: 'autre assistant' }]);
	const impact = analyserImpact(donnees, resolution, index, new Set());
	expect(impact.compteurs).toMatchObject({ errone: 2, doublons: 1 });
	expect(impact.destinataires).toEqual(['visiteur']);
	expect(analyserImpact(donnees, resolution, index, new Set())).toEqual(impact);
	expect(analyserImpact(donnees, resolution, index, new Set(['a', 'c'])).compteurs.deja_corrige).toBe(2);
});

it('une réponse juste plus tardive remplace une erreur pour le même destinataire', () => {
	const juste = { ...recu, id: 'b', section: 'regle', date: '2026-12-06', valeur_donnee: '28' };
	const index = indexerRecus([juste, recu, { ...recu, id: 'c', destinataire: 'autre' }]);
	const impact = analyserImpact(donnees, { ...resolution, version: 2 }, index, new Set());
	expect(impact.recus.map((r) => r.classement)).toEqual(['juste', 'deja_corrige', 'errone']);
	expect(impact.destinataires).toEqual(['autre']);
});

it('distingue une ancienne bonne réponse d’une erreur qui exige un rappel', () => {
	const index = indexerRecus([recu, { ...recu, id: 'b', date: '2026-12-05' }, { ...recu, id: 'c', date: '' }]);
	const impact = analyserImpact(donnees, {
		...resolution, nature: 'changement', effetLe: '2026-12-05', valeurPrecedente: '20'
	}, index, new Set());
	expect(impact.recus.map((r) => r.classement)).toEqual(['perime', 'errone', 'incertain']);
});

it('signale les références manquantes et accepte un historique vide', () => {
	const sansGuide = { ...donnees, sections: donnees.sections.slice(1) };
	const impact = analyserImpact(sansGuide, resolution, indexerRecus([recu]), new Set());
	expect(impact.pages[0].page).toMatch(/Section inconnue/);
	expect(impact.compteurs.invalide).toBe(1);
	expect(impact.destinataires).toEqual([]);
	expect(analyserImpact(donnees, resolution, indexerRecus([]), new Set()).recus).toEqual([]);
	expect(analyserImpact({ ...donnees, faits: [] }, resolution, indexerRecus([recu]), new Set()).compteurs.invalide).toBe(1);
});

it('explique qu’une réponse juste a précédé la prise d’effet sans prévoir de rappel', () => {
	const impact = analyserImpact(donnees, {
		...resolution, nature: 'changement', effetLe: '2026-12-05', valeurPrecedente: '20'
	}, indexerRecus([{ ...recu, valeur_donnee: '28', section: 'regle' }]), new Set());
	expect(impact.recus[0]).toMatchObject({ classement: 'juste', preuve: expect.stringContaining('avant l’entrée en vigueur') });
	expect(impact.destinataires).toEqual([]);
});
