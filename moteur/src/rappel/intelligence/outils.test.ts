import { describe, expect, it } from 'vitest';
import {
	estPseudonymeDestinataire,
	expliquerRecu,
	listerIncidents,
	normaliserEtatRappelAgent,
	proposerRemediation,
	resumePourAgent,
	resumerImpact,
	resumerIncident,
	verifierResolution
} from './index.ts';
import { analyserImpact, indexerRecus, validerRecu } from '../index.ts';
import { autreCorpus, decision, incident, recusAutre } from './fixtures.test-utils.ts';
import type { RecuTrace } from '../types.ts';

const noms = recusAutre.map((r) => r.destinataire);
const avecExceptions = incident(
	autreCorpus,
	decision('F-retention', '45', {
		exceptions: [{ destinataire: 'Alice Martin', valeur: '30', motif: 'Accord RH confidentiel pour Alice Martin' }]
	}),
	recusAutre
);
const rappel = resumePourAgent([avecExceptions], recusAutre);
const avant = () => structuredClone(rappel);
const texte = (v: unknown) => JSON.stringify(v);
const aucunNom = (v: unknown) => {
	const s = texte(v);
	for (const nom of noms) expect(s).not.toContain(nom);
	expect(s).not.toContain('Accord RH');
	expect(s).not.toMatch(/question/i);
};

describe('resumePourAgent', () => {
	it('de-identifies recipients across receipts, corrections and exceptions, and drops free text', () => {
		expect(rappel.recus.every((r) => estPseudonymeDestinataire(r.destinataire))).toBe(true);
		expect(rappel.incidents[0].resolution.exceptions.every((e) => estPseudonymeDestinataire(e.destinataire))).toBe(true);
		expect(rappel.incidents[0].resolution.exceptions[0]).toEqual({ destinataire: expect.stringMatching(/^D\d+$/), valeur: '30' });
		expect(rappel.incidents[0].resolution).not.toHaveProperty('par');
		expect(rappel.incidents[0].resolution).not.toHaveProperty('decision');
		expect(rappel.incidents[0].resolution.exceptions[0]).not.toHaveProperty('motif');
		expect(rappel.incidents[0].corrections.every((c) => !('proposition' in c) && !('journal' in c))).toBe(true);
		for (const c of rappel.incidents[0].corrections) {
			if (c.cible === 'personne') expect(estPseudonymeDestinataire(c.destinataire!)).toBe(true);
		}
		aucunNom(rappel);
		expect(normaliserEtatRappelAgent(rappel)).toEqual(rappel);
	});
});

describe('outils Rappel', () => {
	it('lists incidents from the bounded snapshot', () => {
		expect(listerIncidents(autreCorpus, rappel)).toEqual([
			expect.objectContaining({
				id: avecExceptions.id,
				fait: 'F-retention',
				sujet: 'Durée de conservation des journaux',
				valeurDecidee: '45',
				statut: 'ouvert'
			})
		]);
	});

	it('summarises an incident and its impact without mutating or leaking names', () => {
		const copie = avant();
		const resume = resumerIncident(autreCorpus, rappel, avecExceptions.id);
		const impact = resumerImpact(autreCorpus, rappel, avecExceptions.id);
		expect(resume.resume).toContain('45');
		expect(resume.refs.some((r) => r.ref === 'fait:F-retention')).toBe(true);
		expect(impact.totaux.recus).toBe(4);
		expect(impact.recusARevoir.length).toBeGreaterThan(0);
		aucunNom(resume);
		aucunNom(impact);
		expect(rappel).toEqual(copie);
	});

	it('explains a receipt with a pseudonym only', () => {
		const copie = avant();
		const r = expliquerRecu(autreCorpus, rappel, avecExceptions.id, 'R1');
		expect(r).toMatchObject({ recu: 'R1', destinataire: 'D1', classement: expect.any(String), preuve: expect.any(String) });
		expect(estPseudonymeDestinataire(r.destinataire)).toBe(true);
		aucunNom(r);
		expect(rappel).toEqual(copie);
	});

	it('proposes a validated remediation plan and rejects a bad one', () => {
		const ok = proposerRemediation(autreCorpus, rappel, avecExceptions.id);
		expect(ok.ok).toBe(true);
		if (ok.ok) {
			expect(ok.plan.length).toBeGreaterThan(0);
			aucunNom(ok);
		}
		const mauvais = proposerRemediation(autreCorpus, rappel, avecExceptions.id, [
			{ type: 'supprimer_page' as never, cible: 'section:S-wiki', raison: 'Nettoyer.' }
		]);
		expect(mauvais.ok).toBe(false);
	});

	it('verifies a resolution on a copy of the facts', () => {
		const copie = avant();
		const resultats = verifierResolution(autreCorpus, rappel, avecExceptions.id);
		expect(resultats.length).toBeGreaterThan(0);
		expect(resultats.every((r) => typeof r.ok === 'boolean')).toBe(true);
		aucunNom(resultats);
		expect(rappel).toEqual(copie);
		expect(autreCorpus.faits[0].verite).toBeNull();
	});

	it('refuses unknown incident and receipt ids', () => {
		expect(() => resumerIncident(autreCorpus, rappel, 'I-inconnu')).toThrow(/Incident inconnu/);
		expect(() => expliquerRecu(autreCorpus, rappel, avecExceptions.id, 'R-inconnu')).toThrow(/Reçu inconnu/);
	});
});

