import { beforeEach, describe, expect, it, vi } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { versTrace } from '@brainscan/moteur/rappel/index.ts';

// vi.mock needs every export the modules read to exist, even when unset.
const env = vi.hoisted((): Record<string, string | undefined> => Object.fromEntries(
	['API_TOKEN', 'ANTHROPIC_API_KEY', 'RAPPEL_IA_BASE_URL', 'RAPPEL_IA_CLE', 'RAPPEL_IA_MODELE', 'RAPPEL_IA_TIMEOUT_MS',
		'RAPPEL_IA_SANS_REFLEXION', 'RAPPEL_IA_MAX_APPELS', 'RAPPEL_LABO'].map((k) => [k, undefined])));
const app = vi.hoisted(() => ({ dev: false, browser: false, building: false, version: 't' }));
vi.mock('$app/env/private', () => env);
vi.mock('$app/env', () => app);
const analyse = (await import('./analyse/+server.ts')).POST;
const patch = (await import('./patch/+server.ts')).POST;

type Handler = (event: never) => Response | Promise<Response>;
async function envoyer(handler: Handler, corps: unknown, corpus?: string): Promise<{ status: number; json: () => Promise<Record<string, any>> }> {
	const url = new URL('http://app.test/api/v1/rappel/x');
	if (corpus) url.searchParams.set('corpus', corpus);
	const request = new Request(url, { method: 'POST', body: typeof corps === 'string' ? corps : JSON.stringify(corps) });
	try {
		return await handler({ request, getClientAddress: () => '203.0.113.9' } as unknown as never);
	} catch (e) {
		if (typeof (e as { status?: unknown }).status !== 'number') throw e;
		return { status: (e as { status: number }).status, json: async () => ({}) };
	}
}

const decision = { fait: 'F-plafond-repas', valeur: '28', nature: 'correction', effetLe: null };
const recus = [
	{ id: 'R-a', question: 'Plafond repas pour Alice Martin ?', fait: 'F-plafond-repas', valeur_donnee: '20', section: 'S-frais-faq', destinataire: 'Alice Martin', date: '2026-11-02', via: 'assistant intégré', origine: 'session', commit: null },
	{ id: 'R-b', question: 'Plafond repas ?', fait: 'F-plafond-repas', valeur_donnee: '28', section: 'S-frais-politique', destinataire: 'Bruno', date: '2026-11-03', via: 'assistant intégré', origine: 'session', commit: null }
];
const f = vi.fn<typeof fetch>();
const repondre = (contenu: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(contenu) } }] }));

beforeEach(() => {
	for (const k in env) env[k] = undefined;
	app.dev = false;
	f.mockReset();
	vi.stubGlobal('fetch', f);
});

