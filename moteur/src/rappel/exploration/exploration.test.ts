import { describe, expect, it } from 'vitest';
import type { DonneesCerveau, Lien } from '@brainscan/moteur/types.ts';
import { analyserImpact, appliquer, indexerRecus } from '../index.ts';
import { genererSynthese, type Melange } from '../synthese.ts';
import type { RecuTrace, Resolution } from '../types.ts';
import { chronologie } from './chronologie.ts';
import { grapheImpact } from './graphe.ts';
import { grouperRecus, interrogerRecus } from './requete.ts';

const donnees: Pick<DonneesCerveau, 'faits' | 'sections' | 'liens'> = {
	faits: [{
		id: 'velo', sujet: 'Forfait mobilité vélo', unite: '€', verite: null, tranche_par: null,
		enonces: [
			{ section: 'accord', valeur: '400', citation: '400 € par an' },
			{ section: 'intranet', valeur: '300', citation: '300 € par an' },
			{ section: 'faux', valeur: '250', citation: 'citation absente' }
		]
	}],
	sections: [
		{ id: 'accord', page: 'Accord mobilité', titre: 'Vélo', commit: 'c2', url: '', texte: 'Jusqu’à 400 € par an.' },
		{ id: 'intranet', page: 'Intranet', titre: 'Avantages', commit: 'c1', url: '', texte: 'Jusqu’à 300 € par an.' },
		{ id: 'faux', page: 'Wiki', titre: 'Divers', commit: 'c0', url: '', texte: 'Rien ici.' }
	],
	liens: [
		{ source: 'O-paie', cible: 'velo', type: 'depend', valide: true },
		{ source: 'accord', cible: 'velo', type: 'depend', valide: false },
		{ source: 'O-autre', cible: 'ailleurs', type: 'depend', valide: true },
		{ source: 'velo', cible: 'accord', type: 'enonce', valide: true }
	] satisfies Lien[]
};
const resolution: Resolution = {
	fait: 'velo', valeur: '400', par: 'rh', decideLe: '2026-11-20', nature: 'changement',
	effetLe: '2026-06-01', valeurPrecedente: '300', exceptions: [], version: 1
};
const recu = (id: string, valeur: string, destinataire: string, date: string | undefined, via = 'assistant'): RecuTrace => {
	const r: RecuTrace = {
		id, question: `Vélo ${destinataire} ?`, fait: 'velo', valeur_donnee: valeur, section: valeur === '400' ? 'accord' : 'intranet',
		destinataire, date: date as string, via, origine: 'synthetique', commit: 'c1'
	};
	if (date === undefined) delete (r as Partial<RecuTrace>).date;
	return r;
};
const recus = [
	recu('a', '300', 'p1', '2026-03-10'), recu('b', '300', 'p2', '2026-07-01', 'bot-rh'),
	recu('c', '400', 'p3', '2026-08-01'), recu('d', '300', 'p4', undefined)
];
const impact = analyserImpact(donnees, resolution, indexerRecus(recus), new Set());
const melange: Melange = { correct: 40, incorrect: 40, historique: 10, sansRapport: 0, sansDate: 5, doublonDestinataire: 5, repete: 0, malforme: 0 };
const gros = genererSynthese(donnees, resolution, { graine: 9, taille: 100_000, melange });
const grosImpact = analyserImpact(gros.donnees, resolution, indexerRecus(gros.recus), new Set());

describe('chronologie', () => {
	it('reprend les classements du moteur, garde les dates inconnues à null et met les non-datés à la fin', () => {
		const evts = chronologie(impact, resolution, donnees.sections);
		const classes = new Map(impact.recus.map((r) => [`recu:${r.recu.id}`, r.classement]));
		const reponses = evts.filter((e) => e.genre === 'reponse');
		expect(reponses).toHaveLength(4);
		expect(reponses.every((e) => e.classement === classes.get(e.ref))).toBe(true);
		expect(reponses.map((e) => e.classement)).toEqual(['perime', 'errone', 'juste', 'incertain']);
		expect(evts.find((e) => e.ref === 'recu:d')?.date).toBeNull();
		expect(evts.filter((e) => e.genre === 'source').every((e) => e.date === null)).toBe(true);
		expect(evts.map((e) => e.genre).slice(0, 5)).toEqual(['reponse', 'effet', 'reponse', 'reponse', 'decision']);
		const dates = evts.map((e) => e.date);
		expect(dates.slice(dates.indexOf(null)).every((d) => d === null)).toBe(true);
	});

	it('signale une date d’effet manquante sans l’inventer, et ajoute la remédiation du journal', () => {
		const sansEffet = { ...resolution, effetLe: null };
		const i = analyserImpact(donnees, sansEffet, indexerRecus(recus), new Set());
		expect(chronologie(i, sansEffet, donnees.sections).find((e) => e.genre === 'effet'))
			.toEqual({ date: null, genre: 'effet', ref: 'fait:velo', libelle: 'Date d’effet inconnue' });
		const ouvert = appliquer({ incidents: {}, journal: [] }, { type: 'ouvrir', resolution, impact }, '2026-11-21T09:00:00Z');
		if ('refus' in ouvert) throw new Error(ouvert.refus);
		const incident = Object.values(ouvert.registre.incidents)[0];
		const id = Object.keys(incident.corrections)[0];
		const revu = appliquer(ouvert.registre, { type: 'revue', id }, '2026-11-22T09:00:00Z');
		if ('refus' in revu) throw new Error(revu.refus);
		const evts = chronologie(impact, resolution, donnees.sections, revu.registre.incidents[incident.id]);
		expect(evts.filter((e) => e.genre === 'remediation')).toEqual([
			{ date: '2026-11-22T09:00:00Z', genre: 'remediation', ref: `correction:${id}`, libelle: expect.stringContaining('revue') }
		]);
		expect(() => chronologie(impact, { ...resolution, version: 2 }, donnees.sections)).toThrow();
	});
});

