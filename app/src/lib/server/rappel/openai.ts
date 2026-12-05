import { ErreurIA, type FournisseurIA } from './fournisseur.ts';

/** Plain object so another config source (env, team settings) can build it. `cle` is optional: Ollama/vLLM need none. */
export type ConfigOpenAI = { baseUrl: string; cle: string | null; modele: string; timeoutMs: number; sansReflexion?: boolean };
export type ConfigIA = ConfigOpenAI & { maxAppels: number };

const entier = (brut: string | undefined, nom: string, defaut: number) => {
	if (brut === undefined || brut === '') return defaut;
	const n = Number(brut);
	if (!Number.isInteger(n) || n <= 0) throw new Error(`${nom} doit être un entier positif.`);
	return n;
};

export const maxAppelsDepuisEnv = (env: Record<string, string | undefined>) =>
	entier(env.RAPPEL_IA_MAX_APPELS, 'RAPPEL_IA_MAX_APPELS', 50);

/** null = AI not configured (the caller falls back and says so). Malformed numbers throw. */
export function configDepuisEnv(env: Record<string, string | undefined>): ConfigIA | null {
	const baseUrl = env.RAPPEL_IA_BASE_URL?.trim();
	const modele = env.RAPPEL_IA_MODELE?.trim();
	if (!baseUrl) return null;
	if (!modele) throw new Error('RAPPEL_IA_MODELE est requis quand RAPPEL_IA_BASE_URL est défini.');
	return {
		baseUrl: baseUrl.replace(/\/+$/, ''),
		cle: env.RAPPEL_IA_CLE?.trim() || null,
		modele,
		timeoutMs: entier(env.RAPPEL_IA_TIMEOUT_MS, 'RAPPEL_IA_TIMEOUT_MS', 8000),
		maxAppels: maxAppelsDepuisEnv(env),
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
