import { error, json } from '@sveltejs/kit';
import { patchSecours } from '@brainscan/moteur/rappel/index.ts';
import { cleCache, creerCache } from '#lib/server/rappel/cache.ts';
import { proposerCorrectif, type ResultatCorrectif } from '#lib/server/rappel/correctif.ts';
import { clesAutorisees, corpusDeLaVue, lireDecision } from '#lib/server/rappel/demande.ts';
import { fournisseurRappel } from '#lib/server/rappel/fournisseurs.ts';
import { exigerAvance } from '#lib/server/rappel/garde.ts';
import { corpsJson } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

const TAILLE_MAX = 16 * 1024;
const CLES = ['fait', 'valeur', 'nature', 'effetLe', 'valeurPrecedente', 'version', 'section', 'commit', 'original', 'sortieInjectee'] as const;
const sansCache = { headers: { 'cache-control': 'no-store' } };
const cache = creerCache<ResultatCorrectif & { fournisseur: { nom: string; modele: string } | null }>({ max: 200, dureeMs: 30 * 60_000 });

// Proposes a targeted edit of one page that states another value than the decision. Nothing is written
// anywhere: the result is a validated proposal and a diff for a human to approve or export.
export const POST: RequestHandler = async (event) => {
	const corpus = corpusDeLaVue(event.request);
	const brut = await corpsJson(event.request, TAILLE_MAX);
	clesAutorisees(brut, CLES);
	const { fait, resolution } = lireDecision(brut, corpus);
	if (typeof brut.section !== 'string') error(400, 'section doit être un texte.');
	const aCommit = Object.hasOwn(brut, 'commit');
	const aOriginal = Object.hasOwn(brut, 'original');
	// Legacy clients may omit both; current clients bind the proposal to this exact source snapshot.
	if (aCommit !== aOriginal) error(400, 'commit et original doivent être fournis ensemble.');
	if (aCommit && brut.commit !== null && (typeof brut.commit !== 'string' || brut.commit.length > 256)) {
		error(400, 'commit invalide.');
	}
	if (aOriginal && (typeof brut.original !== 'string' || !brut.original.trim() || brut.original.length > 4000)) {
		error(400, 'original doit être un passage non vide de 4000 caractères au plus.');
	}
	const section = corpus.sections.find((s) => s.id === brut.section);
	if (!section || !fait.enonces.some((e) => e.section === section.id)) error(404, 'Cette page n’énonce pas ce fait.');
	const possible = patchSecours(section, resolution, fait);
	if ('refus' in possible) error(422, possible.refus);
	if (aCommit && brut.commit !== section.commit) error(409, 'La version de la page a changé depuis la décision.');
	if (aOriginal && brut.original !== possible.patch.original) error(409, 'Le passage cité a changé depuis la décision.');
	const injection = Object.hasOwn(brut, 'sortieInjectee') ? { sortie: brut.sortieInjectee } : undefined;
	if (injection) exigerAvance();

	const choisi = injection ? null : fournisseurRappel(event);
	const cle = choisi && corpus.publique && await cleCache({
		corpus: `${corpus.id}:${corpus.vue}`, incident: fait.id, version: resolution.version, preuves: [section.id, section.commit, possible.patch],
		fournisseur: choisi.nom, modele: choisi.modele, but: 'patch'
	});
	const enCache = cle ? cache.lire(cle) : undefined;
	if (enCache) return json({ ...enCache, cache: true }, sansCache);

	const resultat = await proposerCorrectif(section, resolution, fait, { ia: choisi, injection, delaiMs: choisi?.delaiMs ?? 10_000 });
	// Provider and model name only: never headers, keys or URLs with credentials.
	const sortie = { ...resultat, fournisseur: choisi && { nom: choisi.nom, modele: choisi.modele } };
	if (cle && resultat.mode === 'ia') cache.ecrire(cle, sortie);
	return json({ ...sortie, cache: false }, sansCache);
};
