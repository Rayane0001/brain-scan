import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import type { ResultatRedaction } from '#lib/server/rappel/rediger.ts';

// vi.mock needs every export the module reads to exist, even when unset.
const env = vi.hoisted((): Record<string, string | undefined> => Object.fromEntries(
	['API_TOKEN', 'ANTHROPIC_API_KEY', 'RAPPEL_IA_BASE_URL', 'RAPPEL_IA_CLE', 'RAPPEL_IA_MODELE', 'RAPPEL_IA_TIMEOUT_MS', 'RAPPEL_IA_SANS_REFLEXION', 'RAPPEL_IA_MAX_APPELS', 'RAPPEL_LABO'].map((k) => [k, undefined])));
const app = vi.hoisted(() => ({ dev: false, browser: false, building: false, version: 't' }));
vi.mock('$app/env/private', () => env);
vi.mock('$app/env', () => app);
vi.mock('@brainscan/moteur/donnees.ts', async (original) => {
	const donneesMoteur = await original<typeof import('@brainscan/moteur/donnees.ts')>();
	const donnees = { ...donneesMoteur.donnees, vues: [...donneesMoteur.donnees.vues, { id: 'privee', publique: false, domaines: ['frais'] }] };
	return { ...donneesMoteur, donnees, cerveau: (nom: unknown) => nom === 'nordia' ? donnees : donneesMoteur.cerveau(nom) };
});
import { cerveau } from '@brainscan/moteur/donnees.ts';
const { POST } = await import('./+server.ts');

const valide = { fait: 'F-plafond-repas', valeur: '28', cible: 'personne', nature: 'correction', effetLe: null };
const bon = { objet: 'Mise à jour du plafond repas', corps: 'Le plafond à retenir est {{VALEUR}}.\nSource : {{SOURCE}}' };

async function statut(corps: unknown): Promise<number> {
	try {
		return (await envoyer(corps)).status;
	} catch (e) {
		if (typeof (e as { status?: unknown }).status !== 'number') throw e;
		return (e as { status: number }).status;
	}
}

async function appeler(corps: unknown, adresse = '203.0.113.1'): Promise<ResultatRedaction> {
	const reponse = await envoyer(corps, undefined, undefined, 'nordia', adresse);
	expect(reponse.status).toBe(200);
	return reponse.json();
}

function envoyer(corps: unknown, vue?: string, jeton?: string, corpus = 'nordia', adresse = '203.0.113.1') {
	const url = new URL('http://app.test/api/v1/rappel/correction');
	if (corpus !== 'nordia') url.searchParams.set('corpus', corpus);
	if (vue !== undefined) url.searchParams.set('vue', vue);
	const request = new Request(url, {
		method: 'POST', headers: jeton ? { authorization: `Bearer ${jeton}` } : {}, body: typeof corps === 'string' ? corps : JSON.stringify(corps)
	});
	return POST({ request, getClientAddress: () => adresse } as unknown as RequestEvent<Record<string, never>, '/api/v1/rappel/correction'>);
}

