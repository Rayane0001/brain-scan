import { error, json } from '@sveltejs/kit';
import { analyserImpact, appliquer, contexteRapport, indexerRecus } from '@brainscan/moteur/rappel/index.ts';
import type { RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import { analyser, type ResultatAnalyse } from '#lib/server/rappel/analyse.ts';
import { cleCache, creerCache } from '#lib/server/rappel/cache.ts';
import { clesAutorisees, corpusDeLaVue, lireDecision } from '#lib/server/rappel/demande.ts';
import { fournisseurRappel } from '#lib/server/rappel/fournisseurs.ts';
import { exigerAvance } from '#lib/server/rappel/garde.ts';
import { corpsJson } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

const TAILLE_MAX = 512 * 1024;
const RECUS_MAX = 2000;
const CLES = ['fait', 'valeur', 'nature', 'effetLe', 'valeurPrecedente', 'version', 'recus', 'sortieInjectee'] as const;
const sansCache = { headers: { 'cache-control': 'no-store' } };
const cache = creerCache<ResultatAnalyse & { fournisseur: { nom: string; modele: string } | null }>({ max: 200, dureeMs: 30 * 60_000 });

// Grouped incident report. The client sends the decision and its session receipts; the server recomputes the
// impact from the published brain, so counts and refs come from the engine, never from the request.
export const POST: RequestHandler = async (event) => {
	const corpus = corpusDeLaVue(event.request);
	const brut = await corpsJson(event.request, TAILLE_MAX);
	clesAutorisees(brut, CLES);
	const { resolution } = lireDecision(brut, corpus);
	const recus = brut.recus ?? [];
	if (!Array.isArray(recus) || recus.length > RECUS_MAX || !recus.every((r) => r && typeof r === 'object' && !Array.isArray(r))) {
		error(400, `recus doit être une liste d’au plus ${RECUS_MAX} reçus.`);
	}
	const injection = Object.hasOwn(brut, 'sortieInjectee') ? { sortie: brut.sortieInjectee } : undefined;
	if (injection) exigerAvance();

	// A fresh registry only opens version 1; the incident is then stamped with the client's decision version.
	const premiere = { ...resolution, version: 1 };
	const impact = analyserImpact(corpus, premiere, indexerRecus(recus as RecuTrace[]), new Set());
	const ouvert = appliquer({ incidents: {}, journal: [] }, { type: 'ouvrir', resolution: premiere, impact }, new Date().toISOString());
	if ('refus' in ouvert) error(400, ouvert.refus);
	const [v1] = Object.values(ouvert.registre.incidents);
	const incident = { ...v1, version: resolution.version, resolution, impact: { ...impact, version: resolution.version } };
	const contexte = contexteRapport(incident, corpus);

	const choisi = injection ? null : fournisseurRappel(event);
	const cle = choisi && await cleCache({
		corpus: corpus.nom, incident: incident.id, version: resolution.version, preuves: contexte,
		fournisseur: choisi.nom, modele: choisi.modele, but: 'rapport'
	});
	const enCache = cle ? cache.lire(cle) : undefined;
	if (enCache) return json({ ...enCache, cache: true }, sansCache);

	const resultat = await analyser(contexte, { ia: choisi, injection, delaiMs: choisi?.delaiMs ?? 10_000 });
	// Provider and model name only: never headers, keys or URLs with credentials.
	const sortie = { ...resultat, fournisseur: choisi && { nom: choisi.nom, modele: choisi.modele } };
	if (cle && resultat.mode === 'ia') cache.ecrire(cle, sortie);
	return json({ ...sortie, cache: false }, sansCache);
};
