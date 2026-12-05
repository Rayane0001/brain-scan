import { beforeEach, expect, it, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';

const env = vi.hoisted((): Record<string, string | undefined> =>
	Object.fromEntries(
		['NVIDIA_API_KEY', 'RAPPEL_IA_BASE_URL', 'RAPPEL_IA_CLE', 'RAPPEL_IA_MODELE', 'RAPPEL_IA_TIMEOUT_MS', 'RAPPEL_IA_SANS_REFLEXION', 'RAPPEL_IA_MAX_APPELS'].map(
			(k) => [k, undefined]
		)
	)
);
const completerJson = vi.hoisted(() => vi.fn(async () => '{"ok":true}'));
vi.mock('$app/env/private', () => env);
vi.mock('../acces.ts', () => ({ iaBranchee: () => Boolean(env.NVIDIA_API_KEY), ouvrir: () => ({ client: true }) }));
vi.mock('../ia.ts', () => ({ MODELE: 'modele-test', completerJson, PanneIA: class extends Error {} }));
const { construireRequete } = await import('./requete.ts');
let fournisseurRappel: typeof import('./fournisseurs.ts').fournisseurRappel;

const event = { getClientAddress: () => '198.51.100.7' } as unknown as RequestEvent;
const requete = construireRequete('patch', {
	sujet: 's',
	unite: 'u',
	valeurDecidee: '3',
	ancienneValeur: '2',
	section: { ref: 'section:x', page: 'p', titre: 't' },
	passage: '2 u'
});

beforeEach(async () => {
	for (const k in env) env[k] = undefined;
	completerJson.mockClear();
	vi.resetModules();
	({ fournisseurRappel } = await import('./fournisseurs.ts'));
});

it('is null when nothing is configured', () => {
	expect(fournisseurRappel(event)).toBeNull();
});

it('ignores a misconfigured RAPPEL_IA_* gateway and falls back to NVIDIA when keyed', async () => {
	Object.assign(env, { NVIDIA_API_KEY: 'sk-test', RAPPEL_IA_BASE_URL: 'http://broken', RAPPEL_IA_MODELE: '' });
	const choisi = fournisseurRappel(event)!;
	expect(choisi).toMatchObject({ nom: 'nvidia', modele: 'modele-test' });
	expect(await choisi.fournisseur.completer(requete)).toBe('{"ok":true}');
});

it('is null when only a broken gateway is set (no NVIDIA key): deterministic path', () => {
	Object.assign(env, { RAPPEL_IA_BASE_URL: ':::bad', RAPPEL_IA_MODELE: 'm' });
	expect(fournisseurRappel(event)).toBeNull();
});

it('sends the built request unchanged to the default NVIDIA model and names provider and model', async () => {
	env.NVIDIA_API_KEY = 'sk-test';
	const choisi = fournisseurRappel(event)!;
	expect(choisi).toMatchObject({ nom: 'nvidia', modele: 'modele-test' });
	expect(await choisi.fournisseur.completer(requete)).toBe('{"ok":true}');
	expect(completerJson).toHaveBeenCalledWith({ client: true }, requete);
});

it('prefers a valid OpenAI-compatible gateway and shares one call counter across purposes', async () => {
	Object.assign(env, {
		NVIDIA_API_KEY: 'sk-test',
		RAPPEL_IA_BASE_URL: 'http://ia.test/v1',
		RAPPEL_IA_MODELE: 'm',
		RAPPEL_IA_MAX_APPELS: '2'
	});
	const f = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{}' } }] })));
	vi.stubGlobal('fetch', f);
	const choisi = fournisseurRappel(event)!;
	expect(choisi).toMatchObject({ nom: 'ia.test', modele: 'm' });
	await choisi.fournisseur.completer(requete);
	await fournisseurRappel(event)!.fournisseur.completer(construireRequete('correction', {} as never));
	await expect(fournisseurRappel(event)!.fournisseur.completer(requete)).rejects.toMatchObject({ type: 'limite' });
	expect(f).toHaveBeenCalledTimes(2);
	expect(JSON.parse(f.mock.calls[0][1]!.body as string)).toMatchObject({
		max_tokens: requete.maxTokens,
		messages: [{ content: requete.systeme }, { content: requete.utilisateur }]
	});
});