describe('POST /api/v1/rappel/correction', () => {
	const f = vi.fn<typeof fetch>();
	beforeEach(() => {
		for (const k in env) env[k] = undefined;
		app.dev = false;
		f.mockReset();
		vi.stubGlobal('fetch', f);
	});

	it.each([
		['not JSON', '{oups'],
		['an array', []],
		['an unknown field (no client-supplied citation)', { ...valide, citation: 'faux' }],
		['a recipient field', { ...valide, destinataire: 'Alice' }],
		['a bad target', { ...valide, cible: 'equipe' }],
		['a change without date', { ...valide, nature: 'changement', effetLe: null }],
		['a correction with a date', { ...valide, effetLe: '2026-01-01' }],
		['an impossible effective date', { ...valide, nature: 'changement', effetLe: '2026-02-31' }],
		['a value no page states', { ...valide, valeur: '35' }]
	])('rejects %s with 400', async (_, corps) => {
		expect(await statut(corps)).toBe(400);
	});

	it('authorizes the selected view before reading or drafting its facts', async () => {
		const injection = { ...valide, sortieInjectee: bon };
		await expect(envoyer(injection, 'privee')).rejects.toMatchObject({ status: 503 });
		env.API_TOKEN = 'jeton-de-test';
		env.RAPPEL_LABO = '1';
		await expect(envoyer(injection, 'privee', 'incorrect')).rejects.toMatchObject({ status: 401 });
		const autorisee = await envoyer(injection, 'privee', 'jeton-de-test');
		expect(await autorisee.json()).toMatchObject({ mode: 'injecte' });
		expect(autorisee.headers.get('cache-control')).toBe('no-store');
		await expect(envoyer({ ...injection, fait: 'F-teletravail', valeur: '3' }, 'frais'))
			.rejects.toMatchObject({ status: 404 });
		expect(f).not.toHaveBeenCalled();
	});

	it('404s on an unknown fact', async () => {
		expect(await statut({ ...valide, fait: 'F-inconnu' })).toBe(404);
	});

	it('selects the named corpus and rejects unknown corpora', async () => {
		const donneesGitLab = cerveau('gitlab')!;
		const fait = donneesGitLab.faits[0];
		const resultat = await envoyer({
			fait: fait.id, valeur: fait.enonces[0].valeur, cible: 'personne', nature: 'correction', effetLe: null
		}, undefined, undefined, 'gitlab');
		const corps = await resultat.json() as { contexte: { sujet: string } };
		expect(corps.contexte.sujet).toBe(fait.sujet);
		await expect(envoyer(valide, undefined, undefined, 'inconnu')).rejects.toMatchObject({ status: 404 });
		expect(f).not.toHaveBeenCalled();
	});

	it('413s on a body over 4 KB', async () => {
		expect(await statut({ ...valide, sortieInjectee: 'x'.repeat(5000) })).toBe(413);
	});

	it('builds the context from the published data and flags the fallback when unconfigured', async () => {
		const corps = await appeler({ ...valide, nature: 'changement', effetLe: '2026-11-01' });
		expect(corps).toMatchObject({ mode: 'secours', tentative: 'aucune', brouillonRejete: null, erreur: { type: 'non_configure' }, validation: { ok: true } });
		expect(corps.contexte).toMatchObject({ valeur: '28', cible: 'personne', nature: 'changement', effetLe: '2026-11-01' });
		expect(f).not.toHaveBeenCalled();
	});

	it('restricts injected output to advanced mode and never calls a provider', async () => {
		Object.assign(env, { RAPPEL_IA_BASE_URL: 'http://ia.test', RAPPEL_IA_MODELE: 'm' });
		await expect(envoyer({ ...valide, sortieInjectee: bon })).rejects.toMatchObject({ status: 403 });
		env.RAPPEL_LABO = '1';
		expect(await appeler({ ...valide, sortieInjectee: bon })).toMatchObject({ mode: 'injecte', validation: { ok: true } });
		expect(await appeler({ ...valide, sortieInjectee: { ...bon, corps: bon.corps + ' (ex-20)' } }))
			.toMatchObject({ mode: 'secours', tentative: 'injectee', brouillonRejete: { corps: bon.corps + ' (ex-20)' }, erreur: { type: 'rejet_validation' } });
		expect(f).not.toHaveBeenCalled();
	});

	it('calls the configured provider with the data-built context only', async () => {
		Object.assign(env, { RAPPEL_IA_BASE_URL: 'http://ia.test', RAPPEL_IA_MODELE: 'm' });
		f.mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(bon) } }] })));
		const corps = await appeler(valide);
		expect(corps).toMatchObject({ mode: 'ia', erreur: null });
		expect(corps.proposition.texte).toContain('28 €');
		const envoye = JSON.parse(f.mock.calls[0][1]!.body as string).messages[1].content;
		expect(JSON.parse(envoye)).toEqual(corps.contexte);
	});

	it('caches only public provider drafts and uses the same validated context', async () => {
		Object.assign(env, { RAPPEL_IA_BASE_URL: 'http://ia.test', RAPPEL_IA_MODELE: 'm' });
		f.mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(bon) } }] })));
		const demande = { ...valide, version: 44 };
		const first = await appeler(demande, '203.0.113.42');
		expect(first).toMatchObject({ mode: 'ia', cache: false });
		expect(await (await envoyer(demande, undefined, undefined, 'nordia', '203.0.113.42')).json()).toMatchObject({ mode: 'ia', cache: true });
		const nouvelleVersion = await (await envoyer({ ...demande, version: 45 }, undefined, undefined, 'nordia', '203.0.113.42')).json();
		expect(nouvelleVersion).toMatchObject({ mode: 'ia', cache: false, erreur: null });
		expect(f).toHaveBeenCalledTimes(2);

		env.API_TOKEN = 'jeton-de-test';
		const privateRequest = () => envoyer(valide, 'privee', 'jeton-de-test', 'nordia', '203.0.113.42');
		await privateRequest();
		await privateRequest();
		expect(f).toHaveBeenCalledTimes(4);
	});
	it('uses the shared Anthropic model by default for recipient drafts', async () => {
		env.ANTHROPIC_API_KEY = 'test-key';
		f.mockResolvedValue(new Response(JSON.stringify({
			id: 'msg_test', role: 'assistant', type: 'message', stop_reason: 'end_turn', model: 'claude-opus-5-5',
			content: [{ type: 'text', text: JSON.stringify(bon) }], usage: { input_tokens: 100, output_tokens: 20 }
		}), { headers: { 'content-type': 'application/json' } }));
		const resultat = await appeler(valide);
		expect(resultat).toMatchObject({ mode: 'ia', tentative: 'fournisseur', erreur: null });
		const requete = f.mock.calls[0];
		expect(String(requete[0])).toContain('api.anthropic.com/v1/messages');
		expect(JSON.parse(requete[1]!.body as string)).toMatchObject({
			model: 'claude-opus-5-5', messages: [{ role: 'user', content: JSON.stringify(resultat.contexte) }]
		});
	});

	it('keeps the page target available for Lab validation without a live Rappel provider call', async () => {
		env.ANTHROPIC_API_KEY = 'test-key';
		env.RAPPEL_LABO = '1';
		expect(await appeler({ ...valide, cible: 'page' })).toMatchObject({ mode: 'secours', tentative: 'aucune' });
		expect(await appeler({ ...valide, cible: 'page', sortieInjectee: bon })).toMatchObject({ mode: 'injecte' });
		expect(f).not.toHaveBeenCalled();
	});

});
