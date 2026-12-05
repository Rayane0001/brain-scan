import { error, json } from '@sveltejs/kit';
import { analyserImpact, appliquer, contexteRapport, indexerRecus } from '@brainscan/moteur/rappel/index.ts';
import type { RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import type { EtatCorrection, ExceptionValidee } from '@brainscan/moteur/rappel/types.ts';
import { analyser, type ResultatAnalyse } from '#lib/server/rappel/analyse.ts';
import { cleCache, creerCache } from '#lib/server/rappel/cache.ts';
import { clesAutorisees, corpusDeLaVue, lireDecision } from '#lib/server/rappel/demande.ts';
import { fournisseurRappel } from '#lib/server/rappel/fournisseurs.ts';
import { exigerAvance } from '#lib/server/rappel/garde.ts';
import { corpsJson } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

const TAILLE_MAX = 512 * 1024;
const RECUS_MAX = 2000;
const CLES = ['fait', 'valeur', 'nature', 'effetLe', 'valeurPrecedente', 'version', 'recus', 'exceptions', 'remediation', 'sortieInjectee'] as const;
const sansCache = { headers: { 'cache-control': 'no-store' } };
const cache = creerCache<ResultatAnalyse & { fournisseur: { nom: string; modele: string } | null }>({ max: 200, dureeMs: 30 * 60_000 });
const ETATS_CORRECTION = new Set<EtatCorrection>([
	'a_rediger', 'proposee', 'approuvee', 'envoyee_simulee', 'rejetee', 'revue_manuelle', 'obsolete'
]);

function estException(v: unknown): v is { destinataire: string; valeur: string } {
	if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
	const e = v as Record<string, unknown>;
	return Object.keys(e).length === 2 && typeof e.destinataire === 'string' && !!e.destinataire.trim() &&
		e.destinataire.length <= 256 && typeof e.valeur === 'string' && !!e.valeur.trim() && e.valeur.length <= 1024;
}

// The client sends bounded session state; the server recomputes impact against this corpus and prompts only with its minimized context.
export const POST: RequestHandler = async (event) => {
	const corpus = corpusDeLaVue(event.request);
	const brut = await corpsJson(event.request, TAILLE_MAX);
	clesAutorisees(brut, CLES);
	const { resolution } = lireDecision(brut, corpus);
	const recus = brut.recus ?? [];
	if (!Array.isArray(recus) || recus.length > RECUS_MAX || !recus.every((r) => r && typeof r === 'object' && !Array.isArray(r))) {
		error(400, `recus doit être une liste d’au plus ${RECUS_MAX} reçus.`);
	}
	const etatTransmis = Object.hasOwn(brut, 'exceptions') && Object.hasOwn(brut, 'remediation');
	const exceptions = Object.hasOwn(brut, 'exceptions') ? brut.exceptions : [];
	if (!Array.isArray(exceptions) || exceptions.length > RECUS_MAX || !exceptions.every(estException)) {
		error(400, `exceptions doit contenir au plus ${RECUS_MAX} paires destinataire/valeur.`);
	}
	resolution.exceptions = (exceptions as { destinataire: string; valeur: string }[])
		.map(({ destinataire, valeur }): ExceptionValidee => ({ destinataire, valeur, motif: '' }));

	let compteRemediation: Partial<Record<EtatCorrection, number>> | undefined;
	let recusCorriges: string[] = [];
	if (Object.hasOwn(brut, 'remediation')) {
		const progression = brut.remediation;
		if (!progression || typeof progression !== 'object' || Array.isArray(progression) ||
			Object.keys(progression).length !== 2 || !Object.hasOwn(progression, 'etats') || !Object.hasOwn(progression, 'recusCorriges')) {
			error(400, 'remediation doit contenir exactement etats et recusCorriges.');
		}
		const { etats, recusCorriges: ids } = progression as { etats: unknown; recusCorriges: unknown };
		if (!Array.isArray(etats) || etats.length > RECUS_MAX || !etats.every((etat) => ETATS_CORRECTION.has(etat as EtatCorrection))) {
			error(400, `remediation.etats doit contenir au plus ${RECUS_MAX} états valides.`);
		}
		if (!Array.isArray(ids) || ids.length > RECUS_MAX ||
			!ids.every((id) => typeof id === 'string' && !!id.trim() && id.length <= 512) ||
			new Set(ids).size !== ids.length) {
			error(400, `remediation.recusCorriges doit contenir au plus ${RECUS_MAX} identifiants uniques.`);
		}
		const idsRecus = new Set((recus as Record<string, unknown>[])
			.flatMap((r) => r.fait === resolution.fait && typeof r.id === 'string' ? [r.id] : []));
		if (ids.some((id) => !idsRecus.has(id as string))) error(400, 'remediation référence un reçu absent de cette analyse.');
		recusCorriges = ids as string[];
		compteRemediation = (etats as EtatCorrection[]).reduce<Partial<Record<EtatCorrection, number>>>((compte, etat) => {
			compte[etat] = (compte[etat] ?? 0) + 1;
			return compte;
		}, {});
	}
	const injection = Object.hasOwn(brut, 'sortieInjectee') ? { sortie: brut.sortieInjectee } : undefined;
	if (injection) exigerAvance();

	// A fresh registry only opens version 1; the incident is then stamped with the client's decision version.
	const premiere = { ...resolution, version: 1 };
	const impact = analyserImpact(corpus, premiere, indexerRecus(recus as RecuTrace[]), new Set(recusCorriges));
	const ouvert = appliquer({ incidents: {}, journal: [] }, { type: 'ouvrir', resolution: premiere, impact }, new Date().toISOString());
	if ('refus' in ouvert) error(400, ouvert.refus);
	const [v1] = Object.values(ouvert.registre.incidents);
	const incident = { ...v1, version: resolution.version, resolution, impact: { ...impact, version: resolution.version } };
	const contexte = contexteRapport(incident, corpus, compteRemediation ? { remediation: compteRemediation } : {});
	const sourceEtat = etatTransmis ? 'transmis' : 'aperçu_serveur';

	const choisi = injection ? null : fournisseurRappel(event);
	const cle = choisi && corpus.publique && await cleCache({
		corpus: `${corpus.id}:${corpus.vue}`, incident: incident.id, version: resolution.version, preuves: [contexte, sourceEtat],
		fournisseur: choisi.nom, modele: choisi.modele, but: 'rapport'
	});
	const enCache = cle ? cache.lire(cle) : undefined;
	if (enCache) return json({ ...enCache, sourceEtat, cache: true }, sansCache);

	const resultat = await analyser(contexte, { ia: choisi, injection, delaiMs: choisi?.delaiMs ?? 10_000 });
	// Provider and model name only: never headers, keys or URLs with credentials.
	const sortie = { ...resultat, fournisseur: choisi && { nom: choisi.nom, modele: choisi.modele } };
	if (cle && resultat.mode === 'ia') cache.ecrire(cle, sortie);
	return json({ ...sortie, sourceEtat, cache: false }, sansCache);
};
