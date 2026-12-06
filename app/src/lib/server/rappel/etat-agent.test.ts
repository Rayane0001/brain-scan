import { describe, expect, it } from 'vitest';
import { lireRappelAgent, schemaRappelAgent } from './etat-agent.ts';

const incident = {
	id: 'I1',
	fait: 'F-retention',
	version: 1,
	statut: 'ouvert' as const,
	resolution: {
		fait: 'F-retention',
		valeur: '45',
		decideLe: '2026-12-05',
		nature: 'correction' as const,
		effetLe: null,
		valeurPrecedente: null,
		exceptions: [{ destinataire: 'Alice Martin', valeur: '30' }],
		version: 1
	},
	corrections: [
		{ etat: 'a_rediger' as const, cible: 'page' as const, section: 'S-ops' },
		{ etat: 'a_rediger' as const, cible: 'personne' as const, destinataire: 'Bruno' }
	]
};

const recu = {
	id: 'R1',
	fait: 'F-retention',
	valeur_donnee: '30',
	section: 'S-wiki',
	destinataire: 'Alice Martin',
	date: '2026-11-02',
	via: 'bot ops',
	origine: 'session' as const,
	commit: null
};

describe('lireRappelAgent', () => {
	it('canonicalises raw recipients to Dn and rejects free-text extras', () => {
		expect(lireRappelAgent(undefined)).toBeNull();
		const lu = lireRappelAgent({ incidents: [incident], recus: [recu] })!;
		expect(lu.recus[0].destinataire).toBe('D1');
		expect(lu.incidents[0].resolution.exceptions[0].destinataire).toBe('D1');
		expect(lu.incidents[0].corrections[1].destinataire).toBe('D2');
		expect(JSON.stringify(lu)).not.toContain('Alice');
		expect(JSON.stringify(lu)).not.toContain('Bruno');
		expect(lu.incidents[0].resolution.exceptions[0]).not.toHaveProperty('motif');

		expect(() => lireRappelAgent({ incidents: [incident], recus: [{ ...recu, question: 'secret' }] })).toThrow(/État Rappel illisible/);
		expect(() =>
			lireRappelAgent({
				incidents: [{ ...incident, resolution: { ...incident.resolution, exceptions: [{ destinataire: 'x', valeur: '1', motif: 'secret' }] } }],
				recus: []
			})
		).toThrow(/État Rappel illisible/);

		expect(schemaRappelAgent.safeParse({ incidents: Array.from({ length: 51 }, (_, i) => ({ ...incident, id: `I${i}` })), recus: [] }).success).toBe(
			false
		);
		expect(schemaRappelAgent.safeParse({ incidents: [], recus: Array.from({ length: 2_001 }, (_, i) => ({ ...recu, id: `R${i}` })) }).success).toBe(
			false
		);
	});

	it('is idempotent when the client already sent Dn (no double mapping)', () => {
		const deja = lireRappelAgent({ incidents: [incident], recus: [recu] })!;
		expect(lireRappelAgent(deja)).toEqual(deja);
	});
});
