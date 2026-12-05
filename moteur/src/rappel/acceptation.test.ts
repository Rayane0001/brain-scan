import { expect, it } from 'vitest';
import type { DonneesCerveau, Fait, Section } from '../types.ts';
import { appliquer, analyserImpact, indexerRecus } from './index.ts';
import type { RecuTrace, Resolution } from './types.ts';

const sectionPartagee: Section = {
	id: 'guide', page: 'Guide interne', titre: 'Frais de déplacement', url: 'https://example.test/guide',
	commit: 'abc123', texte: 'Repas : 20 €. Train : 40 €.'
};
const sectionRepas: Section = {
	...sectionPartagee, id: 'repas-v2', page: 'Règle repas', commit: 'def456', texte: 'Repas : 28 €.'
};
const repas: Fait = {
	id: 'f-repas', sujet: 'Repas', unite: '€', verite: null, tranche_par: null,
	enonces: [
		{ section: 'guide', valeur: '20', citation: 'Repas : 20 €.' },
		{ section: 'repas-v2', valeur: '28', citation: 'Repas : 28 €.' }
	]
};
const train: Fait = {
	id: 'f-train', sujet: 'Train', unite: '€', verite: null, tranche_par: null,
	enonces: [{ section: 'guide', valeur: '40', citation: 'Train : 40 €.' }]
};
const corpus: Pick<DonneesCerveau, 'faits' | 'sections'> = {
	faits: [repas, train], sections: [sectionPartagee, sectionRepas]
};

const resolution = (overrides: Partial<Resolution> = {}): Resolution => ({
	fait: repas.id, valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'correction',
	effetLe: null, valeurPrecedente: null, exceptions: [], version: 1, ...overrides
});
const recu = (overrides: Partial<RecuTrace> = {}): RecuTrace => ({
	id: 'r-1', question: 'Quel est le plafond repas ?', fait: repas.id, valeur_donnee: '20',
	section: 'guide', destinataire: 'equipe-a', date: '2026-12-04', via: 'assistant',
	origine: 'session', commit: 'abc123', ...overrides
});
const analyser = (recus: RecuTrace[], regle = resolution()) =>
	analyserImpact(corpus, regle, indexerRecus(recus), new Set());

it('distingue une correction rétroactive d’un changement prospectif aux trois dates frontières', () => {
	const historique = [
		recu({ id: 'avant', destinataire: 'equipe-avant', date: '2026-12-04' }),
		recu({ id: 'jour', destinataire: 'equipe-jour', date: '2026-12-05' }),
		recu({ id: 'apres', destinataire: 'equipe-apres', date: '2026-12-06' }),
		recu({ id: 'nouveau', destinataire: 'equipe-nouvelle', date: '2026-12-05', valeur_donnee: '28', section: 'repas-v2' })
	];
	const correction = analyser(historique, resolution());
	expect(correction.recus.map(({ classement }) => classement)).toEqual([
		'errone', 'errone', 'errone', 'juste'
	]);

	const changement = analyser(historique, resolution({
		nature: 'changement', effetLe: '2026-12-05', valeurPrecedente: '20'
	}));
	expect(changement.recus.map(({ classement }) => classement)).toEqual([
		'perime', 'errone', 'errone', 'juste'
	]);
});

it('ne transforme pas une preuve temporelle manquante en correction à envoyer', () => {
	const impact = analyser([
		recu({ id: 'date-manquante', date: '' }),
		recu({ id: 'date-valide', destinataire: 'equipe-b' })
	], resolution({ nature: 'changement', effetLe: '2026-12-05', valeurPrecedente: '20' }));

	expect(impact.recus.map(({ classement }) => classement)).toEqual(['incertain', 'perime']);
	expect(impact.destinataires).toEqual([]);
	expect(impact.compteurs.incertain).toBe(1);
});