describe('POST /api/v1/rappel/analyse', () => {
	it.each([
		['an unknown field', { ...decision, destinataire: 'x' }, 400],
		['a value no page states', { ...decision, valeur: '35' }, 400],
		['a change without date', { ...decision, nature: 'changement' }, 400],
		['too many receipts', { ...decision, recus: Array.from({ length: 2001 }, () => ({})) }, 400],
		['receipts that are not objects', { ...decision, recus: ['x'] }, 400],
		['an unknown fact', { ...decision, fait: 'F-x' }, 404],
		['an oversized body', { ...decision, recus: [{ q: 'x'.repeat(600_000) }] }, 413]
	])('rejects %s', async (_, corps, status) => {
		expect((await envoyer(analyse, corps)).status).toBe(status);
	});

	it('recomputes the impact from the brain and keeps names out of the context', async () => {
		const r = await envoyer(analyse, { ...decision, recus });
		expect(r.status).toBe(200);
		const corps = await r.json();
		expect(corps).toMatchObject({
			mode: 'secours', tentative: 'aucune', erreur: { type: 'non_configure' },
			validation: { ok: true }, sourceEtat: 'aperçu_serveur', cache: false
		});
		expect(corps.contexte.compteurs).toMatchObject({ errone: 1, juste: 1 });
		const texte = JSON.stringify(corps.contexte) + corps.requete.utilisateur;
		expect(texte).not.toMatch(/Alice|Bruno|Plafond repas pour/);
		expect(f).not.toHaveBeenCalled();
	});

	it('preserves session receipts, exception classification, corrected receipts, and remediation counts', async () => {
		const recuCorrige = {
			id: 'R-c', question: 'Plafond repas pour Claire ?', fait: 'F-plafond-repas', valeur_donnee: '20',
			section: 'S-frais-faq', destinataire: 'Claire', date: '2026-11-04', via: 'assistant intégré',
			origine: 'session', commit: null
		};
		const r = await envoyer(analyse, {
			...decision,
			recus: [...recus, recuCorrige],
			exceptions: [{ destinataire: 'Alice Martin', valeur: '20' }],
			remediation: { etats: ['envoyee_simulee', 'approuvee', 'approuvee'], recusCorriges: ['R-c'] }
		});
		const corps = await r.json();
		expect(corps).toMatchObject({
			sourceEtat: 'transmis',
			contexte: {
				totaux: { recus: 3 },
				compteurs: { exception: 1, deja_corrige: 1 },
				remediation: { envoyee_simulee: 1, approuvee: 2 }
			}
		});
		expect(JSON.stringify(corps.contexte)).not.toMatch(/Alice Martin|Claire/);
		expect(corps.contexte.nombresAutorises).toContain('2');
		expect(f).not.toHaveBeenCalled();
	});

	it('rejects remediation references that are not in the transmitted receipt set', async () => {
		expect((await envoyer(analyse, {
			...decision, recus, exceptions: [], remediation: { etats: [], recusCorriges: ['R-absent'] }
		})).status).toBe(400);
		expect((await envoyer(analyse, {
			...decision, recus: [...recus, { ...recus[0], id: 'R-other', fait: 'F-other' }],
			exceptions: [], remediation: { etats: [], recusCorriges: ['R-other'] }
		})).status).toBe(400);
	});

	it('uses the requested corpus rather than resolving GitLab ids against Nordia', async () => {
		expect((await envoyer(analyse, { ...decision, fait: 'F-teletravail' }, 'gitlab')).status).toBe(404);
	});

	it('refuses injected output outside advanced mode, accepts it with RAPPEL_LABO=1 or in dev, never calling a provider', async () => {
		const base = await (await envoyer(analyse, decision)).json();
		expect((await envoyer(analyse, { ...decision, sortieInjectee: base.valeur })).status).toBe(403);
		env.RAPPEL_LABO = '1';
		Object.assign(env, { RAPPEL_IA_BASE_URL: 'http://ia.test/v1', RAPPEL_IA_MODELE: 'm' });
		expect(await (await envoyer(analyse, { ...decision, sortieInjectee: base.valeur })).json()).toMatchObject({ mode: 'injecte' });
		env.RAPPEL_LABO = undefined;
		app.dev = true;
		expect(await (await envoyer(analyse, { ...decision, sortieInjectee: { resume: 'x' } })).json())
			.toMatchObject({ mode: 'secours', tentative: 'injectee', erreur: { type: 'rejet_validation' } });
		expect(f).not.toHaveBeenCalled();
	});

	it('calls the configured provider once, then serves the same incident from the cache', async () => {
		const base = await (await envoyer(analyse, { ...decision, fait: 'F-teletravail', valeur: '3' })).json();
		Object.assign(env, { RAPPEL_IA_BASE_URL: 'http://ia.test/v1', RAPPEL_IA_MODELE: 'm' });
		f.mockImplementation(async () => repondre(base.valeur));
		const premier = await (await envoyer(analyse, { ...decision, fait: 'F-teletravail', valeur: '3' })).json();
		expect(premier).toMatchObject({ mode: 'ia', cache: false, fournisseur: { nom: 'ia.test', modele: 'm' } });
		expect(JSON.stringify(premier)).not.toMatch(/authorization|Bearer/i);
		expect(JSON.parse(JSON.parse(f.mock.calls[0][1]!.body as string).messages[1].content)).toEqual(premier.contexte);
		expect(await (await envoyer(analyse, { ...decision, fait: 'F-teletravail', valeur: '3' })).json()).toMatchObject({ mode: 'ia', cache: true });
		expect(await (await envoyer(analyse, { ...decision, fait: 'F-teletravail', valeur: '3', version: 2 })).json())
			.toMatchObject({ cache: false, contexte: { decision: { version: 2 } } });
		expect(f).toHaveBeenCalledTimes(2);
	});
});

