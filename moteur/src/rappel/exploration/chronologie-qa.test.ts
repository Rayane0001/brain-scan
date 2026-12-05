import { expect, it } from 'vitest';
import type { DonneesCerveau, Fait, Section } from '@brainscan/moteur/types.ts';
import { analyserImpact, indexerRecus } from '../index.ts';
import type { RecuTrace, Resolution } from '../types.ts';
import { chronologie } from './chronologie.ts';

const ancienne: Section = {
	id: 'S-before', page: 'Guide', titre: 'Règle précédente', url: '', commit: 'commit-ancient',
	texte: 'Le plafond repas est de 20 €.'
};
const courante: Section = {
	id: 'S-now', page: 'Politique', titre: 'Règle actuelle', url: '', commit: 'commit-current',
	texte: 'Le plafond repas est de 28 €.'
};
const fait: Fait = {
	id: 'F-meals', sujet: 'Plafond repas', unite: '€', verite: null, tranche_par: null,
	enonces: [
		{ section: ancienne.id, valeur: '20', citation: ancienne.texte },
		{ section: courante.id, valeur: '28', citation: courante.texte }
	]
};
const resolution: Resolution = {
	fait: fait.id, valeur: '28', par: 'finance', decideLe: '2026-11-02', nature: 'changement',
	effetLe: '2026-11-01', valeurPrecedente: '20', exceptions: [], version: 3
};
const recu = (id: string, date: string): RecuTrace => ({
	id, question: 'Quel plafond repas ?', fait: fait.id, valeur_donnee: '20', section: ancienne.id,
	destinataire: `person-${id}`, date, via: 'mock', origine: 'synthetique', commit: ancienne.commit
});

it('keeps dated evidence ordered and undated sources and receipts explicitly undated', () => {
	const corpus: Pick<DonneesCerveau, 'faits' | 'sections'> = {
		faits: [fait], sections: [ancienne, courante]
	};
	const impact = analyserImpact(corpus, resolution, indexerRecus([
		recu('dated', '2026-10-31'),
		recu('missing-date', '')
	]), new Set());

	const timeline = chronologie(impact, resolution, corpus.sections);
	expect(timeline.filter(({ genre }) => genre === 'reponse').map(({ ref, date, classement }) => ({
		ref, date, classement
	}))).toEqual([
		{ ref: 'recu:dated', date: '2026-10-31', classement: 'perime' },
		{ ref: 'recu:missing-date', date: null, classement: 'incertain' }
	]);
	expect(timeline.filter(({ genre }) => genre === 'source').every(({ date }) => date === null)).toBe(true);
	expect(timeline.filter(({ genre }) => genre === 'source').map(({ ref }) => ref)).toEqual(['section:S-before']);
	expect(timeline.find(({ genre }) => genre === 'effet')).toMatchObject({
		date: '2026-11-01', ref: `fait:${fait.id}`
	});
	expect(timeline.find(({ genre }) => genre === 'decision')).toMatchObject({
		date: '2026-11-02', ref: `fait:${fait.id}`
	});
	expect(timeline.at(-1)?.date).toBeNull();
});
