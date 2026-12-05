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
		exceptions: [],
		version: 1
	},
	corrections: [{ etat: 'a_rediger' as const, cible: 'page' as const, section: 'S-ops' }]
};

const recu = {
	id: 'R1',
	fait: 'F-retention',
	valeur_donnee: '30',
	section: 'S-wiki',
	destinataire: 'D1',
	date: '2026-11-02',
	via: 'bot ops',
	origine: 'session' as const,
	commit: null
};

describe('lireRappelAgent', () => {
	it('accepts a bounded de-identified snapshot and rejects oversized ones', () => {
		expect(lireRappelAgent(undefined)).toBeNull();
		expect(lireRappelAgent({ incidents: [incident], recus: [recu] })).toEqual({ incidents: [incident], recus: [recu] });
		expect(() => lireRappelAgent({ incidents: [incident], recus: [{ ...recu, question: 'secret' }] })).toThrow(/État Rappel illisible/);
		expect(schemaRappelAgent.safeParse({ incidents: Array.from({ length: 51 }, (_, i) => ({ ...incident, id: `I${i}` })), recus: [] }).success).toBe(
			false
		);
		expect(schemaRappelAgent.safeParse({ incidents: [], recus: Array.from({ length: 2_001 }, (_, i) => ({ ...recu, id: `R${i}` })) }).success).toBe(
			false
		);
	});
});
