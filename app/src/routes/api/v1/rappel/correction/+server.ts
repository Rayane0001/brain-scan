import { error, json } from '@sveltejs/kit';
import * as env from '$app/env/private';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { analyserImpact, contexteCorrection, indexerRecus } from '@brainscan/moteur/rappel/index.ts';
import type { Resolution } from '@brainscan/moteur/rappel/index.ts';
import { iaBranchee, ouvrir } from '#lib/server/acces.ts';
import { autoriser } from '#lib/server/limite.ts';
import { fournisseurAnthropic } from '#lib/server/rappel/anthropic.ts';
import { ErreurIA, type FournisseurIA } from '#lib/server/rappel/fournisseur.ts';
import { configDepuisEnv, fournisseurOpenAI, maxAppelsDepuisEnv } from '#lib/server/rappel/openai.ts';
import { rediger } from '#lib/server/rappel/rediger.ts';
import type { RequestHandler } from './$types';

const TAILLE_MAX = 4096;
const CLES = new Set(['fait', 'valeur', 'cible', 'nature', 'effetLe', 'sortieInjectee']);
const date = /^\d{4}-\d{2}-\d{2}$/;

type Demande = {
	fait: string; valeur: string; cible: 'page' | 'personne'; nature: Resolution['nature']; effetLe: string | null;
	injection?: { sortie: unknown };
};

function lireDemande(brut: unknown): Demande | string {
	if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return 'Le corps doit être un objet JSON.';
	const inconnue = Object.keys(brut).find((k) => !CLES.has(k));
	if (inconnue) return `Champ non autorisé : ${inconnue}`;
	const { fait, valeur, cible, nature, effetLe } = brut as Record<string, unknown>;
	if (typeof fait !== 'string' || !fait) return 'fait doit être un texte.';
	if (typeof valeur !== 'string' || !valeur) return 'valeur doit être un texte.';
	if (cible !== 'page' && cible !== 'personne') return 'cible doit valoir page ou personne.';
	if (nature !== 'correction' && nature !== 'changement') return 'nature doit valoir correction ou changement.';
	if (nature === 'correction' && effetLe !== null) return 'effetLe doit être null pour une correction.';
	if (nature === 'changement' && (typeof effetLe !== 'string' || !date.test(effetLe) || Number.isNaN(Date.parse(effetLe)))) {
		return 'effetLe doit être une date AAAA-MM-JJ pour un changement.';
	}
	return {
		fait, valeur, cible, nature, effetLe: effetLe as string | null,
		...(Object.hasOwn(brut, 'sortieInjectee') ? { injection: { sortie: (brut as Record<string, unknown>).sortieInjectee } } : {})
	};
}

let total = 0;
function compterAppel(max: number) {
	if (total >= max) throw new ErreurIA('limite', 'Plafond d’appels Rappel atteint pour cette instance.');
	total++;
}

// Drafts a correction message around the published brain's values. The client names a fact and one
// of its stated values; citation, source and forbidden values come from the data, never from the request.
export const POST: RequestHandler = async (event) => {
	const { request } = event;
	if (Number(request.headers.get('content-length') ?? 0) > TAILLE_MAX) error(413, 'Requête trop volumineuse.');
	const texte = await request.text();
	if (new TextEncoder().encode(texte).length > TAILLE_MAX) error(413, 'Requête trop volumineuse.');
	let brut: unknown;
	try {
		brut = JSON.parse(texte);
	} catch {
		error(400, 'Corps JSON invalide.');
	}
	const demande = lireDemande(brut);
	if (typeof demande === 'string') error(400, demande);

	const fait = donnees.faits.find((f) => f.id === demande.fait);
	if (!fait) error(404, `Fait inconnu : ${demande.fait}`);
	const valeurs = [...new Set(fait.enonces.map((e) => e.valeur))];
	if (!valeurs.includes(demande.valeur)) error(400, `« ${demande.valeur} » n’est énoncé par aucune page de ce fait.`);

	const resolution: Resolution = {
		fait: fait.id, valeur: demande.valeur, par: 'api', decideLe: new Date().toISOString().slice(0, 10),
		nature: demande.nature, effetLe: demande.effetLe, valeurPrecedente: null, exceptions: [], version: 1
	};
	const impact = analyserImpact(donnees, resolution, indexerRecus([]), new Set());
	const contexte = contexteCorrection(impact, resolution, demande.cible, donnees);

	const interdites = valeurs.filter((v) => v !== demande.valeur);
	// The Lab can validate an injected page draft without opening a second live page provider.
	if (demande.injection || demande.cible === 'page') {
		return json(await rediger(contexte, interdites, { ia: null, injection: demande.injection }));
	}

	let fournisseur: FournisseurIA | null = null;
	if (env.RAPPEL_IA_BASE_URL?.trim()) {
		const config = configDepuisEnv(env);
		if (config) {
			const compatible = fournisseurOpenAI(config);
			fournisseur = { completer(requete) {
				if (!autoriser(event.getClientAddress())) {
					throw new ErreurIA('limite', 'Trop de demandes en une minute. Réessayez dans un instant.');
				}
				compterAppel(config.maxAppels);
				return compatible.completer(requete);
			} };
		}
	} else if (iaBranchee()) {
		const max = maxAppelsDepuisEnv(env);
		fournisseur = fournisseurAnthropic(() => {
			const client = ouvrir(event);
			compterAppel(max);
			return client;
		});
	}
	return json(await rediger(contexte, interdites, { ia: fournisseur ? { fournisseur } : null }));
};