describe('POST /api/v1/rappel/patch', () => {
	const demande = { fait: 'F-teletravail', valeur: '3', nature: 'correction', effetLe: null, section: 'S-rh-livret' };

	it.each([
		['a missing section', { ...demande, section: undefined }, 400],
		['an unknown field', { ...demande, extra: 'x' }, 400],
		['a section that does not state the fact', { ...demande, section: 'S-frais-faq' }, 404],
		['a page already at the decided value', { ...demande, section: 'S-rh-accord' }, 422]
	])('rejects %s', async (_, corps, status) => {
		expect((await envoyer(patch, corps)).status).toBe(status);
	});

	it('returns the deterministic swap with a diff when no provider is configured', async () => {
		expect(await (await envoyer(patch, demande)).json()).toMatchObject({
			mode: 'secours', erreur: { type: 'non_configure' }, validation: { ok: true },
			valeur: { section: 'S-rh-livret', original: '2 jours par semaine', propose: '3 jours par semaine' },
			diff: [{ genre: 'retire', texte: '2' }, { genre: 'ajoute', texte: '3' }, { genre: 'egal', texte: ' jours par semaine' }]
		});
	});

	it('resolves patch facts within the requested corpus', async () => {
		expect((await envoyer(patch, { ...demande, fait: 'F-teletravail' }, 'gitlab')).status).toBe(404);
	});

	it('takes a valid model patch and rejects one that changes another term', async () => {
		Object.assign(env, { RAPPEL_IA_BASE_URL: 'http://ia.test/v1', RAPPEL_IA_MODELE: 'm' });
		f.mockImplementationOnce(async () => repondre({ propose: '3 jours par mois' }));
		expect(await (await envoyer(patch, { ...demande, fait: 'F-plafond-hotel', valeur: '150', section: 'S-voyages-hotels' })).json())
			.toMatchObject({ mode: 'secours', erreur: { type: 'rejet_validation' }, valeur: { propose: '150 € la nuit' } });
		f.mockImplementationOnce(async () => repondre({ propose: '3 jours par semaine' }));
		expect(await (await envoyer(patch, demande)).json()).toMatchObject({ mode: 'ia', valeur: { propose: '3 jours par semaine' } });
	});

	it('rejects a stale client source revision or citation while keeping legacy requests compatible', async () => {
		const section = donnees.sections.find((s) => s.id === demande.section)!;
		const original = donnees.faits.find((f) => f.id === demande.fait)!.enonces
		.find((e) => e.section === section.id && e.valeur !== demande.valeur)!.citation;
		expect((await envoyer(patch, { ...demande, commit: 'old', original })).status).toBe(409);
		expect((await envoyer(patch, { ...demande, commit: section.commit, original: `${original} ` })).status).toBe(409);
		expect((await envoyer(patch, { ...demande, commit: section.commit })).status).toBe(400);
		expect((await envoyer(patch, demande)).status).toBe(200);
	});

	it('guards injected patches', async () => {
		expect((await envoyer(patch, { ...demande, sortieInjectee: { propose: '3 jours par semaine' } })).status).toBe(403);
		env.RAPPEL_LABO = '1';
		expect(await (await envoyer(patch, { ...demande, sortieInjectee: { propose: '3 jours par semaine' } })).json()).toMatchObject({ mode: 'injecte' });
		expect(f).not.toHaveBeenCalled();
	});
});

it('the demo receipts stay valid input for the analysis endpoint', async () => {
	const legacy = donnees.recus.filter((r) => r.fait === 'F-plafond-repas').map((r) => versTrace(r, 'synthetique'));
	expect((await envoyer(analyse, { ...decision, recus: legacy })).status).toBe(200);
});
