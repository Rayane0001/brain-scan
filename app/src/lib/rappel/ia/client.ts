import type { Incident, RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import type { ResultatAnalyse } from '#lib/server/rappel/analyse.ts';
import type { ResultatCorrectif } from '#lib/server/rappel/correctif.ts';

export type Fournisseur = { nom: string; modele: string } | null;
export type ReponseAnalyse = ResultatAnalyse & {
	fournisseur: Fournisseur; cache: boolean; sourceEtat: 'transmis' | 'aperçu_serveur';
};
export type ReponseCorrectif = ResultatCorrectif & { fournisseur: Fournisseur; cache: boolean };

/** Same cap as the endpoint: beyond it, the server refuses rather than truncating silently. */
export const RECUS_ENVOYES_MAX = 2000;

const decision = (incident: Incident) => {
	const { fait, valeur, nature, effetLe, valeurPrecedente, version } = incident.resolution;
	return { fait, valeur, nature, effetLe, valeurPrecedente, version };
};

async function poster<T>(
	chemin: string, corps: object, options: { corpus: string; vue: string | null }, f: typeof fetch
): Promise<T> {
	const params = new URLSearchParams({ corpus: options.corpus });
	if (options.vue) params.set('vue', options.vue);
	const url = `${chemin}?${params}`;
	const reponse = await f(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
	if (!reponse.ok) {
		const message = await reponse.json().then((e: unknown) => (e as { message?: string } | null)?.message, () => null);
		throw new Error(message ?? `Le serveur a répondu ${reponse.status}.`);
	}
	return reponse.json() as Promise<T>;
}

export function demanderAnalyse(
	incident: Incident, recus: readonly RecuTrace[],
	options: { corpus: string; vue?: string | null; sortieInjectee?: unknown; f?: typeof fetch }
): Promise<ReponseAnalyse> {
	const duFait = recus.filter((r) => r.fait === incident.fait);
	if (duFait.length > RECUS_ENVOYES_MAX) throw new Error(`Plus de ${RECUS_ENVOYES_MAX} reçus : l’analyse IA porte sur un historique plus court.`);
	const exceptions = incident.resolution.exceptions.map(({ destinataire, valeur }) => ({ destinataire, valeur }));
	const corrections = Object.values(incident.corrections);
	if (exceptions.length > RECUS_ENVOYES_MAX || corrections.length > RECUS_ENVOYES_MAX) {
		throw new Error(`L’analyse IA accepte au plus ${RECUS_ENVOYES_MAX} exceptions et corrections.`);
	}
	const recusCorriges = corrections.flatMap((c) =>
		c.etat === 'envoyee_simulee' && c.cible.type === 'personne' ? c.cible.recus : []);
	if (recusCorriges.length > RECUS_ENVOYES_MAX) {
		throw new Error(`L’analyse IA accepte au plus ${RECUS_ENVOYES_MAX} reçus corrigés.`);
	}
	return poster('/api/v1/rappel/analyse', {
		...decision(incident), recus: duFait, exceptions,
		remediation: { etats: corrections.map((c) => c.etat), recusCorriges: [...new Set(recusCorriges)] },
		...('sortieInjectee' in options ? { sortieInjectee: options.sortieInjectee } : {})
	}, { corpus: options.corpus, vue: options.vue ?? null }, options.f ?? fetch);
}

export function demanderCorrectif(
	incident: Incident, section: string,
	options: {
		corpus: string; vue?: string | null; source: { commit: string | null; original: string };
		sortieInjectee?: unknown; f?: typeof fetch;
	}
): Promise<ReponseCorrectif> {
	return poster('/api/v1/rappel/patch', {
		...decision(incident), section,
		...options.source,
		...('sortieInjectee' in options ? { sortieInjectee: options.sortieInjectee } : {})
	}, { corpus: options.corpus, vue: options.vue ?? null }, options.f ?? fetch);
}
