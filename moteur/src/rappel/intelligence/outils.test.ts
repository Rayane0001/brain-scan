import { describe, expect, it } from 'vitest';
import {
	expliquerRecu,
	listerIncidents,
	proposerRemediation,
	resumePourAgent,
	resumerImpact,
	resumerIncident,
	verifierResolution
} from './index.ts';
import { autreCorpus, decision, incident, recusAutre } from './fixtures.test-utils.ts';

const plein = incident(autreCorpus, decision('F-retention', '45'), recusAutre);
const pseudonymes = new Map(recusAutre.map((r, i) => [r.destinataire, `D${i + 1}`]));
const rappel = resumePourAgent(
	[
		{
			...plein,
			corrections: Object.fromEntries(
				Object.entries(plein.corrections).map(([k, c]) => [
					k,
					c.cible.type === 'personne'
						? { ...c, cible: { ...c.cible, destinataire: pseudonymes.get(c.cible.destinataire) ?? c.cible.destinataire } }
						: c
				])
			)
		}
	],
	recusAutre.map((r) => ({ ...r, destinataire: pseudonymes.get(r.destinataire)! }))
);
const avant = () => structuredClone(rappel);

describe('resumePourAgent', () => {
	it('drops question text, the decider name and correction drafts', () => {
		expect(rappel.recus.every((r) => !('question' in r))).toBe(true);
		expect(rappel.incidents[0].resolution).not.toHaveProperty('par');
		expect(rappel.incidents[0].corrections.every((c) => !('proposition' in c) && !('journal' in c))).toBe(true);
		expect(JSON.stringify(rappel)).not.toContain(recusAutre[0].question);
		for (const r of recusAutre) expect(JSON.stringify(rappel)).not.toContain(r.destinataire);
	});
});

describe('outils Rappel', () => {
	it('lists incidents from the bounded snapshot', () => {
		expect(listerIncidents(autreCorpus, rappel)).toEqual([
			expect.objectContaining({
				id: plein.id,
				fait: 'F-retention',
				sujet: 'Durée de conservation des journaux',
				valeurDecidee: '45',
				statut: 'ouvert'
			})
		]);
	});

	it('summarises an incident and its impact without mutating the snapshot', () => {
		const copie = avant();
		const resume = resumerIncident(autreCorpus, rappel, plein.id);
		const impact = resumerImpact(autreCorpus, rappel, plein.id);
		expect(resume.resume).toContain('45');
		expect(resume.refs.some((r) => r.ref === 'fait:F-retention')).toBe(true);
		expect(impact.totaux.recus).toBe(4);
		expect(impact.recusARevoir.length).toBeGreaterThan(0);
		expect(rappel).toEqual(copie);
	});

	it('explains a receipt with the engine classification', () => {
		const copie = avant();
		const r = expliquerRecu(autreCorpus, rappel, plein.id, 'R1');
		expect(r).toMatchObject({ recu: 'R1', destinataire: 'D1', classement: expect.any(String), preuve: expect.any(String) });
		expect(rappel).toEqual(copie);
	});

	it('proposes a validated remediation plan and rejects a bad one', () => {
		const ok = proposerRemediation(autreCorpus, rappel, plein.id);
		expect(ok.ok).toBe(true);
		if (ok.ok) expect(ok.plan.length).toBeGreaterThan(0);
		const mauvais = proposerRemediation(autreCorpus, rappel, plein.id, [
			{ type: 'supprimer_page' as never, cible: 'section:S-wiki', raison: 'Nettoyer.' }
		]);
		expect(mauvais.ok).toBe(false);
	});

	it('verifies a resolution on a copy of the facts', () => {
		const copie = avant();
		const resultats = verifierResolution(autreCorpus, rappel, plein.id);
		expect(resultats.length).toBeGreaterThan(0);
		expect(resultats.every((r) => typeof r.ok === 'boolean')).toBe(true);
		expect(rappel).toEqual(copie);
		expect(autreCorpus.faits[0].verite).toBeNull();
	});

	it('refuses unknown incident and receipt ids', () => {
		expect(() => resumerIncident(autreCorpus, rappel, 'I-inconnu')).toThrow(/Incident inconnu/);
		expect(() => expliquerRecu(autreCorpus, rappel, plein.id, 'R-inconnu')).toThrow(/Reçu inconnu/);
	});
});
