import { expect, it, vi } from 'vitest';
import type { Incident, RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import { demanderAnalyse, demanderCorrectif, RECUS_ENVOYES_MAX } from './client.ts';

const incident = {
	id: 'I', fait: 'F-a', version: 2,
	resolution: { fait: 'F-a', valeur: '3', par: 'p', decideLe: '2026-12-01', nature: 'correction', effetLe: null, valeurPrecedente: null, exceptions: [], version: 2 },
	corrections: {}
} as unknown as Incident;
const recu = (fait: string, i = 0) => ({ id: `R${i}`, fait, destinataire: 'x' }) as unknown as RecuTrace;

it('sends the decision and only this fact’s receipts, with the view, and fails loudly with the server message', async () => {
	const f = vi.fn<typeof fetch>(async () => Response.json({ mode: 'secours' }));
	await demanderAnalyse(incident, [recu('F-a'), recu('F-b')], { corpus: 'gitlab', vue: 'rh privée', f });
	const [url, init] = f.mock.calls[0];
	expect(url).toBe('/api/v1/rappel/analyse?corpus=gitlab&vue=rh+priv%C3%A9e');
	const corps = JSON.parse(init!.body as string);
	expect(corps).toEqual({
		fait: 'F-a', valeur: '3', nature: 'correction', effetLe: null, valeurPrecedente: null, version: 2,
		recus: [recu('F-a')], exceptions: [], remediation: { etats: [], recusCorriges: [] }
	});

	await demanderCorrectif(incident, 'S-1', {
		corpus: 'gitlab', source: { commit: 'abc', original: 'citation' }, sortieInjectee: { propose: 'x' }, f
	});
	expect(f.mock.calls[1][0]).toBe('/api/v1/rappel/patch?corpus=gitlab');
	expect(JSON.parse(f.mock.calls[1][1]!.body as string)).toMatchObject({
		section: 'S-1', commit: 'abc', original: 'citation', sortieInjectee: { propose: 'x' }
	});

	const refus = vi.fn<typeof fetch>(async () => Response.json({ message: 'Sortie injectée réservée au mode avancé.' }, { status: 403 }));
	await expect(demanderCorrectif(incident, 'S-1', {
		corpus: 'nordia', source: { commit: null, original: 'citation' }, f: refus
	})).rejects.toThrow('mode avancé');
	expect(() => demanderAnalyse(incident, Array.from({ length: RECUS_ENVOYES_MAX + 1 }, (_, i) => recu('F-a', i)), { corpus: 'nordia', f })).toThrow();
});

it('sends exception and remediation aggregates without motives or draft text', async () => {
	const local = {
		...incident,
		resolution: {
			...incident.resolution,
			exceptions: [{ destinataire: 'Alice', valeur: '20', motif: 'détail confidentiel' }]
		},
		corrections: {
			sent: { etat: 'envoyee_simulee', cible: { type: 'personne', destinataire: 'Alice', recus: ['R0'] } },
			approved: { etat: 'approuvee', proposition: { objet: 'sensible', texte: 'secret', mode: 'ia' } }
		}
	} as unknown as Incident;
	const f = vi.fn<typeof fetch>(async () => Response.json({ mode: 'secours' }));
	await demanderAnalyse(local, [recu('F-a')], { corpus: 'nordia', f });
	const body = JSON.parse(f.mock.calls[0][1]!.body as string);
	expect(body).toMatchObject({
		exceptions: [{ destinataire: 'Alice', valeur: '20' }],
		remediation: { etats: ['envoyee_simulee', 'approuvee'], recusCorriges: ['R0'] }
	});
	expect(JSON.stringify(body)).not.toMatch(/confidentiel|secret/);
});
