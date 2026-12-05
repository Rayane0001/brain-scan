import { describe, expect, it, vi } from 'vitest';
import { configDepuisEnv, fournisseurOpenAI, type ConfigOpenAI } from './openai.ts';

const config: ConfigOpenAI = { baseUrl: 'http://ia.test/v1', cle: 'sk-test', modele: 'm', timeoutMs: 50 };
const requete = { but: 'correction' as const, systeme: 'S', utilisateur: 'D', schema: {}, maxTokens: 321 };
const reponse = (status: number, corps: unknown) => new Response(JSON.stringify(corps), { status });
const choix = (content: unknown) => ({ choices: [{ message: { content } }] });

describe('configDepuisEnv', () => {
	it('is null until base URL and model are set', () => {
		expect(configDepuisEnv({})).toBeNull();
	});
	it.each([undefined, '   '])('returns null when a base URL is set without a model (%s)', (modele) => {
		expect(configDepuisEnv({ RAPPEL_IA_BASE_URL: 'http://x', RAPPEL_IA_MODELE: modele })).toBeNull();
	});
	it('returns null on an invalid URL or bad numbers instead of throwing', () => {
		expect(configDepuisEnv({ RAPPEL_IA_BASE_URL: 'not-a-url', RAPPEL_IA_MODELE: 'm' })).toBeNull();
		expect(configDepuisEnv({ RAPPEL_IA_BASE_URL: 'ftp://x', RAPPEL_IA_MODELE: 'm' })).toBeNull();
		expect(configDepuisEnv({ RAPPEL_IA_BASE_URL: 'http://x', RAPPEL_IA_MODELE: 'm', RAPPEL_IA_MAX_APPELS: 'beaucoup' })).toBeNull();
		expect(configDepuisEnv({ RAPPEL_IA_BASE_URL: 'http://x', RAPPEL_IA_MODELE: 'm', RAPPEL_IA_TIMEOUT_MS: '0' })).toBeNull();
	});

	it('reads the plain config, key optional, defaults for limits', () => {
		expect(configDepuisEnv({ RAPPEL_IA_BASE_URL: 'http://x/v1/', RAPPEL_IA_MODELE: 'm' })).toEqual({
			baseUrl: 'http://x/v1',
			cle: null,
			modele: 'm',
			timeoutMs: 8000,
			maxAppels: 50
		});
	});
});

describe('fournisseurOpenAI', () => {
	it('posts a capped JSON chat completion and returns the content', async () => {
		const f = vi.fn<typeof fetch>(async () => reponse(200, choix('{"a":1}')));
		expect(await fournisseurOpenAI(config, f).completer(requete)).toBe('{"a":1}');
		const [url, init] = f.mock.calls[0];
		expect(url).toBe('http://ia.test/v1/chat/completions');
		expect((init!.headers as Record<string, string>).authorization).toBe('Bearer sk-test');
		const corps = JSON.parse(init!.body as string);
		expect(corps).toMatchObject({ model: 'm', stream: false, response_format: { type: 'json_object' } });
		expect(corps).not.toHaveProperty('chat_template_kwargs');
		expect(corps.max_tokens).toBe(321);
		expect(corps.temperature).toBeLessThanOrEqual(0.3);
		expect(corps.messages).toEqual([{ role: 'system', content: 'S' }, { role: 'user', content: 'D' }]);
	});
	it('disables thinking only when explicitly requested', async () => {
		const config = configDepuisEnv({
			RAPPEL_IA_BASE_URL: 'http://ia.test/v1',
			RAPPEL_IA_MODELE: 'm',
			RAPPEL_IA_SANS_REFLEXION: '1'
		})!;
		const f = vi.fn<typeof fetch>(async () => reponse(200, choix('{}')));
		expect(await fournisseurOpenAI(config, f).completer(requete)).toBe('{}');
		expect(f).toHaveBeenCalledTimes(1);
		expect(JSON.parse(f.mock.calls[0][1]!.body as string)).toMatchObject({
			chat_template_kwargs: { enable_thinking: false }
		});
	});

	it('sends no authorization header without a key', async () => {
		const f = vi.fn<typeof fetch>(async () => reponse(200, choix('x')));
		await fournisseurOpenAI({ ...config, cle: null }, f).completer(requete);
		expect(f.mock.calls[0][1]!.headers).not.toHaveProperty('authorization');
	});
	it.each([
		[429, 'limite'],
		[500, 'fournisseur'],
		[401, 'fournisseur']
	])('maps HTTP %i to %s', async (status, type) => {
		const f = vi.fn<typeof fetch>(async () => reponse(status, {}));
		await expect(fournisseurOpenAI(config, f).completer(requete)).rejects.toMatchObject({ type });
	});
	it('times out', async () => {
		const f: typeof fetch = (_, init) =>
			new Promise((_, rejeter) => init!.signal!.addEventListener('abort', () => rejeter(init!.signal!.reason)));
		await expect(fournisseurOpenAI(config, f).completer(requete)).rejects.toMatchObject({ type: 'timeout' });
	});
	it('reports a network failure and a reply without text', async () => {
		await expect(
			fournisseurOpenAI(config, async () => {
				throw new TypeError('fetch failed');
			}).completer(requete)
		).rejects.toMatchObject({ type: 'fournisseur' });
		await expect(fournisseurOpenAI(config, async () => reponse(200, { choices: [] })).completer(requete)).rejects.toMatchObject({
			type: 'reponse_invalide'
		});
	});
});
