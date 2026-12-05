import type { Incident, RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import type { ResultatAnalyse } from '#lib/server/rappel/analyse.ts';
import type { ResultatCorrectif } from '#lib/server/rappel/correctif.ts';

export type Fournisseur = { nom: string; modele: string } | null;
export type ReponseAnalyse = ResultatAnalyse & { fournisseur: Fournisseur; cache: boolean };
export type ReponseCorrectif = ResultatCorrectif & { fournisseur: Fournisseur; cache: boolean };

/** W11 query contract: which published brain and which view the call is scoped to. */
export type PorteeApi = { corpus?: string | null; vue?: string | null };

/** Exact page snapshot for /patch: 409 when commit or cited passage drifted. */
export type SourceAttendue = { commit: string | null; original: string };

/** Same cap as the endpoint: beyond it, the server refuses rather than truncating silently. */
export const RECUS_ENVOYES_MAX = 2000;

const decision = (incident: Incident) => {
	const { fait, valeur, nature, effetLe, valeurPrecedente, version } = incident.resolution;
	return { fait, valeur, nature, effetLe, valeurPrecedente, version };
};

/** Structural exceptions only (who / which value) — never free-text motifs. */
const exceptionsSansTexte = (incident: Incident) =>
	incident.resolution.exceptions.map(({ destinataire, valeur }) => ({ destinataire, valeur }));

function urlAvecPortee(chemin: string, portee: PorteeApi): string {
	const corpus = portee.corpus?.trim() || 'nordia';
	const parts = [`corpus=${encodeURIComponent(corpus)}`];
	if (portee.vue) parts.push(`vue=${encodeURIComponent(portee.vue)}`);
	return `${chemin}?${parts.join('&')}`;
}

async function poster<T>(chemin: string, corps: object, portee: PorteeApi, f: typeof fetch): Promise<T> {
	const reponse = await f(urlAvecPortee(chemin, portee), {
		method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps)
	});
	if (!reponse.ok) {
		const message = await reponse.json().then((e: unknown) => (e as { message?: string } | null)?.message, () => null);
		throw new Error(message ?? `Le serveur a répondu ${reponse.status}.`);
	}
	return reponse.json() as Promise<T>;
}

export type OptionsAnalyse = PorteeApi & {
	/**
	 * When true, send resolution exceptions (destinataire + valeur only).
	 * Off by default until the analyse endpoint accepts that field on feat/rappel.
	 */
	avecExceptions?: boolean;
	/** Correction ids / états only — never proposition text (the model must not see it). */
	corrections?: ReadonlyArray<{ id: string; etat: string }>;
	sortieInjectee?: unknown;
	f?: typeof fetch;
};

export function demanderAnalyse(
	incident: Incident, recus: readonly RecuTrace[],
	options: OptionsAnalyse = {}
): Promise<ReponseAnalyse> {
	const duFait = recus.filter((r) => r.fait === incident.fait);
	if (duFait.length > RECUS_ENVOYES_MAX) throw new Error(`Plus de ${RECUS_ENVOYES_MAX} reçus : l’analyse IA porte sur un historique plus court.`);
	const { corpus, vue, avecExceptions, corrections, f, ...reste } = options;
	return poster('/api/v1/rappel/analyse', {
		...decision(incident),
		...(avecExceptions ? { exceptions: exceptionsSansTexte(incident) } : {}),
		recus: duFait,
		...(corrections ? { corrections } : {}),
		...('sortieInjectee' in reste ? { sortieInjectee: reste.sortieInjectee } : {})
	}, { corpus, vue }, f ?? fetch);
}

export type OptionsCorrectif = PorteeApi & {
	/** Required by current /patch clients: bind the proposal to this exact source snapshot. */
	source?: SourceAttendue;
	sortieInjectee?: unknown;
	f?: typeof fetch;
};

export function demanderCorrectif(
	incident: Incident, section: string,
	options: OptionsCorrectif = {}
): Promise<ReponseCorrectif> {
	const { corpus, vue, source, f, ...reste } = options;
	return poster('/api/v1/rappel/patch', {
		...decision(incident),
		section,
		...(source ? { commit: source.commit, original: source.original } : {}),
		...('sortieInjectee' in reste ? { sortieInjectee: reste.sortieInjectee } : {})
	}, { corpus, vue }, f ?? fetch);
}