describe('grapheImpact', () => {
	it('ne trace que des liens attestés par les données', () => {
		const g = grapheImpact(impact, donnees, { maxGroupes: 10 });
		const ids = new Set(g.noeuds.map((n) => n.id));
		expect(g.liens.every((l) => ids.has(l.source) && ids.has(l.cible))).toBe(true);
		expect(g.liens.filter((l) => l.source === 'fait:velo' && l.nature === 'provenance_verifiee').map((l) => l.cible).sort())
			.toEqual(['section:accord', 'section:intranet']);
		expect(g.liens).toContainEqual({ source: 'cerveau:O-paie', cible: 'fait:velo', nature: 'dependance_confirmee' });
		expect(g.liens).toContainEqual({ source: 'section:accord', cible: 'fait:velo', nature: 'dependance_potentielle' });
		expect(ids.has('cerveau:O-autre')).toBe(false);
		expect(g.liens.some((l) => l.nature === 'hypothese_ia')).toBe(false);
		expect(g.liens).toContainEqual({ source: 'section:intranet', cible: 'assistant:bot-rh', nature: 'provenance_verifiee' });
		const groupes = g.noeuds.filter((n) => n.genre === 'groupe_recus');
		expect(groupes.reduce((s, n) => s + (n.compte ?? 0), 0)).toBe(impact.recus.length);
	});

	it('agrège au-delà de maxGroupes et reste borné à 100 000 reçus', () => {
		const petit = grapheImpact(impact, donnees, { maxGroupes: 1 });
		expect(petit.noeuds.filter((n) => n.genre === 'destinataire')).toHaveLength(1);
		const t0 = performance.now();
		const g = grapheImpact(grosImpact, { ...gros.donnees, liens: donnees.liens }, { maxGroupes: 150 });
		const ms = performance.now() - t0;
		expect(g.noeuds.length).toBeLessThanOrEqual(200);
		expect(g.noeuds.filter((n) => n.genre === 'destinataire').length).toBeLessThanOrEqual(150);
		const autres = g.noeuds.filter((n) => n.genre === 'groupe_destinataires').reduce((s, n) => s + (n.compte ?? 0), 0);
		expect(autres).toBeGreaterThan(50_000);
		expect(ms).toBeLessThan(1500);
		console.info(`grapheImpact 100k : ${ms.toFixed(0)} ms, ${g.noeuds.length} nœuds`);
	});
});

describe('interrogerRecus et grouperRecus', () => {
	it('filtre, trie et pagine', () => {
		const r = interrogerRecus(impact.recus, { classements: ['errone', 'perime', 'incertain'], tri: 'date', ordre: 'desc' });
		expect(r.lignes.map((l) => l.recu.id)).toEqual(['b', 'a', 'd']);
		expect(interrogerRecus(impact.recus, { texte: 'P3' }).lignes.map((l) => l.recu.id)).toEqual(['c']);
		expect(interrogerRecus(impact.recus, { texte: '(.*' }).total).toBe(0);
		expect(interrogerRecus(impact.recus, { via: ['bot-rh'] }).total).toBe(1);
		expect(interrogerRecus(impact.recus, { du: '2026-06-01', au: '2026-07-31' }).lignes.map((l) => l.recu.id)).toEqual(['b']);
		expect(interrogerRecus(impact.recus, { parPage: 1, page: 99 })).toMatchObject({ total: 4, page: 4, pages: 4 });
		expect(interrogerRecus(impact.recus, { parPage: 10_000 }).lignes).toHaveLength(4);
		expect(() => interrogerRecus(impact.recus, { du: '2026-13-01' })).toThrow();
	});

	it('distingue reçus et destinataires uniques', () => {
		const doublons = [...impact.recus, { ...impact.recus[0], recu: { ...impact.recus[0].recu, id: 'a2' } }];
		expect(grouperRecus(doublons, 'destinataire').find((g) => g.cle === 'p1')).toEqual({ cle: 'p1', total: 2, destinataires: 1 });
		expect(grouperRecus(impact.recus, 'mois').map((g) => g.cle)).toContain('date inconnue');
		expect(grouperRecus(impact.recus, 'via')).toEqual([
			{ cle: 'assistant', total: 3, destinataires: 3 }, { cle: 'bot-rh', total: 1, destinataires: 1 }
		]);
	});

	it('reste rapide à 100 000 reçus', () => {
		const t0 = performance.now();
		const r = interrogerRecus(grosImpact.recus, { texte: 'synth-0001', classements: ['errone', 'juste'], tri: 'destinataire', parPage: 200, page: 2 });
		const t1 = performance.now();
		const tout = interrogerRecus(grosImpact.recus, { tri: 'date', ordre: 'desc' });
		const t2 = performance.now();
		const g = grouperRecus(grosImpact.recus, 'mois');
		const t3 = performance.now();
		expect(r.lignes.length).toBeGreaterThan(0);
		expect(tout.total).toBe(grosImpact.recus.length);
		expect(g.reduce((s, x) => s + x.total, 0)).toBe(grosImpact.recus.length);
		expect(t1 - t0).toBeLessThan(500);
		expect(t2 - t1).toBeLessThan(1500);
		expect(t3 - t2).toBeLessThan(1000);
		console.info(`100k : filtre texte ${(t1 - t0).toFixed(0)} ms, tri date ${(t2 - t1).toFixed(0)} ms, groupe mois ${(t3 - t2).toFixed(0)} ms`);
	});
});
