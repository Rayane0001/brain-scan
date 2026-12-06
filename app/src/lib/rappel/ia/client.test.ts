import { expect, it, vi } from 'vitest';
import type { Incident, RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import { demanderAnalyse, demanderCorrectif, RECUS_ENVOYES_MAX } from './client.ts';

const incident = {
	id: 'I', fait: 'F-a', version: 2,
	resolution: {
		fait: 'F-a', valeur: '3', par: 'p', decideLe: '2026-12-01', nature: 'correction',
		effetLe: null, valeurPrecedente: null, exceptions: [{ destinataire: 'Ana', valeur: '30', motif: 'secret' }], version: 2
	}
} as unknown as Incident;
const recu = (fait: string, i = 0) => ({ id: `R${i}`, fait, destinataire: 'x' }) as unknown as RecuTrace;

it('always scopes with corpus (default nordia) and vue, and fails loudly with the server message', async () => {
	const f = vi.fn<typeof fetch>(async () => Response.json({ mode: 'secours' }));
	await demanderAnalyse(incident, [recu('F-a'), recu('F-b')], { corpus: 'gitlab', vue: 'rh privée', f });
	const [url, init] = f.mock.calls[0];
	expect(url).toBe('/api/v1/rappel/analyse?corpus=gitlab&vue=rh%20priv%C3%A9e');
	const corps = JSON.parse(init!.body as string);
	expect(corps).toEqual({
		fait: 'F-a', valeur: '3', nature: 'correction', effetLe: null, valeurPrecedente: null, version: 2,
		recus: [recu('F-a')]
	});
	expect(corps).not.toHaveProperty('exceptions');

	await demanderCorrectif(incident, 'S-1', {
		sortieInjectee: { propose: 'x' },
		source: { commit: 'abc', original: 'plafond 20 €' }, f
	});
	expect(f.mock.calls[1][0]).toBe('/api/v1/rappel/patch?corpus=nordia');
	expect(JSON.parse(f.mock.calls[1][1]!.body as string)).toMatchObject({
		section: 'S-1', sortieInjectee: { propose: 'x' },
		commit: 'abc', original: 'plafond 20 €'
	});

	const refus = vi.fn<typeof fetch>(async () => Response.json({ message: 'Sortie injectée réservée au mode avancé.' }, { status: 403 }));
	await expect(demanderCorrectif(incident, 'S-1', { f: refus })).rejects.toThrow('mode avancé');
	expect(() => demanderAnalyse(incident, Array.from({ length: RECUS_ENVOYES_MAX + 1 }, (_, i) => recu('F-a', i)), { f })).toThrow();
});

it('can attach structural exceptions without free-text motifs, and nothing the endpoint refuses', async () => {
	const f = vi.fn<typeof fetch>(async () => Response.json({ mode: 'secours' }));
	await demanderAnalyse(incident, [recu('F-a')], {
		avecExceptions: true,
		f
	});
	const corps = JSON.parse(f.mock.calls[0][1]!.body as string);
	expect(f.mock.calls[0][0]).toBe('/api/v1/rappel/analyse?corpus=nordia');
	expect(corps.exceptions).toEqual([{ destinataire: 'Ana', valeur: '30' }]);
	expect(corps.exceptions[0]).not.toHaveProperty('motif');
	// The endpoint rejects any field outside its allow-list.
	expect(Object.keys(corps).sort()).toEqual(['effetLe', 'exceptions', 'fait', 'nature', 'recus', 'valeur', 'valeurPrecedente', 'version']);
});
