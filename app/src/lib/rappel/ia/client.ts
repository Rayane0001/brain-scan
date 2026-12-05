import type { Incident, RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import type { ResultatAnalyse } from '#lib/server/rappel/analyse.ts';
import type { ResultatCorrectif } from '#lib/server/rappel/correctif.ts';

export type Fournisseur = { nom: string; modele: string } | null;
export type ReponseAnalyse = ResultatAnalyse & { fournisseur: Fournisseur; cache: boolean };
export type ReponseCorrectif = ResultatCorrectif & { fournisseur: Fournisseur; cache: boolean };

/** Same cap as the endpoint: beyond it, the server refuses rather than truncating silently. */
export const RECUS_ENVOYES_MAX = 2000;

const decision = (incident: Incident) => {
	const { fait, valeur, nature, effetLe, valeurPrecedente, version } = incident.resolution;
	return { fait, valeur, nature, effetLe, valeurPrecedente, version };
};

async function poster<T>(chemin: string, corps: object, vue: string | null, f: typeof fetch): Promise<T> {
	const url = vue ? `${chemin}?vue=${encodeURIComponent(vue)}` : chemin;
	const reponse = await f(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
	if (!reponse.ok) {
		const message = await reponse.json().then((e: unknown) => (e as { message?: string } | null)?.message, () => null);
		throw new Error(message ?? `Le serveur a répondu ${reponse.status}.`);
	}
	return reponse.json() as Promise<T>;
}

export function demanderAnalyse(
	incident: Incident, recus: readonly RecuTrace[],
	options: { vue?: string | null; sortieInjectee?: unknown; f?: typeof fetch } = {}
): Promise<ReponseAnalyse> {
	const duFait = recus.filter((r) => r.fait === incident.fait);
	if (duFait.length > RECUS_ENVOYES_MAX) throw new Error(`Plus de ${RECUS_ENVOYES_MAX} reçus : l’analyse IA porte sur un historique plus court.`);
	return poster('/api/v1/rappel/analyse', {
		...decision(incident), recus: duFait,
		...('sortieInjectee' in options ? { sortieInjectee: options.sortieInjectee } : {})
	}, options.vue ?? null, options.f ?? fetch);
}

export function demanderCorrectif(
	incident: Incident, section: string,
	options: { vue?: string | null; sortieInjectee?: unknown; f?: typeof fetch } = {}
): Promise<ReponseCorrectif> {
	return poster('/api/v1/rappel/patch', {
		...decision(incident), section,
		...('sortieInjectee' in options ? { sortieInjectee: options.sortieInjectee } : {})
	}, options.vue ?? null, options.f ?? fetch);
}
