import { ErreurIA, type FournisseurIA } from './fournisseur.ts';

/** Plain object so another config source (env, team settings) can build it. `cle` is optional: Ollama/vLLM need none. */
export type ConfigOpenAI = { baseUrl: string; cle: string | null; modele: string; timeoutMs: number; sansReflexion?: boolean };
export type ConfigIA = ConfigOpenAI & { maxAppels: number };

const entier = (brut: string | undefined, defaut: number): number | null => {
	if (brut === undefined || brut === '') return defaut;
	const n = Number(brut);
	return Number.isInteger(n) && n > 0 ? n : null;
};

/** Soft default: a bad RAPPEL_IA_MAX_APPELS must not crash drafting into HTTP 500. */
export const maxAppelsDepuisEnv = (env: Record<string, string | undefined>) =>
	entier(env.RAPPEL_IA_MAX_APPELS, 50) ?? 50;

/**
 * null = AI gateway not configured or misconfigured (caller falls back and says so).
 * Never throws: invalid URL / missing model / bad numbers all mean “use the deterministic path”.
 */
export function configDepuisEnv(env: Record<string, string | undefined>): ConfigIA | null {
	const baseUrl = env.RAPPEL_IA_BASE_URL?.trim();
	const modele = env.RAPPEL_IA_MODELE?.trim();
	if (!baseUrl) return null;
	if (!modele) return null;
	const timeoutMs = entier(env.RAPPEL_IA_TIMEOUT_MS, 8000);
	const maxAppels = entier(env.RAPPEL_IA_MAX_APPELS, 50);
	if (timeoutMs === null || maxAppels === null) return null;
	let normalise: string;
	try {
		const url = new URL(baseUrl);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
		normalise = `${url.origin}${url.pathname}`;
		while (normalise.endsWith('/')) normalise = normalise.slice(0, -1);
	} catch {
		return null;
	}
	return {
		baseUrl: normalise,
		cle: env.RAPPEL_IA_CLE?.trim() || null,
		modele,
		timeoutMs,
		maxAppels,
		...(env.RAPPEL_IA_SANS_REFLEXION === '1' ? { sansReflexion: true } : {})
	};
}

export function fournisseurOpenAI(config: ConfigOpenAI, f: typeof fetch = fetch): FournisseurIA {
	return {
		async completer({ systeme, utilisateur, maxTokens }) {
			const signal = AbortSignal.timeout(config.timeoutMs);
			const expire = () => new ErreurIA('timeout', `Pas de réponse après ${config.timeoutMs} ms.`);
			let reponse: Response;
			try {
				reponse = await f(`${config.baseUrl}/chat/completions`, {
					method: 'POST',
					headers: {
						'content-type': 'application/json',
						...(config.cle ? { authorization: `Bearer ${config.cle}` } : {})
					},
					body: JSON.stringify({
						model: config.modele,
						messages: [{ role: 'system', content: systeme }, { role: 'user', content: utilisateur }],
						stream: false,
						response_format: { type: 'json_object' },
						...(config.sansReflexion ? { chat_template_kwargs: { enable_thinking: false } } : {}),
						temperature: 0.2,
						max_tokens: maxTokens
					}),
					signal
				});
			} catch {
				if (signal.aborted) throw expire();
				throw new ErreurIA('fournisseur', 'Fournisseur injoignable.');
			}
			if (reponse.status === 429) throw new ErreurIA('limite', 'Le fournisseur limite les appels (429).');
			if (!reponse.ok) throw new ErreurIA('fournisseur', `Le fournisseur a répondu ${reponse.status}.`);
			const corps: unknown = await reponse.json().catch(() => {
				if (signal.aborted) throw expire();
				return null;
			});
			const contenu = (corps as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0]?.message?.content;
			if (typeof contenu !== 'string') throw new ErreurIA('reponse_invalide', 'Réponse du fournisseur sans contenu texte.');
			return contenu;
		}
	};
}
