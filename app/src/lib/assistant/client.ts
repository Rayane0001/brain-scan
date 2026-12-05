import type { IA } from '#lib/panneau/session.svelte.ts';

async function poster<T>(chemin: string, corps: unknown): Promise<T> {
	const reponse = await fetch(chemin, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(corps)
	}).catch(() => {
		throw new Error('Le serveur est injoignable.');
	});
	const recu = (await reponse.json().catch(() => ({}))) as T & { message?: string };
	if (!reponse.ok) throw new Error(recu.message ?? `Le serveur a répondu par une erreur (${reponse.status}).`);
	return recu;
}

/** The model as the browser sees it: three server routes. The key and the prompts stay on the server. */
export const iaServeur = (nom: string, cerveau: string): IA => ({
	nom,
	router: (question) => poster<{ fait: string | null; jetons: number }>('/api/assistant/router', { question, corpus: cerveau }),
	rediger: async (fait, section, verite) =>
		(await poster<{ texte: string }>('/api/assistant/correction', { fait, section, verite, corpus: cerveau })).texte,
	agir: (consigne, etat, rappel) => poster('/api/assistant/agent', { consigne, etat, corpus: cerveau, rappel })
});