it('préserve uniquement les exceptions exactes et déduplique reçus et destinataires', () => {
	const impact = analyser([
		recu({ id: 'exception', destinataire: 'equipe-a' }),
		recu({ id: 'autre-personne', destinataire: 'equipe-b' }),
		recu({ id: 'autre-valeur', destinataire: 'equipe-c', valeur_donnee: '21' })
	], resolution({
		exceptions: [{ destinataire: 'equipe-a', valeur: '20', motif: 'Accord individuel' }]
	}));

	expect(impact.recus.map(({ classement }) => classement)).toEqual(['exception', 'errone', 'errone']);
	expect(impact.destinataires).toEqual(['equipe-b', 'equipe-c']);

	const doublons = indexerRecus([
		recu({ id: 'meme-id' }),
		recu({ id: 'meme-id' }),
		recu({ id: 'autre-id' }),
		recu({ id: 'unique', destinataire: 'equipe-b' })
	]);
	const deduplique = analyserImpact(corpus, resolution(), doublons, new Set());
	expect(doublons.doublons).toBe(2);
	expect(deduplique.destinataires).toEqual(['equipe-a', 'equipe-b']);
	expect(deduplique.recus).toHaveLength(2);
});

it('isole plusieurs faits énoncés dans la même section et distingue deux incidents', () => {
	const index = indexerRecus([
		recu(),
		recu({ id: 'train-recu', fait: train.id, valeur_donnee: '35', destinataire: 'equipe-b' })
	]);
	const impactRepas = analyserImpact(corpus, resolution(), index, new Set());
	const impactTrain = analyserImpact(corpus, resolution({ fait: train.id, valeur: '45' }), index, new Set());

	expect(impactRepas.pages).toEqual([{
		fait: repas.id, section: 'guide', page: 'Guide interne', citation: 'Repas : 20 €.', valeur: '20'
	}]);
	expect(impactTrain.pages).toEqual([{
		fait: train.id, section: 'guide', page: 'Guide interne', citation: 'Train : 40 €.', valeur: '40'
	}]);
	expect(impactRepas.recus.map(({ classement }) => classement)).toEqual(['errone']);
	expect(impactTrain.recus.map(({ classement }) => classement)).toEqual(['errone']);

	const vide = { incidents: {}, journal: [] };
	const premier = appliquer(vide, { type: 'ouvrir', resolution: resolution(), impact: impactRepas }, '2026-12-05');
	expect('registre' in premier).toBe(true);
	if (!('registre' in premier)) return;
	const second = appliquer(
		premier.registre,
		{ type: 'ouvrir', resolution: resolution({ fait: train.id, valeur: '40' }), impact: impactTrain },
		'2026-12-05'
	);
	expect('registre' in second).toBe(true);
	if (!('registre' in second)) return;
	expect(Object.values(second.registre.incidents).map(({ fait }) => fait).sort()).toEqual([repas.id, train.id]);
});

it('signale les références inconnues, accepte un historique vide et reconnaît une nouvelle bonne réponse', () => {
	const sectionInconnue = analyser([recu({ id: 'section-inconnue', section: 'absente' })]);
	expect(sectionInconnue.recus.map(({ classement }) => classement)).toEqual(['invalide']);
	expect(sectionInconnue.destinataires).toEqual([]);
	const faitInconnu = analyserImpact(
		corpus, resolution({ fait: 'absent' }), indexerRecus([recu({ id: 'fait-inconnu', fait: 'absent' })]), new Set()
	);
	expect(faitInconnu.recus.map(({ classement }) => classement)).toEqual(['invalide']);

	const sansSection = analyserImpact(
		{ ...corpus, sections: [sectionRepas] }, resolution(), indexerRecus([recu()]), new Set()
	);
	expect(sansSection.recus[0].classement).toBe('invalide');
	expect(sansSection.pages[0].page).toMatch(/section inconnue/i);

	const historiqueVide = analyser([]);
	expect(historiqueVide.recus).toEqual([]);
	expect(historiqueVide.destinataires).toEqual([]);

	const nouveau = analyser([recu({
		id: 'reponse-juste', valeur_donnee: '28', section: 'repas-v2', date: '2026-12-06'
	})]);
	expect(nouveau.recus.map(({ classement }) => classement)).toEqual(['juste']);
	expect(nouveau.destinataires).toEqual([]);
});

it('marque un reçu livré comme déjà corrigé et rend chaque analyse identique', () => {
	const index = indexerRecus([recu()]);
	const dejaLivre = analyserImpact(corpus, resolution(), index, new Set(['r-1']));
	expect(dejaLivre.recus[0].classement).toBe('deja_corrige');
	expect(dejaLivre.destinataires).toEqual([]);

	const premiereAnalyse = analyserImpact(corpus, resolution(), index, new Set());
	expect(analyserImpact(corpus, resolution(), index, new Set())).toEqual(premiereAnalyse);
});