describe('classification avec reçus minimisés', () => {
	const resolution = decision('F-retention', '45', {
		nature: 'changement',
		effetLe: '2026-11-05',
		valeurPrecedente: '30',
		exceptions: [{ destinataire: 'Alice Martin', valeur: '30', motif: 'motif privé' }]
	});
	const recu = (
		id: string, valeur_donnee: string, date: string, destinataire: string, section: string, commit: string
	): RecuTrace => ({
		id,
		question: `Question privée: ${id} ?`,
		fait: 'F-retention',
		valeur_donnee,
		section,
		destinataire,
		date,
		via: 'bot ops',
		origine: 'session',
		commit
	});
	const recus: RecuTrace[] = [
		recu('R-bonne', '45', '2026-11-06', 'Bruno', 'S-ops', 'c1'),
		recu('R-bonne-2', '45', '2026-11-06', 'Bruno', 'S-ops', 'c1'),
		recu('R-mauvaise', '30', '2026-11-06', 'Chloé', 'S-wiki', 'c9'),
		recu('R-sans-date', '30', '', 'Dan', 'S-wiki', 'c9'),
		recu('R-exception', '30', '2026-11-06', 'Alice Martin', 'S-wiki', 'c9')
	];
	const incidentSource = incident(autreCorpus, resolution, recus);
	const rappelMinimise = resumePourAgent([incidentSource], recus);

	it('matches engine classes and aggregates without exposing omitted questions', () => {
		const attendu = analyserImpact(autreCorpus, resolution, indexerRecus(recus), new Set());
		const obtenu = resumerImpact(autreCorpus, rappelMinimise, incidentSource.id);
		const classes = Object.fromEntries(recus.map((r) => [
			r.id, expliquerRecu(autreCorpus, rappelMinimise, incidentSource.id, r.id).classement
		]));

		expect(classes).toEqual({
			'R-bonne': 'juste',
			'R-bonne-2': 'juste',
			'R-mauvaise': 'errone',
			'R-sans-date': 'incertain',
			'R-exception': 'exception'
		});
		expect(obtenu.compteurs).toEqual(attendu.compteurs);
		expect(obtenu.compteurs).toEqual({
			errone: 1, perime: 0, exception: 1, incertain: 1, juste: 2, deja_corrige: 0, invalide: 0, doublons: 0
		});
		expect(rappelMinimise.recus.every((r) => !('question' in r))).toBe(true);

		const sorties = [rappelMinimise, resumerIncident(autreCorpus, rappelMinimise, incidentSource.id), obtenu, ...recus.map((r) =>
			expliquerRecu(autreCorpus, rappelMinimise, incidentSource.id, r.id)
		)];
		expect(JSON.stringify(sorties)).not.toContain('Question privée');
		expect(JSON.stringify(sorties)).not.toContain('[omise:');
		expect(JSON.stringify(sorties)).not.toContain('Alice Martin');
		expect(validerRecu({ ...recus[0], question: '' }, autreCorpus).ok).toBe(false);
	});

	it('still rejects invalid provenance after omitting the question', () => {
		const invalide = {
			...rappelMinimise,
			recus: rappelMinimise.recus.map((r) => r.id === 'R-mauvaise' ? { ...r, section: 'S-absente' } : r)
		};
		const impact = resumerImpact(autreCorpus, invalide, incidentSource.id);

		expect(impact.compteurs).toEqual({
			errone: 0, perime: 0, exception: 1, incertain: 1, juste: 2, deja_corrige: 0, invalide: 1, doublons: 0
		});
		expect(expliquerRecu(autreCorpus, invalide, incidentSource.id, 'R-mauvaise').classement).toBe('invalide');
	});
});
